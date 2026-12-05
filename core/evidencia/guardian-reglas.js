// @ts-check
/**
 * evidencia/guardian-reglas.js — reglas del guardián PreToolUse como módulo puro y autónomo
 *
 * Spec 2026-11-06-guardian-endurecido (informe SEGURIDAD-CIBER C-01, C-02, C-04, C-06).
 *
 * Antes el guardián comparaba el texto del comando con regex: `rm -r -f /`, `rm -fr /`, `git push origin +main`
 * o `sed -i … .env` pasaban. Aquí el comando se trocea en argv (respetando comillas, `;`, `&&`, `||`, `|`,
 * `$(…)`, comillas invertidas y `bash -c '…'`) y se razona sobre el verbo, las banderas normalizadas y los
 * objetivos. Es una red de seguridad, NO un límite: la defensa principal es `permissions.deny` y el sandbox.
 *
 * Sin imports a propósito: el instalador copia este archivo tal cual a `.claude/hooks/shared/`
 * (igual que `protegidos.js`), así que no puede depender del resto del paquete.
 */

/**
 * Agentes de SOLO LECTURA: el guardián les bloquea `escribir` y `editar` (vocabulario del contrato v2) y las escrituras por terminal.
 * Fuente única: la usan el guardián (guardian/pre-tool-guard.js) y el generador de agentes nativos
 * (core/instalacion/agentes-nativos.js), de modo que ningún agente de esta lista reciba herramientas de escritura.
 * @type {readonly string[]}
 */
export const AGENTES_SOLO_LECTURA = Object.freeze([
  'arquitecto', 'asesor-datos', 'critico', 'seguridad', 'investigador', 'revisor', 'disenador-api',
]);

/**
 * Tamaño máximo de un comando que el guardián analiza. Lo que lo supera NO se recorta (lo de después del corte quedaría sin
 * evaluar, hallazgo N2): `evaluarComando` lo bloquea y `escribeAlgo` lo da por escritura. `segmentar` nunca lanza.
 */
export const MAX_TEXTO = 100000;
const MAX_PROFUNDIDAD = 4;
const MOTIVO_DEMASIADO_LARGO = `comando demasiado largo para evaluarlo (más de ${MAX_TEXTO} caracteres): lo de después del corte no se podría analizar`;
const MOTIVO_DEMASIADO_PROFUNDO = 'shells o eval anidados a más de 4 niveles: no se pueden evaluar y se bloquean por defecto';

/**
 * @typedef {{ argv: string[], redirs: string[], entuba?: boolean, anexa?: string[], sust?: string[] }} Segmento  `entuba`: su salida va por tubería al
 *   segmento siguiente; `anexa`: las redirecciones de `redirs` que añaden (`>>`) en vez de truncar; `sust`: el texto de las sustituciones
 *   sin comillas (`cat $(echo .env)`) que dan argumentos a esta orden y que el troceo saca de su argv (S01, spec 2026-12-05-guardian-segunda-auditoria)
 */

/**
 * Decodifica una cadena ANSI-C de Bash (`$'…'`) que empieza en `inicio` (la posición justo después del apóstrofo de apertura).
 * @param {string} texto @param {number} inicio
 * @returns {{ valor: string, fin: number }}  fin: posición del apóstrofo de cierre (o la longitud si no se cierra)
 */
function decodificarAnsiC(texto, inicio) {
  let valor = '';
  let i = inicio;
  for (; i < texto.length; i++) {
    const c = texto[i];
    if (c === "'") break;
    if (c !== '\\' || i + 1 >= texto.length) { valor += c; continue; }
    const s = texto[++i];
    const SIMPLES = { n: '\n', t: '\t', r: '\r', a: '\x07', b: '\b', f: '\f', v: '\v', e: '\x1b', E: '\x1b', '\\': '\\', "'": "'", '"': '"', '?': '?' };
    if (Object.hasOwn(SIMPLES, s)) { valor += SIMPLES[/** @type {keyof typeof SIMPLES} */ (s)]; continue; }
    let m;
    const resto = texto.slice(i, i + 9);
    if (s === 'x' && (m = /^x([0-9a-fA-F]{1,2})/.exec(resto))) { valor += String.fromCharCode(parseInt(m[1], 16)); i += m[0].length - 1; continue; }
    if ((s === 'u' || s === 'U') && (m = new RegExp(`^${s}([0-9a-fA-F]{1,${s === 'u' ? 4 : 8}})`).exec(resto))) {
      try { valor += String.fromCodePoint(parseInt(m[1], 16)); } catch { /* fuera de rango: se omite */ }
      i += m[0].length - 1; continue;
    }
    if ((m = /^[0-7]{1,3}/.exec(resto))) { valor += String.fromCharCode(parseInt(m[0], 8) & 255); i += m[0].length - 1; continue; }
    valor += '\\' + s;   // escape desconocido: se conserva tal cual
  }
  return { valor, fin: i };
}

/**
 * Avanza sobre el cuerpo de los here-docs pendientes (cada uno acaba en una línea igual a su delimitador).
 * @param {string} texto @param {number} saltoDeLinea  posición del salto de línea que termina la orden con `<<`
 * @param {{ delim: string, sinTab: boolean }[]} pendientes
 * @returns {{ fin: number, cuerpos: [number, number][] }}  fin: posición del salto de línea de la última línea del delimitador
 */
function saltarHeredocs(texto, saltoDeLinea, pendientes) {
  let pos = saltoDeLinea;
  /** @type {[number, number][]} */ const cuerpos = [];
  for (const p of pendientes) {
    const ini = pos + 1;
    let linea = ini;
    let hallado = false;
    while (linea <= texto.length) {
      let finLinea = texto.indexOf('\n', linea);
      if (finLinea === -1) finLinea = texto.length;
      let l = texto.slice(linea, finLinea).replace(/\r$/, '');
      if (p.sinTab) l = l.replace(/^\t+/, '');
      if (l === p.delim) { cuerpos.push([ini, linea]); pos = finLinea; hallado = true; break; }
      if (finLinea >= texto.length) break;
      linea = finLinea + 1;
    }
    if (!hallado) { cuerpos.push([ini, texto.length]); return { fin: texto.length, cuerpos }; }
  }
  return { fin: pos, cuerpos };
}

/**
 * Trocea un comando en segmentos {argv, redirs}. No lanza nunca: lo que no entiende lo deja como palabras.
 * @param {string} cmd
 * @param {number} [profundidad]
 * @returns {Segmento[]}
 */
export function segmentar(cmd, profundidad = 0) {
  const texto = String(cmd ?? '').slice(0, MAX_TEXTO);   // solo evita trabajo sin fin: quien decide es `evaluarComando`, que bloquea lo que lo supera
  /** @type {Segmento[]} */
  const segmentos = [];
  /** @type {string[]} */
  let argv = [];
  /** @type {string[]} */
  let redirs = [];
  /** @type {string[]} */
  let anexos = [];
  /** @type {string[]} */
  let sust = [];
  /** Dentro de una comilla invertida abierta (la de cierre no abre otra sustitución) */
  let enInvertida = false;
  let palabra = '';
  let hayPalabra = false;
  /** @type {string|null} */
  let comilla = null;
  let esperaRedir = false;
  /** La redirección que espera su destino añade (`>>`) */
  let anexando = false;
  /** Here-docs abiertos en la línea en curso: su cuerpo empieza en la línea siguiente. `ejecuta`: lo lee una shell o un intérprete (el cuerpo ES código). */
  /** @type {{ delim: string, sinTab: boolean, ejecuta: boolean, shell: boolean, citado: boolean }[]} */
  let pendientes = [];
  /** Cuerpos de here-docs con delimitador citado (`<<'EOF'`): texto literal, sin sustituciones */
  /** @type {[number, number][]} */
  const cuerposLiterales = [];

  const cerrarPalabra = () => {
    if (!hayPalabra) return;
    if (esperaRedir) { redirs.push(palabra); if (anexando) anexos.push(palabra); esperaRedir = false; } else argv.push(palabra);
    palabra = ''; hayPalabra = false;
  };
  const cerrarSegmento = (entuba = false) => {
    cerrarPalabra();
    if (argv.length > 0 || redirs.length > 0) segmentos.push({ argv, redirs, ...(entuba ? { entuba: true } : {}), ...(anexos.length > 0 ? { anexa: anexos } : {}), ...(sust.length > 0 ? { sust } : {}) });
    argv = []; redirs = []; anexos = []; sust = []; esperaRedir = false;
  };

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comilla) {
      if (c === comilla) comilla = null;
      // En Bash, dentro de comillas dobles la barra solo escapa $ ` " \ y el salto de línea; ante cualquier otro carácter
      // se conserva (`".claude\settings.json"` es la ruta de Windows, no `.claudesettings.json`). PowerShell no escapa con ella.
      else if (c === '\\' && comilla === '"' && i + 1 < texto.length && '$`"\\\n'.includes(texto[i + 1])) { palabra += texto[++i]; }
      else palabra += c;
      continue;
    }
    // Comillas ANSI-C de Bash: `$'\x72m'` es `rm`. Se decodifica; `$"…"` (traducción) es una cadena entre comillas dobles
    if (c === '$' && texto[i + 1] === "'") { const r = decodificarAnsiC(texto, i + 2); palabra += r.valor; hayPalabra = true; i = r.fin; continue; }
    if (c === '$' && texto[i + 1] === '"') continue;
    // Barra invertida y salto de línea fuera de comillas: continuación de la línea (no separa órdenes)
    if (c === '\\' && (texto[i + 1] === '\n' || (texto[i + 1] === '\r' && texto[i + 2] === '\n'))) { i += texto[i + 1] === '\n' ? 1 : 2; continue; }
    if (c === '"' || c === "'") { comilla = c; hayPalabra = true; continue; }
    if (c === '#' && !hayPalabra) { while (i < texto.length && texto[i] !== '\n') i++; i--; continue; }   // comentario: no es parte del comando
    if (c === '\n') {
      cerrarPalabra();
      // El cuerpo de un here-doc es texto de la orden anterior: sus apóstrofos no abren comillas ni sus líneas son órdenes.
      // Si lo lee un intérprete (python, node…) es código: va como un argumento más de esa orden, como un `-c`. Si lo lee una
      // shell, sus líneas SON órdenes y se analizan como tales.
      if (pendientes.length > 0 && !pendientes.some((p) => p.shell)) {
        const s = saltarHeredocs(texto, i, pendientes);
        pendientes.forEach((p, k) => {
          const cuerpo = s.cuerpos[k];
          if (!cuerpo) return;
          if (p.ejecuta) argv.push(texto.slice(cuerpo[0], cuerpo[1]));
          else if (p.citado) cuerposLiterales.push(cuerpo);
        });
        i = s.fin;
      }
      pendientes = [];
      cerrarSegmento();
      continue;
    }
    // `Método()` de PowerShell: los paréntesis vacíos no abren un subcomando; se saltan para que `X() | irm` siga siendo una tubería
    if (c === '(' && texto[i + 1] === ')') { i++; continue; }
    if (c === '`') {
      // S01: la sustitución da argumentos a la orden en curso; se anota su texto antes de cerrarla
      if (!enInvertida && (argv.length > 0 || hayPalabra)) { const fin = texto.indexOf('`', i + 1); sust.push(texto.slice(i + 1, fin === -1 ? undefined : fin)); }
      enInvertida = !enInvertida;
      cerrarSegmento(); continue;
    }
    if (c === ';' || c === '(' || c === ')') { cerrarSegmento(); continue; }
    // `<<<` (cadena de entrada): si la lee una shell, la cadena ES la orden (`bash <<< 'rm -rf .claude'`), como un `-c`
    if (c === '<' && texto[i + 1] === '<' && texto[i + 2] === '<') {
      cerrarPalabra();
      if (argv.some((w) => SHELLS_C.has(normalizarVerbo(w)))) argv.push('-c');
      i += 2;
      continue;
    }
    // `<<DELIM`, `<<-DELIM`, `<<'DELIM'` (no `<<<`, que es una cadena)
    if (c === '<' && texto[i + 1] === '<' && texto[i + 2] !== '<') {
      cerrarPalabra();
      let j = i + 2;
      const sinTab = texto[j] === '-';
      if (sinTab) j++;
      while (texto[j] === ' ' || texto[j] === '\t') j++;
      let delim = '';
      let citado = false;
      const q = texto[j];
      if (q === '"' || q === "'") { citado = true; j++; while (j < texto.length && texto[j] !== q) delim += texto[j++]; j++; }
      else while (j < texto.length && !/[\s;|&<>()]/.test(texto[j])) { if (texto[j] === '\\') { citado = true; j++; } delim += texto[j] ?? ''; j++; }
      if (delim !== '') pendientes.push({ delim, sinTab, citado, ejecuta: argv.some((w) => EJECUTORES_DE_TEXTO.has(normalizarVerbo(w))), shell: argv.some((w) => SHELLS_C.has(normalizarVerbo(w))) });
      i = j - 1;
      continue;
    }
    if (c === '&' || c === '|') {
      // Una tubería simple (`|` o `|&`, no `||`) entrega la salida de este segmento al siguiente: se anota para las reglas de fuga
      const tuberia = c === '|' && texto[i + 1] !== '|';
      if (texto[i + 1] === c) i++;
      // `>&` y `2>&1` no separan: el & va pegado a una redirección
      if (c === '&' && (texto[i - 1] === '>' || texto[i + 1] === '>')) { palabra += c; hayPalabra = true; continue; }
      cerrarSegmento(tuberia); continue;
    }
    if (c === '$' && texto[i + 1] === '(') {
      if (argv.length > 0 || hayPalabra) {
        let nivel = 0, j = i + 1;
        for (; j < texto.length; j++) { if (texto[j] === '(') nivel++; else if (texto[j] === ')' && --nivel === 0) break; }
        sust.push(texto.slice(i + 2, j));
      }
      cerrarSegmento(); i++; continue;
    }
    if (c === '>' || c === '<') {
      // `2>` / `1>`: el dígito pegado es el descriptor, no una palabra
      if (hayPalabra && /^\d$/.test(palabra)) { palabra = ''; hayPalabra = false; }
      else cerrarPalabra();
      const anexa = c === '>' && texto[i + 1] === '>';
      while (texto[i + 1] === '>' || texto[i + 1] === '|') i++;
      if (c === '>') {
        if (texto[i + 1] === '&') {
          i++;
          // `2>&1` y `>&-` duplican o cierran un descriptor; `>& archivo` manda las dos salidas A ESE ARCHIVO
          if (/[\d-]/.test(texto[i + 1] ?? '')) { while (/[\d-]/.test(texto[i + 1] ?? '')) i++; continue; }
        }
        esperaRedir = true; anexando = anexa;
      } else esperaRedir = false;
      continue;
    }
    if (/\s/.test(c)) { cerrarPalabra(); continue; }
    // La barra invertida NO escapa fuera de comillas: en Windows es separador de ruta (`C:\ -Recurse` son dos palabras)
    palabra += c; hayPalabra = true;
  }
  cerrarSegmento();

  // Sustituciones dentro de comillas dobles: también se ejecutan (no dentro del cuerpo de un here-doc de delimitador citado: es literal)
  if (profundidad < MAX_PROFUNDIDAD) {
    let buscable = texto;
    for (const [a, b] of cuerposLiterales) buscable = buscable.slice(0, a) + ' '.repeat(b - a) + buscable.slice(b);
    for (const m of buscable.matchAll(/\$\(([^()]*)\)|`([^`]*)`/g)) {
      const dentro = m[1] ?? m[2] ?? '';
      if (dentro.trim() !== '') segmentos.push(...segmentar(dentro, profundidad + 1));
    }
  }
  return segmentos;
}

// ── Utilidades de rutas ──────────────────────────────────────────────────────────────────────

/** @param {string} t */
const posix = (t) => String(t).replace(/\\/g, '/');

/**
 * Formas de una ruta de Windows que `resolve` de Node no entiende como la unidad: las de Git Bash (`/c/Users/x`, `/cygdrive/c/x`) y
 * las UNC que apuntan a este mismo equipo (`\\localhost\c$\x`, `\\127.0.0.1\c$\x`, `\\<nombre del equipo>\c$\x`, `\\?\UNC\localhost\c$\x`)
 * pasan a `C:/x`. Sin esto, `rm -rf /c/Users/yo/proyecto/.claude` se tomaba por una carpeta `c` dentro de la unidad actual y no por el
 * proyecto (hallazgo H1 del barrido V1). Solo en Windows: en otros sistemas `/c/x` es una ruta normal. Lo demás se devuelve igual.
 * Es una función pura: el nombre del equipo lo da quien llama (en el hook, `os.hostname()`).
 * @param {string} ruta
 * @param {{ plataforma?: string, equipo?: string }} [opc]
 * @returns {string}
 */
export function aRutaDeWindows(ruta, opc = {}) {
  const plataforma = opc.plataforma ?? (typeof process === 'object' ? process.platform : '');
  const t = String(ruta ?? '');
  if (plataforma !== 'win32') return t;
  const u = t.replace(/\\/g, '/');
  /** @type {RegExpExecArray|null} */ let m;
  // \\?\C:\x y \\.\C:\x: la unidad va tal cual (resolve ya las entiende, pero así comparten forma con el resto)
  if ((m = /^\/\/[?.]\/([a-zA-Z]:)(\/.*)?$/.exec(u))) return `${m[1].toUpperCase()}${m[2] ?? '/'}`;
  // \\?\UNC\host\c$\x
  const unc = /^\/\/[?.]\/UNC\/([^/]+)\/([a-zA-Z])\$(\/.*)?$/i.exec(u) ?? /^\/\/([^/?.][^/]*)\/([a-zA-Z])\$(\/.*)?$/.exec(u);
  if (unc) {
    const host = unc[1].toLowerCase().replace(/^\[|\]$/g, '');
    const propio = host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '.' || (typeof opc.equipo === 'string' && opc.equipo !== '' && host === opc.equipo.toLowerCase());
    if (propio) return `${unc[2].toUpperCase()}:${unc[3] ?? '/'}`;
    return t;
  }
  // /cygdrive/c/x y /c/x (MSYS, Git Bash)
  if ((m = /^\/cygdrive\/([a-zA-Z])(\/.*)?$/i.exec(u)) ?? (m = /^\/([a-zA-Z])(\/.*)?$/.exec(u))) return `${m[1].toUpperCase()}:${m[2] ?? '/'}`;
  return t;
}

/**
 * ¿Es un archivo con secretos (.env, salvo los de ejemplo) o la clave de estado de usuario?
 * @param {string} ruta
 */
export function esSecreto(ruta) {
  const p = posix(ruta);
  const nombre = p.split('/').filter(Boolean).pop() ?? '';
  const limpio = nombre.replace(/:.*$/s, '').replace(/[ .]+$/, '') || nombre;
  if (/^\.env(\..*)?$/i.test(limpio) && !/^\.env\.(example|template|sample)$/i.test(limpio)) return true;
  // Clave HMAC de aprobaciones y evidencia (core/estado-usuario.js)
  if (/(^|\/)\.?fragua\/.*(^|\/)clave$/i.test(p)) return true;
  return false;
}

/**
 * ¿Un glob de búsqueda (el de Grep) apunta a archivos de secretos (.env, salvo los de ejemplo)? Se miran los trozos del glob
 * (separados por / \ { } , o espacio): uno que empieza por .env, o un comodín de punto (.*, .e*) que lo abarca. No sustituye
 * a la lectura del directorio: un Grep sin glob sobre una carpeta sigue leyendo lo que haya dentro (límite declarado).
 * @param {unknown} glob
 */
export function globTocaSecretos(glob) {
  if (typeof glob !== 'string') return false;
  return glob.toLowerCase().split(/[\\/{},\s]+/).some((p) => {
    const t = p.replace(/^\*+/, '').length === 0 ? '' : p;
    if (t === '') return false;
    if (/^\.env\.(example|template|sample)$/.test(t)) return false;
    return t.startsWith('.env') || /^\.(e|en)?\*/.test(t);
  });
}

/**
 * Lo que cada herramienta de código lee para decidir QUÉ SE EJECUTA, además de lo propio de `.claude/` (abajo): el archivo donde se
 * registra el guardián, los que pueden apagarlo, el de sus servidores de herramientas y sus carpetas de agentes, comandos, skills y
 * hooks. Reescribirlos apaga el guardián o cambia lo que corre (auditoría del 2026-12-02, H02: `[features] hooks = false` en
 * `.codex/config.toml` dejaba Codex 0.172.0 sin ningún hook). Copia de lo que declara `core/enrutador/perfiles.js` (este módulo se
 * copia solo y no importa nada): `tests/guardian-rutas-de-herramientas.test.js` falla si un perfil declara algo que aquí falte.
 * Rutas por segmentos y en minúsculas; en un archivo, un segmento que termina en `*` coincide por prefijo.
 */
const ARCHIVOS_DE_HERRAMIENTAS = Object.freeze([
  // registro del guardián
  ['.codex', 'hooks.json'],
  ['.agents', 'hooks.json'],
  ['.cursor', 'hooks.json'],
  ['.gemini', 'settings*'],
  ['.devin', 'hooks*'],
  ['.opencode', 'plugins', 'fragua-guardian*'],
  // pueden apagarlo o añadir hooks (Copilot: `disableAllHooks`; Windsurf/Devin: clave `hooks`)
  ['.codex', 'config.toml'],
  ['.github', 'copilot', 'settings.json'],
  ['.github', 'copilot', 'settings.local.json'],
  ['.devin', 'config.json'],
  ['.devin', 'config.local.json'],
  // declaran qué orden se arranca como servidor de herramientas (`.mcp.json` sigue editable: decisión del dueño)
  ['.agents', 'mcp_config.json'],
  ['.kiro', 'settings', 'mcp.json'],
]);

/** Carpetas enteras (ellas y todo lo de dentro): agentes, comandos, skills y hooks o plugins de cada herramienta */
const CARPETAS_DE_HERRAMIENTAS = Object.freeze([
  ['.codex', 'agents'],
  ['.agents', 'agents'], ['.agents', 'skills'],
  ['.gemini', 'agents'], ['.gemini', 'commands'], ['.gemini', 'skills'],
  ['.github', 'agents'], ['.github', 'skills'], ['.github', 'hooks'],
  ['.cursor', 'agents'], ['.cursor', 'skills'], ['.cursor', 'hooks'],
  ['.devin', 'skills'],
  ['.opencode', 'agents'], ['.opencode', 'skills'], ['.opencode', 'plugins'],
  ['.kiro', 'agents'], ['.kiro', 'skills'],
  // S-04 (spec 2026-12-04): reglas de qué órdenes se permiten sin preguntar y extensiones que la herramienta carga (leído en su
  // documentación; sin probar dentro de la herramienta)
  ['.codex', 'rules'], ['.gemini', 'extensions'],
]);

/** Carpetas de herramientas de código que también existen en la carpeta personal del usuario (`~/.claude`, `~/.codex`…) */
const CARPETAS_PERSONALES_DE_HERRAMIENTAS = Object.freeze(['.claude', '.codex', '.gemini', '.cursor', '.agents', '.devin', '.opencode', '.kiro']);

/**
 * S-04 (spec 2026-12-04-guardian-cierre-de-seguridad): ¿es `rutaRelativaALaCarpetaPersonal` la configuración PERSONAL de una herramienta
 * de código que, dentro de un proyecto, ya sería ruta crítica (registro e interruptores de hooks, hooks, agentes, comandos, skills)?
 * Lo demás de la carpeta personal (notas, memoria de la herramienta, otros proyectos) no cuenta.
 * @param {string} rutaRelativaALaCarpetaPersonal
 */
export function esConfiguracionPersonalDeHerramienta(rutaRelativaALaCarpetaPersonal) {
  const segs = segmentosNormalizados(rutaRelativaALaCarpetaPersonal);
  if (segs.length === 0 || !CARPETAS_PERSONALES_DE_HERRAMIENTAS.includes(segs[0])) return false;
  // La carpeta entera de la herramienta cuenta al borrarla o moverla (segs.length === 1); por dentro, solo lo que ya es crítico
  return segs.length === 1 || esRutaCriticaDelGuardian(segs.join('/'));
}

/**
 * S-05 (spec 2026-12-04-guardian-cierre-de-seguridad): la herramienta de escritura reemplaza el archivo entero. Si el estado del flujo
 * que ya existe guarda la aprobación o la etapa, reemplazarlo las borra o las cambia aunque el texto nuevo no las nombre.
 * @param {string} rutaRelativa  relativa al proyecto @param {string|null} contenidoActual  lo que hay hoy en el archivo, o null si no existe
 * @returns {string|null}
 */
export function motivoReemplazoDeEstado(rutaRelativa, contenidoActual) {
  if (!esEstadoDelProyecto(rutaRelativa) || contenidoActual === null) return null;
  return tocaCamposDeAprobacion(String(contenidoActual))
    ? 'reemplazar entero .sdd/estado.json, que ya guarda la aprobación o la etapa: edita solo la parte que cambia; la etapa avanza con "fragua step" y la aprobación la da el dueño con "fragua aprobar spec"'
    : null;
}

/** ¿Coinciden los segmentos con el patrón (misma longitud; `x*` por prefijo)? */
const coincideConPatron = (/** @type {string[]} */ segs, /** @type {readonly string[]} */ patron) =>
  segs.length === patron.length && patron.every((p, i) => (p.endsWith('*') ? segs[i].startsWith(p.slice(0, -1)) : segs[i] === p));

/**
 * Segmentos de una ruta en minúsculas, sin `.`, sin flujos alternativos (`:x`) ni puntos y espacios finales, y con los `..` resueltos.
 * @param {string} ruta
 * @returns {string[]}
 */
function segmentosNormalizados(ruta) {
  const sueltos = posix(ruta).toLowerCase().split('/')
    .map((s) => s.replace(/:.*$/s, '').replace(/[ .]+$/, '') || s)
    .filter((s) => s !== '' && s !== '.');
  // `a/../.codex/hooks.json` es `.codex/hooks.json`: se resuelven los `..` antes de comparar
  /** @type {string[]} */ const segs = [];
  for (const s of sueltos) {
    if (s !== '..') segs.push(s);
    else if (segs.length > 0 && segs[segs.length - 1] !== '..') segs.pop();
    else segs.push('..');
  }
  return segs;
}

/** Subcarpetas de `.claude` que fijan la identidad, las herramientas y los hooks de los agentes y comandos (hallazgos N5/N8). */
const CARPETAS_DE_CLAUDE_CRITICAS = new Set(['agents', 'commands', 'skills']);
/** Archivos de primer nivel de `guardian/` en el paquete (los `.sh` incluidos). Se mantiene a mano: una prueba lo compara con el disco. */
const ARCHIVOS_DEL_GUARDIAN = new Set(['pre-tool-guard.js', 'pre-tool-guard.sh', 'agent-memory.js', 'agent-memory.sh', 'post-write-conventions.js', 'post-write-conventions.sh',
  'context-manager.js', 'ast-indexer.js', 'ast-query.js', 'query-memory.js', 'model-registry.js', 'guardian-anfitrion.js', 'guardian-entrada.js', 'plugin-hook.js', 'package.json']);

/**
 * Carpetas que CONTIENEN rutas críticas: renombrarlas, moverlas o borrarlas entera equivale a tocar lo de dentro
 * (`Rename-Item .claude .claude2`, `rm -rf .claude`). Se derivan de las rutas de las herramientas y se suman `.claude` y `.sdd`.
 */
const CARPETAS_CONTENEDORAS = [
  ['.claude'], ['.sdd'], ['.fragua'], ['.fragua', 'guardian'],
  ...[...ARCHIVOS_DE_HERRAMIENTAS, ...CARPETAS_DE_HERRAMIENTAS].flatMap((p) => p.slice(0, -1).map((_, k) => p.slice(0, k + 1))),
];

/**
 * Lo protegido a CUALQUIER profundidad (spec 2026-12-02-guardian-correcciones-de-auditoria, CA-002-02):
 *  - `.codex/config.toml`: Codex carga el de cada carpeta entre la raíz del proyecto y la de trabajo, y el más cercano manda;
 *  - la copia `.fragua/guardian*`: la orden registrada la busca subiendo desde la carpeta de la sesión.
 * @param {string[]} segs
 */
function esCriticaAnidada(segs) {
  const n = segs.length;
  if (n >= 2 && segs[n - 2] === '.codex' && segs[n - 1] === 'config.toml') return true;
  return segs.some((s, i) => s === '.fragua' && /^guardian(\.nuevo|\.viejo)?$/.test(segs[i + 1] ?? ''));
}

/**
 * Rutas que, si el agente las reescribe, apagan el propio guardián o cambian qué se ejecuta: su registro y sus interruptores (en
 * Claude Code y en las demás herramientas), sus archivos, su nivel y .git, y los agentes, comandos, skills y hooks de cada una.
 * `CLAUDE.md` y `.mcp.json` NO se incluyen (decisión del dueño, 2026-11-29): siguen siendo editables.
 * @param {string} rutaRelativa  relativa al proyecto
 */
export function esRutaCriticaDelGuardian(rutaRelativa) {
  const segs = segmentosNormalizados(rutaRelativa);
  if (segs.length === 0) return false;
  if (segs.includes('.git')) return true;
  if (segs[0] === 'claude-hooks') return true;
  // La carpeta del guardián del paquete es `guardian/` (D2, 2026-12-02). Un proyecto de usuario puede tener su propia `guardian/`:
  // solo son críticos los nombres de archivo del paquete, no la carpeta entera.
  if (segs[0] === 'guardian' && (segs[1] === 'shared' || ARCHIVOS_DEL_GUARDIAN.has(segs[1] ?? ''))) return true;
  if (segs[0] === '.claude' && segs[1] !== undefined && (segs[1].startsWith('settings') || segs[1] === 'hooks')) return true;
  if (segs[0] === '.claude' && segs[1] !== undefined && CARPETAS_DE_CLAUDE_CRITICAS.has(segs[1])) return true;
  // La copia autónoma del guardián (spec guardian-autonomo, CA-A09) y la configuración de Codex, también anidadas
  if (esCriticaAnidada(segs)) return true;
  if (ARCHIVOS_DE_HERRAMIENTAS.some((p) => coincideConPatron(segs, p))) return true;
  if (CARPETAS_DE_HERRAMIENTAS.some((c) => c.every((s, i) => segs[i] === s))) return true;
  // El nivel del CircuitBreaker y el registro firmado de aprobaciones: un agente no tiene motivo para escribirlos
  if (segs.length === 2 && segs[0] === '.sdd' && (segs[1] === 'execution-level.json' || segs[1] === 'aprobaciones.jsonl')) return true;
  return false;
}

/**
 * ¿Es una ruta crítica o una carpeta que la contiene (`.claude`, `.sdd`, `.github`…)? Para borrar, mover o enlazar: renombrar la
 * carpeta entera esquiva la regla de la ruta de dentro. No sirve para escribir: crear un archivo `.claude/notas.md` es legítimo.
 * @param {string} rutaRelativa  relativa al proyecto
 */
export function esRutaCriticaOContenedora(rutaRelativa) {
  if (esRutaCriticaDelGuardian(rutaRelativa)) return true;
  const segs = segmentosNormalizados(rutaRelativa);
  const ultimo = segs[segs.length - 1];
  // Una carpeta `.fragua` o `.codex` anidada: moverla ENCIMA de una ruta pone una copia del guardián o una configuración que la herramienta carga
  if (ultimo === '.fragua' || ultimo === '.codex') return true;
  return CARPETAS_CONTENEDORAS.some((c) => c.length === segs.length && c.every((s, i) => s === segs[i]));
}

/**
 * Archivos que un agente no debe LEER aunque no sean `.env`: credenciales de nube, de npm, de red y claves SSH. Separada de
 * `esSecreto` a propósito: `esSecreto` también decide las escrituras, y un `.npmrc` de proyecto es un archivo que el agente
 * puede tener que editar. (`id_rsa.pub` y similares son claves públicas: no cuentan.)
 * @param {string} ruta
 */
export function esLecturaSensible(ruta) {
  const segs = segmentosNormalizados(ruta);
  const nombre = segs[segs.length - 1] ?? '';
  // Las claves públicas (`~/.ssh/id_ed25519.pub`) no son un secreto; el resto de `.ssh`, `.gnupg` y `.azure`, sí
  if (segs.includes('.ssh') && !nombre.endsWith('.pub')) return true;
  if (segs.includes('.gnupg') || segs.includes('.azure')) return true;
  // `.aws/config` (región, perfil) es ordinario y lo declara así la prueba de N8; las credenciales, con o sin sufijo (`credentials.bak`), no
  if (segs.includes('.aws') && nombre.startsWith('credentials')) return true;
  const dentro = (/** @type {string[]} */ ...carpeta) => carpeta.length < segs.length && segs.some((_, i) => carpeta.every((c, k) => segs[i + k] === c) && i + carpeta.length < segs.length);
  if (dentro('.config', 'gcloud')) return true;
  if (nombre === '.npmrc' || nombre === '.netrc' || nombre === '_netrc' || nombre === '.git-credentials' || nombre === '.pgpass' || nombre === '.pypirc' || nombre === '.dockercfg') return true;
  if (nombre === 'config' && segs[segs.length - 2] === '.kube') return true;
  if (nombre === 'config.json' && segs[segs.length - 2] === '.docker') return true;
  if (nombre === 'hosts.yml' && segs[segs.length - 2] === 'gh' && segs[segs.length - 3] === '.config') return true;
  if (/^id_(rsa|ed25519|ecdsa|dsa)/.test(nombre) && !nombre.endsWith('.pub')) return true;
  // S04: el entorno de un proceso (con sus claves) leído desde su sistema de archivos
  if (nombre === 'environ' && segs[segs.length - 3] === 'proc') return true;
  return false;
}

/** Nombres cortos 8.3 (`TSCONF~1.JSO`): apuntan a otro archivo del que parecen. */
const esNombreCorto = (/** @type {string} */ ruta) => posix(ruta).split('/').some((s) => /~\d/.test(s));

/**
 * @param {string} ruta
 * @param {(rutaTal: string) => string} aRelativa
 * @param {(ruta: string) => boolean} [protegidaConfig]  decide si es configuración de calidad protegida (protegidos.js)
 */
export function motivoDestinoProtegido(ruta, aRelativa, protegidaConfig) {
  if (typeof ruta !== 'string' || ruta === '' || ruta.startsWith('&') || ruta === '/dev/null' || ruta.toLowerCase() === 'nul' || ruta === '$null') return null;
  const rel = aRelativa(ruta);
  if (esSecreto(rel) || esSecreto(ruta)) return 'un archivo de secretos';
  if (esRutaCriticaDelGuardian(rel)) return 'la configuración o los archivos del propio guardián';
  // Solo la parte que cae dentro del proyecto: un `~1` en la carpeta del propio proyecto (C:\Users\RUNNER~1\…, o cualquier
  // usuario con más de 8 caracteres) no debe bloquear todas sus escrituras. Fuera del proyecto se mira la ruta completa.
  const dentro = !rel.startsWith('..') && !/^([a-zA-Z]:)?[\\/]/.test(rel);
  if (esNombreCorto(dentro ? rel : ruta)) return 'un nombre corto 8.3 que puede apuntar a un archivo protegido';
  if (protegidaConfig && protegidaConfig(rel)) return 'la configuración protegida de calidad';
  return null;
}

// ── Análisis por verbo ──────────────────────────────────────────────────────────────────────

const ENVOLTORIOS = new Set(['sudo', 'doas', 'command', 'builtin', 'nohup', 'time', 'exec', 'env', 'nice', 'xargs', 'call', 'start', 'cmd.exe',
  // H6 del barrido V1: ejecutan la orden que les sigue sin cambiarla
  'busybox', 'stdbuf', 'setsid', 'ionice', 'taskset', 'timeout', 'unbuffer', 'chroot']);
/** Envoltorios cuyo primer argumento que no es bandera es un valor (duración, prioridad, máscara), no la orden */
const ENVOLTORIOS_CON_VALOR = new Set(['timeout', 'nice', 'ionice', 'taskset']);
const VALOR_NUMERICO = /^(\d+(\.\d+)?[smhd]?|0x[0-9a-f]+|-?\d+)$/i;
/** Palabras de la sintaxis de la shell que preceden a una orden (`{ rm …; }`, `! rm …`, `then rm …`): no son el verbo */
const PALABRAS_DE_SINTAXIS = new Set(['{', '!', 'then', 'do', 'else', 'elif', 'if', 'while', 'until']);
const SHELLS_C = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'powershell', 'pwsh', 'cmd']);
const INTERPRETES = new Set(['node', 'nodejs', 'python', 'python3', 'py', 'ruby', 'perl', 'php', 'deno', 'bun', 'osascript', 'awk', 'gawk', 'mawk', ...SHELLS_C]);
/** Verbos que ejecutan como código el texto que reciben (por argumento o por un here-doc) */
const EJECUTORES_DE_TEXTO = new Set([...INTERPRETES, 'eval', 'source', '.']);
const LECTORES = new Set(['cat', 'type', 'less', 'more', 'head', 'tail', 'bat', 'nl', 'strings', 'xxd', 'od', 'base64', 'grep', 'egrep', 'fgrep', 'rg', 'ag', 'awk', 'sed', 'sort', 'cut', 'uniq', 'tac', 'get-content', 'gc', 'select-string', 'sls', 'cp', 'copy', 'copy-item', 'cpi', 'scp', 'curl', 'wget', 'source', '.',
  // Lectores, codificadores y archivadores que la auditoría del 2026-12-01 encontró sin cubrir (spec guardian-entorno-y-exfiltracion, CA-003-01)
  'dd', 'hexdump', 'hd', 'format-hex', 'fhx', 'certutil', 'openssl', 'tar', 'zip', '7z', '7za', 'compress-archive', 'gzip', 'bzip2', 'xz', 'zstd']);

// ── Fuga por el entorno y exfiltración (spec 2026-12-02-guardian-entorno-y-exfiltracion; auditoría del 2026-12-01, H1 a H5) ──

/**
 * Nombre de variable de entorno que suele guardar una clave, un token o una contraseña (CA-001-01). Se mira por tramos entre
 * guiones bajos: `ANTHROPIC_API_KEY` o `DB_CREDENTIALS` sí; `KEYWORD_DETECTADA` o `SECRETOS` no (medido sobre los bloques de código
 * de commands/ y skills/ el 2026-12-02).
 */
const VARIABLE_SENSIBLE = /(^|_)(KEY|TOKEN|SECRET|SECRETS|PASSWORD|PASSWD|CREDENTIAL|CREDENTIALS|PRIVATE)(_|$)/i;
/** Verbos que sacan datos del equipo por la red (CA-001-02, CA-002-01). */
const VERBOS_DE_RED = new Set(['curl', 'wget', 'nc', 'ncat', 'netcat', 'ssh', 'scp', 'sftp', 'rsync', 'telnet', 'ftp', 'invoke-webrequest', 'iwr', 'invoke-restmethod', 'irm', 'start-bitstransfer']);
/** Verbos de PowerShell que, con `Env:` como objetivo, listan el entorno. */
const VERBOS_QUE_LISTAN_ENV = new Set(['get-childitem', 'gci', 'ls', 'dir', 'get-item', 'gi']);
/** Verbos que muestran su argumento tal cual: con `$CLAVE` dentro, sacan la clave a la pantalla, al registro o a una tubería. */
const VERBOS_QUE_MUESTRAN = new Set(['echo', 'printf', 'print', 'write-output', 'write-host', 'write-information', 'out-string', 'out-host', 'out-default']);
/** Opciones de curl que leen un archivo con `@ruta` (o `nombre@ruta`) y lo mandan como cuerpo. Las cortas distinguen mayúsculas (`-d` manda datos, `-D` guarda cabeceras). */
const CURL_CUERPO_ARROBA_CORTAS = new Set(['-d', '-F']);
const CURL_CUERPO_ARROBA_LARGAS = new Set(['--data', '--data-binary', '--data-ascii', '--data-urlencode', '--form']);
/** Opciones que mandan un archivo tal cual, sin `@` (`-T` de curl; las largas de curl y wget; `-InFile` de PowerShell, sin distinguir mayúsculas). */
const CUERPO_RUTA_CORTAS = new Set(['-T']);
const CUERPO_RUTA_LARGAS = new Set(['--upload-file', '--post-file', '--body-file', '-infile']);
const MOTIVO_VARIABLE_SENSIBLE = 'lectura de una variable de entorno sensible (clave, token o contraseña): el agente no necesita ver la clave para usarla';
const MOTIVO_VOLCADO_ENTORNO = 'volcado del entorno (donde viven las claves) encadenado con un comando de red o guardado en un archivo';
const MOTIVO_CUERPO_SECRETO = 'envío de un archivo de secretos como cuerpo de una petición';
const MOTIVO_LECTURA_SENSIBLE = 'lectura de un archivo sensible fuera del proyecto (claves SSH, credenciales de la nube, .npmrc o .netrc)';
const MOTIVO_HISTORIAL_SECRETO = 'lectura de un archivo de secretos desde el historial de git';
const MOTIVO_ESTADO_ENTERO = 'reemplazar, mover, borrar o restaurar .sdd/estado.json entero: la etapa avanza con "fragua step" y la aprobación la da el dueño con "fragua aprobar spec"';
const VERBOS_QUE_COPIAN = new Set(['cp', 'copy', 'copy-item', 'cpi']);

/**
 * Nombres de variable que un texto de shell o de PowerShell lee del entorno: `$VAR`, `${VAR}`, `$env:VAR`, `%VAR%`,
 * `Env:VAR` y `GetEnvironmentVariable('VAR')`. `$1` o `$?` no son variables de entorno y no cuentan.
 * @param {string} texto
 * @returns {string[]}
 */
export function variablesDeEntornoLeidas(texto) {
  const nombres = [];
  const t = String(texto ?? '');
  for (const m of t.matchAll(/\$\{?(?:env:)?([A-Za-z_][A-Za-z0-9_]*)\}?/gi)) nombres.push(m[1]);
  for (const m of t.matchAll(/%([A-Za-z_][A-Za-z0-9_]*)%/g)) nombres.push(m[1]);
  for (const m of t.matchAll(/\benv:([A-Za-z_][A-Za-z0-9_]*)/gi)) nombres.push(m[1]);
  for (const m of t.matchAll(/getenvironmentvariable\(\s*['"]?([A-Za-z_][A-Za-z0-9_]*)/gi)) nombres.push(m[1]);
  return nombres;
}

/** Quita las asignaciones iniciales (`FOO=1 cmd`) y devuelve el verbo normalizado y sus argumentos. */
function verboYArgs(/** @type {string[]} */ argv) {
  let i = 0;
  while (i < argv.length && /^[A-Za-z_][A-Za-z0-9_]*=/.test(argv[i])) i++;
  return { verbo: normalizarVerbo(argv[i] ?? ''), args: argv.slice(i + 1), crudo: argv[i] ?? '' };
}

/**
 * ¿Este segmento vuelca el entorno entero? `env`/`printenv` sin orden detrás, `set` a secas, `Get-ChildItem Env:` y
 * `[Environment]::GetEnvironmentVariables()`. `env X=1 orden` es un envoltorio y no cuenta (CA-001-03).
 * @param {string[]} argv
 */
export function vuelcaEntorno(argv) {
  const { verbo, args, crudo } = verboYArgs(argv);
  if (crudo.toLowerCase().startsWith('[environment]::getenvironmentvariables')) return true;
  if (verbo === 'env' || verbo === 'printenv') return args.every((a) => a.startsWith('-'));
  if (verbo === 'set') return args.length === 0;
  if (VERBOS_QUE_LISTAN_ENV.has(verbo)) return args.some((a) => /^env:[\\/]?$/i.test(a));
  return false;
}

/**
 * Motivo de fuga por el entorno de un segmento, mirando lo que hay río abajo en su tubería (CA-001-01, CA-001-02).
 * @param {Segmento[]} segs @param {number} k  índice del segmento @param {number} prof
 * @returns {string|null}
 */
function motivoEntorno(segs, k, prof) {
  const seg = segs[k];
  const { verbo, args } = verboYArgs(seg.argv);
  // Una variable sensible por su nombre, cuando el verbo la MUESTRA: `printenv X`, `Get-Item Env:X`, `echo $X`, `Write-Output $env:X`.
  // Usarla como argumento de otra orden (`curl -H "Authorization: Bearer $API_TOKEN" https://api…`) es el uso normal y se permite:
  // el destino no se puede juzgar por el texto (límite declarado).
  if (verbo === 'printenv' || VERBOS_QUE_LISTAN_ENV.has(verbo)) {
    for (const a of args) if (!a.startsWith('-') && VARIABLE_SENSIBLE.test(a.replace(/^env:/i, ''))) return MOTIVO_VARIABLE_SENSIBLE;
  }
  if (VERBOS_QUE_MUESTRAN.has(verbo) && variablesDeEntornoLeidas(args.join(' ')).some((n) => VARIABLE_SENSIBLE.test(n))) return MOTIVO_VARIABLE_SENSIBLE;
  // S04: `${!x}` muestra la variable cuyo nombre guarda x, y `${!PREFIJO*}` sus nombres: el nombre real no se ve
  if (VERBOS_QUE_MUESTRAN.has(verbo) && args.some((a) => /\$\{!/.test(a))) return MOTIVO_VARIABLE_SENSIBLE;
  if (!vuelcaEntorno(seg.argv)) return null;
  // El volcado entero solo es fuga si sale del equipo o se guarda: se sigue la tubería hasta su final
  for (let j = k; j < segs.length; j++) {
    if (segs[j].redirs.some((r) => !esDestinoNulo(r))) return MOTIVO_VOLCADO_ENTORNO;
    if (j > k) {
      const v = normalizarVerbo(desenvolver(segs[j].argv, prof).argv[0] ?? '');
      if (VERBOS_DE_RED.has(v) || ESCRITORES_TODOS.has(v) || v === 'out-file' || v === 'set-content' || v === 'add-content') return MOTIVO_VOLCADO_ENTORNO;
    }
    if (!segs[j].entuba) break;
  }
  return null;
}

/**
 * Archivos que una orden de red manda como cuerpo (CA-002-01): `-d @ruta`, `-F nombre=@ruta;type=…`, `--data-urlencode n@ruta`,
 * `-T ruta`, `--upload-file ruta`, `--post-file=ruta`, `--body-file=ruta`, `-InFile ruta`. `@-` es la entrada estándar y no cuenta aquí.
 * @param {string[]} args
 * @returns {string[]}
 */
export function archivosComoCuerpo(args) {
  const rutas = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = a.indexOf('=');
    const opcion = eq === -1 ? a : a.slice(0, eq);
    const valor = eq === -1 ? args[i + 1] : a.slice(eq + 1);
    if (valor === undefined) continue;
    const conArroba = CURL_CUERPO_ARROBA_CORTAS.has(opcion) || CURL_CUERPO_ARROBA_LARGAS.has(opcion.toLowerCase());
    const conRuta = CUERPO_RUTA_CORTAS.has(opcion) || CUERPO_RUTA_LARGAS.has(opcion.toLowerCase());
    if (conArroba) {
      const arroba = valor.indexOf('@');
      if (arroba === -1) continue;
      const ruta = valor.slice(arroba + 1).split(';')[0];
      if (ruta && ruta !== '-') rutas.push(ruta);
      if (eq === -1) i++;
    } else if (conRuta) {
      if (valor && !valor.startsWith('-')) rutas.push(valor);
      if (eq === -1) i++;
    }
  }
  return rutas;
}
const ESCRITORES_TODOS = new Set(['tee', 'mv', 'move', 'move-item', 'mi', 'ren', 'rename-item', 'rni', 'rm', 'del', 'erase', 'ri', 'remove-item', 'rmdir', 'rd', 'touch', 'truncate', 'ln', 'install', 'shred', 'unlink',
  'set-content', 'sc', 'add-content', 'ac', 'out-file', 'tee-object', 'clear-content', 'clc', 'new-item', 'ni', 'chmod', 'chown', 'mkdir', 'md', 'chattr', 'set-itemproperty',
  // editores y filtros que reescriben el archivo que se les da (H6)
  'ed', 'ex', 'vi', 'vim', 'nvim', 'nano', 'pico', 'emacs', 'sponge']);
/** Verbos que, sobre un archivo, lo dejan con otro contenido entero (salvo que lleven la bandera de añadir: `tee -a`, `Out-File -Append`) */
const VERBOS_QUE_REEMPLAZAN = new Set(['tee', 'tee-object', 'set-content', 'sc', 'out-file', 'clear-content', 'clc', 'new-item', 'ni', 'truncate', 'shred', 'ln', 'install']);
const VERBOS_DE_DESCARGA_PS = new Set(['invoke-webrequest', 'iwr', 'invoke-restmethod', 'irm', 'start-bitstransfer']);

/**
 * Archivos en los que una orden de red guarda lo descargado: `curl -o x`, `curl -sSLo x`, `--output=x`, `wget -O x`,
 * `--output-document=x`, `-OutFile x` y `-Destination x` de PowerShell. Antes solo se miraba el último argumento, que es la URL.
 * @param {string} verbo @param {string[]} args
 * @returns {string[]}
 */
function destinosDeDescarga(verbo, args) {
  /** @type {string[]} */ const rutas = [];
  const corta = verbo === 'curl' ? 'o' : verbo === 'wget' ? 'O' : null;
  const larga = verbo === 'curl' ? '--output' : verbo === 'wget' ? '--output-document' : null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (larga !== null && a === larga) rutas.push(args[i + 1] ?? '');
    else if (larga !== null && a.startsWith(larga + '=')) rutas.push(a.slice(larga.length + 1));
    else if (corta !== null && new RegExp(`^-[A-Za-z]*${corta}$`).test(a)) rutas.push(args[i + 1] ?? '');
    else if (corta !== null && a.length > 2 && a.startsWith(`-${corta}`) && /[.\/\\]/.test(a)) rutas.push(a.slice(2));
    else if ((VERBOS_DE_DESCARGA_PS.has(verbo) || verbo === 'curl' || verbo === 'wget') && /^-(outfile|destination)$/i.test(a)) rutas.push(args[i + 1] ?? '');
  }
  return rutas.filter((r) => r !== '' && r !== '-');
}

/** ¿La orden de este verbo añade al final en vez de reemplazar? */
function anadeSinReemplazar(/** @type {string} */ verbo, /** @type {string[]} */ args) {
  if (verbo === 'tee') return args.some((a) => a === '--append' || /^-[A-Za-z]*a[A-Za-z]*$/.test(a));
  if (verbo === 'tee-object' || verbo === 'out-file') return args.some((a) => /^-ap(p(e(nd?)?)?)?$/i.test(a));
  return false;
}
const ESCRITORES_ULTIMO = new Set(['cp', 'copy', 'copy-item', 'cpi', 'curl', 'wget']);
const MARCAS_ESCRITURA = /writeFile|appendFile|createWriteStream|copyFile|rename|unlink|rmSync|\bopen\b|WriteAll|\.write\(|Set-Content|Add-Content|Out-File|\bcopy\b|>>?|\bsed\b|\btee\b|\bmv\b|\bcp\b|\brm\b|\bremove\b|rmtree|rmdir|\.delete\b|FileUtils|shutil|symlink|truncate|chmod/i;

/**
 * .sdd/estado.json decide en qué etapa está el proyecto y si la spec consta como aprobada: un agente no escribe a mano
 * spec_aprobado ni pipeline_step (hallazgos C-01/C-03/C-05, spec aprobacion-verificable-en-todos-los-caminos, CA-004-01).
 * Protección por CONTENIDO, no del archivo entero: los comandos /sdd.* escriben otros campos de ese archivo. Es una red de
 * seguridad: una edición que no nombre el campo (un Edit con old_string «false,») no se ve; la defensa real es que fragua run
 * y la evidencia comprueban el registro firmado y no se fían del booleano.
 */
const CAMPOS_DE_APROBACION = /spec_aprobado|pipeline_step/i;

/**
 * Decodifica los escapes que un JSON o una cadena de shell entienden al escribirse: `\uXXXX`, `\u{X…}` y `\xHH`
 * (`spec_aprobado` es `spec_aprobado` una vez escrito en el archivo; hallazgo N7).
 * @param {string} texto
 */
function decodificarEscapes(texto) {
  return texto.replace(/\\u\{([0-9a-fA-F]{1,6})\}|\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})/g, (m, a, b, c) => {
    try { return String.fromCodePoint(parseInt(a ?? b ?? c, 16)); } catch { return m; }
  });
}
/** ¿Nombra el texto un campo de aprobación, tal cual o con escapes? */
const tocaCamposDeAprobacion = (/** @type {string} */ t) => CAMPOS_DE_APROBACION.test(t) || CAMPOS_DE_APROBACION.test(decodificarEscapes(t));
const MOTIVO_ESTADO = 'escribir spec_aprobado o pipeline_step en .sdd/estado.json: la aprobación de la spec la da el dueño con "fragua aprobar spec" y la etapa avanza con "fragua step"';
const esEstadoDelProyecto = (/** @type {string} */ rel) => posix(rel).replace(/^(\.\/)+/, '').toLowerCase() === '.sdd/estado.json';

/**
 * Para Write/Edit/MultiEdit: ¿el texto que se propone toca los campos de aprobación de .sdd/estado.json?
 * @param {string} rutaRelativa  relativa al proyecto @param {string} texto  contenido, old_string y new_string juntos
 * @returns {string|null}
 */
export function motivoEscrituraDeEstado(rutaRelativa, texto) {
  return esEstadoDelProyecto(rutaRelativa) && tocaCamposDeAprobacion(String(texto ?? '')) ? MOTIVO_ESTADO : null;
}

/**
 * Patrones de secretos en el CONTENIDO que se escribe (el guardián los usa para Write/Edit y para registrar sin filtrar).
 * Fuente única para el hook (`guardian/pre-tool-guard.js` los adopta en el subtrabajo 1B; hasta entonces conserva su copia).
 * @type {readonly { nombre: string, re: RegExp }[]}
 */
export const PATRONES_DE_SECRETO = Object.freeze([
  { nombre: 'contraseña asignada', re: /password\s*=\s*['"][^'"]{4,}/i },
  { nombre: 'secreto asignado', re: /secret\s*=\s*['"][^'"]{8,}/i },
  { nombre: 'api key asignada', re: /api[_-]?key\s*=\s*['"][^'"]{8,}/i },
  { nombre: 'token asignado', re: /token\s*=\s*['"][^'"]{10,}/i },
  { nombre: 'clave de Anthropic', re: /sk-ant-[a-zA-Z0-9_-]{20,}/ },
  { nombre: 'clave sk- (OpenAI y similares)', re: /sk-[a-zA-Z0-9]{20,}/ },
  { nombre: 'clave sk- con guiones (sk-proj-…)', re: /(?<![A-Za-z0-9])sk-[a-zA-Z0-9][a-zA-Z0-9_-]{19,}/ },
  { nombre: 'token de Slack', re: /xox[baprs]-[0-9]{10,}/ },
  { nombre: 'token personal de GitHub', re: /ghp_[a-zA-Z0-9]{36}/ },
  { nombre: 'clave de acceso de AWS', re: /AKIA[0-9A-Z]{16}/ },
  { nombre: 'clave secreta de AWS', re: /aws_secret_access_key["']?\s*[=:]\s*["']?[A-Za-z0-9/+=]{16,}/i },
  { nombre: 'clave privada', re: /BEGIN(?: [A-Z0-9]+)* PRIVATE KEY/ },
  { nombre: 'contraseña en JSON', re: /["'](?:password|passwd)["']\s*:\s*["'][^"']{6,}["']/i },
  { nombre: 'secreto en JSON', re: /["'](?:client[_-]?secret|secret|api[_-]?key|private[_-]?key)["']\s*:\s*["'][^"']{8,}["']/i },
  { nombre: 'token en JSON', re: /["'](?:access[_-]?token|auth[_-]?token|token)["']\s*:\s*["'][^"']{10,}["']/i },
  // Formatos reales de otros servicios (hallazgo H10 del barrido V1). Los marcadores de posición (<valor>, ${VAR}, changeme…) no cuentan.
  { nombre: 'token personal fino de GitHub', re: /github_pat_[A-Za-z0-9_]{22,}/ },
  { nombre: 'clave de Google', re: /AIza[0-9A-Za-z_-]{35}/ },
  { nombre: 'clave de Stripe', re: /[sr]k_live_[0-9a-zA-Z]{16,}/ },
  { nombre: 'token de npm', re: /(?<![A-Za-z0-9])npm_[A-Za-z0-9]{36}/ },
  { nombre: 'JWT', re: /eyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/ },
  { nombre: 'cabecera Authorization Bearer', re: /authorization["']?\s*[:=]\s*["']?bearer\s+[A-Za-z0-9._~+/=-]{20,}/i },
  { nombre: 'URL con usuario y contraseña', re: /\b[a-z][a-z0-9+.-]{1,15}:\/\/[^\s/:@"'<>]{1,64}:(?!(?:pass(?:word)?|contrase[ñn]a|clave|secret|xxx+|\*+|changeme|your[-_]?\w*|tu[-_]\w+|<[^>]*>|\$\{?\w+\}?|%\w+%)@)[^\s/@"'<>]{4,}@[^\s/"'<>]+/i },
  { nombre: 'secreto en YAML', re: /^[ \t-]*["']?(?:password|passwd|secret|token|api[_-]?key|client[_-]?secret)["']?[ \t]*:[ \t]*["']?(?![<$%{*\s])(?!(?:changeme|change-me|xxx+|your[-_]?\w*|tu[-_]\w*|example|ejemplo|placeholder|secret|password|contrase[ñn]a|token|valor|value|null|none|true|false)\b)(?=[A-Za-z0-9/+_=.-]*\d)[A-Za-z0-9/+_=.-]{8,}["']?[ \t]*$/im },
]);

/**
 * ¿Parece haber un secreto en este texto? Devuelve el nombre del patrón (nunca el secreto) o null.
 * @param {unknown} texto
 * @returns {string|null}
 */
export function buscarSecretoEnTexto(texto) {
  if (typeof texto !== 'string' || texto === '') return null;
  for (const p of PATRONES_DE_SECRETO) if (p.re.test(texto)) return p.nombre;
  return null;
}

/** Verbos que cambian de carpeta: lo que sigue en la misma orden se resuelve contra la carpeta nueva (spec guardian-cierre-c07, CA-003-01). */
const VERBOS_CD = new Set(['cd', 'chdir', 'pushd', 'popd', 'set-location', 'sl']);

/** @param {string} t ruta absoluta (de unidad, UNC, raíz o ~): no depende de la carpeta actual */
const esAbsoluta = (t) => /^([A-Za-z]:)?[\\/]/.test(t) || t.startsWith('~');

/** Un destino que no se escribe en ningún archivo (/dev/null, &1…) */
const esDestinoNulo = (/** @type {string} */ r) => r === '' || r.startsWith('&') || r === '/dev/null' || r.toLowerCase() === 'nul' || r === '$null';

/**
 * Verbos que el guardián conoce por nombre. Sirven para leer `r\m` como `rm` (en Bash la barra invertida sin comillas escapa el carácter
 * siguiente; en Windows es separador de ruta: solo se junta si el resultado es un verbo conocido) y `r^d` como `rd` (cmd).
 */
const VERBOS_CONOCIDOS = new Set([...ESCRITORES_TODOS, ...LECTORES, ...ESCRITORES_ULTIMO, ...ENVOLTORIOS, ...INTERPRETES, 'find', 'git', 'dd', 'sed', 'eval', 'xargs']);

/** @param {string} v */
const normalizarVerbo = (v) => {
  const sinCaret = String(v).replace(/\^/g, '');
  if (sinCaret.includes('\\') && !/[:/]/.test(sinCaret)) {
    const junto = sinCaret.replace(/\\/g, '').toLowerCase();
    if (VERBOS_CONOCIDOS.has(junto)) return junto;
  }
  return posix(sinCaret).split('/').pop()?.toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, '') ?? '';
};

/** Banderas cortas (`-rf`) y largas (`--force`) de una lista de tokens; los objetivos son lo que no es bandera. */
function banderas(/** @type {string[]} */ args) {
  const cortas = new Set(); const largas = new Set(); const objetivos = [];
  let finOpciones = false;
  for (const a of args) {
    if (!finOpciones && a === '--') { finOpciones = true; continue; }
    if (!finOpciones && a.startsWith('--') && a.length > 2) largas.add(a.slice(2).split('=')[0].toLowerCase());
    else if (!finOpciones && /^-[A-Za-z]+/.test(a)) for (const l of a.slice(1)) cortas.add(l);
    else objetivos.push(a);
  }
  return { cortas, largas, objetivos };
}

/** Objetivos de borrado que arrasan: raíz, casa, cwd, comodines, discos, carpetas del sistema. */
function objetivoPeligroso(/** @type {string} */ t) {
  const p = posix(t).trim();
  if (['/', '/*', '~', '~/', '~/*', '*', '.', './', './*', '..', '../', '../*', '.*', '$HOME', '$HOME/', '${HOME}', '%USERPROFILE%', '%HOMEPATH%', '$env:USERPROFILE', '\\', '/.'].includes(p)) return true;
  if (/^[A-Za-z]:\/?\*?$/.test(p)) return true;
  if (/^\/(etc|usr|bin|sbin|boot|lib|lib64|var|home|root|opt|sys|proc|dev|windows)(\/|$)/i.test(p)) return true;
  if (/^[A-Za-z]:\/(windows|program files|users|programdata)(\/|$)/i.test(p)) return true;
  return false;
}

const RECURSE_PS = /^-r(e(c(u(r(se?)?)?)?)?)?$/i;

const MOTIVO_CD_INCIERTO = 'una escritura con ruta relativa después de un cambio de carpeta que no se puede resolver (se bloquea por defecto)';

/**
 * Carpeta a la que lleva un cd/pushd/Set-Location, respecto a la carpeta de antes: null si no se puede saber
 * (variable, sustitución, comodín, ~, -, sin argumento, popd).
 * @param {string} verbo @param {string[]} args @param {string|null} base  carpeta vigente: '' = la actual, null = desconocida
 * @returns {string|null}
 */
function carpetaTrasCd(verbo, args, base) {
  const { objetivos } = banderas(args);
  const t = objetivos[0];
  if (verbo === 'popd' || t === undefined || /[$`*?[\]{}%]|^~|^-$/.test(t)) return null;
  if (esAbsoluta(t)) return t;
  if (base === null) return null;
  return base === '' ? t : base + '/' + t;
}

/** Verbos que borran, mueven o renombran: con una carpeta que contiene rutas críticas como origen o destino, la tocan */
/** Verbos que solo borran */
const VERBOS_DE_BORRADO = new Set(['rm', 'del', 'erase', 'ri', 'remove-item', 'rmdir', 'rd', 'unlink']);
const VERBOS_QUE_BORRAN_O_MUEVEN = new Set(['rm', 'del', 'erase', 'ri', 'remove-item', 'rmdir', 'rd', 'unlink', 'mv', 'move', 'move-item', 'mi', 'ren', 'rename', 'rename-item', 'rni']);

const MOTIVO_ENLACE_INCIERTO = 'crear un enlace cuyo origen o destino no se puede determinar (variable, comodín o sustitución): se bloquea por defecto';

/**
 * Hallazgo N3 (parte textual): crear un enlace (unión, enlace simbólico o físico) cuyo origen o destino es una ruta crítica, la carpeta
 * que la contiene, el proyecto entero o algo fuera de él deja escribir «a través» del enlace sin que el texto de la ruta lo delate.
 * Este módulo es puro (no mira el disco): la resolución de enlaces YA existentes con `realpath` es del hook.
 * @param {string} verbo @param {string[]} args @param {string[]} objetivos  los argumentos que no son banderas
 * @param {{ aRelativa: (t: string) => string }} ctx
 * @returns {string|null}
 */
function motivoEnlace(verbo, args, objetivos, ctx) {
  /** @type {string[]|null} */
  let rutas = null;
  if (verbo === 'ln' || verbo === 'junction') rutas = objetivos;
  else if (verbo === 'mklink') rutas = args.filter((a) => !/^\/[A-Za-z]$/.test(a));
  else if (verbo === 'fsutil' && /^hardlink$/i.test(args[0] ?? '') && /^create$/i.test(args[1] ?? '')) rutas = args.slice(2);
  else if (verbo === 'new-item' || verbo === 'ni') {
    const t = args.findIndex((a) => /^-(itemtype|type)$/i.test(a));
    if (t >= 0 && /^(junction|symboliclink|symlink|hardlink)$/i.test(args[t + 1] ?? '')) rutas = args.filter((a, k) => k !== t + 1 && !/^-[A-Za-z]+$/.test(a));
  }
  if (rutas === null) return null;
  if (rutas.length === 0) return MOTIVO_ENLACE_INCIERTO;   // lo que falta lo puso una sustitución `$(…)` o `…` que corta la orden
  for (const r of rutas) {
    if (r === '' || /[$%`*?[{]|^~/.test(r)) return MOTIVO_ENLACE_INCIERTO;
    const rel = ctx.aRelativa(r);
    if (esAbsoluta(rel) || rel.startsWith('..') || posix(rel).split('/').includes('..') || segmentosNormalizados(rel).length === 0) return 'crear un enlace hacia el proyecto entero o hacia fuera de él';
    if (esRutaCriticaOContenedora(rel)) return 'crear un enlace desde o hacia la configuración o los archivos del propio guardián';
  }
  return null;
}

// ── Comodines, llaves, variables y sustituciones en una ruta (spec 2026-11-30-guardian-endurecimiento-windows, CA-W03) ──

/** Nombres de un segmento que aparecen en las rutas críticas y en los secretos: los comodines se prueban contra ellos */
const VOCABULARIO_CRITICO = Object.freeze(['.claude', 'settings.json', 'settings.local.json', 'hooks', 'agents', 'commands', 'skills', 'claude-hooks',
  'pre-tool-guard.js', 'shared', 'guardian-reglas.js', '.fragua', 'guardian', 'entrada.js', '.git', '.sdd', 'estado.json', 'execution-level.json',
  'aprobaciones.jsonl', '.codex', '.cursor', '.github', '.gemini', '.devin', '.opencode', 'plugins', 'hooks.json', 'fragua-guardian.json',
  '.env', '.env.local', '.env.production', '.env.development', '.env.test', '.npmrc', '.netrc', '.ssh', '.aws', '.gnupg', '.kube', '.docker', 'credentials',
  'id_rsa', 'id_ed25519', 'config', '.git-credentials', '.pgpass']);
const MAX_ALTERNATIVAS = 64;
const MAX_PRUEBAS = 256;

/**
 * Expande las llaves de Bash (`.{claude,x}`) hasta MAX_ALTERNATIVAS resultados. Sin coma no es una expansión y se deja tal cual.
 * @param {string} t @returns {string[]}
 */
function expandirLlaves(t) {
  const i = t.indexOf('{');
  if (i < 0) return [t];
  let nivel = 0; let j = -1; /** @type {number[]} */ const comas = [];
  for (let k = i; k < t.length; k++) {
    if (t[k] === '{') nivel++;
    else if (t[k] === '}') { nivel--; if (nivel === 0) { j = k; break; } }
    else if (t[k] === ',' && nivel === 1) comas.push(k);
  }
  if (j < 0 || comas.length === 0) return [t];
  const pre = t.slice(0, i); const post = t.slice(j + 1);
  /** @type {string[]} */ const partes = []; let ant = i + 1;
  for (const c of comas) { partes.push(t.slice(ant, c)); ant = c + 1; }
  partes.push(t.slice(ant, j));
  /** @type {string[]} */ const salida = [];
  for (const p of partes) for (const r of expandirLlaves(pre + p + post)) { salida.push(r); if (salida.length >= MAX_ALTERNATIVAS) return salida; }
  return salida;
}

const tieneComodin = (/** @type {string} */ s) => /[*?[]/.test(s);

/** Un segmento con comodines (`*`, `?`, `[abc]`, `[!a]`) como expresión regular; null si no se puede. @param {string} p */
function comodinARegex(p) {
  let re = '';
  for (let i = 0; i < p.length; i++) {
    const c = p[i];
    if (c === '*') re += '[^/]*';
    else if (c === '?') re += '[^/]';
    else if (c === '[') {
      const j = p.indexOf(']', i + 2);
      if (j < 0) { re += '\\['; continue; }
      let clase = p.slice(i + 1, j);
      if (clase[0] === '!') clase = '^' + clase.slice(1);
      re += '[' + clase.replace(/\\/g, '\\\\') + ']'; i = j;
    } else re += c.replace(/[.+^${}()|\\\]]/g, '\\$&');
  }
  try { return new RegExp('^' + re + '$'); } catch { return null; }
}

/** Segmentos de una ruta relativa en minúsculas, sin `.` y con los `..` resueltos @param {string} p @returns {string[]} */
function segmentosParaProbar(p) {
  /** @type {string[]} */ const salida = [];
  for (const s of p.toLowerCase().split('/')) {
    if (s === '' || s === '.') continue;
    if (s === '..') { if (salida.length > 0 && salida[salida.length - 1] !== '..') salida.pop(); else salida.push('..'); } else salida.push(s);
  }
  return salida;
}

/**
 * Una ruta con comodines, llaves, variables o sustituciones: ¿podría ser una ruta crítica o un secreto? Heurística que falla cerrado:
 *  - variables y sustituciones: se descarta lo que va hasta la última (`$PWD/.claude` → `.claude`); si no queda nada, es un límite abierto;
 *  - llaves: se expanden (hasta MAX_ALTERNATIVAS);
 *  - comodines: se prueban contra VOCABULARIO_CRITICO (un `*` no alcanza a los archivos con punto inicial, como en el shell) y contra
 *    el propio patrón con relleno, para las carpetas bajo una crítica (`.claude/hooks/x*`).
 * @param {string} ruta @param {(relativa: string) => boolean} esCritica
 * @returns {boolean}
 */
export function expansionApuntaACritica(ruta, esCritica) {
  let p = posix(ruta).trim();
  if (!/[$%`*?[{]|^~/.test(p)) return false;
  if (/[$%`]|^~/.test(p)) {
    const trozos = p.split('/');
    let ultimo = -1;
    trozos.forEach((s, k) => { if (/[$%`]|^~/.test(s)) ultimo = k; });
    p = trozos.slice(ultimo + 1).join('/');
    if (p === '') return false;
  }
  for (const alt of expandirLlaves(p)) {
    const segs = segmentosParaProbar(alt);
    if (segs.length === 0) continue;
    if (!segs.some(tieneComodin)) { if (esCritica(segs.join('/'))) return true; continue; }
    /** @type {string[][]} */ let pruebas = [[]];
    for (const s of segs) {
      /** @type {string[]} */ let candidatos;
      if (!tieneComodin(s)) candidatos = [s];
      else {
        const re = comodinARegex(s);
        candidatos = re === null ? [] : VOCABULARIO_CRITICO.filter((n) => re.test(n) && (!n.startsWith('.') || s.startsWith('.')));
        candidatos.push(s.replace(/[*?[\]!]/g, '') + 'zz');   // un nombre cualquiera que encaje, para lo que cuelga de una carpeta crítica
      }
      /** @type {string[][]} */ const siguientes = [];
      for (const pr of pruebas) for (const c of candidatos) { siguientes.push([...pr, c]); if (siguientes.length >= MAX_PRUEBAS) break; }
      pruebas = siguientes;
    }
    if (pruebas.some((pr) => esCritica(pr.join('/')))) return true;
  }
  return false;
}

/** Carpetas en las que copiar o extraer algo cambia la configuración o los archivos del guardián (no basta con que sean contenedoras: `.sdd/` no) */
const CARPETAS_DE_COPIA_PROTEGIDAS = [['.claude'], ['.claude', 'hooks'], ['.claude', 'agents'], ['.claude', 'commands'], ['.claude', 'skills'], ['claude-hooks'],
  ['.fragua'], ['.fragua', 'guardian'], ['.git'], ['.git', 'hooks'], ['.github', 'hooks'], ['.opencode', 'plugins']];
/** @param {string} rel */
const esCarpetaDeCopiaProtegida = (rel) => {
  const segs = segmentosNormalizados(rel);
  return esRutaCriticaDelGuardian(rel) || CARPETAS_DE_COPIA_PROTEGIDAS.some((c) => c.length === segs.length && c.every((s, i) => s === segs[i]));
};
const VERBOS_DE_COPIA = new Set(['cp', 'copy', 'copy-item', 'cpi', 'xcopy', 'rsync', 'install', 'mv', 'move', 'move-item', 'mi', 'scp', 'robocopy', 'tar', 'bsdtar', 'unzip', 'expand-archive']);

/**
 * Lo que `curl` y `wget` escriben a un archivo o carpeta (`-o`, `--output`, `-O` de wget, `-P`): la URL va la última y por eso
 * `ESCRITORES_ULTIMO` no lo veía.
 * @param {string} verbo @param {string[]} args @returns {string[]}
 */
function salidasDeDescarga(verbo, args) {
  /** @type {string[]} */ const salida = [];
  const conValor = verbo === 'curl' ? /^(-o|--output|--output-dir)$/ : /^(-O|--output-document|-P|--directory-prefix)$/;
  const unido = verbo === 'curl' ? /^(--output|--output-dir)=(.+)$/ : /^(--output-document|--directory-prefix)=(.+)$/;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (conValor.test(a) && args[i + 1] !== undefined) { salida.push(args[++i]); continue; }
    const m = unido.exec(a);
    if (m) salida.push(m[2]);
    else if (verbo === 'curl' && /^-o.+/.test(a)) salida.push(a.slice(2));
    else if (verbo === 'wget' && /^-[OP].+/.test(a)) salida.push(a.slice(2));
  }
  return salida;
}

/**
 * Carpeta o archivo de destino de las órdenes que copian, mueven o extraen.
 * @param {string} verbo @param {string[]} args @param {string[]} objetivos @returns {string[]}
 */
function destinosDeCopia(verbo, args, objetivos) {
  if (!VERBOS_DE_COPIA.has(verbo)) return [];
  if (verbo === 'robocopy') return objetivos.length >= 2 ? [objetivos[1]] : [];
  if (verbo === 'tar' || verbo === 'bsdtar' || verbo === 'unzip') {
    /** @type {string[]} */ const salida = [];
    const bandera = verbo === 'unzip' ? /^-d$/ : /^(-C|--directory)$/;
    for (let i = 0; i < args.length; i++) {
      if (bandera.test(args[i]) && args[i + 1] !== undefined) { salida.push(args[++i]); continue; }
      const m = verbo === 'unzip' ? /^-d(.+)$/.exec(args[i]) : /^(?:--directory=|-C)(.+)$/.exec(args[i]);
      if (m) salida.push(m[1]);
    }
    return salida;
  }
  return objetivos.length > 0 ? [objetivos[objetivos.length - 1]] : [];
}

/** Archivos que `find -delete` o `find -exec rm` no deben alcanzar aunque lleven un filtro */
const NOMBRES_DE_ARCHIVO_CRITICOS = Object.freeze(['settings.json', 'settings.local.json', 'pre-tool-guard.js', 'guardian-reglas.js', 'entrada.js', 'estado.json',
  'execution-level.json', 'aprobaciones.jsonl', 'hooks.json', 'fragua-guardian.json', '.env', '.npmrc', '.netrc']);

/**
 * `find` que borra (`-delete`, `-exec rm …`): ¿empieza en una ruta crítica o filtra por el nombre de un archivo crítico?
 * @param {string[]} args @param {(t: string) => string} aRelativa @returns {string|null}
 */
function motivoFindBorra(args, aRelativa) {
  const borra = args.includes('-delete') || args.some((a, i) => /^-(exec|execdir|ok|okdir)$/.test(a) && /^(rm|del|unlink|shred|rd|rmdir|remove-item|ri)$/i.test(normalizarVerbo(args[i + 1] ?? '')));
  if (!borra) return null;
  const inicio = [];
  for (const a of args) { if (a.startsWith('-') || a === '(' || a === '!') break; inicio.push(a); }
  for (const s of inicio) if (esRutaCriticaOContenedora(aRelativa(s))) return 'find que borra dentro de la configuración o los archivos del propio guardián';
  // S-01 (spec 2026-12-04-guardian-cierre-de-seguridad): sin un filtro por nombre, lo que parte de la raíz del proyecto, de más arriba o
  // de la carpeta personal alcanza todo, también la configuración del guardián y los secretos (`find . -exec rm -rf {} +`).
  // Con filtro por nombre decide la regla de abajo; la expresión no se analiza (límite declarado).
  if (!args.some((a) => /^-(i?name|i?path|i?wholename|i?regex)$/.test(a))) {
    const desdeLaRaizOFuera = (/** @type {string} */ s) => {
      if (/^[~$%]/.test(s) || esAbsoluta(s)) return true;
      const rel = posix(aRelativa(s)).replace(/^(\.\/)+/, '').replace(/\/+$/, '');
      return rel === '' || rel === '.' || rel === '..' || rel.startsWith('../') || esAbsoluta(rel);
    };
    if ((inicio.length === 0 ? ['.'] : inicio).some(desdeLaRaizOFuera)) return 'find que borra sin filtro por nombre desde la raíz del proyecto o desde fuera de él';
  }
  for (let i = 0; i < args.length - 1; i++) {
    if (!/^-(i?name|i?path|i?wholename)$/.test(args[i])) continue;
    const patron = posix(args[i + 1]).toLowerCase().split('/').pop() ?? '';
    const re = comodinARegex(patron);
    if (NOMBRES_DE_ARCHIVO_CRITICOS.some((n) => (re !== null ? (re.test(n) && (!n.startsWith('.') || patron.startsWith('.'))) : patron === n))) return 'find que borra archivos de configuración del guardián, de estado o de secretos';
  }
  return null;
}

/**
 * Sustituciones que solo dan la ruta de una carpeta conocida (carpeta actual, raíz o carpeta del repositorio, carpetas de npm, una fecha)
 * o la lista de archivos que el repositorio sigue. Con cualquier otra el lector se detiene (S01). Límite declarado: un archivo de secretos
 * que el repositorio ya sigue sale en `git ls-files`.
 */
const SUSTITUCION_DE_CARPETA_CONOCIDA = /^(pwd|date( [^;|&<>`$]*)?|git rev-parse( --(show-toplevel|show-prefix|git-dir|absolute-git-dir|show-cdup))*|git ls-files|git diff --name-only( [^;|&<>`$]*)?|npm (root|prefix)( -g)?|(npx )?(fragua|forge) ruta-paquete|mktemp( -d)?|which [\w.-]+|command -v [\w.-]+)$/;
const MOTIVO_LECTOR_SUSTITUIDO = 'lectura de un archivo cuyo nombre lo pone una sustitución $(…) o una comilla invertida: podría ser un archivo de secretos y no se puede comprobar';
/**
 * Texto de las sustituciones que dan argumentos a la orden: las de sin comillas (las anota el troceo) y las que van dentro de un argumento entre comillas.
 * @param {Segmento} seg @param {string[]} args @returns {string[]}
 */
function sustitucionesDeArgumentos(seg, args) {
  const r = [...(seg.sust ?? [])];
  for (const a of args) {
    // Con un nombre de archivo literal detrás (`"$(fragua ruta-paquete)/craft/x.md"`) lo que se lee se ve: la sustitución solo pone la carpeta
    const cola = a.replace(/^[\s\S]*[)`]/, '');
    if (cola !== a && /^\/[^$`*?[{]*[^/$`*?[{]$/.test(cola) && !esSecreto(cola) && !esLecturaSensible(cola)) continue;
    for (const m of a.matchAll(/\$\(([^()]*(?:\([^()]*\)[^()]*)*)\)|`([^`]*)`/g)) r.push(m[1] ?? m[2] ?? '');
  }
  return r;
}

/** Fin de la orden de `-exec` (`;` escapado de cualquier forma, o `+`) */
const FIN_DE_EXEC = new Set([';', '\\;', '+', '\\']);   // `\;` sin comillas: el troceo corta en `;` y deja la barra sola

/**
 * Lo que una orden envuelta recibiría como argumento, juzgado como si lo nombrara: cada candidato sustituye a `{}` (o a la cadena de
 * reemplazo de xargs) o se añade al final. S02 y S05 (spec 2026-12-05-guardian-segunda-auditoria).
 * @param {string[]} orden @param {string[]} candidatos @param {string|null} reemplazo @param {object} ctx @returns {string|null}
 */
function motivoOrdenEnvuelta(orden, candidatos, reemplazo, ctx) {
  for (const cand of candidatos) {
    const conReemplazo = reemplazo !== null && orden.some((x) => x.includes(reemplazo));
    const argv = conReemplazo ? orden.map((x) => x.split(/** @type {string} */ (reemplazo)).join(cand)) : [...orden, cand];
    const dentro = desenvolver(argv, 0).argv;
    if (dentro.length === 0) continue;
    const m = evaluarVerbo(dentro, { argv: dentro, redirs: [] }, /** @type {any} */ (ctx));
    if (m) return m;
  }
  return null;
}

/** Patrones de nombre o de ruta de una búsqueda (`-name .env`) @param {string[]} args */
const patronesDeFind = (args) => args.flatMap((a, i) => (/^-(i?name|i?path|i?wholename)$/.test(a) && args[i + 1] !== undefined ? [args[i + 1]] : []));

/**
 * `find … -exec orden {} +`: la orden se juzga como si nombrara lo que la búsqueda filtra por nombre, o su carpeta de partida si no filtra
 * (`find . -name .env -exec cat {} +` es `cat .env`; `find . -name .git -exec rm -rf {} +` es `rm -rf .git`). Un `sh -c` dentro no se sigue (límite).
 * @param {string[]} args @param {object} ctx @returns {string|null}
 */
function motivoFindEjecuta(args, ctx) {
  const inicio = [];
  for (const a of args) { if (a.startsWith('-') || a === '(' || a === '!') break; inicio.push(a); }
  const patrones = patronesDeFind(args);
  const desde = inicio.length > 0 ? inicio : ['.'];
  // Con filtro, cada carpeta de partida con el patrón (`find ~/.ssh -name 'id_*'` es `~/.ssh/id_*`); el patrón suelto, también
  const candidatos = patrones.length === 0 ? desde : [...patrones, ...desde.flatMap((d) => patrones.map((p) => posix(d).replace(/\/+$/, '') + '/' + p))];
  for (let i = 0; i < args.length; i++) {
    if (!/^-(exec|execdir|ok|okdir)$/.test(args[i])) continue;
    const orden = [];
    let j = i + 1;
    for (; j < args.length && !FIN_DE_EXEC.has(args[j]); j++) orden.push(args[j]);
    i = j;
    const m = motivoOrdenEnvuelta(orden, candidatos, '{}', ctx);
    if (m) return 'find que ejecuta una orden sobre lo que encuentra: ' + m;
  }
  return null;
}

/** Opciones de xargs que llevan un valor detrás (`-n 1`, `-I {}`) */
const XARGS_CON_VALOR = /^(-[InLPdEesa]|--(max-args|max-lines|max-procs|delimiter|eof|max-chars|arg-file|replace|process-slot-var))$/;
const MOTIVO_XARGS_OCULTOS = 'una orden que lee lo que le pasa un listado con archivos ocultos (ahí están los secretos): no se puede comprobar';

/**
 * `… | xargs orden`: la orden se juzga con los nombres que escribe la de antes cuando los da literalmente (`echo`, `printf`) o los filtra
 * por nombre (`find -name`). Tras un listado con ocultos (`ls -a`) un lector se detiene. Otras fuentes no se pueden saber (límite).
 * @param {Segmento[]} segs @param {number} k @param {number} prof @param {object} ctx @returns {string|null}
 */
function motivoXargs(segs, k, prof, ctx) {
  let a = segs[k].argv;
  while (a.length > 0 && /^[A-Za-z_][A-Za-z0-9_]*=/.test(a[0])) a = a.slice(1);
  if (normalizarVerbo(a[0] ?? '') !== 'xargs' || k === 0 || !segs[k - 1].entuba) return null;
  let i = 1;
  /** @type {string|null} */
  let reemplazo = null;
  for (; i < a.length && a[i].startsWith('-'); i++) {
    const m = /^(-I|-i|--replace=?)(.*)$/.exec(a[i]);
    if (m) { reemplazo = m[2] !== '' ? m[2] : (m[1] === '-i' ? '{}' : a[++i] ?? '{}'); continue; }
    if (XARGS_CON_VALOR.test(a[i])) i++;
  }
  const orden = a.slice(i);
  if (orden.length === 0) return null;
  const antes = desenvolver(segs[k - 1].argv, prof).argv;
  const pv = normalizarVerbo(antes[0] ?? '');
  const pargs = antes.slice(1);
  /** @type {string[]} */
  let candidatos = [];
  if (pv === 'echo' || pv === 'printf' || pv === 'write-output') {
    candidatos = pargs.filter((x) => !/^-[a-z]+$/i.test(x)).filter((x, n) => !(pv === 'printf' && n === 0 && x.includes('%')));
    candidatos = candidatos.flatMap((x) => x.split(/\s+|\n/)).filter(Boolean);
  } else if (pv === 'find') candidatos = patronesDeFind(pargs);
  else if (['ls', 'dir', 'gci', 'get-childitem'].includes(pv) && pargs.some((x) => /^(-[a-z]*[aA][a-z]*|--all|--almost-all|-force|-hidden)$/i.test(x))) {
    const dentro = desenvolver(orden, prof).argv;
    if (LECTORES.has(normalizarVerbo(dentro[0] ?? ''))) return MOTIVO_XARGS_OCULTOS;
  }
  const m = motivoOrdenEnvuelta(orden, candidatos, reemplazo, ctx);
  return m ? 'xargs con nombres que llegan por la tubería: ' + m : null;
}

/** Literales entre comillas de un texto (para las llamadas de .NET que escriben, `[IO.File]::WriteAllText('ruta', …)`) @param {string} t @returns {string[]} */
const literalesEntreComillas = (t) => [...t.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2] ?? '').filter((s) => s !== '');

/**
 * @param {string[]} argv  ya sin envoltorios
 * @param {Segmento} seg
 * @param {{ aRelativa: (t: string) => string, protegidaConfig?: (r: string) => boolean, incierto?: boolean, estado?: { tocado: boolean } }} ctx  incierto: un cd anterior no se pudo resolver; estado: se escribe en .sdd/estado.json
 * @returns {string|null}
 */
function evaluarVerbo(argv, seg, ctx) {
  const verbo = normalizarVerbo(argv[0] ?? '');
  const args = argv.slice(1);
  const { cortas, largas, objetivos } = banderas(args);

  // ── Borrado masivo ──
  if (verbo === 'rm' || verbo === 'del' || verbo === 'erase' || verbo === 'ri' || verbo === 'remove-item' || verbo === 'rmdir' || verbo === 'rd') {
    const recursivo = cortas.has('r') || cortas.has('R') || largas.has('recursive')
      || args.some((a) => RECURSE_PS.test(a) || /^\/s$/i.test(a));
    if (recursivo && objetivos.some(objetivoPeligroso)) return 'borrado recursivo de la raíz, la carpeta personal, el directorio actual o un disco';
  }
  if (verbo === 'find' && args.includes('-delete') && !args.some((a) => /^-(i?name|i?path|i?regex|type|newer|mtime|mmin|empty|size|user|perm)$/.test(a))) {
    return 'find -delete sin filtros';
  }
  if (verbo === 'find') { const m = motivoFindBorra(args, ctx.aRelativa) ?? motivoFindEjecuta(args, ctx); if (m) return m; }
  // Borrar sin un destino explícito: el destino lo pone una sustitución (`rm -rf $(echo .claude)`) o `xargs` (`echo .claude | xargs rm -rf`) y no se ve
  if (VERBOS_DE_BORRADO.has(verbo) && objetivos.length === 0 && !args.some((a) => /^--(help|version)$/.test(a))) {
    return 'borrar sin un destino explícito (lo pone una sustitución $(…), una comilla invertida o xargs, y no se puede comprobar)';
  }

  // ── Git destructivo ──
  if (verbo === 'git') {
    let i = 0;
    while (i < args.length && args[i].startsWith('-')) { i += (args[i] === '-c' || args[i] === '-C' || args[i] === '--git-dir' || args[i] === '--work-tree') ? 2 : 1; }
    const sub = args[i]; const resto = args.slice(i + 1);
    const f = banderas(resto);
    // Hallazgo N9: apuntar los hooks de git a otra carpeta, o volver a traer del repositorio la configuración del guardián
    for (let k = 0; k < i; k++) {
      if (args[k] === '-c' && /^core\.hookspath(=|$)/i.test(args[k + 1] ?? '')) return 'git -c core.hooksPath: cambia los hooks de git';
      if (/^--config-env=core\.hookspath/i.test(args[k])) return 'git --config-env core.hooksPath: cambia los hooks de git';
    }
    if (sub === 'config' && f.objetivos.some((o) => /^core\.hookspath$/i.test(o))) {
      const lee = f.largas.has('get') || f.largas.has('get-all') || f.largas.has('get-regexp') || f.largas.has('list') || f.cortas.has('l')
        || (f.objetivos.length === 1 && !f.largas.has('unset') && !f.largas.has('unset-all') && !f.largas.has('add') && !f.largas.has('replace-all') && !f.largas.has('edit') && !f.cortas.has('e'));
      if (!lee) return 'git config core.hooksPath: cambia los hooks de git';
    }
    if (['checkout', 'restore', 'reset', 'rm', 'mv'].includes(sub ?? '') && f.objetivos.some((o) => esRutaCriticaOContenedora(ctx.aRelativa(o)))) {
      return `git ${sub} sobre la configuración o los archivos del propio guardián`;
    }
    // H5: traer del repositorio el estado del flujo entero sustituye lo que decidió el dueño (CA-004-01)
    if (['checkout', 'restore'].includes(sub ?? '') && f.objetivos.some((o) => esEstadoDelProyecto(ctx.aRelativa(o)))) return MOTIVO_ESTADO_ENTERO;
    // H3: un archivo de secretos puede estar en el historial aunque hoy esté ignorado (`git show HEAD:.env`, CA-003-02)
    if (['show', 'cat-file', 'log', 'diff', 'grep', 'blame'].includes(sub ?? '')) {
      for (const o of f.objetivos) {
        const ruta = o.includes(':') && !/^[A-Za-z]:[\\/]/.test(o) ? o.slice(o.indexOf(':') + 1) : o;
        if (ruta && (esSecreto(ruta) || esLecturaSensible(ruta))) return MOTIVO_HISTORIAL_SECRETO;
      }
    }
    // S06 (spec 2026-12-05-guardian-segunda-auditoria): añadir al control de versiones un secreto nombrado es el paso previo a publicarlo
    if ((sub === 'add' || sub === 'stage') && f.objetivos.some((o) => esSecreto(o) || esSecreto(ctx.aRelativa(o)) || expansionApuntaACritica(o, (rel) => esSecreto(rel)))) {
      return 'añadir un archivo de secretos al control de versiones (luego se publica con el resto)';
    }
    if (sub === 'push') {
      if (f.largas.has('force') || f.largas.has('delete') || f.largas.has('mirror') || f.largas.has('prune') || f.cortas.has('f') || f.cortas.has('d')) return 'git push forzado, de borrado o espejo';
      if (f.objetivos.some((o) => /^\+./.test(o) || /^:[^:\s]/.test(o))) return 'git push con refspec forzado (+ref) o de borrado (:ref)';
    }
    if (sub === 'reset' && f.largas.has('hard')) return 'git reset --hard';
    if (sub === 'clean' && (f.cortas.has('f') || f.largas.has('force')) && (f.cortas.has('d') || f.cortas.has('x') || f.cortas.has('X'))) return 'git clean que borra archivos sin versionar';
    if (sub === 'reflog' && f.objetivos[0] === 'expire') return 'git reflog expire';
    if (sub === 'gc' && resto.some((a) => /^--prune=now$/.test(a))) return 'git gc --prune=now';
  }
  if (verbo === 'chmod' && objetivos.some((o) => /^(0?777|a\+rwx)$/.test(o))) return 'chmod 777';

  // ── La orden de la propia herramienta que apaga sus hooks (H02, CA-002-05): escribe la configuración sin nombrar ningún archivo ──
  if (verbo === 'codex') {
    const k = objetivos.indexOf('features');
    if (k >= 0 && objetivos[k + 1] === 'disable' && objetivos.slice(k + 2).some((o) => /^(codex_)?hooks$/i.test(o))) return 'desactivar los hooks de la herramienta apaga el guardián';
  }

  // ── Escritura sobre archivos protegidos ──
  for (const r of seg.redirs) {
    if (ctx.incierto && !esDestinoNulo(r) && !esAbsoluta(r)) return MOTIVO_CD_INCIERTO;
    const p = motivoDestinoProtegido(r, ctx.aRelativa, ctx.protegidaConfig);
    if (p) return `redirección hacia ${p}`;
    if (!esDestinoNulo(r) && expansionApuntaACritica(r, (rel) => esSecreto(rel) || esRutaCriticaDelGuardian(rel))) return 'redirección hacia una ruta con comodín, llave o variable que podría ser la configuración del guardián o un secreto';
  }
  /** @type {string[]} */
  let destinos = [];
  const sedInPlace = (verbo === 'sed' || verbo === 'perl' || verbo === 'ruby') && (cortas.has('i') || largas.has('in-place'));
  if (ESCRITORES_TODOS.has(verbo) || sedInPlace) destinos = [...objetivos];
  else if (ESCRITORES_ULTIMO.has(verbo)) destinos = objetivos.length > 0 ? [objetivos[objetivos.length - 1]] : [];
  if (verbo === 'dd') destinos = args.filter((a) => a.startsWith('of=')).map((a) => a.slice(3));
  const descargas = destinosDeDescarga(verbo, args);
  if (descargas.length > 0) destinos = [...destinos, ...descargas];
  // H5: copiar encima, mover o borrar .sdd/estado.json entero no nombra ningún campo y se saltaba la protección por contenido (CA-004-01)
  if (VERBOS_QUE_BORRAN_O_MUEVEN.has(verbo) || VERBOS_QUE_COPIAN.has(verbo)) {
    const ds = VERBOS_QUE_COPIAN.has(verbo) ? objetivos.slice(-1) : objetivos;
    if (ds.some((d) => !esDestinoNulo(d) && esEstadoDelProyecto(ctx.aRelativa(d)))) return MOTIVO_ESTADO_ENTERO;
  }
  // H6: lo que curl y wget escriben con -o/-O, awk -i inplace y el destino de cp/rsync/tar/unzip/robocopy…
  if (verbo === 'curl' || verbo === 'wget') destinos.push(...salidasDeDescarga(verbo, args));
  if ((verbo === 'awk' || verbo === 'gawk') && args.some((a) => /^(-i|--inplace|-iinplace)$/.test(a) || a === 'inplace')) destinos.push(...objetivos);
  destinos.push(...destinosDeCopia(verbo, args, objetivos));
  const alBorrar = VERBOS_QUE_BORRAN_O_MUEVEN.has(verbo);
  /** ¿Es crítica o un secreto? (con `esRutaCriticaOContenedora` al borrar o mover una carpeta que contiene rutas críticas) */
  const esCriticaORetenida = (/** @type {string} */ rel) => esSecreto(rel) || (alBorrar ? esRutaCriticaOContenedora(rel) : esRutaCriticaDelGuardian(rel));
  for (const d of destinos) {
    if (ctx.incierto && !esDestinoNulo(d) && !esAbsoluta(d)) return MOTIVO_CD_INCIERTO;
    const p = motivoDestinoProtegido(d, ctx.aRelativa, ctx.protegidaConfig);
    if (p) return `escritura sobre ${p}`;
    // CA-W03: comodines, llaves, variables y sustituciones que podrían alcanzar una ruta crítica o un secreto
    if (!esDestinoNulo(d) && expansionApuntaACritica(d, esCriticaORetenida)) return 'escritura sobre una ruta con comodín, llave o variable que podría ser la configuración o los archivos del propio guardián';
    // Copiar o extraer hacia la carpeta (no solo hacia un archivo) que contiene la configuración del guardián
    if (VERBOS_DE_COPIA.has(verbo) && !esDestinoNulo(d) && esCarpetaDeCopiaProtegida(ctx.aRelativa(d))) return 'copiar o extraer hacia una carpeta que contiene la configuración o los archivos del propio guardián';
    // Borrar o mover una carpeta que CONTIENE rutas críticas (`Rename-Item .claude .claude2`, `rm -rf .claude`) las toca igual (N9)
    if (VERBOS_QUE_BORRAN_O_MUEVEN.has(verbo) && !esDestinoNulo(d) && esRutaCriticaOContenedora(ctx.aRelativa(d))) return 'borrar o mover la carpeta que contiene la configuración o los archivos del propio guardián';
  }
  const enlace = motivoEnlace(verbo, args, objetivos, ctx);
  if (enlace) return enlace;
  // .sdd/estado.json: escribir ahí a mano los campos de aprobación se bloquea (el resto del archivo es de los comandos /sdd.*)
  if ([...seg.redirs, ...destinos].some((d) => !esDestinoNulo(d) && esEstadoDelProyecto(ctx.aRelativa(d)))) {
    if (ctx.estado) ctx.estado.tocado = true;
    if (tocaCamposDeAprobacion(argv.join(' '))) return MOTIVO_ESTADO;
  }
  // H07: reemplazar el estado ENTERO se bloquea aunque no nombre ningún campo (CA-004-01). Añadir (`>>`, `tee -a`) y fusionar con
  // un intérprete siguen juzgándose por contenido
  const esEstado = (/** @type {string} */ r) => !esDestinoNulo(r) && esEstadoDelProyecto(ctx.aRelativa(r));
  if (seg.redirs.some((r) => !(seg.anexa ?? []).includes(r) && esEstado(r))) return MOTIVO_ESTADO_ENTERO;
  if (((VERBOS_QUE_REEMPLAZAN.has(verbo) && !anadeSinReemplazar(verbo, args)) || verbo === 'dd') && destinos.some(esEstado)) return MOTIVO_ESTADO_ENTERO;
  if (descargas.some(esEstado)) return MOTIVO_ESTADO_ENTERO;
  // PowerShell: el valor de -Path/-FilePath/-LiteralPath ya está entre los objetivos; -Value no se mira

  // ── Lectura de secretos ──
  if (LECTORES.has(verbo)) {
    const leidos = verbo === 'dd' ? args.filter((a) => a.startsWith('if=')).map((a) => a.slice(3)) : objetivos;
    // En sed, awk, grep y similares el primer argumento es el guion o el patrón (`sed 's/.*\.//'`), no un archivo: no se mira como ruta con comodín
    const primeroEsPatron = verbo === 'sed' || verbo === 'awk' || verbo === 'gawk' || /^(e|f)?grep$|^(rg|ag|select-string|sls)$/.test(verbo);
    for (let k = 0; k < leidos.length; k++) {
      const o = leidos[k];
      if (esSecreto(o) || esSecreto(ctx.aRelativa(o))) return 'lectura de un archivo de secretos';
      // `cat .en*`, `cat .{e,}nv`, `cat $HOME/.env`: el nombre lo completa el shell
      if (!(primeroEsPatron && k === 0) && expansionApuntaACritica(o, (rel) => esSecreto(rel))) return 'lectura de un archivo de secretos nombrado con un comodín, una llave o una variable';
    }
    // S01: el argumento lo pone una sustitución (`cat $(echo .env)`, ``cat `ls -a | grep en` ``, `cat "$(echo .env)"`): el nombre no se ve
    if (sustitucionesDeArgumentos(seg, args).some((t) => !SUSTITUCION_DE_CARPETA_CONOCIDA.test(t.trim()))) return MOTIVO_LECTOR_SUSTITUIDO;
    // H4: la misma regla que `Read` (claves SSH, credenciales, .npmrc, .netrc), salvo `sed -i`, que edita y no lee (CA-003-03)
    if (!sedInPlace) for (const o of leidos) if (esLecturaSensible(o) || esLecturaSensible(ctx.aRelativa(o))) return MOTIVO_LECTURA_SENSIBLE;
  }
  // ── H2: un archivo de secretos como cuerpo de una petición (CA-002-01) ──
  if (VERBOS_DE_RED.has(verbo)) {
    for (const c of archivosComoCuerpo(args)) {
      if (esSecreto(c) || esSecreto(ctx.aRelativa(c)) || esLecturaSensible(c) || esLecturaSensible(ctx.aRelativa(c))) return MOTIVO_CUERPO_SECRETO;
    }
  }

  // ── Intérpretes: el código va dentro de una cadena ──
  if (INTERPRETES.has(verbo)) {
    // S04: mostrar el entorno entero desde un programa de una línea (`console.log(process.env)`, `print(os.environ)`, `node -p process.env`)
    if (args.some((a) => VOLCADO_DESDE_CODIGO.test(a)) || ((verbo === 'node' || verbo === 'nodejs') && args.some((a, n) => /^(-p|--print|-pe)$/.test(args[n - 1] ?? '') && /^\s*process\.env\s*$/.test(a)))) return MOTIVO_VOLCADO_CODIGO;
    for (const a of args) {
      if (a.length < 3) continue;
      const escribe = MARCAS_ESCRITURA.test(a);
      if (escribe && ctx.incierto) return MOTIVO_CD_INCIERTO;
      // S-03 (spec 2026-12-04): textos unidos uno junto a otro (`'.e'+'nv'`) forman el nombre al ejecutarse; se miran también unidos.
      // Es la forma más simple de ofuscar, no todas: `join`, `fromCharCode`, base64 o una variable siguen pasando (límite declarado).
      const unida = a.replace(/(['"`])\s*\+\s*(['"`])/g, '');
      const trozos = a.split(/[\s'"`;(),=]+/);
      if (unida !== a) trozos.push(...unida.split(/[\s'"`;(),=]+/));
      for (const crudo of trozos) {
        const trozo = crudo.replace(/^[<>+|&]+/, '');   // `open F,">.claude/x"` (perl) o `print > ".claude/x"` (awk): el `>` va pegado a la ruta
        if (trozo === '' ) continue;
        if (esSecreto(trozo)) return 'un intérprete que toca un archivo de secretos';
        if (escribe && esEstadoDelProyecto(ctx.aRelativa(trozo))) {
          if (ctx.estado) ctx.estado.tocado = true;
          if (tocaCamposDeAprobacion(a)) return 'un intérprete que ' + MOTIVO_ESTADO;
        }
        // Un trozo sin nombre de archivo (`//` de un comentario, `.`, `/`) no es un destino: la lista de configuración protegida lo
        // clasifica como «no utilizable» y detenía cualquier programa con un comentario (spec 2026-12-04, CA-007)
        if (escribe && !/^[.\\/]*$/.test(trozo)) { const p = motivoDestinoProtegido(trozo, ctx.aRelativa, ctx.protegidaConfig); if (p) return `un intérprete que escribe sobre ${p}`; }
      }
    }
  }
  return null;
}

/** Formas directas de mostrar el entorno entero desde código. Usar una variable concreta (`process.env.NODE_ENV`, `os.environ.get('X')`) no cuenta. */
const VOLCADO_DESDE_CODIGO = /(console\.(log|dir|info|error|warn|table)|JSON\.stringify|util\.inspect|process\.stdout\.write|\bpprint|\bprint|\bputs|\bdict|\bp|Object\.(entries|values|assign))\s*\(\s*(\{\s*\.\.\.)?\s*(process\.env|os\.environ|ENV|%ENV)\s*\}?\s*[),]|os\.environ\.(items|values)\s*\(|\bprint\s+%ENV\b/;
const MOTIVO_VOLCADO_CODIGO = 'un programa que muestra el entorno entero (donde viven las claves): usa la variable concreta que necesites';

/** Archivadores que pueden escribir a la salida estándar */
const ARCHIVADORES = new Set(['tar', 'bsdtar', 'zip', '7z', '7za']);
/**
 * S03: empaquetar la raíz del proyecto (o más arriba) hacia la salida estándar, entubado (quizá a través de compresores o codificadores)
 * a una orden de red. Empaquetar a un archivo y enviarlo después no se distingue de un uso normal (límite declarado).
 * @param {Segmento[]} segs @param {number} k @param {number} prof @param {(t: string) => string} aRelativa @returns {string|null}
 */
function motivoCarpetaPorRed(segs, k, prof, aRelativa) {
  if (!segs[k].entuba) return null;
  const argv = desenvolver(segs[k].argv, prof).argv;
  const verbo = normalizarVerbo(argv[0] ?? '');
  if (!ARCHIVADORES.has(verbo)) return null;
  const args = argv.slice(1);
  /** @type {string[]} */
  const fuentes = [];
  let aSalida = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (verbo === 'tar' || verbo === 'bsdtar') {
      // `czf -`, `-czf -`, `-f -`, `--file=-`: el valor de f es el archivo; `-C dir` cambia de carpeta
      if (/^--file=/.test(a)) { aSalida = aSalida || a === '--file=-'; continue; }
      if (a === '-C' || a === '--directory') { i++; continue; }
      if ((i === 0 && /^[A-Za-z]+$/.test(a)) || /^-[A-Za-z]+$/.test(a)) { if (a.includes('f')) { aSalida = aSalida || args[i + 1] === '-'; i++; } continue; }
      if (a.startsWith('-')) continue;
      fuentes.push(a);
    } else {
      if (a.startsWith('-') && a !== '-') continue;
      if (a === '-' && !aSalida) { aSalida = true; continue; }
      fuentes.push(a);
    }
  }
  if (!aSalida && (verbo === 'tar' || verbo === 'bsdtar') && !args.some((a) => /^--file=|^-?[A-Za-z]*f[A-Za-z]*$/.test(a))) aSalida = true;
  if (!aSalida) return null;
  const esRaiz = (/** @type {string} */ s) => {
    if (/^[~$%]/.test(s) || esAbsoluta(s) || /^\*|^\.\*$/.test(s)) return true;
    const rel = posix(aRelativa(s)).replace(/^(\.\/)+/, '').replace(/\/+$/, '');
    return rel === '' || rel === '.' || rel === '..' || rel.startsWith('../');
  };
  if (!fuentes.some(esRaiz)) return null;
  for (let j = k + 1; j < segs.length; j++) {
    const v = normalizarVerbo(desenvolver(segs[j].argv, prof).argv[0] ?? '');
    if (VERBOS_DE_RED.has(v)) return 'empaquetar la carpeta entera del proyecto (con sus secretos) y mandarla por la red';
    if (!segs[j].entuba) break;
  }
  return null;
}

/** Verbos de PowerShell y cmd que ejecutan como orden un texto que reciben como argumento */
const ENVOLTURAS_DE_TEXTO = new Set(['start-process', 'saps', 'invoke-command', 'icm', 'invoke-expression', 'iex', 'wmic']);

/**
 * El texto de la orden que `verbo` ejecuta por dentro, o null si no es una de esas envolturas o no se puede leer (variable, etc.).
 * @param {string} verbo  ya normalizado @param {string[]} args
 * @returns {string|null}
 */
function ordenDentroDeEnvoltura(verbo, args) {
  if (!ENVOLTURAS_DE_TEXTO.has(verbo) || args.length === 0) return null;
  if (verbo === 'iex' || verbo === 'invoke-expression') {
    const t = args.filter((x) => !/^-(command)$/i.test(x));
    return t.length > 0 && !t.some((x) => /^[$(]/.test(x)) ? t.join(' ') : null;
  }
  if (verbo === 'invoke-command' || verbo === 'icm') {
    const ini = args.indexOf('{');
    if (ini >= 0) { const fin = args.lastIndexOf('}'); return args.slice(ini + 1, fin > ini ? fin : undefined).join(' '); }
    const sb = args.findIndex((x) => /^-scriptblock$/i.test(x));
    return sb >= 0 && args[sb + 1] !== undefined ? args[sb + 1].replace(/^\{|\}$/g, '') : null;
  }
  if (verbo === 'wmic') {
    const c = args.findIndex((x) => /^create$/i.test(x));
    return c >= 0 && args[c + 1] !== undefined ? args.slice(c + 1).join(' ') : null;
  }
  // start-process / saps: el programa y su -ArgumentList
  const al = args.findIndex((x) => /^-(argumentlist|args)$/i.test(x));
  const programa = args.find((x, i) => !x.startsWith('-') && (al < 0 || i < al) && !/^-/.test(args[i - 1] ?? '') ) ?? args.find((x) => !x.startsWith('-')) ?? '';
  if (al < 0) return programa;
  const resto = [];
  for (let i = al + 1; i < args.length && !/^-[A-Za-z]+$/.test(args[i]); i++) resto.push(args[i]);
  return `${programa} ${resto.join(' ')}`;
}

/**
 * Quita envoltorios (sudo, env X=1, xargs…) y expande `bash -c '…'` en comandos aparte.
 * @param {string[]} argv
 * @param {number} profundidad
 * @returns {{ argv: string[], internos: Segmento[], profundo: boolean }}
 */
function desenvolver(argv, profundidad) {
  let a = [...argv];
  /** @type {Segmento[]} */
  const internos = [];
  for (let vueltas = 0; vueltas < 8 && a.length > 0; vueltas++) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(a[0])) { a = a.slice(1); continue; }
    if (PALABRAS_DE_SINTAXIS.has(a[0])) { a = a.slice(1); continue; }
    const v = normalizarVerbo(a[0]);
    if (ENVOLTORIOS.has(v)) {
      a = a.slice(1);
      while (a.length > 0 && a[0].startsWith('-')) a = a.slice(1);
      // `timeout 5 rm …`, `nice -n 5 rm …`: el valor que sigue no es la orden
      if (ENVOLTORIOS_CON_VALOR.has(v) && a.length > 1 && VALOR_NUMERICO.test(a[0])) a = a.slice(1);
      continue;
    }
    break;
  }
  const v = normalizarVerbo(a[0] ?? '');
  // PowerShell y cmd: la orden va dentro de otro argumento (`Start-Process cmd -ArgumentList '/c …'`, `Invoke-Command { … }`, `iex '…'`, `wmic process call create '…'`)
  if (profundidad >= MAX_PROFUNDIDAD && ENVOLTURAS_DE_TEXTO.has(v) && a.length > 1) return { argv: a, internos, profundo: true };
  const interna = ordenDentroDeEnvoltura(v, a.slice(1));
  if (interna !== null && interna.trim() !== '') internos.push(...segmentar(interna, profundidad + 1));
  /** Hay un `-c` o un `eval` que ya no se puede seguir (demasiados niveles): se bloquea en vez de dejarlo sin evaluar */
  let profundo = false;
  if (v === 'eval' && a.length > 1) {
    if (profundidad < MAX_PROFUNDIDAD) internos.push(...segmentar(a.slice(1).join(' '), profundidad + 1)); else profundo = true;
  }
  if (SHELLS_C.has(v)) {
    for (let i = 1; i < a.length; i++) {
      if (/^(-[a-z]*c|-command|\/c|\/k)$/i.test(a[i]) && a[i + 1] !== undefined) {
        if (profundidad < MAX_PROFUNDIDAD) internos.push(...segmentar(a.slice(i + 1).join(' '), profundidad + 1)); else profundo = true;
        break;
      }
    }
  }
  return { argv: a, internos, profundo };
}

/**
 * ¿Reemplaza este parche (`apply_patch`) `.sdd/estado.json` entero? Borrarlo, moverlo, mover otro archivo sobre él o volver a crearlo
 * cuando ya existe (H07, CA-004-01). Cambiar líneas (`*** Update File`) sigue juzgándose por contenido.
 * @param {string} parche @param {(ruta: string) => string} aRelativa @param {(ruta: string) => boolean} existe
 * @returns {string|null}
 */
export function motivoParcheSobreEstado(parche, aRelativa, existe) {
  let enEstado = false;
  for (const m of String(parche ?? '').matchAll(/^\*\*\* (Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/gm)) {
    const [, que, ruta] = m;
    const estado = esEstadoDelProyecto(aRelativa(ruta));
    if (que === 'Move to') { if (estado || enEstado) return MOTIVO_ESTADO_ENTERO; continue; }
    enEstado = estado && que === 'Update File';
    if (estado && (que === 'Delete File' || (que === 'Add File' && existe(ruta)))) return MOTIVO_ESTADO_ENTERO;
  }
  return null;
}

/**
 * `apply_patch` escrito como orden de terminal: sus rutas van en las cabeceras del parche (el cuerpo del here-doc es texto literal
 * para el troceador). Incluye el destino de `*** Move to:` (H02, CA-002-03).
 * @param {string} cmd @param {(r: string) => string} aRelativa @param {((r: string) => boolean)|undefined} protegidaConfig
 * @returns {string|null}
 */
function motivoParcheEnTerminal(cmd, aRelativa, protegidaConfig) {
  if (!/\*\*\* Begin Patch/.test(cmd) || !/(^|[\s;&|(\/])apply_?patch(\.\w+)?(\s|<|$)/i.test(cmd)) return null;
  const estado = motivoParcheSobreEstado(cmd, aRelativa, () => true);
  if (estado) return estado;
  for (const m of cmd.matchAll(/^\*\*\* (Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/gm)) {
    const p = motivoDestinoProtegido(m[2], aRelativa, protegidaConfig);
    if (p) return `un parche que escribe sobre ${p}`;
  }
  return null;
}

/**
 * Evalúa un comando de shell. Devuelve el motivo si hay que bloquearlo, o null.
 * @param {string} cmd
 * @param {{ aRelativa?: (rutaTal: string) => string, protegidaConfig?: (rutaRelativa: string) => boolean }} [opciones]
 * @returns {{ motivo: string, segmento: string } | null}
 */
export function evaluarComando(cmd, opciones = {}) {
  const aRelativaBase = opciones.aRelativa ?? posix;
  /** Carpeta vigente tras los cd de la orden: '' = la actual; null = no se pudo resolver (falla cerrado). @type {string|null} */
  let base = '';
  const estado = { tocado: false };
  /** @param {Segmento[]} segs @param {number} prof @returns {{motivo:string, segmento:string}|null} */
  const recorrer = (segs, prof) => {
    for (let k = 0; k < segs.length; k++) {
      const seg = segs[k];
      // H1: antes de quitar envoltorios, porque `env` solo es uno de ellos y aquí es el volcado del entorno
      if (seg.argv.length > 0) {
        const fuga = motivoEntorno(segs, k, prof);
        if (fuga) return { motivo: fuga, segmento: seg.argv.join(' ').slice(0, 120) };
      }
      const { argv, internos, profundo } = desenvolver(seg.argv, prof);
      if (profundo) return { motivo: MOTIVO_DEMASIADO_PROFUNDO, segmento: seg.argv.join(' ').slice(0, 120) };
      const verboCd = normalizarVerbo(argv[0] ?? '');
      if (VERBOS_CD.has(verboCd)) base = carpetaTrasCd(verboCd, argv.slice(1), base);
      const baseAhora = base;
      const ctx = {
        // Las rutas relativas de una orden posterior a un cd se miden desde la carpeta nueva
        aRelativa: (/** @type {string} */ t) => (baseAhora === null || baseAhora === '' || esAbsoluta(t) ? aRelativaBase(t) : aRelativaBase(baseAhora + '/' + t)),
        protegidaConfig: opciones.protegidaConfig,
        incierto: baseAhora === null,
        estado,
      };
      { const mr = motivoCarpetaPorRed(segs, k, prof, ctx.aRelativa); if (mr) return { motivo: mr, segmento: seg.argv.join(' ').slice(0, 120) }; }
      { const mx = motivoXargs(segs, k, prof, ctx); if (mx) return { motivo: mx, segmento: seg.argv.join(' ').slice(0, 120) }; }
      if (argv.length > 0 || seg.redirs.length > 0) {
        const motivo = evaluarVerbo(argv.length > 0 ? argv : [''], { argv, redirs: seg.redirs, anexa: seg.anexa, sust: seg.sust }, ctx);
        if (motivo) return { motivo, segmento: [...seg.argv, ...seg.redirs.map((r) => '> ' + r)].join(' ').slice(0, 120) };
      }
      if (internos.length > 0) { const r = recorrer(internos, prof + 1); if (r) return r; }
    }
    return null;
  };
  // Hallazgo N2: lo que supera el máximo no se recorta (lo de después del corte quedaría sin evaluar): se bloquea
  if (String(cmd ?? '').length > MAX_TEXTO) return { motivo: MOTIVO_DEMASIADO_LARGO, segmento: String(cmd).slice(0, 120) };
  // H1 sobre el texto entero: `[Environment]::GetEnvironmentVariable('X')` devuelve la clave y se parte por los paréntesis, así que un
  // segmento solo no lo ve (CA-001-01, CA-001-04). Solo esa forma: `$X` como argumento de otra orden se juzga por segmento.
  for (const m of String(cmd ?? '').matchAll(/getenvironmentvariable\(\s*['"]?([A-Za-z_][A-Za-z0-9_]*)/gi)) {
    if (VARIABLE_SENSIBLE.test(m[1])) return { motivo: MOTIVO_VARIABLE_SENSIBLE, segmento: String(cmd).slice(0, 120) };
  }
  const r = recorrer(segmentar(cmd), 0);
  if (r) return r;
  const parche = motivoParcheEnTerminal(String(cmd ?? ''), aRelativaBase, opciones.protegidaConfig);
  if (parche) return { motivo: parche, segmento: String(cmd).slice(0, 120) };
  // PowerShell con .NET (`[IO.File]::WriteAllText('.claude/settings.json','x')`): las comillas y paréntesis rompen la orden en trozos que no
  // son un verbo con objetivos; se miran los literales entre comillas del texto entero
  if (/\[(?:system\.)?io\.(?:file|directory|path|streamwriter|filestream)\]::|\bnew-object\s+(?:system\.)?io\./i.test(String(cmd ?? ''))) {
    for (const lit of literalesEntreComillas(String(cmd))) {
      if (esSecreto(lit) || esRutaCriticaOContenedora(aRelativaBase(lit))) return { motivo: 'una llamada de .NET que escribe sobre la configuración o los archivos del propio guardián, o sobre un secreto', segmento: String(cmd).slice(0, 120) };
    }
  }
  // Un segmento escribe en .sdd/estado.json y otro (p. ej. el de la izquierda de una tubería) nombra el campo
  if (estado.tocado && tocaCamposDeAprobacion(String(cmd))) return { motivo: MOTIVO_ESTADO, segmento: String(cmd).slice(0, 120) };
  return null;
}

const VERBOS_GIT_QUE_ESCRIBEN = new Set(['commit', 'add', 'apply', 'checkout', 'switch', 'restore', 'reset', 'merge', 'rebase', 'push', 'pull', 'stash', 'rm', 'mv', 'clean', 'cherry-pick', 'revert', 'tag', 'am', 'init', 'clone']);

/**
 * ¿Escribe algo este comando? Lo usa el guardián para los agentes que solo pueden leer (C-06).
 * @param {string} cmd
 * @returns {boolean}
 */
export function escribeAlgo(cmd) {
  /** @param {Segmento[]} segs @param {number} prof @returns {boolean} */
  const recorrer = (segs, prof) => {
    for (const seg of segs) {
      if (seg.redirs.some((r) => r !== '/dev/null' && r.toLowerCase() !== 'nul' && r !== '$null' && !r.startsWith('&'))) return true;
      const { argv, internos, profundo } = desenvolver(seg.argv, prof);
      if (profundo) return true;
      const verbo = normalizarVerbo(argv[0] ?? '');
      const { cortas, largas } = banderas(argv.slice(1));
      if (ESCRITORES_TODOS.has(verbo) || ESCRITORES_ULTIMO.has(verbo) && verbo !== 'curl' && verbo !== 'wget') return true;
      if ((verbo === 'sed' || verbo === 'perl' || verbo === 'ruby') && (cortas.has('i') || largas.has('in-place'))) return true;
      if (verbo === 'dd' && argv.some((a) => a.startsWith('of='))) return true;
      if (verbo === 'git') {
        let i = 1; while (i < argv.length && argv[i].startsWith('-')) i += (argv[i] === '-c' || argv[i] === '-C') ? 2 : 1;
        if (VERBOS_GIT_QUE_ESCRIBEN.has(argv[i])) return true;
      }
      if (INTERPRETES.has(verbo) && !SHELLS_C.has(verbo) && argv.slice(1).some((a) => a.length > 3 && MARCAS_ESCRITURA.test(a))) return true;
      if (internos.length > 0 && recorrer(internos, prof + 1)) return true;
    }
    return false;
  };
  if (String(cmd ?? '').length > MAX_TEXTO) return true;   // no se puede evaluar entero: se supone que escribe
  return recorrer(segmentar(cmd), 0);
}

// ── Agentes de solo lectura: lista BLANCA (hallazgo N4, ADR-38) ─────────────────────────────────

/**
 * Nombre de agente comparable: sin espacios, en minúsculas y sin el prefijo de complemento (`forge:revisor`, `Plugin:Revisor `).
 * El anfitrión no garantiza la forma del nombre; comparar exacto dejaba pasar `Revisor`.
 * @param {unknown} nombre
 * @returns {string}
 */
export function normalizarNombreAgente(nombre) {
  const t = String(nombre ?? '').trim().toLowerCase();
  const i = t.lastIndexOf(':');
  return (i >= 0 ? t.slice(i + 1) : t).trim();
}

/** Verbos de solo lectura sin más condición que las banderas vetadas de abajo. */
const VERBOS_DE_LECTURA = new Set([
  'ls', 'dir', 'cat', 'type', 'head', 'tail', 'wc', 'grep', 'egrep', 'fgrep', 'rg',
  'get-content', 'gc', 'select-string', 'sls', 'get-childitem', 'gci', 'get-item', 'test-path', 'get-location', 'select-object', 'measure-object', 'sort-object',
  // medidos en agents/*.md (ADR-38): `|| echo "(sin memoria previa)"`, filtros de tubería, moverse de carpeta
  'echo', 'printf', 'true', 'false', 'pwd', 'cd', 'chdir', 'pushd', 'popd', 'set-location', 'sl', 'test', '[',
  'sort', 'uniq', 'cut', 'tr', 'tac', 'nl', 'basename', 'dirname', 'diff', 'stat', 'du', 'tree', 'which', 'where', 'date', 'jq',
]);

/** Banderas que convierten un verbo de lectura en escritura o en ejecución, por verbo. */
const BANDERAS_VETADAS = {
  find: /^-(delete|exec|execdir|ok|okdir|fprint0?|fprintf|fls)$/,
  rg: /^--(pre|pre-glob|hostname-bin)(=|$)/,
  sort: /^(-o|--output(=|$))/,
  tree: /^-o$/,
  date: /^(-s|--set(=|$))/,
};

/** Envoltorios que no cambian lo que se ejecuta (se atraviesan); el resto de ENVOLTORIOS (sudo, doas, exec, start, call…) bloquea. */
const ENVOLTORIOS_INOCUOS = new Set(['command', 'builtin', 'nohup', 'time', 'env', 'nice', 'xargs']);
/** Variables que cambian qué se carga o cómo se busca un programa: no se admiten ni como prefijo de una orden de lectura */
const VARIABLES_VETADAS = /^(PATH|LD_[A-Z_]+|DYLD_[A-Z_]+|NODE_[A-Z_]+|PYTHON[A-Z_]*|GIT_[A-Z_]+|BASH_ENV|ENV|PS4|SHELLOPTS|PROMPT_COMMAND|GOFLAGS|GOROOT|NPM_CONFIG_[A-Z_]+)=/i;
const SUBCOMANDOS_GIT_DE_LECTURA = new Set(['status', 'log', 'diff', 'show', 'branch']);
const GLOBALES_GIT_VETADAS = /^(-c|--exec-path(=.*)?|--config-env(=.*)?|--super-prefix(=.*)?)$/;
const BANDERAS_GIT_QUE_ESCRIBEN = /^(--output(=|$)|-o$|--ext-diff$)/;
const BANDERAS_BRANCH_QUE_ESCRIBEN = new Set(['d', 'D', 'm', 'M', 'c', 'C', 'u', 'f', 't']);
const LARGAS_BRANCH_QUE_ESCRIBEN = new Set(['delete', 'move', 'copy', 'force', 'set-upstream-to', 'unset-upstream', 'track', 'no-track', 'edit-description', 'create-reflog', 'set-upstream']);
const MARCAS_DE_NODE_CON_CODIGO = /^(-e|-p|-pe|-r|-i|--eval|--print|--require|--import|--loader|--experimental-loader|--interactive|--input-type)(=|$)/;

/**
 * Motivo por el que un verbo (con sus argumentos) no es de solo lectura, o null si lo es.
 * @param {string} verbo  ya normalizado @param {string[]} args
 * @returns {string|null}
 */
function motivoVerboNoEsDeLectura(verbo, args) {
  const { cortas, largas, objetivos } = banderas(args);
  const noPermitido = `«${verbo}» no está en la lista de órdenes de lectura y de prueba de un agente de solo lectura`;
  if (VERBOS_DE_LECTURA.has(verbo)) {
    const veto = /** @type {Record<string, RegExp>} */ (BANDERAS_VETADAS)[verbo];
    if (veto && args.some((a) => veto.test(a))) return `«${verbo}» con una bandera que escribe o ejecuta`;
    if (verbo === 'uniq' && objetivos.length >= 2) return '«uniq» con archivo de salida';
    return null;
  }
  switch (verbo) {
    case 'find':
      return args.some((a) => BANDERAS_VETADAS.find.test(a)) ? '«find» con una bandera que borra, escribe o ejecuta (-delete, -exec, -fprint…)' : null;
    case 'git': {
      let i = 0;
      while (i < args.length && args[i].startsWith('-')) {
        if (GLOBALES_GIT_VETADAS.test(args[i])) return `«git ${args[i]}» puede cambiar la configuración o ejecutar un programa`;
        i += (args[i] === '-C' || args[i] === '--git-dir' || args[i] === '--work-tree') ? 2 : 1;
      }
      const sub = args[i];
      if (!SUBCOMANDOS_GIT_DE_LECTURA.has(sub ?? '')) return `«git ${sub ?? ''}» no es de solo lectura (solo status, log, diff, show y branch para listar)`;
      const resto = args.slice(i + 1);
      if (resto.some((a) => BANDERAS_GIT_QUE_ESCRIBEN.test(a))) return `«git ${sub}» con una bandera que escribe un archivo`;
      if (sub === 'branch') {
        const f = banderas(resto);
        if ([...f.cortas].some((l) => BANDERAS_BRANCH_QUE_ESCRIBEN.has(l)) || [...f.largas].some((l) => LARGAS_BRANCH_QUE_ESCRIBEN.has(l))) return '«git branch» que crea, borra, mueve o cambia ramas';
        const lista = f.largas.has('list') || f.cortas.has('l') || f.largas.has('contains') || f.largas.has('merged') || f.largas.has('no-merged') || f.largas.has('points-at');
        if (f.objetivos.length > 0 && !lista) return '«git branch» con un nombre crea una rama';
      }
      return null;
    }
    case 'npm':
      return (args[0] === 'test' || args[0] === 't' || args[0] === 'tst' || (args[0] === 'run' && /^test(:[\w-]+)?$/.test(args[1] ?? ''))) ? null : noPermitido + ' (solo «npm test»)';
    case 'npx':
      // solo jest, que usa agents/revisor.md; `npx` con otro paquete descarga y ejecuta código ajeno
      return (objetivos[0] === 'jest' && !args.some((a) => /^(-p|--package|-c|--call)(=|$)/.test(a))) ? null : noPermitido + ' (solo «npx jest»)';
    case 'node':
      if (args.length === 1 && (args[0] === '--version' || args[0] === '-v')) return null;
      return (args.some((a) => a === '--test' || a.startsWith('--test=')) && !args.some((a) => MARCAS_DE_NODE_CON_CODIGO.test(a))) ? null : noPermitido + ' (solo «node --test» y «node --version»)';
    case 'pytest': case 'py.test':
      return null;
    case 'python': case 'python3': case 'py':
      if (args.length === 1 && (args[0] === '--version' || args[0] === '-V')) return null;
      return (args[0] === '-m' && args[1] === 'pytest') ? null : noPermitido + ' (solo «python -m pytest» y «python --version»)';
    case 'go':
      return (args[0] === 'test' || args[0] === 'version') ? null : noPermitido + ' (solo «go test»)';
    case 'pip': case 'pip3':
      return (['freeze', 'list', 'show', '--version'].includes(args[0] ?? '')) ? null : noPermitido + ' (solo «pip freeze|list|show»)';
    default:
      return noPermitido;
  }
}

/**
 * @param {Segmento[]} segs @param {number} prof
 * @returns {string|null}
 */
function analizarSoloLectura(segs, prof) {
  for (const seg of segs) {
    const escrito = seg.redirs.find((r) => !esDestinoNulo(r));
    if (escrito !== undefined) return `una redirección hacia un archivo («> ${escrito}»)`;
    if (seg.argv.length === 0) continue;
    // Prefijos: VAR=valor y envoltorios (se atraviesan solo los inocuos)
    let a = [...seg.argv];
    for (let vueltas = 0; vueltas < 8 && a.length > 0; vueltas++) {
      if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(a[0])) {
        if (VARIABLES_VETADAS.test(a[0])) return `una variable que cambia qué se carga («${a[0].split('=')[0]}»)`;
        a = a.slice(1); continue;
      }
      const w = normalizarVerbo(a[0]);
      if (ENVOLTORIOS.has(w)) {
        if (!ENVOLTORIOS_INOCUOS.has(w)) return `«${w}» no se admite en un agente de solo lectura`;
        a = a.slice(1);
        while (a.length > 0 && a[0].startsWith('-')) a = a.slice(1);
        continue;
      }
      break;
    }
    if (a.length === 0) continue;
    // Una ruta como verbo (`./script.sh`, `..\x`) ejecuta un programa del proyecto; solo se admiten /bin/ y /usr/bin/
    if (/[\\/]/.test(a[0]) && !/^\/(usr\/)?bin\/[^/]+$/.test(posix(a[0]))) return `un programa dado por ruta («${a[0].slice(0, 60)}»)`;
    const { argv, internos, profundo } = desenvolver(a, prof);
    if (profundo) return MOTIVO_DEMASIADO_PROFUNDO;
    const verbo = normalizarVerbo(argv[0] ?? '');
    if (verbo === 'eval') return '«eval» no se admite en un agente de solo lectura';
    if (SHELLS_C.has(verbo)) {
      if (internos.length === 0) return `«${verbo}» sin -c ejecuta un script o abre una shell`;
    } else {
      const m = motivoVerboNoEsDeLectura(verbo, argv.slice(1));
      if (m) return m;
    }
    if (internos.length > 0) { const m = analizarSoloLectura(internos, prof + 1); if (m) return m; }
  }
  return null;
}

/**
 * Motivo por el que un agente de SOLO LECTURA no puede ejecutar este comando, o null si puede. Es una lista BLANCA: lo que no
 * está en ella bloquea (ADR-38). Un comando que supera `MAX_TEXTO` no se evalúa y bloquea.
 * @param {string} cmd
 * @returns {string|null}
 */
export function motivoSoloLectura(cmd) {
  const texto = String(cmd ?? '');
  if (texto.length > MAX_TEXTO) return MOTIVO_DEMASIADO_LARGO;
  return analizarSoloLectura(segmentar(texto), 0);
}

/**
 * ¿Todos los segmentos son órdenes de lectura o de prueba permitidas para un agente de solo lectura? Acepta los segmentos de
 * `segmentar` o, por comodidad, el texto del comando. Para saber el motivo, `motivoSoloLectura`.
 * @param {Segmento[]|string} segmentos
 * @returns {boolean}
 */
export function permitidoParaSoloLectura(segmentos) {
  if (typeof segmentos === 'string') return motivoSoloLectura(segmentos) === null;
  return analizarSoloLectura(Array.isArray(segmentos) ? segmentos : [], 0) === null;
}

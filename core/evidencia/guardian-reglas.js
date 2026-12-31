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
 * @typedef {{ argv: string[], redirs: string[], entuba?: boolean, anexa?: string[], sust?: string[], literales?: string[], bloques?: string[], lee?: string[], heredoc?: string, documento?: string, deGrupo?: boolean, cortado?: boolean, masArgumentos?: boolean }} Segmento
 *   `documento`: el documento en línea que recibe un cliente de base de datos, para saber qué borra; `cortado`: un paréntesis la corta cuando ya tenía palabras; `masArgumentos`: le llegan argumentos que no se ven; `deGrupo`:
 *   es la última orden de un grupo que entuba, y por la tubería entra también lo de las anteriores; `heredoc`: el documento en línea que `cat` o `tee` pasan por una tubería; `lee`: los archivos que entran
 *   por una redirección (`< x`), que además van en `argv`; `entuba`: su salida va por tubería al
 *   segmento siguiente; `anexa`: las redirecciones de `redirs` que añaden (`>>`) en vez de truncar; `sust`: el texto de las sustituciones
 *   sin comillas (`cat $(echo .env)`) que dan argumentos a esta orden y que el troceo saca de su argv (S01, spec 2026-12-05-guardian-segunda-auditoria);
 *   `bloques`: en la lectura `bloques`, el texto de los bloques entre llaves que recibe esta orden (sus órdenes van además como segmentos)
 */

/** Clientes de base de datos cuyo documento en línea se guarda aparte (`psql <<EOF`), también dentro de un contenedor */
const CLIENTE_CON_DOCUMENTO = /(^|[\s/\\])(psql|pgcli|usql|mysql|mariadb|mycli|sqlite3?|litecli|duckdb|sqlcmd|clickhouse-client|cockroach|redis-cli|valkey-cli|mongosh|mongo)(\.exe)?(\s|$)/i;

/** PowerShell: una palabra que puede estar a la izquierda de `=` (una variable, con tipo, propiedad o índice) o el tipo que la precede */
const DESTINO_DE_ASIGNACION = /^(\[(?:[^[\]]|\[[^[\]]*\])*\])*\$(\{[^}]*\}|[A-Za-z0-9_?:]+)(\.[A-Za-z0-9_]+|\[[^\]]*\])*$/;
const SOLO_TIPO = /^(\[(?:[^[\]]|\[[^[\]]*\])*\])+$/;
const OPERADOR_DE_ASIGNACION = /(\+|-|\*|\/|%|\?\?)$/;
/** PowerShell: `('a', 'b')` y `@('a', 'b')` hechas solo de textos entre comillas sin expansiones */
const LISTA_DE_TEXTOS = /^\(\s*(?:'[^'\n]*'|"[^"\n$`]*")(?:\s*,\s*(?:'[^'\n]*'|"[^"\n$`]*"))*\s*\)/;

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
 * Con qué reglas de escape se lee un texto (spec 2026-12-04-guardian-escapes-y-otras-ordenes, R001). Un solo texto no basta: la barra
 * invertida es separador de ruta en Windows y escape en las terminales de tipo Unix. `literal` la deja como está; `posix` la quita como
 * escape; `powershell` escapa con la comilla invertida; `cmd` escapa con `^` y no tiene comillas simples; `caret` es la literal sin los `^`.
 * `bloques` es la de PowerShell leyendo además su estructura (spec 2026-12-05-guardian-segunda-ronda, CA-001-01): las asignaciones, los
 * bloques entre llaves y las listas entre comillas. Va aparte para sumar formas que se detienen sin quitar ninguna de las anteriores.
 * @typedef {'literal'|'posix'|'powershell'|'cmd'|'caret'|'bloques'} Lectura
 * @typedef {'posix'|'powershell'|'cmd'} Dialecto  la terminal que va a ejecutar la orden, cuando se sabe
 */

/** Las lecturas con las que se juzga una orden: la literal siempre, más la de la terminal que la ejecuta; sin saber cuál, todas. */
function lecturasPara(/** @type {Dialecto|undefined} */ dialecto) {
  /** @type {Lectura[]} */
  const r = dialecto === 'posix' ? ['literal', 'posix'] : dialecto === 'powershell' ? ['literal', 'powershell', 'bloques'] : dialecto === 'cmd' ? ['literal', 'cmd'] : ['literal', 'posix', 'powershell', 'caret', 'bloques'];
  return r;
}

/**
 * Lo que escribe un escape de PowerShell (la comilla invertida en `i`). `` `n ``, `` `r `` y `` `t `` cambian cómo se lee lo que sigue; en
 * los demás casos se juzga la letra sola (`` .cl`aude `` se lee `.claude`).
 * @param {string} texto @param {number} i @returns {{ valor: string, fin: number }}
 */
function escapeDePowerShell(texto, i) {
  const s = texto[i + 1];
  if (s === 'u' && texto[i + 2] === '{') {
    const m = /^`u\{([0-9a-fA-F]{1,6})\}/.exec(texto.slice(i, i + 12));
    if (m) { try { return { valor: String.fromCodePoint(parseInt(m[1], 16)), fin: i + m[0].length - 1 }; } catch { /* fuera de rango: se lee la letra */ } }
  }
  return { valor: s === 'n' ? '\n' : s === 'r' ? '\r' : s === 't' ? '\t' : s, fin: i + 1 };
}

/** Bash: `$IFS` y `${IFS…}` sin comillas separan palabras (`cat$IFS.env`). Última posición que ocupan, o -1. @param {string} texto @param {number} i */
function finDeSeparadorIfs(texto, i) {
  const m = /^\$(?:IFS(?![A-Za-z0-9_])|\{IFS(?![A-Za-z0-9_])[^}]{0,40}\})/.exec(texto.slice(i, i + 64));
  if (!m) return -1;
  let fin = i + m[0].length - 1;
  // `$IFS$9`: la expansión vacía que se pega detrás para que el nombre no se alargue
  while (texto[fin + 1] === '$' && /[0-9@*]/.test(texto[fin + 2] ?? '')) fin += 2;
  return fin;
}

/**
 * Bash: una expansión metida en medio de un nombre (`.e${x}nv`, `.e$@nv`) deja el nombre limpio si está vacía; con valor de respaldo
 * (`.e${x:-n}v`) pone ese valor. Solo entre caracteres de nombre: `$HOME/x` o `build/$PAQUETE` no cambian.
 * @param {string} texto @param {number} i  posición del `$` @param {string} palabra  lo que va de la palabra
 * @returns {{ valor: string, fin: number } | null}
 */
function expansionEnMedio(texto, i, palabra) {
  if (!/[A-Za-z0-9._-]$/.test(palabra)) return null;
  const m = /^\$(?:\{[A-Za-z_][A-Za-z0-9_]*(?::?[-=]([^{}$`'"\\]*))?\}|[@*1-9])/.exec(texto.slice(i, i + 200));
  if (!m) return null;
  const detras = i + m[0].length;
  const sigue = /["'\\]/.test(texto[detras] ?? '') ? texto[detras + 1] : texto[detras];
  if (!/[A-Za-z0-9._-]/.test(sigue ?? '')) return null;
  return { valor: m[1] ?? '', fin: detras - 1 };
}

/**
 * Trocea un comando en segmentos {argv, redirs}. No lanza nunca: lo que no entiende lo deja como palabras.
 * @param {string} cmd
 * @param {number} [profundidad]
 * @param {Lectura} [lectura]
 * @param {Cita[]} [citas]  si se da, recoge los textos entre comillas de las órdenes que solo buscan o muestran
 * @returns {Segmento[]}
 */
export function segmentar(cmd, profundidad = 0, lectura = 'literal', citas) {
  const esPosix = lectura === 'posix';
  const estructura = lectura === 'bloques';
  const esPs = lectura === 'powershell' || estructura;
  const esCmd = lectura === 'cmd';
  const conCaret = esCmd || lectura === 'caret';
  let texto = String(cmd ?? '').slice(0, MAX_TEXTO);   // solo evita trabajo sin fin: quien decide es `evaluarComando`, que bloquea lo que lo supera
  // PowerShell toma las comillas tipográficas por comillas
  if (esPs) texto = texto.replace(/[\u2018-\u201B]/g, "'").replace(/[\u201C-\u201E]/g, '"');
  /** @type {Segmento[]} */
  const segmentos = [];
  /** @type {string[]} */
  let argv = [];
  /** @type {string[]} */
  let redirs = [];
  /** @type {string[]} */
  let anexos = [];
  /** Archivos que entran por una redirección @type {string[]} */
  let entradas = [];
  let esperaEntrada = false;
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
  /** @type {{ delim: string, sinTab: boolean, ejecuta: boolean, shell: boolean, citado: boolean, seg?: Segmento }[]} */
  let pendientes = [];
  /** Los here-docs abiertos por la orden en curso, para saber luego cuál es @type {typeof pendientes} */
  let propios = [];
  /** Cada `(` abierto dice si abrió un grupo (y no una sustitución), y dónde se cerró el último grupo @type {boolean[]} */
  const parentesis = [];
  let finDeGrupo = -1;
  /** La orden en curso la corta un paréntesis: lo que va dentro puede darle argumentos */
  let cortado = false;
  /** Cuerpos de here-docs con delimitador citado (`<<'EOF'`): texto literal, sin sustituciones */
  /** @type {[number, number][]} */
  const cuerposLiterales = [];

  /** Textos entre comillas de la palabra y de la orden en curso (`desde`/`hasta` en el texto, `ini`/`fin` en la palabra) */
  /** @type {{ comilla: string, ini: number, fin: number, desde: number, hasta: number }[]} */
  let tramos = [];
  /** @type {{ ini: number, desde: number }|null} */
  let abierta = null;
  /** @type {{ literales: string[], otras: string[], tramos: typeof tramos }} */
  let citadas = { literales: [], otras: [], tramos: [] };
  /** @type {{ seg: Segmento, literales: string[], otras: string[], tramos: typeof tramos }[]} */
  const conCitas = [];

  const cerrarPalabra = () => {
    if (!hayPalabra) return;
    // S-02: ¿toda comilla invertida o `$(` de la palabra venía entre comillas simples? Entonces es texto, no una sustitución
    if (/`|\$\(/.test(palabra)) {
      let resto = palabra;
      for (const q of tramos) if (q.comilla === "'") resto = resto.slice(0, q.ini) + ' '.repeat(q.fin - q.ini) + resto.slice(q.fin);
      (/`|\$\(/.test(resto) ? citadas.otras : citadas.literales).push(palabra);
    }
    citadas.tramos.push(...tramos); tramos = [];
    if (esperaRedir) { redirs.push(palabra); if (anexando) anexos.push(palabra); esperaRedir = false; } else {
      // PowerShell: `-Path:valor` es `-Path valor` (`-Recurse:$false` se queda entero: apaga la bandera)
      const pegado = esPs ? /^(-[A-Za-z]+):(?!\$false$)(.+)$/is.exec(palabra) : null;
      if (pegado) argv.push(pegado[1], pegado[2]); else argv.push(palabra);
      if (esperaEntrada) { entradas.push(palabra); esperaEntrada = false; }
    }
    palabra = ''; hayPalabra = false;
  };
  // Solo en la lectura `bloques`: los bloques abiertos, el texto de los de la orden en curso, las órdenes que salieron de dentro (van
  // detrás de la tubería que las contiene, para no partirla) y si lo que sigue a una asignación es un texto y no una orden
  /** @type {any[]} */
  const abiertos = [];
  /** @type {string[]} */
  let textos = [];
  /** @type {Segmento[]} */
  let colgados = [];
  /** @type {Segmento[]} */
  let salida = segmentos;
  /** El documento en línea de la orden en curso, si la lee un cliente de base de datos @type {string|undefined} */
  let documento;
  let enTabla = false;
  let trasAsignacion = false;
  let valorCitado = false;
  const cierres = new Set();
  const cerrarSegmento = (entuba = false) => {
    cerrarPalabra();
    if (valorCitado && !entuba) argv = [];
    // PowerShell: en la cabecera `foreach ($x in orden)` (también con tipo, `[string]$x`) lo que sigue a `in` es una orden
    if (argv.length > 2 && CABEZA_DE_RECORRIDO.test(argv[0]) && /^in$/i.test(argv[1])) argv = argv.slice(2);
    if (argv.length > 0 || redirs.length > 0) {
      const nuevo = { argv, redirs, ...(entuba ? { entuba: true } : {}), ...(anexos.length > 0 ? { anexa: anexos } : {}), ...(sust.length > 0 ? { sust } : {}), ...(textos.length > 0 ? { bloques: textos } : {}), ...(entradas.length > 0 ? { lee: entradas } : {}), ...(cortado ? { cortado: true } : {}), ...(documento !== undefined ? { documento } : {}) };
      salida.push(nuevo);
      for (const p of propios) p.seg = nuevo;
      if (citadas.tramos.length > 0) conCitas.push({ seg: nuevo, ...citadas });
    }
    citadas = { literales: [], otras: [], tramos: [] };
    propios = [];
    if (!entuba && colgados.length > 0) { salida.push(...colgados); colgados = []; }
    argv = []; redirs = []; anexos = []; sust = []; textos = []; entradas = []; esperaRedir = false; esperaEntrada = false; trasAsignacion = false; valorCitado = false; cortado = false; documento = undefined;
  };
  const abrirBloque = (/** @type {number} */ i) => {
    const tabla = palabra.endsWith('@');
    if (!tabla) cerrarPalabra();
    palabra += '{}'; hayPalabra = true;
    abiertos.push({ i, argv, redirs, anexos, sust, textos, colgados, salida, palabra, esperaRedir, anexando, enTabla, valorCitado });
    argv = []; redirs = []; anexos = []; sust = []; textos = []; colgados = []; salida = [];
    palabra = ''; hayPalabra = false; esperaRedir = false; enTabla = tabla; trasAsignacion = false; valorCitado = false;
  };
  const cerrarBloque = (/** @type {number} */ i) => {
    cerrarSegmento();
    if (colgados.length > 0) salida.push(...colgados);
    const hijos = salida;
    const p = abiertos.pop();
    ({ argv, redirs, anexos, sust, textos, colgados, salida, palabra, esperaRedir, anexando, enTabla, valorCitado } = p);
    hayPalabra = true; trasAsignacion = false;
    colgados.push(...hijos);
    textos.push(texto.slice(p.i + 1, i));
  };

  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comilla) {
      if (c === comilla) {
        // PowerShell: dos comillas seguidas dentro de la cadena son una comilla literal
        if (esPs && texto[i + 1] === comilla) { palabra += comilla; i++; } else {
          if (abierta) tramos.push({ comilla, ini: abierta.ini, fin: palabra.length, desde: abierta.desde, hasta: i });
          comilla = null; abierta = null;
        }
      } else if (esPs && c === '`' && comilla === '"' && i + 1 < texto.length) { const e = escapeDePowerShell(texto, i); palabra += e.valor; i = e.fin; }
      // En Bash, dentro de comillas dobles la barra solo escapa $ ` " \ y el salto de línea; ante cualquier otro carácter
      // se conserva (`".claude\settings.json"` es la ruta de Windows, no `.claudesettings.json`). PowerShell y cmd no escapan con ella.
      else if (c === '\\' && comilla === '"' && !esPs && !esCmd && i + 1 < texto.length && '$`"\\\n'.includes(texto[i + 1])) {
        if (esPosix && texto[i + 1] === '\n') i++; else palabra += texto[++i];
      } else {
        const hueco = esPosix && c === '$' && comilla === '"' ? expansionEnMedio(texto, i, palabra) : null;
        if (hueco) { palabra += hueco.valor; i = hueco.fin; } else palabra += c;
      }
      continue;
    }
    const salto = texto[i + 1] === '\n' ? 1 : texto[i + 1] === '\r' && texto[i + 2] === '\n' ? 2 : 0;
    if (esPs) {
      // La comilla invertida escapa; seguida de un salto de línea, continúa la orden
      if (c === '`') {
        if (salto > 0) { cerrarPalabra(); i += salto; continue; }
        if (i + 1 < texto.length) { const e = escapeDePowerShell(texto, i); palabra += e.valor; hayPalabra = true; i = e.fin; }
        continue;
      }
      if (c === '<' && texto[i + 1] === '#') { cerrarPalabra(); const fin = texto.indexOf('#>', i + 2); i = fin < 0 ? texto.length : fin + 1; continue; }
      // La coma forma una lista: cada elemento es un objetivo (dentro de `{…}` no se corta)
      if (c === ',' && (estructura || !palabra.includes('{'))) { cerrarPalabra(); continue; }
      if (!hayPalabra && /[–-―]/.test(c)) { palabra = '-'; hayPalabra = true; continue; }
    }
    if (estructura) {
      // `${nombre}` es una variable, no un bloque
      if (c === '$' && texto[i + 1] === '{') {
        const fin = texto.indexOf('}', i + 2);
        if (fin >= 0) { palabra += texto.slice(i, fin + 1); hayPalabra = true; i = fin; continue; }
      }
      if (c === '{') { abrirBloque(i); continue; }
      if (c === '}') { if (abiertos.length > 0) cerrarBloque(i); else cerrarSegmento(); continue; }
      // `$x = orden` ejecuta la orden: lo de la izquierda no lo es. En una tabla, lo mismo con `clave = valor`
      if (c === '=' && texto[i + 1] !== '=') {
        const partes = [...argv];
        const ultima = hayPalabra ? palabra.replace(OPERADOR_DE_ASIGNACION, '') : '';
        if (ultima !== '') partes.push(ultima);
        else if (!hayPalabra && partes.length > 0 && OPERADOR_DE_ASIGNACION.test(partes[partes.length - 1]) && partes[partes.length - 1].length <= 2) partes.pop();
        const esAsignacion = (enTabla && partes.length === 1) || (partes.some((p) => DESTINO_DE_ASIGNACION.test(p)) && partes.every((p) => DESTINO_DE_ASIGNACION.test(p) || SOLO_TIPO.test(p)))
          // `$x[$i + 1] = orden`: el índice lleva espacios
          || (partes.length > 1 && partes[0].includes('[') && DESTINO_DE_ASIGNACION.test(partes.join(' ')));
        if (esAsignacion) { argv = []; palabra = ''; hayPalabra = false; trasAsignacion = true; valorCitado = false; continue; }
      }
      // Una lista de textos como argumento (`-Path @('a', 'b')`) es sus textos: sin esto el paréntesis la separaba de la orden
      if (c === '(' && (argv.length > 0 || hayPalabra) && (!hayPalabra || palabra === '@') && LISTA_DE_TEXTOS.test(texto.slice(i, i + 2000))) {
        const m = /** @type {RegExpExecArray} */ (LISTA_DE_TEXTOS.exec(texto.slice(i, i + 2000)));
        if (argv.length > 0) { palabra = ''; hayPalabra = false; cierres.add(i + m[0].length - 1); continue; }
      }
      if (c === ')' && cierres.has(i)) { cerrarPalabra(); continue; }
    }
    if (conCaret && c === '^') {
      if (salto > 0) { i += salto; continue; }
      if (i + 1 < texto.length) { palabra += texto[++i]; hayPalabra = true; }
      continue;
    }
    // Comillas ANSI-C de Bash: `$'\x72m'` es `rm`. Se decodifica; `$"…"` (traducción) es una cadena entre comillas dobles
    if (c === '$' && texto[i + 1] === "'" && !esPs && !esCmd) { const r = decodificarAnsiC(texto, i + 2); palabra += r.valor; hayPalabra = true; i = r.fin; continue; }
    if (c === '$' && texto[i + 1] === '"' && !esPs && !esCmd) continue;
    // Barra invertida y salto de línea fuera de comillas: continuación de la línea (no separa órdenes)
    if (c === '\\' && salto > 0 && !esPs && !esCmd) { i += salto; continue; }
    if (esPosix) {
      // Fuera de comillas la barra invertida escapa el carácter siguiente, sea el que sea
      if (c === '\\') { if (i + 1 < texto.length) { palabra += texto[++i]; hayPalabra = true; } continue; }
      if (c === '$') {
        const finIfs = finDeSeparadorIfs(texto, i);
        if (finIfs >= 0) { cerrarPalabra(); i = finIfs; continue; }
        const hueco = expansionEnMedio(texto, i, palabra);
        if (hueco) { palabra += hueco.valor; i = hueco.fin; continue; }
      }
    }
    if (c === '"' || (c === "'" && !esCmd)) {
      if (trasAsignacion && argv.length === 0 && !hayPalabra) valorCitado = true;
      // Una comilla detrás de una barra invertida puede no abrir nada: no cuenta como texto citado
      abierta = texto[i - 1] === '\\' ? null : { ini: palabra.length, desde: i + 1 };
      comilla = c; hayPalabra = true; continue;
    }
    if (c === '#' && !hayPalabra && !esCmd) { while (i < texto.length && texto[i] !== '\n') i++; i--; continue; }   // comentario: no es parte del comando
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
          if (p.seg?.entuba && /^(cat|tee)$/.test(normalizarVerbo(p.seg.argv[0] ?? ''))) p.seg.heredoc = texto.slice(cuerpo[0], cuerpo[1]).replace(p.sinTab ? /^\t+/gm : /(?!)/g, '');
          if (CLIENTE_CON_DOCUMENTO.test((p.seg?.argv ?? argv).join(' '))) { const t = texto.slice(cuerpo[0], cuerpo[1]); if (p.seg) p.seg.documento = t; else documento = t; }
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
    if (c === '`' && !esCmd) {
      // S01: la sustitución da argumentos a la orden en curso; se anota su texto antes de cerrarla
      if (!enInvertida && (argv.length > 0 || hayPalabra)) { const fin = texto.indexOf('`', i + 1); sust.push(texto.slice(i + 1, fin === -1 ? undefined : fin)); }
      enInvertida = !enInvertida;
      cerrarSegmento(); continue;
    }
    if (c === '(') parentesis.push(argv.length === 0 && !hayPalabra);
    if (c === ')' && parentesis.pop()) finDeGrupo = i;
    if (c === '(' && (argv.length > 0 || hayPalabra)) cortado = true;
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
      if (delim !== '') {
        const abierto = { delim, sinTab, citado, ejecuta: argv.some((w) => EJECUTORES_DE_TEXTO.has(normalizarVerbo(w)) || CLIENTES_DE_BASE_DE_DATOS.has(normalizarVerbo(w))), shell: argv.some((w) => SHELLS_C.has(normalizarVerbo(w))) };
        pendientes.push(abierto); propios.push(abierto);
      }
      i = j - 1;
      continue;
    }
    if (c === '&' || c === '|') {
      // Una tubería simple (`|` o `|&`, no `||`) entrega la salida de este segmento al siguiente: se anota para las reglas de fuga
      const tuberia = c === '|' && texto[i + 1] !== '|';
      if (texto[i + 1] === c) i++;
      // `>&` y `2>&1` no separan: el & va pegado a una redirección
      if (c === '&' && (texto[i - 1] === '>' || texto[i + 1] === '>')) { palabra += c; hayPalabra = true; continue; }
      // `(órdenes) | x` y `{ órdenes; } | x`, también redirigiendo sus errores: lo que entra por la tubería lo escribe el grupo, y de
      // él se juzga la última orden. Se marca `deGrupo`: por la tubería entra además lo de las anteriores (R001, cuarta ronda)
      if (tuberia) cerrarPalabra();
      if (tuberia && salida.length > 0 && redirs.every(esDestinoNulo)
        && ((argv.length === 0 && finDeGrupo >= 0 && SOLO_ERRORES.test(texto.slice(finDeGrupo + 1, i)))
          || (!estructura && argv.length === 1 && argv[0] === '}' && SOLO_ERRORES.test(texto.slice(texto.lastIndexOf('}', i) + 1, i))))) {
        argv = []; redirs = []; anexos = [];
        salida[salida.length - 1].entuba = true; salida[salida.length - 1].deGrupo = true;
      }
      cerrarSegmento(tuberia); continue;
    }
    if (c === '$' && texto[i + 1] === '(') {
      parentesis.push(false);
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
      } else { esperaRedir = false; esperaEntrada = true; }
      continue;
    }
    if (/\s/.test(c)) { cerrarPalabra(); continue; }
    // La barra invertida NO escapa fuera de comillas: en Windows es separador de ruta (`C:\ -Recurse` son dos palabras)
    palabra += c; hayPalabra = true;
  }
  while (abiertos.length > 0) cerrarBloque(texto.length);
  cerrarSegmento();
  if (colgados.length > 0) { segmentos.push(...colgados); colgados = []; }

  // S-02/S-05: solo en una orden que busca o muestra, sin salida a archivo y cuya tubería no llega a nada que ejecute.
  // Y solo si nada más de la orden puede capturar lo que muestra y ejecutarlo (`bash <(echo …)`, `x=$(…); eval`, `iex (…)`)
  for (const q of puedeCapturarSalida(texto, esPs) ? [] : conCitas) {
    if (!soloManejaDatos(q.seg.argv, q.tramos.map((x) => texto.slice(x.desde, x.hasta)).join(' '))) continue;
    if (!q.seg.redirs.every(esDestinoNulo)) continue;
    let k = segmentos.indexOf(q.seg);
    if (k < 0) continue;
    let seguro = true;
    while (seguro && segmentos[k].entuba) {
      const s = segmentos[++k];
      seguro = s !== undefined && FILTROS_SIN_EJECUCION.has(normalizarVerbo(s.argv[0] ?? '')) && s.redirs.every(esDestinoNulo);
    }
    if (!seguro) continue;
    for (const x of q.tramos) if (x.comilla === "'" && /`|\$\(/.test(texto.slice(x.desde, x.hasta))) cuerposLiterales.push([x.desde, x.hasta]);
    const literales = q.literales.filter((w) => !q.otras.includes(w));
    if (literales.length > 0) q.seg.literales = literales;
    citas?.push({ argv: q.seg.argv, tramos: q.tramos.map((x) => ({ desde: x.desde, hasta: x.hasta })) });
  }

  // Sustituciones dentro de comillas dobles: también se ejecutan (no dentro del cuerpo de un here-doc de delimitador citado: es literal).
  // En PowerShell la comilla invertida no sustituye; cmd no tiene sustituciones
  if (profundidad < MAX_PROFUNDIDAD && !esCmd) {
    let buscable = texto;
    for (const [a, b] of cuerposLiterales) buscable = buscable.slice(0, a) + ' '.repeat(b - a) + buscable.slice(b);
    for (const m of buscable.matchAll(esPs ? /\$\(([^()]*)\)/g : /\$\(([^()]*)\)|`([^`]*)`/g)) {
      const dentro = m[1] ?? m[2] ?? '';
      if (dentro.trim() !== '') segmentos.push(...segmentar(dentro, profundidad + 1, lectura));
    }
    // `bash <(echo '…')` y `source <(printf …)`: la terminal ejecuta el texto literal (CA-004-01)
    if (!esPs) {
      // También detrás de `sudo` o de `then`, y cuando la sustitución entra por una redirección (`bash < <(…)`)
      for (const m of buscable.matchAll(/(?:^|[;&|\n{]|\b(?:then|do|else)\b)\s*(?:(?:sudo|doas|command|exec|nohup|time|env)\s+(?:-\S+\s+)*)?(?:bash|sh|zsh|dash|ksh|source|\.)\s+(?:-\w+\s+)*(?:<\s+)?<\(\s*((?:echo|printf)\s[^()]*)\)/g)) {
        const entregado = textoDeEco(m[1]);
        if (entregado !== null) segmentos.push(...segmentar(entregado, profundidad + 1, lectura));
      }
    }
  }
  return segmentos;
}

/**
 * ¿Hay fuera de las comillas simples algo que recoja la salida de una orden o vuelva a evaluar un texto? Sustituciones
 * de orden y de proceso, grupos, `eval`, `printf -v` (su destino se evalúa) y, en PowerShell, cualquier paréntesis.
 * @param {string} texto @param {boolean} esPs @returns {boolean}
 */
function puedeCapturarSalida(texto, esPs) {
  let visible = '', comilla = '';
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (comilla === "'") { if (c === "'") comilla = ''; continue; }
    if (c === '\\' && !esPs) { i++; continue; }
    if (c === '"') { comilla = comilla ? '' : '"'; continue; }
    if (c === "'" && !comilla) { comilla = "'"; continue; }
    // Entre comillas dobles solo actúan las sustituciones
    if (comilla === '"' && !(c === '`' && !esPs) && !(c === '$' && texto[i + 1] === '(')) continue;
    visible += c;
    if (c === '$' && texto[i + 1] === '(') return true;
  }
  if (esPs) return /[({]|\b(?:iex|invoke-expression)\b/i.test(visible);
  return /`|[<>]\(|[()]|(?:^|[\s;&|])\{\s|\beval\b|\bprintf\s+-v|\b(?:done|fi|esac)\s*\|/.test(visible);
}

/** @typedef {{ argv: string[], tramos: { desde: number, hasta: number }[] }} Cita */

/** Órdenes que filtran texto y no ejecutan nada de lo que reciben */
const FILTROS_SIN_EJECUCION = new Set(['head', 'tail', 'sort', 'uniq', 'wc', 'cut', 'grep', 'egrep', 'fgrep', 'rg', 'more', 'less', 'select-object', 'measure-object']);
/** Órdenes para las que un texto citado es un patrón o un mensaje, no algo que se vaya a ejecutar */
const BUSCADORES = new Set(['grep', 'egrep', 'fgrep', 'rg', 'select-string', 'sls', 'findstr']);
const MUESTRAN_TEXTO = new Set(['echo', 'printf', 'write-output', 'write-host']);

/** ¿Trata esta orden sus textos citados solo como datos? @param {string[]} argv @param {string} citado @returns {boolean} */
function soloManejaDatos(argv, citado) {
  const i = argv.findIndex((x) => !/^[A-Za-z_][A-Za-z0-9_]*=/.test(x));
  if (i < 0) return false;   // solo asignaciones: su valor puede ejecutarse después (`PROMPT_COMMAND=…`)
  const a = argv.slice(i);
  const v = normalizarVerbo(a[0] ?? '');
  if (BUSCADORES.has(v) || MUESTRAN_TEXTO.has(v)) return true;
  if (v === 'awk' || v === 'gawk') return !/system|getline|\|/.test(citado);
  if (v !== 'git') return false;
  return /^(commit|log)$/.test(a[1] ?? '') || (a[1] === 'grep' && !a.some((x) => /^(-O|--open-files-in-pager)/.test(x)));
}

/**
 * El texto de la orden con los patrones de búsqueda y los mensajes de commit tapados, para las comprobaciones que miran el texto
 * entero (spec 2026-12-28-beta4-tanda-4, CA-002-04). Solo si TODA la orden es de las que no pueden ejecutar lo que manejan; ante
 * cualquier sustitución, grupo, here-doc, barra invertida ante una comilla o redirección a un archivo, el texto vuelve igual.
 * @param {string} cmd @returns {string}
 */
export function textoSinDatosCitados(cmd) {
  const texto = String(cmd ?? '');
  if (texto.length > MAX_TEXTO || /\\['"]|<<|\$\(|<\(|`/.test(texto)) return texto;
  /** @type {Cita[]} */ const citas = [];
  const segs = segmentar(texto, 0, 'literal', citas);
  const inofensivo = (/** @type {Segmento} */ s) => {
    const v = normalizarVerbo(s.argv[0] ?? '');
    return s.redirs.every(esDestinoNulo) && (BUSCADORES.has(v) || FILTROS_SIN_EJECUCION.has(v) || v === 'cd'
      || (v === 'git' && /^(add|status|commit|grep|log|diff|show)$/.test(s.argv[1] ?? '')));
  };
  if (!segs.every(inofensivo)) return texto;
  const tramos = citas.filter((c) => !MUESTRAN_TEXTO.has(normalizarVerbo(c.argv[0] ?? ''))).flatMap((c) => c.tramos);
  // Un paréntesis o una llave fuera de las comillas agrupa órdenes, y la salida del grupo puede ir a cualquier sitio
  let fuera = texto;
  for (const x of tramos) fuera = fuera.slice(0, x.desde) + ' '.repeat(x.hasta - x.desde) + fuera.slice(x.hasta);
  return /[(){}]/.test(fuera.replace(/"[^"]*"|'[^']*'/g, '')) ? texto : fuera;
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
  // /cygdrive/c/x y /c/x (MSYS, Git Bash), y /mnt/c/x (el subsistema Linux)
  if ((m = /^\/(?:cygdrive|mnt)\/([a-zA-Z])(\/.*)?$/i.exec(u)) ?? (m = /^\/([a-zA-Z])(\/.*)?$/.exec(u))) return `${m[1].toUpperCase()}:${m[2] ?? '/'}`;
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
  // Las plantillas (`.env.example`, `.env.local.example`) no llevan secretos
  if (/^\.env(\..*)?$/i.test(limpio) && !/^\.env(\.[A-Za-z0-9_-]+)*\.(example|template|sample)$/i.test(limpio)) return true;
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
  // La barra invertida separa carpetas en Windows y escapa en otros: se miran las dos lecturas (`.e\nv` es `.env`)
  const formas = glob.includes('\\') ? [glob, glob.replace(/\\(.)/g, '$1')] : [glob];
  return formas.flatMap((f) => f.toLowerCase().split(/[\\/{},\s]+/)).some((p) => {
    const t = p.replace(/^\*+/, '').length === 0 ? '' : p;
    if (t === '') return false;
    if (/^\.env(\.[a-z0-9_-]+)*\.(example|template|sample)$/.test(t)) return false;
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
  ['.cursor', 'mcp.json'],
  ['.devin', 'mcp_config.json'],
  ['.devin', 'mcp_config.local.json'],
]);

/** Carpetas enteras (ellas y todo lo de dentro): agentes, comandos, skills y hooks o plugins de cada herramienta */
const CARPETAS_DE_HERRAMIENTAS = Object.freeze([
  ['.codex', 'agents'],
  ['.agents', 'agents'], ['.agents', 'skills'],
  ['.gemini', 'agents'], ['.gemini', 'commands'], ['.gemini', 'skills'],
  ['.github', 'agents'], ['.github', 'skills'], ['.github', 'hooks'],
  ['.cursor', 'agents'], ['.cursor', 'skills'], ['.cursor', 'hooks'],
  ['.devin', 'skills'],
  ['.opencode', 'agents'], ['.opencode', 'skills'], ['.opencode', 'plugins'], ['.opencode', 'plugin'],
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
 * Lo que dentro de la carpeta personal se ejecuta al abrir una sesión, o configura herramientas que ejecutan órdenes (spec
 * 2026-12-04-guardian-escapes-y-otras-ordenes, CA-004-02). Rutas relativas a esa carpeta, en minúsculas.
 */
const ARRANQUE_EN_LA_CASA = Object.freeze([
  /^\.(bashrc|bash_profile|bash_login|bash_logout|bash_aliases|profile|zshrc|zshenv|zprofile|zlogin|zlogout|kshrc|cshrc|tcshrc|xprofile|xinitrc)$/,
  /^\.config\/(fish(\/(config\.fish|(conf\.d|functions)(\/.*)?))?|autostart(\/.*)?|git\/config|powershell(\/[^/]*profile\.ps1)?)$/,
  /^\.(gitconfig|claude\.json)$/,
  /^(onedrive[^/]*\/)?(documents|documentos|my documents)\/(windows)?powershell(\/[^/]*profile\.ps1)?$/,
  /^appdata\/roaming\/microsoft\/windows\/start menu\/programs\/startup(\/.*)?$/,
]);
/** Las formas de empezar una ruta «dentro de la carpeta personal» */
const DENTRO_DE_LA_CASA = /^(~[\w.-]*|\$\{?home\}?|\$env:(home|userprofile)|\$\{env:(home|userprofile)\}|%userprofile%|%homedrive%%homepath%|%home%|([a-z]:|\/mnt\/[a-z]|\/cygdrive\/[a-z]|\/[a-z])?\/(users|home)\/[^/]+|\/root)\//i;

/**
 * ¿Es un archivo que arranca la sesión de la persona o configura sus herramientas (perfiles de la terminal, carpeta de inicio,
 * `~/.claude.json`, la configuración global del control de versiones)? Uno del mismo nombre dentro de un proyecto no cuenta.
 * @param {string} ruta
 */
export function esArchivoPersonalDeArranque(ruta) {
  const p = posix(ruta).trim();
  if (/^\$(profile|\{profile\})(\.[A-Za-z]+)?$/i.test(p)) return true;
  if (/\/microsoft\/windows\/start menu\/programs\/startup(\/|$)/i.test(p)) return true;
  if (/^\/etc\/(profile|profile\.d|bash\.bashrc|zshrc|zsh)(\/|$)/i.test(p)) return true;
  const m = DENTRO_DE_LA_CASA.exec(p);
  if (!m) return false;
  const resto = segmentosNormalizados(p.slice(m[0].length)).join('/');
  return ARRANQUE_EN_LA_CASA.some((re) => re.test(resto));
}

const MOTIVO_ARRANQUE = 'un archivo que arranca tu sesión o configura tus herramientas (perfil de la terminal, carpeta de inicio, ~/.claude.json o la configuración global de git)';

/**
 * S-05 (spec 2026-12-04-guardian-cierre-de-seguridad): la herramienta de escritura reemplaza el archivo entero. Si el estado del flujo
 * que ya existe guarda la aprobación o la etapa, reemplazarlo las borra o las cambia aunque el texto nuevo no las nombre.
 * @param {string} rutaRelativa  relativa al proyecto @param {string|null} contenidoActual  lo que hay hoy en el archivo, o null si no existe
 * @returns {string|null}
 */
export function motivoReemplazoDeEstado(rutaRelativa, contenidoActual) {
  if (!esEstadoDelProyecto(rutaRelativa) || contenidoActual === null) return null;
  return tocaCamposDelEstado(String(contenidoActual))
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
  ['.claude'], ['.sdd'], ['.sdd', 'integraciones'], ['.sdd', 'memoria'], ['.fragua'], ['.fragua', 'guardian'],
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
  if (esInterruptorDeIntegraciones(segs)) return true;
  // El nivel del CircuitBreaker y el registro firmado de aprobaciones: un agente no tiene motivo para escribirlos
  if (segs.length === 2 && segs[0] === '.sdd' && (segs[1] === 'execution-level.json' || segs[1] === 'aprobaciones.jsonl')) return true;
  // Los ejemplos que acuerda una persona (ADR-103): los añade con `fragua ejemplos` y los firma ella
  if (segs.length >= 2 && segs[0] === '.sdd' && segs[1] === 'ejemplos') return true;
  // El historial de cierres dice qué rige (`fragua vigente`) y qué defecto está cerrado: lo escribe Fragua al cerrar
  if (segs.length >= 2 && segs[0] === '.sdd' && segs[1] === 'historial') return true;
  // La memoria que escribe una máquina (el hook de memoria y el ciclo) vuelve al prompt del implementador (ADR-77): el agente no la
  // escribe. Las notas en Markdown de `.sdd/memoria/` (constitución, memoria por agente) siguen siendo suyas
  if (segs.length === 3 && segs[0] === '.sdd' && segs[1] === 'memoria' && /^(indice\.jsonl|memoria\.db(-wal|-shm|-journal)?)$/.test(segs[2])) return true;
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

// ── La protección no se baja sin una persona (spec 2026-12-05-proteccion-que-no-se-baja, ADR-66) ─────────────

/**
 * ¿Es la configuración de un proyecto (`.sdd/sdd.config.yaml`, a cualquier profundidad)? Dentro están las exigencias de
 * protección: las secciones `sandbox:` y `modo:`.
 * @param {string} ruta  relativa al proyecto
 */
export function esConfiguracionDelMotor(ruta) {
  const segs = segmentosNormalizados(ruta);
  return segs[segs.length - 1] === 'sdd.config.yaml' && segs[segs.length - 2] === '.sdd';
}

/**
 * Las secciones `sandbox:` y `modo:` de primer nivel de la configuración, sin comentarios ni líneas vacías: lo que se compara
 * antes y después de una escritura. No interpreta el archivo: cualquier cambio de una de sus líneas cuenta.
 * @param {string} texto
 */
export function seccionesDeProteccion(texto) {
  const lineas = String(texto ?? '').replace(/^﻿+/, '').replace(/\r\n?/g, '\n').split('\n');
  /** @type {string[]} */ const salida = [];
  let dentro = false;
  for (const l of lineas) {
    if (/^\S/.test(l) && !l.startsWith('#')) dentro = /^["']?(sandbox|modo|integraciones)["']?\s*:/.test(l);
    if (!dentro) continue;
    const sin = (/["']/.test(l) ? l : l.replace(/(^|\s)#.*$/, '')).trimEnd();
    if (sin.trim() !== '' && !sin.trim().startsWith('#')) salida.push(sin);
  }
  return salida.join('\n');
}

const MOTIVO_CAMBIO_DE_PROTECCION = 'cambiar las exigencias de protección (sandbox: o modo:) o la sección integraciones: de .sdd/sdd.config.yaml: ese cambio lo hace el dueño del proyecto a mano';
const MOTIVO_CAMBIO_ILEGIBLE = 'cambiar .sdd/sdd.config.yaml de una forma cuyo resultado no se puede saber de antemano, y ahí están las exigencias de protección (sandbox:, modo: e integraciones:)';
const MOTIVO_CONFIGURACION = 'reemplazar, editar en su sitio, mover, borrar o restaurar .sdd/sdd.config.yaml, donde están las exigencias de protección (sandbox:, modo: e integraciones:): ese cambio lo hace el dueño del proyecto a mano';
const MOTIVO_CONFIGURACION_ANADIDA = 'añadir a .sdd/sdd.config.yaml líneas que tocan las exigencias de protección (sandbox:, modo: o integraciones:): ese cambio lo hace el dueño del proyecto a mano';
const MOTIVO_ORDEN_DE_CONFIGURACION = 'cambiar con una orden de Fragua las exigencias de protección (sandbox:, modo: o integraciones:) de .sdd/sdd.config.yaml: ese cambio lo hace el dueño del proyecto';
/** Una clave de las secciones de protección en un texto que se añade o en una línea de un parche */
const CLAVE_AL_ANADIR = /(sandbox|modo|requerido|runtime|riesgo|datos|integraciones|_destinos|_host)["']?[ \t]*:/i;
const CLAVE_EN_PARCHE = /^[+-]["']?(sandbox|modo|integraciones)\b|(requerido|runtime|riesgo|datos|sandbox|_modo|_destinos|_host)["']?[ \t]*:/i;
/** `.sdd/integraciones/apagado`, a cualquier profundidad: mientras existe, no se publica nada (CA-005-01) */
const esInterruptorDeIntegraciones = (/** @type {string[]} */ segs) => segs.length >= 3 && segs[segs.length - 1] === 'apagado' && segs[segs.length - 2] === 'integraciones' && segs[segs.length - 3] === '.sdd';

/**
 * El texto que quedaría en el archivo tras una escritura o una edición, o null si no se puede saber.
 * @param {string} antes
 * @param {any} entrada  la de la herramienta: `edits[]`, `old_string`/`new_string` (con sus otros nombres) o `content`
 * @returns {string|null}
 */
export function textoResultante(antes, entrada) {
  const plano = (/** @type {unknown} */ v) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n') : null);
  const uno = (/** @type {any} */ o, /** @type {string[]} */ nombres) => { for (const n of nombres) if (typeof o?.[n] === 'string') return plano(o[n]); return null; };
  const aplicar = (/** @type {string} */ t, /** @type {any} */ e) => {
    const viejo = uno(e, ['old_string', 'oldString', 'oldText', 'old_text']);
    const nuevo = uno(e, ['new_string', 'newString', 'newText', 'new_text']);
    if (viejo === null || nuevo === null) return null;
    if (viejo === '') return t === '' ? nuevo : null;
    const i = t.indexOf(viejo);
    if (i === -1) return null;
    if (e.replace_all === true || e.replaceAll === true || Number(e.expected_replacements) > 1) return t.split(viejo).join(nuevo);
    return t.slice(0, i) + nuevo + t.slice(i + viejo.length);
  };
  if (Array.isArray(entrada?.edits)) {
    /** @type {string|null} */ let t = plano(antes);
    for (const e of entrada.edits) { if (t === null) return null; t = aplicar(t, e); }
    return t;
  }
  if (['old_string', 'oldString', 'oldText', 'old_text'].some((n) => typeof entrada?.[n] === 'string')) return aplicar(/** @type {string} */ (plano(antes)), entrada);
  return uno(entrada, ['content', 'contents', 'file_text', 'fileText', 'file_content', 'fileContent']);
}

/**
 * Para una escritura o edición sobre la configuración que ya existe: ¿cambia las secciones de protección? Crear el archivo
 * cuando no existe no baja nada. Lo que no se puede saber de antemano se detiene.
 * @param {string} rutaRelativa @param {string|null} antes  lo que hay hoy, o null si no existe @param {string|null} despues
 * @returns {string|null}
 */
export function motivoCambioDeProteccion(rutaRelativa, antes, despues) {
  if (!esConfiguracionDelMotor(rutaRelativa) || antes === null) return null;
  if (despues === null) return MOTIVO_CAMBIO_ILEGIBLE;
  return seccionesDeProteccion(antes) === seccionesDeProteccion(despues) ? null : MOTIVO_CAMBIO_DE_PROTECCION;
}

/**
 * Un parche (`*** Begin Patch`): borra, mueve o vuelve a crear la configuración, o cambia una línea de las de protección.
 * @param {string} parche @param {(ruta: string) => string} aRelativa @param {(ruta: string) => boolean} existe
 * @returns {string|null}
 */
export function motivoParcheSobreProteccion(parche, aRelativa, existe) {
  let enConfiguracion = false;
  for (const linea of String(parche ?? '').split(/\r?\n/)) {
    const m = /^\*\*\* (Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/.exec(linea);
    if (m) {
      const config = esConfiguracionDelMotor(aRelativa(m[2]));
      if (m[1] === 'Move to') { if (config || enConfiguracion) return MOTIVO_CONFIGURACION; continue; }
      enConfiguracion = config && m[1] === 'Update File';
      if (config && (m[1] === 'Delete File' || (m[1] === 'Add File' && existe(m[2])))) return MOTIVO_CONFIGURACION;
      continue;
    }
    if (/^\*\*\* End Patch/.test(linea)) enConfiguracion = false;
    else if (enConfiguracion && /^[+-]/.test(linea) && CLAVE_EN_PARCHE.test(linea)) return MOTIVO_CAMBIO_DE_PROTECCION;
  }
  return null;
}

/** Nombre con el que el hook renombra una ruta real que cae dentro de la carpeta de estado de la persona */
export const MARCA_DE_ESTADO = '~estado-de-usuario';
const MOTIVO_ESTADO_DE_USUARIO = 'la carpeta de estado de tu usuario (clave de firma, modo registrado, cabeza de la cadena de informes y perfil): solo la cambia Fragua cuando tú se lo pides en tu terminal';
const VARIABLE_CASA_DE_FRAGUA = /^\$(\{(env:)?(fragua|forge)_home(?![a-z0-9_])[^}]*\}|(env:)?(fragua|forge)_home(?![a-z0-9_]))|^%(fragua|forge)_home%/;
const VARIABLE_DATOS_LOCALES = /^(\$(\{(env:)?localappdata(?![a-z0-9_])[^}]*\}|(env:)?localappdata(?![a-z0-9_]))|%localappdata%)/;

/** ¿Puede ser este segmento (quizá con comodines) uno de estos nombres? Un `*` no alcanza a un nombre con punto inicial. */
function puedeSer(/** @type {string|undefined} */ seg, /** @type {string[]} */ nombres) {
  if (seg === undefined) return false;
  if (!/[*?[]/.test(seg)) return nombres.includes(seg);
  const re = comodinARegex(seg);
  return re !== null && nombres.some((n) => re.test(n) && (!n.startsWith('.') || seg.startsWith('.')));
}

/**
 * ¿Nombra esta ruta la carpeta de estado de la persona o algo de dentro? La reconoce por la marca que pone el hook sobre las
 * rutas reales, por las variables que la señalan (FRAGUA_HOME, FORGE_HOME, LOCALAPPDATA), por `AppData/Local/fragua` (y el
 * nombre anterior) y por `.fragua`/`.forge` dentro de la carpeta personal. La copia del guardián de un proyecto no cuenta.
 * @param {string} ruta
 */
export function esEstadoDeUsuario(ruta) {
  const entera = posix(ruta).trim();
  const p = entera.toLowerCase();
  if (p === '') return false;
  if (p === MARCA_DE_ESTADO || p.startsWith(MARCA_DE_ESTADO + '/')) return true;
  if (VARIABLE_CASA_DE_FRAGUA.test(p)) return true;
  const datos = VARIABLE_DATOS_LOCALES.exec(p);
  if (datos && puedeSer(segmentosNormalizados(p.slice(datos[0].length))[0], ['fragua', 'forge'])) return true;
  const segs = segmentosNormalizados(p);
  for (let i = 0; i < segs.length; i++) {
    if (segs[i] === 'appdata' && segs[i + 1] === 'local' && puedeSer(segs[i + 2], ['fragua', 'forge'])) return true;
    if ((segs[i] === '.fragua' || segs[i] === '.forge') && (segs[i + 1] === 'integraciones' || segs[i + 1] === 'persona.json')) return true;
  }
  const casa = DENTRO_DE_LA_CASA.exec(entera + '/');
  if (!casa) return false;
  const resto = segmentosNormalizados(entera.slice(casa[0].length));
  return puedeSer(resto[0], ['.fragua', '.forge']) && !/^guardian(\.nuevo|\.viejo)?$/.test(resto[1] ?? '');
}

/** ¿Es una carpeta que CONTIENE la de estado (los datos locales de la persona)? Solo importa al borrarla o moverla. */
export function contieneEstadoDeUsuario(/** @type {string} */ ruta) {
  const entera = posix(ruta).trim().replace(/\/+$/, '');
  if (/^(\$\{?(env:)?localappdata\}?|%localappdata%)(\/\*)?$/i.test(entera)) return true;
  const casa = DENTRO_DE_LA_CASA.exec(entera + '/');
  if (!casa) return false;
  const resto = segmentosNormalizados(entera.slice(casa[0].length)).join('/');
  return resto === 'appdata' || resto === 'appdata/local';
}

/** Un programa escrito en la propia orden que nombra la carpeta de estado de la persona */
function codigoNombraElEstado(/** @type {string} */ t) {
  if (/(fragua|forge)_home/i.test(t)) return true;
  if (/(localappdata|appdata[\\/'", +]+local)/i.test(t) && /\b(fragua|forge)\b/i.test(t)) return true;
  return /(homedir|expanduser|userprofile|process\.env\.home|environ)/i.test(t) && /\.(fragua|forge)\b(?![\\/'", +]*guardian)/i.test(t);
}

/** Lo que registra una aprobación o un modo de riesgo desde un programa, sin pasar por la terminal de la persona */
const REGISTRA_DESDE_CODIGO = /\b(registrarAprobacion|aprobarConIdentidad|aprobarBajadaDeModo|guardarEstadoDeModo)\b/;
const MOTIVO_REGISTRO_DESDE_CODIGO = 'un programa en la propia orden que registra una aprobación o un modo de riesgo: eso lo hace la persona con "fragua aprobar" en su terminal';

/**
 * Archivos que un agente no debe LEER aunque no sean `.env`: credenciales de nube, de npm, de red y claves SSH. Separada de
 * `esSecreto` a propósito: `esSecreto` también decide las escrituras, y un `.npmrc` de proyecto es un archivo que el agente
 * puede tener que editar. (`id_rsa.pub` y similares son claves públicas: no cuentan.)
 * @param {string} ruta
 */
export function esLecturaSensible(ruta) {
  return esCredencialPorUbicacion(ruta) || esCredencialPorNombre(ruta);
}

/** Los nombres que marcan una plantilla: no llevan secretos */
const ES_PLANTILLA = /(^|[._-])(example|sample|template|schema|dist|ejemplo|plantilla)([._-]|$)/;
/** Un archivo de datos llamado «credenciales» o «secretos», con su entorno si lo lleva. El código (`credentials.js`) no cuenta. */
const DATOS_DE_CREDENCIALES = /^\.?(credentials?|secrets?|credenciales|secretos)([._-](prod|production|dev|development|staging|stg|test|local|live|ci))?\.(json|ya?ml|toml|ini|txt|env|xml|properties|csv)$/;
const OTRAS_CREDENCIALES = [
  /^(service[-_]?account|serviceaccount)([._-][a-z0-9_-]+)?\.json$/, /-firebase-adminsdk[-_].*\.json$/, /^client[-_]secrets?.*\.json$/,
  /^application_default_credentials\.json$/, /^gcp[-_]?key.*\.json$/,
  /^\.(htpasswd|vault-token|terraformrc|envrc|credentials|secrets)$/, /^terraform\.rc$/, /^\.dev\.vars(\.[a-z0-9_-]+)?$/,
  /.\.tfstate(\.backup)?$/, /.\.tfvars$/, /(^|.\.)kubeconfig$/,
  // `prod.env`, `secrets.env`: un solo nombre delante (`import.meta.env` no es un archivo)
  /^[a-z0-9_-]+\.env$/,
];
/** Palabras que en realidad son código, no archivos: `grep -r process.env src` */
const NO_SON_ARCHIVOS_ENV = new Set(['process.env', 'meta.env', 'deno.env', 'bun.env']);
/** Contenedores de claves privadas */
const EXTENSION_DE_CLAVE = /.\.(pem|key|ppk|p12|pfx|p8|jks|keystore)$/;

/**
 * Nombres habituales de archivo de credenciales o de clave, estén donde estén (estándar S4). Las plantillas y los certificados
 * o claves públicas se siguen leyendo. Solo decide la LECTURA: escribirlos no cambia.
 * @param {string} ruta
 */
export function esCredencialPorNombre(ruta) {
  const entera = posix(ruta);
  // Un texto que acaba en barra no es un archivo (`sed 's/a/b.key/'`), ni un patrón que excluye (`!*.pem`)
  if (entera.endsWith('/') || entera.startsWith('!')) return false;
  const segs = segmentosNormalizados(entera);
  const nombre = segs[segs.length - 1] ?? '';
  const padre = segs[segs.length - 2] ?? '';
  if (nombre === 'auth.json') return padre === '.codex' || padre === '.composer';
  if (ES_PLANTILLA.test(nombre) || NO_SON_ARCHIVOS_ENV.has(nombre)) return false;
  // Los flujos de CI y las plantillas de un chart llevan referencias a secretos, no sus valores
  if (/\.ya?ml$/.test(nombre) && (segs.includes('.github') || segs.includes('templates'))) return false;
  if (DATOS_DE_CREDENCIALES.test(nombre) || OTRAS_CREDENCIALES.some((re) => re.test(nombre))) return true;
  if (!EXTENSION_DE_CLAVE.test(nombre)) return false;
  const tronco = nombre.slice(0, nombre.lastIndexOf('.'));
  if (/(^|[._-])(pub|public)([._-]|$)/.test(tronco)) return false;
  if (/priv|key|clave/.test(tronco)) return true;
  // `.pem` guarda a menudo certificados, que son públicos
  return !(nombre.endsWith('.pem') && /(cert|chain|crt|root|(^|[._-])ca([._-]|$)|^cacert)/.test(tronco));
}

/**
 * Credenciales reconocidas por su carpeta o por un nombre que no admite duda.
 * @param {string} ruta
 */
export function esCredencialPorUbicacion(ruta) {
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
  if (esEstadoDeUsuario(rel) || esEstadoDeUsuario(ruta)) return MOTIVO_ESTADO_DE_USUARIO;
  if (esSecreto(rel) || esSecreto(ruta)) return 'un archivo de secretos';
  if (esInterruptorDeIntegraciones(segmentosNormalizados(rel))) return 'el archivo que mantiene apagadas las integraciones: quitarlo o cambiarlo lo hace la persona';
  if (esRutaCriticaDelGuardian(rel)) return 'la configuración o los archivos del propio guardián';
  if (esArchivoPersonalDeArranque(rel) || esArchivoPersonalDeArranque(ruta)) return MOTIVO_ARRANQUE;
  // Solo la parte que cae dentro del proyecto: un `~1` en la carpeta del propio proyecto (C:\Users\RUNNER~1\…, o cualquier
  // usuario con más de 8 caracteres) no debe bloquear todas sus escrituras. Fuera del proyecto se mira la ruta completa.
  const dentro = !rel.startsWith('..') && !/^([a-zA-Z]:)?[\\/]/.test(rel);
  if (esNombreCorto(dentro ? rel : ruta)) return 'un nombre corto 8.3 que puede apuntar a un archivo protegido';
  if (protegidaConfig && protegidaConfig(rel)) return 'la configuración protegida de calidad';
  return null;
}

// ── Análisis por verbo ──────────────────────────────────────────────────────────────────────

const ENVOLTORIOS = new Set(['sudo', 'doas', 'command', 'builtin', 'nohup', 'time', 'exec', 'env', 'nice', 'xargs', 'call', 'start', 'cmd.exe',
  // spec 2026-12-05-guardian-segunda-ronda, CA-003-03 (`flock`, `script`, `watch` y `parallel` tienen además su forma propia en `desenvolver`)
  'chronic', 'coproc', 'strace', 'ltrace', 'watch', 'parallel', 'flock', 'script',
  // H6 del barrido V1: ejecutan la orden que les sigue sin cambiarla
  'busybox', 'stdbuf', 'setsid', 'ionice', 'taskset', 'timeout', 'unbuffer', 'chroot',
  // el subsistema Linux de Windows (con sus opciones propias, ver `ordenDeWsl`) y otros que anteponen permisos o consola
  'wsl', 'winpty', 'pkexec']);
/** Envoltorios cuyo primer argumento que no es bandera es un valor (duración, prioridad, máscara), no la orden */
const ENVOLTORIOS_CON_VALOR = new Set(['timeout', 'nice', 'ionice', 'taskset']);
const VALOR_NUMERICO = /^(\d+(\.\d+)?[smhd]?|0x[0-9a-f]+|-?\d+)$/i;
/** Palabras de la sintaxis de la shell que preceden a una orden (`{ rm …; }`, `! rm …`, `then rm …`, `return rm …`): no son el verbo */
/** La variable de un `foreach (… in …)` de PowerShell, con o sin tipo delante */
const CABEZA_DE_RECORRIDO = /^(?:\[[^$]*\])?\$/;
/** Lo que puede ir entre el cierre de un grupo y su tubería sin quitarle la salida: redirigir los errores */
const SOLO_ERRORES = /^\s*(?:2>\s*&\s*1\s*|2>>?\s*(?:\/dev\/null|\$null|nul)\s*)*$/i;
const PALABRAS_DE_SINTAXIS = new Set(['{', '!', 'then', 'do', 'else', 'elif', 'if', 'while', 'until', 'return', 'throw', 'try', 'finally']);
const SHELLS_C = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh', 'powershell', 'pwsh', 'cmd']);
const INTERPRETES = new Set(['node', 'nodejs', 'python', 'python3', 'py', 'ruby', 'perl', 'php', 'deno', 'bun', 'osascript', 'awk', 'gawk', 'mawk', ...SHELLS_C]);
/** Verbos que ejecutan como código el texto que reciben (por argumento o por un here-doc) */
const EJECUTORES_DE_TEXTO = new Set([...INTERPRETES, 'eval', 'source', '.']);
const LECTORES = new Set(['cat', 'type', 'less', 'more', 'head', 'tail', 'bat', 'nl', 'strings', 'xxd', 'od', 'base64', 'grep', 'egrep', 'fgrep', 'rg', 'ag', 'awk', 'sed', 'sort', 'cut', 'uniq', 'tac', 'get-content', 'gc', 'select-string', 'sls', 'cp', 'copy', 'copy-item', 'cpi', 'scp', 'curl', 'wget', 'source', '.',
  // Lectores, codificadores y archivadores que la auditoría del 2026-12-01 encontró sin cubrir (spec guardian-entorno-y-exfiltracion, CA-003-01)
  'dd', 'hexdump', 'hd', 'format-hex', 'fhx', 'certutil', 'openssl', 'tar', 'zip', '7z', '7za', 'compress-archive', 'gzip', 'bzip2', 'xz', 'zstd',
  // Importadores de datos de PowerShell (spec 2026-12-05-guardian-segunda-ronda, CA-001-04)
  'import-csv', 'ipcsv', 'import-clixml', 'import-powershelldatafile']);

/** Órdenes que formatean, vacían o destruyen un disco, una partición o la papelera (CA-001-04) */
const VERBOS_QUE_DESTRUYEN_DISCOS = new Set(['format-volume', 'clear-disk', 'remove-partition', 'initialize-disk', 'clear-recyclebin']);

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
/**
 * Lectores en los que solo se mira el nombre del archivo (spec 2026-12-05-guardian-segunda-ronda, CA-003-02): sus argumentos con
 * sustituciones son corrientes (`jq --arg fecha "$(date)"`) y no se detienen por eso. En `jq` y `yq` el primero es el filtro.
 */
const LECTORES_POR_NOMBRE = new Set(['diff', 'cmp', 'comm', 'paste', 'rev', 'join', 'column', 'fold', 'shuf', 'tsort', 'jq', 'yq']);
const MOTIVO_ENTRADA_SECRETA = 'lectura de un archivo de secretos por una redirección de entrada';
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

/** Opciones cortas de curl que se llevan un valor, pegado o en la palabra siguiente: después de una de ellas no hay más opciones */
const CURL_CORTAS_CON_VALOR = new Set('AbcCdDeEFhHKmoPQrtTuUwxXyYz');

/**
 * Los archivos que `curl` lee para enviarlos (spec 2026-12-05-guardian-segunda-ronda, CA-002-01): con las opciones cortas sueltas,
 * agrupadas (`-sd @x`) o con el valor pegado (`-d@x`), y las que cargan cabeceras, formato, galletas o configuración de un archivo.
 * @param {string[]} args @returns {string[]}
 */
function archivosDeCurl(args) {
  /** @type {string[]} */ const rutas = [];
  const juzgar = (/** @type {string} */ opcion, /** @type {string} */ valor) => {
    const trasArroba = () => { const k = valor.indexOf('@'); if (k >= 0) rutas.push(valor.slice(k + 1).split(';')[0]); };
    if (['-d', '--data', '--data-binary', '--data-ascii', '--data-urlencode', '--url-query', '--json'].includes(opcion)) trasArroba();
    // `--variable nombre@archivo` carga el archivo; `nombre=texto@más` es un texto
    else if (opcion === '--variable') { if (/^[^=]*@/.test(valor)) trasArroba(); }
    else if (opcion === '-F' || opcion === '--form') {
      // `-F f=@a,b` adjunta varios archivos, y cada uno puede ir entre comillas
      const k = valor.indexOf('@');
      if (k >= 0) for (const uno of valor.slice(k + 1).split(',')) rutas.push(uno.split(';')[0].replace(/^"|"$/g, ''));
      const m = /=\s*<([^;]*)/.exec(valor); if (m) rutas.push(m[1]);
    }
    else if (['-H', '--header', '--proxy-header', '-w', '--write-out'].includes(opcion)) { if (valor.startsWith('@')) rutas.push(valor.slice(1)); }
    else if (['-T', '--upload-file', '-K', '--config', '--post-file', '--body-file'].includes(opcion)) rutas.push(valor);
    else if ((opcion === '-b' || opcion === '--cookie') && !valor.includes('=')) rutas.push(valor);
  };
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a.startsWith('--')) {
      const eq = a.indexOf('=');
      const opcion = (eq === -1 ? a : a.slice(0, eq)).toLowerCase();
      const valor = eq === -1 ? args[i + 1] : a.slice(eq + 1);
      if (valor !== undefined) juzgar(opcion, valor);
      continue;
    }
    if (!/^-[A-Za-z0-9#:]/.test(a)) continue;
    for (let k = 1; k < a.length; k++) {
      if (!CURL_CORTAS_CON_VALOR.has(a[k])) continue;
      const pegado = a.slice(k + 1);
      const valor = pegado !== '' ? pegado : args[i + 1];
      if (valor !== undefined) { juzgar('-' + a[k], valor); if (pegado === '') i++; }
      break;
    }
  }
  return rutas.filter((r) => r !== '' && r !== '-');
}

/**
 * Archivos que una orden de red manda como cuerpo (CA-002-01): `-d @ruta`, `-F nombre=@ruta;type=…`, `--data-urlencode n@ruta`,
 * `-T ruta`, `--upload-file ruta`, `--post-file=ruta`, `--body-file=ruta`, `-InFile ruta`. `@-` es la entrada estándar y no cuenta aquí.
 * Con `curl`, además, las opciones agrupadas o con el valor pegado.
 * @param {string[]} args @param {string} [verbo]
 * @returns {string[]}
 */
export function archivosComoCuerpo(args, verbo) {
  const rutas = verbo === 'curl' ? archivosDeCurl(args) : [];
  if (verbo === 'wget') {
    for (let i = 0; i < args.length; i++) {
      const a = args[i];
      const orden = a === '-e' || a === '--execute' ? args[i + 1] ?? '' : a.replace(/^(-e|--execute=)/, '');
      const cargado = /^(?:post|body)[_-]?file\s*=\s*(.+)$/i.exec(orden);
      if (cargado) rutas.push(cargado[1]);
      // `-i lista`, `-ilista` y las opciones largas que cargan un archivo, también abreviadas (`--post-fi=x`)
      if (/^-i./.test(a)) rutas.push(a.slice(2));
      else if (a === '-i') rutas.push(args[i + 1] ?? '');
      const larga = /^--(?:post|body|input)-f(?:i(?:le?)?)?(?:=([\s\S]*))?$/.exec(a);
      if (larga) rutas.push(larga[1] ?? args[i + 1] ?? '');
    }
  }
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    const eq = a.indexOf('=');
    const opcion = eq === -1 ? a : a.slice(0, eq);
    const valor = eq === -1 ? args[i + 1] : a.slice(eq + 1);
    if (valor === undefined) continue;
    const conArroba = CURL_CUERPO_ARROBA_CORTAS.has(opcion) || CURL_CUERPO_ARROBA_LARGAS.has(opcion.toLowerCase());
    // PowerShell admite el parámetro abreviado mientras no sea ambiguo (`-InFi`)
    const conRuta = CUERPO_RUTA_CORTAS.has(opcion) || CUERPO_RUTA_LARGAS.has(opcion.toLowerCase()) || (VERBOS_DE_DESCARGA_PS.has(verbo ?? '') && /^-infi(le?)?$/i.test(opcion));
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
  // exportadores y la transcripción de PowerShell (spec 2026-12-05-guardian-segunda-ronda, CA-004-01)
  'export-csv', 'epcsv', 'export-clixml', 'start-transcript',
  // editores y filtros que reescriben el archivo que se les da (H6)
  'ed', 'ex', 'vi', 'vim', 'nvim', 'nano', 'pico', 'emacs', 'sponge',
  // `rename` de util-linux y de perl (y sus otros nombres) renombra todos los archivos que se le dan (verificación 2026-12-05, N3)
  'rename', 'prename', 'perl-rename', 'rename.ul', 'rename.td']);
/** Verbos que, sobre un archivo, lo dejan con otro contenido entero (salvo que lleven la bandera de añadir: `tee -a`, `Out-File -Append`) */
const VERBOS_QUE_REEMPLAZAN = new Set(['tee', 'tee-object', 'set-content', 'sc', 'out-file', 'clear-content', 'clc', 'new-item', 'ni', 'truncate', 'shred', 'ln', 'install', 'export-csv', 'epcsv', 'export-clixml', 'start-transcript']);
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

/** Duplicar, cerrar o descartar una salida (`2>&1`, `>/dev/null`) no escribe en ningún archivo */
const SALIDAS_SIN_ARCHIVO = /\d*>&(?:\d+|-)(?![\w./\\-])|(?:\d|&)?>>?\s*(?:\/dev\/null|\$null|nul)(?![\w./\\-])/gi;
/** En un programa de Node o Python que no llega a una terminal ni compone código, una flecha o una comparación con un número no escriben */
const FLECHA_O_COMPARACION = /=>|>=?\s*\d+(?![\w./\\-])/g;
const LLEGA_A_UNA_TERMINAL = /system|exec|spawn|popen|subprocess|child_process|shell|`|\$\(|getattr|__\w|eval|\bos\b|\bpty\b|Deno|Bun/i;
const PROGRAMA_SIN_REDIRECCION = /^(node|nodejs|python[0-9.]*|py|deno|bun)$/;
/** `open('x')` y `open('x', 'r')` de Python, con la ruta escrita: solo leen */
const APERTURA_SOLO_LECTURA = /(?<![\w.])(?:io\.)?open\(\s*(['"])[^'"\\]*\1\s*(?:,\s*(?:mode\s*=\s*)?(['"])r[bt]?\2\s*)?(?:,\s*(?:encoding|errors|newline)\s*=\s*(['"])[\w.-]*\3\s*)*\)/g;

/** @param {string} verbo @param {string} a  un argumento de un intérprete */
function sinDescartes(verbo, a) {
  const t = a.replace(SALIDAS_SIN_ARCHIVO, ' ');
  return PROGRAMA_SIN_REDIRECCION.test(verbo) && !LLEGA_A_UNA_TERMINAL.test(t) ? t.replace(FLECHA_O_COMPARACION, ' ') : t;
}

/**
 * .sdd/estado.json decide en qué etapa está el proyecto y si la spec consta como aprobada: un agente no escribe a mano
 * spec_aprobado ni pipeline_step (hallazgos C-01/C-03/C-05, spec aprobacion-verificable-en-todos-los-caminos, CA-004-01).
 * Desde la spec 2026-12-05-guardian-campos-del-estado tampoco spec_del_ciclo, ciclo_desde ni avances_forzados (los escribe solo el motor)
 * ni, editadas a mano, plan_aprobado y product_design_aprobado (las escriben los comandos).
 * Protección por CONTENIDO, no del archivo entero: los comandos /sdd.* escriben otros campos de ese archivo. Es una red de
 * seguridad: una edición que no nombre el campo (un Edit con old_string «false,») no se ve; la defensa real es que fragua run
 * y la evidencia comprueban el registro firmado y no se fían del booleano.
 */
const CAMPOS_DE_APROBACION = /spec_aprobado|pipeline_step|spec_del_ciclo|ciclo_desde|avances_forzados/i;
/**
 * Confirmaciones que los propios comandos /sdd.* escriben con un programa en línea (aprobar el plan, confirmar el diseño): se
 * juzgan al editarlas a mano (herramienta de escritura, redirección, editor de líneas), no en el programa en línea, que el
 * guardián no distingue del de la orden. Spec 2026-12-05-guardian-campos-del-estado.
 */
const CAMPOS_DE_CONFIRMACION = /plan_aprobado|product_design_aprobado/i;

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
/** ¿Nombra el texto un campo de aprobación o una confirmación, tal cual o con escapes? (la edición directa del archivo) */
const tocaCamposDelEstado = (/** @type {string} */ t) => tocaCamposDeAprobacion(t) || CAMPOS_DE_CONFIRMACION.test(t) || CAMPOS_DE_CONFIRMACION.test(decodificarEscapes(t));
const MOTIVO_ESTADO = 'escribir spec_aprobado o pipeline_step (o spec_del_ciclo, ciclo_desde, avances_forzados, plan_aprobado, product_design_aprobado) en .sdd/estado.json: la aprobación de la spec la da el dueño con "fragua aprobar spec" y la etapa avanza con "fragua step"';
// E1-05 (P5): se compara normalizado; en Windows `.sdd/estado.json.`, `.sdd/estado.json::$DATA` y `.SDD/x/../estado.json` son el mismo archivo
export const esEstadoDelProyecto = (/** @type {string} */ rel) => segmentosNormalizados(rel).join('/') === '.sdd/estado.json';

/**
 * Para Write/Edit/MultiEdit: ¿el texto que se propone toca los campos de aprobación de .sdd/estado.json?
 * @param {string} rutaRelativa  relativa al proyecto @param {string} texto  contenido, old_string y new_string juntos
 * @returns {string|null}
 */
export function motivoEscrituraDeEstado(rutaRelativa, texto) {
  return esEstadoDelProyecto(rutaRelativa) && tocaCamposDelEstado(String(texto ?? '')) ? MOTIVO_ESTADO : null;
}

/**
 * Patrones de secretos en el CONTENIDO que se escribe (el guardián los usa para Write/Edit y para registrar sin filtrar).
 * Fuente única para el hook (`guardian/pre-tool-guard.js` los adopta en el subtrabajo 1B; hasta entonces conserva su copia).
 * @type {readonly { nombre: string, re: RegExp }[]}
 */
export const PATRONES_DE_SECRETO = Object.freeze([
  // Tras una comilla que CIERRA (`echo "TOKEN=" >> .env.example`) viene la orden siguiente, no un valor
  { nombre: 'contraseña asignada', re: /password\s*=\s*['"](?!\s+[>|;&])[^'"]{4,}/i },
  { nombre: 'secreto asignado', re: /secret\s*=\s*['"](?!\s+[>|;&])[^'"]{8,}/i },
  { nombre: 'api key asignada', re: /api[_-]?key\s*=\s*['"](?!\s+[>|;&])[^'"]{8,}/i },
  { nombre: 'token asignado', re: /token\s*=\s*['"](?!\s+[>|;&])[^'"]{10,}/i },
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

/** @type {Map<string, string>} Lo ya calculado: una orden larga repite las mismas palabras miles de veces. Acotado. */
const VERBOS_VISTOS = new Map();

/** @param {string} v */
const normalizarVerbo = (v) => {
  const clave = String(v);
  const visto = VERBOS_VISTOS.get(clave);
  if (visto !== undefined) return visto;
  const r = calcularVerbo(clave);
  if (clave.length <= 200) {
    if (VERBOS_VISTOS.size >= 2000) VERBOS_VISTOS.clear();
    VERBOS_VISTOS.set(clave, r);
  }
  return r;
};

/** @param {string} v */
const calcularVerbo = (v) => {
  const sinCaret = v.replace(/\^/g, '');
  if (sinCaret.includes('\\') && !/[:/]/.test(sinCaret)) {
    const junto = sinCaret.replace(/\\/g, '').toLowerCase();
    if (VERBOS_CONOCIDOS.has(junto)) return junto;
  }
  return posix(sinCaret).split('/').pop()?.toLowerCase().replace(/\.(exe|cmd|bat|ps1)$/, '') ?? '';
};

/**
 * Argumentos de un lector que no son archivos que lea: el destino de una copia, la salida de `openssl`, `curl` o `wget` y el patrón
 * de `Select-String`.
 * @param {string} verbo @param {string[]} args @param {string[]} objetivos @returns {Set<string>}
 */
function argumentosQueNoSeLeen(verbo, args, objetivos) {
  const r = new Set();
  const trasOpcion = (/** @type {RegExp} */ opcion) => args.forEach((a, k) => { if (opcion.test(a) && args[k + 1] !== undefined) r.add(args[k + 1]); });
  if (VERBOS_QUE_COPIAN.has(verbo) && objetivos.length >= 2) r.add(objetivos[objetivos.length - 1]);
  if (verbo === 'openssl') trasOpcion(/^-(out|keyout|writerand)$/);
  if (verbo === 'curl') trasOpcion(/^(-o|--output|--cacert)$/);
  if (verbo === 'wget') trasOpcion(/^(-O|--output-document)$/);
  if (verbo === 'select-string' || verbo === 'sls') {
    trasOpcion(/^-pattern$/i);
    if (!args.some((a) => /^-pattern$/i.test(a)) && objetivos.length >= 2) r.add(objetivos[0]);
  }
  return r;
}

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

/** Variables de PowerShell y de cmd que nombran la carpeta personal o una carpeta del sistema */
const SISTEMA_POR_VARIABLE = String.raw`(?:userprofile|home|homepath|systemroot|windir|programfiles\(x86\)|programfiles|programdata|appdata|localappdata|systemdrive|homedrive|allusersprofile|public)`;
/** Variables de una terminal de tipo Unix que nombran la carpeta personal, la actual o la del proyecto, también con un operador (`${HOME:?}`) */
const SHELL_POR_VARIABLE = '(?:home|pwd|oldpwd|userprofile|homepath|claude_project_dir|systemroot|windir|programfiles|programdata|appdata|localappdata)';
const PREFIJO_DE_CARPETA_ENTERA = new RegExp(String.raw`^(?:\$\{${SHELL_POR_VARIABLE}(?![A-Za-z0-9_])[^}]*\}|\$${SHELL_POR_VARIABLE}(?![A-Za-z0-9_:])`
  + String.raw`|\$\{env:${SISTEMA_POR_VARIABLE}\}|\$env:${SISTEMA_POR_VARIABLE}(?![A-Za-z0-9_])|%homedrive%%homepath%|%${SISTEMA_POR_VARIABLE}%`
  + String.raw`|~(?:\+|-|[A-Za-z_][\w.-]*)?)(?=/|$)`, 'i');

/** Segmentos de lo que sigue a la raíz de una ruta, con los `..` resueltos y sin los comodines finales que lo abarcan todo @param {string} resto */
function segmentosDeBorrado(resto) {
  /** @type {string[]} */ const segs = [];
  for (const s of resto.split('/')) {
    if (s === '' || s === '.') continue;
    if (s === '..' && segs.length > 0 && segs[segs.length - 1] !== '..') segs.pop(); else segs.push(s);
  }
  while (segs.length > 0 && /^(\*{1,2}|\.\*|\*\.\*)$/.test(segs[segs.length - 1])) segs.pop();
  return segs;
}

/** ¿Es la raíz, un disco, la carpeta personal, la actual o una de encima, o una carpeta del sistema? @param {string} ruta  con barras normales */
function carpetaQueNoSeArrasa(ruta) {
  const p = ruta.replace(PREFIJO_DE_CARPETA_ENTERA, '~');
  const raiz = /^([A-Za-z]:\/?|~|\/)?/.exec(p)?.[0] ?? '';
  const segs = segmentosDeBorrado(p.slice(raiz.length));
  if (segs.every((s) => s === '..')) return true;
  const primero = segs[0].toLowerCase();
  if (raiz === '/') {
    if (/^(etc|usr|bin|sbin|boot|lib|lib64|var|home|root|opt|sys|proc|dev|windows)$/.test(primero)) return true;
    if (primero === 'users') return segs.length <= 2;
    if (primero === 'mnt') return segs.length === 1 || (segs.length === 2 && segs[1].length === 1);
    return segs.length === 1 && /^(programdata|program files( \(x86\))?)$/.test(primero);
  }
  return /^[A-Za-z]:/.test(raiz) && /^(windows|program files( \(x86\))?|users|programdata)$/.test(primero);
}

/**
 * Lo mismo para una ruta de un entorno de tipo Unix dentro de Windows ya pasada a su unidad (`/c/Users` es `C:/Users`): la unidad, Windows y
 * las carpetas de los programas y de las personas; más adentro, solo lo que cae fuera del proyecto.
 * @param {string} conUnidad @param {string|undefined} relativa  la misma ruta medida contra el proyecto, si se sabe
 */
function unidadQueNoSeArrasa(conUnidad, relativa) {
  const m = /^[A-Za-z]:(\/.*)?$/.exec(posix(conUnidad));
  if (!m) return false;
  const segs = segmentosDeBorrado(m[1] ?? '');
  if (segs.every((s) => s === '..')) return true;
  const primero = segs[0].toLowerCase();
  if (primero === 'windows') return true;
  if (!/^(program files( \(x86\))?|programdata|users)$/.test(primero)) return false;
  if (segs.length <= (primero === 'users' ? 2 : 1)) return true;
  const rel = posix(relativa ?? conUnidad);
  return rel.startsWith('..') || esAbsoluta(rel);
}

/**
 * Objetivos de un borrado en bloque que arrasan (spec 2026-12-04-guardian-escapes-y-otras-ordenes, CA-002-01): raíz, disco, carpetas del
 * sistema, la personal, la actual y las de encima, nombradas a mano, con una variable (con o sin valor de respaldo) o con la ruta de un
 * entorno de tipo Unix dentro de Windows; y el proyecto entero o una carpeta que lo contiene, se escriba como se escriba.
 * @param {string} t @param {(ruta: string) => string} [aRelativa]
 */
function objetivoPeligroso(t, aRelativa) {
  const dada = conUnidadDeVariables(posix(t).trim());
  if (dada === '') return false;
  // `${X:-/}` borra `/` cuando X está vacía: se mira también el valor de respaldo
  const conRespaldo = dada.replace(/\$\{[A-Za-z_][A-Za-z0-9_]*:?[-=]([^{}]*)\}/g, '$1');
  const rel = aRelativa ? posix(aRelativa(t)) : undefined;
  // S-01: con la unidad delante (`C:/…`) rige lo mismo que con `/c/…`: de las carpetas de las personas y de los programas, más adentro
  // solo se detiene lo que cae fuera del proyecto. Sin saber dónde está el proyecto, todo
  // Lo que queda dentro del proyecto tiene que empezar por un nombre escrito: `proy/*` o `proy/$X` (vacía) son el proyecto entero
  const arrasable = (/** @type {string} */ r) => carpetaQueNoSeArrasa(r) && (!/^[A-Za-z]:\//.test(r)
    || unidadQueNoSeArrasa(r, rel) || rel === undefined || /^$|[*?[\]{}$%`]/.test(rel.split('/')[0]) || esEstadoDeUsuario(rel));
  if (arrasable(dada) || (conRespaldo !== dada && conRespaldo !== '' && arrasable(conRespaldo))) return true;
  const conUnidad = aRutaDeWindows(dada, { plataforma: 'win32' });
  if (conUnidad !== dada && unidadQueNoSeArrasa(conUnidad, rel)) return true;
  return rel !== undefined && /^(\.\.(\/\.\.)*\/?)?$/.test(rel);
}

/** `$HOMEDRIVE$HOMEPATH` es la carpeta personal y `$HOMEDRIVE` o `$SystemDrive`, la unidad (CA-003-03) */
function conUnidadDeVariables(/** @type {string} */ p) {
  return p.replace(/^(\$\{?(env:)?homedrive\}?|%homedrive%)(\$\{?(env:)?homepath\}?|%homepath%)/i, '~')
    .replace(/^(\$\{?(env:)?(homedrive|systemdrive)\}?|%(homedrive|systemdrive)%)(?=\/|$)/i, 'C:');
}

/**
 * ¿Nombran estas órdenes de `git add` solo archivos o carpetas concretos del proyecto? Un comodín, una variable, una ruta especial de
 * git (`:…`), la carpeta personal, una ruta que sube o sale del proyecto o una lista leída de un archivo pueden ser todo.
 * @param {string[]} args @param {string[]} objetivos @param {(r: string) => string} aRelativa
 */
function sonRutasConcretas(args, objetivos, aRelativa) {
  if (objetivos.length === 0 || args.some((a) => /^--pathspec-from-file(=|$)/i.test(a))) return false;
  return objetivos.every((o) => {
    if (/[*?[\]{}$%`]|^[:~@]/.test(o)) return false;
    const rel = posix(aRelativa(o));
    return !esAbsoluta(rel) && !/(^|\/)\.\.(\/|$)/.test(rel) && !/(^|[\\/])\.\.([\\/]|$)/.test(o);
  });
}

/** ¿Es el proyecto entero, escrito como `.`, como la raíz del repositorio o como un comodín que lo abarca? */
function esElProyectoEntero(/** @type {string} */ t, /** @type {(r: string) => string} */ aRelativa) {
  if (/^:(\/\*?)?$/.test(t) || t === '*') return true;
  const rel = posix(aRelativa(t)).replace(/^(\.\/)+/, '').replace(/\/+$/, '');
  return rel === '' || rel === '.';
}

/**
 * ¿Es una carpeta que no se mueve: la raíz, un disco, una del sistema, la de una persona, la de trabajo, una de encima o el
 * proyecto entero? Lo que cuelga de ellas sí se mueve (CA-003-04).
 * @param {string} t @param {(r: string) => string} aRelativa
 */
function esCarpetaEntera(t, aRelativa) {
  const p = conUnidadDeVariables(posix(t).trim()).replace(PREFIJO_DE_CARPETA_ENTERA, '~');
  if (p === '') return false;
  const conUnidad = aRutaDeWindows(p, { plataforma: 'win32' });
  const raiz = /^([A-Za-z]:\/?|~|\/)?/.exec(conUnidad)?.[0] ?? '';
  if (raiz === '' && /[*?[]/.test(conUnidad)) return false;
  const segs = segmentosDeBorrado(conUnidad.slice(raiz.length));
  if (segs.every((s) => s === '..')) return true;
  const primero = segs[0].toLowerCase();
  if (raiz !== '' && raiz !== '~' && /^(users|home|windows|program files( \(x86\))?|programdata|etc|usr|bin|sbin|lib|var|boot|root)$/.test(primero)) {
    if (segs.length <= (primero === 'users' || primero === 'home' ? 2 : 1)) return true;
  }
  return /^(\.\.(\/\.\.)*\/?)?$/.test(posix(aRelativa(t)));
}

/** Carpetas que las herramientas de construcción y de pruebas vuelven a crear */
const CARPETA_QUE_SE_REGENERA = /^(\.\/)?(dist|build|out|coverage|node_modules|\.next|\.nuxt|\.turbo|\.cache|\.parcel-cache|target|tmp|__pycache__|\.pytest_cache)\/?$/;

/**
 * Archivos en los que un programa escribe su salida cuando se le nombra (spec 2026-12-05-guardian-segunda-ronda, CA-004-01):
 * `sort -o`, el segundo archivo de `uniq` y de `xxd -r`, `openssl -out`, `certutil -decode` y `yq -i`.
 * @param {string} verbo @param {string[]} args @param {string[]} objetivos @returns {string[]}
 */
function salidasNombradas(verbo, args, objetivos) {
  const archivos = () => objetivos.filter((o) => !/^\d+$/.test(o));
  if (verbo === 'sort') {
    return args.flatMap((a, i) => {
      if (a.startsWith('--output=')) return [a.slice(9)];
      const m = /^-(?!-)[A-Za-z]*o(.*)$/.exec(a);
      if (a !== '--output' && !m) return [];
      return [m && m[1] !== '' ? m[1] : args[i + 1] ?? ''];
    });
  }
  if (verbo === 'uniq' || (verbo === 'xxd' && args.some((a) => /^-[A-Za-z]*r/.test(a)))) { const f = archivos(); return f.length >= 2 ? [f[f.length - 1]] : []; }
  if (verbo === 'openssl') return args.flatMap((a, i) => (a === '-out' ? [args[i + 1] ?? ''] : a.startsWith('-out=') ? [a.slice(5)] : []));
  if (verbo === 'certutil' && args.some((a) => /^[-/](decode|encode|decodehex|encodehex|urlcache)$/i.test(a))) return objetivos.length >= 2 ? [objetivos[objetivos.length - 1]] : [];
  if (verbo === 'yq' && args.some((a) => a === '--inplace' || /^-[A-Za-z]*i$/.test(a))) return objetivos.filter((o, i) => !(i === 0 && /^(e|ea|eval|eval-all)$/.test(o))).slice(1);
  return [];
}

/** Como `objetivoPeligroso`, pero una carpeta de dentro del proyecto es trabajo ordinario aunque su ruta entera pase por las del sistema */
function arrasaFueraDelProyecto(/** @type {string} */ t, /** @type {(r: string) => string} */ aRelativa) {
  const rel = posix(aRelativa(t));
  const deDentro = rel !== '' && !rel.startsWith('..') && !esAbsoluta(rel) && !carpetaQueNoSeArrasa(rel);
  return !deDentro && objetivoPeligroso(t, aRelativa);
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

/**
 * La variable que la orden fija al principio con un valor literal (`S=/tmp/s; cd "$S"`), si nada más de la orden puede cambiarla:
 * su nombre solo vuelve a aparecer como `$S` o `${S}` y no hay `eval`, `source` ni órdenes que asignen (CA-002-06).
 * @param {string} cmd @returns {{ nombre: string, valor: string }|null}
 */
function variableLiteral(cmd) {
  const m = /^\s*([A-Za-z_]\w*)=([A-Za-z0-9_./-]+)[ \t]*(?:;|&&|\n)/.exec(cmd);
  if (!m) return null;
  const [todo, nombre, valor] = m;
  const resto = cmd.slice(todo.length);
  if (new RegExp(`(?<!\\$|\\$\\{)\\b${nombre}\\b|\\$\\{${nombre}(?!\\})`).test(resto)) return null;
  if (/\b(eval|source|read|readarray|mapfile|unset|declare|typeset|local|export|printf|getopts|let)\b|(^|[;&|\n{(])\s*\.\s/.test(resto)) return null;
  return { nombre, valor };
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
  'aprobaciones.jsonl', 'ejemplos', 'memoria', 'indice.jsonl', 'memoria.db', 'memoria.db-wal', 'memoria.db-shm', 'memoria.db-journal', 'sdd.config.yaml', 'integraciones', 'apagado', '.codex', '.cursor', '.github', '.gemini', '.devin', '.opencode', 'plugins', 'plugin', 'hooks.json', 'fragua-guardian.json',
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
  ['.fragua'], ['.fragua', 'guardian'], ['.git'], ['.git', 'hooks'], ['.github', 'hooks'], ['.opencode', 'plugins'], ['.opencode', 'plugin']];
/** @param {string} rel */
const esCarpetaDeCopiaProtegida = (rel) => {
  const segs = segmentosNormalizados(rel);
  return esRutaCriticaDelGuardian(rel) || CARPETAS_DE_COPIA_PROTEGIDAS.some((c) => c.length === segs.length && c.every((s, i) => s === segs[i]));
};
/** Lo que se puede copiar a `.sdd/memoria/` sin nombrarlo: solo notas en Markdown nombradas sin comodines ni variables */
const NOTA_DE_MEMORIA = /^[^*?[{$%`]*.md$/i;
/** Clientes de bases de datos que escriben en el archivo que se les nombra (`sqlite3 .sdd/memoria/memoria.db "DELETE …"`) */
const CLIENTES_DE_BASE_DE_DATOS = new Set(['sqlite3', 'sqlite', 'duckdb', 'litecli', 'sqlite-utils', 'sqlite_utils', 'usql', 'datasette']);
/** ¿Es esta ruta (relativa al proyecto) la memoria que escribe una máquina: `.sdd/memoria/indice.jsonl` o `memoria.db` y sus auxiliares? @param {string} rel */
const esMemoriaDeMaquina = (rel) => { const s = segmentosNormalizados(rel); return s.length === 3 && s[0] === '.sdd' && s[1] === 'memoria' && /^(indice\.jsonl|memoria\.db(-wal|-shm|-journal)?)$/.test(s[2]); };
/** Los trozos de un texto que podrían ser una ruta: lo que queda al partir por espacios, comillas, `;`, paréntesis, comas e `=` */
const trozosDeRuta = (/** @type {string} */ t) => t.split(/[\s'"`;(),=<>|&]+/).map((x) => x.replace(/^[+]+/, '')).filter((x) => x !== '');
/**
 * ¿Nombra este texto (un argumento de un cliente de base de datos, un programa en línea, lo que llega por una tubería) la memoria de
 * máquina, también con comodines o escrita sin su carpeta tras un `cd`? Verificación 2026-12-05, N4: `.restore`, `.open`, `ATTACH`.
 * @param {string} texto @param {{ aRelativa: (t: string) => string }} ctx
 */
function textoNombraLaMemoria(texto, ctx) {
  const unido = texto.replace(/(['"`])\s*\+\s*(['"`])/g, '');
  return [...new Set([...trozosDeRuta(texto), ...trozosDeRuta(unido)].flatMap(variantesSinUrl))].some((t) => {
    const rel = ctx.aRelativa(t);
    return esMemoriaDeMaquina(rel) || expansionApuntaACritica(rel, esMemoriaDeMaquina) || expansionApuntaACritica(t, esMemoriaDeMaquina);
  });
}
/**
 * Verificación de cierre 2026-12-05, V2-1: los clientes de base de datos aceptan la ruta como URL (`sqlite:ruta`, `sqlite3://ruta`, `sq:ruta`,
 * `file:ruta`, `file://localhost/ruta`, `sqlite:file:ruta`, con `?mode=rw`, `#…` o `%2E`). Devuelve el trozo tal cual y sus formas sin el
 * esquema (cualquier `esquema:` o `esquema://` de dos letras o más: `C:/` es una unidad, no un esquema), sin parámetros y con los `%HH`
 * descodificados, que es como SQLite los lee. No promete rutas armadas con variables: ese límite sigue declarado.
 * @param {string} trozo @returns {string[]}
 */
function variantesSinUrl(trozo) {
  /** @type {Set<string>} */ const salida = new Set([trozo]);
  let x = trozo;
  for (let i = 0; i < 4; i++) {
    const m = /^[a-z][a-z0-9+.-]+:(?:\/\/)?(?=.)/i.exec(x);
    if (!m) break;
    x = x.slice(m[0].length).replace(/^localhost(?=\/)/i, '');
    for (const v of [x, x.replace(/[?#].*$/, '')]) {
      salida.add(v);
      try { const d = decodeURIComponent(v); if (d !== v) salida.add(d); } catch { /* un % suelto no es una codificación */ }
    }
  }
  return [...salida].filter((v) => v !== '');
}
const MOTIVO_MEMORIA_POR_CLIENTE = 'abrir o restaurar la memoria que escribe una máquina (.sdd/memoria/indice.jsonl, memoria.db) con un cliente de base de datos: no es del agente';
/** Bibliotecas y clientes de bases de datos con los que un programa en línea abriría `memoria.db` */
const USA_UNA_BASE_DE_DATOS = /sqlite|duckdb|DatabaseSync|better-sqlite|apsw|dbm|shelve|lmdb|plyvel/i;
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
  // `cp -t DIR a b`, `cp --target-directory=DIR a b` (y sus formas pegadas o abreviadas): el destino es DIR y lo último de la lista es
  // otra fuente (verificación 2026-12-05, N2). En `rsync`, `-t` conserva fechas: no es un destino
  const destinoNombrado = verbo === 'rsync' ? null : carpetaDeDestinoNombrada(args);
  if (destinoNombrado !== null) return [destinoNombrado];
  return objetivos.length > 0 ? [objetivos[objetivos.length - 1]] : [];
}

/**
 * La carpeta que una orden de copia, movimiento o enlace recibe con `-t DIR` / `-tDIR` / `-rt DIR` o con `--target-directory[=]DIR`
 * (getopt acepta también un prefijo único de la opción larga: `--target-dir`, `--target`). null si no la lleva.
 * @param {string[]} args @returns {string|null}
 */
function carpetaDeDestinoNombrada(args) {
  /** @type {string|null} */ let nombrada = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') break;
    if (a.startsWith('--')) {
      const nombre = a.slice(2).split('=')[0];
      if (nombre.length >= 1 && 'target-directory'.startsWith(nombre) && nombre !== 'no-target-directory') {
        if (a.includes('=')) nombrada = a.slice(a.indexOf('=') + 1);
        else if (args[i + 1] !== undefined) nombrada = args[++i];
      }
      continue;
    }
    if (!/^-[A-Za-z]/.test(a)) continue;
    // Opciones cortas agrupadas: `t` toma lo que sigue (o el argumento siguiente); `S` también, y no es una carpeta
    for (let j = 1; j < a.length; j++) {
      if (a[j] === 't') { nombrada = a.length > j + 1 ? a.slice(j + 1) : (args[i + 1] !== undefined ? args[++i] : nombrada); break; }
      if (a[j] === 'S') { if (a.length === j + 1) i++; break; }
    }
  }
  return nombrada;
}

/** Archivos que `find -delete` o `find -exec rm` no deben alcanzar aunque lleven un filtro */
const NOMBRES_DE_ARCHIVO_CRITICOS = Object.freeze(['settings.json', 'settings.local.json', 'pre-tool-guard.js', 'guardian-reglas.js', 'entrada.js', 'estado.json',
  'execution-level.json', 'aprobaciones.jsonl', 'sdd.config.yaml', 'hooks.json', 'fragua-guardian.json', '.env', '.npmrc', '.netrc']);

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
  for (const s of inicio) if (esEstadoDeUsuario(s) || esEstadoDeUsuario(aRelativa(s)) || contieneEstadoDeUsuario(s)) return `find que borra dentro de ${MOTIVO_ESTADO_DE_USUARIO}`;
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
/** Un patrón de nombre que solo alcanza a archivos de código y de texto (spec 2026-12-05-guardian-segunda-ronda, CA-007-01) */
const POR_EXTENSION_INOFENSIVA = String.raw`(?:'\*\.(?:md|mdx|txt|js|mjs|cjs|jsx|ts|tsx|css|scss|html|py|go|rs|java|kt|rb|php|c|h|cpp|cs|sql)'|"\*\.(?:md|mdx|txt|js|mjs|cjs|jsx|ts|tsx|css|scss|html|py|go|rs|java|kt|rb|php|c|h|cpp|cs|sql)")`;
/** `git ls-files '*.md'` y `find . -name '*.md' | head -1`: los nombres que entregan solo pueden ser de esas extensiones */
const SUSTITUCION_ACOTADA_POR_EXTENSION = new RegExp(String.raw`^(?:git ls-files(?: -z)?(?: ${POR_EXTENSION_INOFENSIVA})+`
  + String.raw`|find(?: (?!\.\.)[A-Za-z0-9_.][A-Za-z0-9_./-]*)* -name ${POR_EXTENSION_INOFENSIVA}(?: -type f)?(?: \| (?:head|tail|sort)(?: -n)?(?: -?\d+)?)*)$`);
/** @param {string} t */
const sustitucionConocida = (t) => SUSTITUCION_DE_CARPETA_CONOCIDA.test(t) || SUSTITUCION_ACOTADA_POR_EXTENSION.test(t);
const MOTIVO_LECTOR_SUSTITUIDO = 'lectura de un archivo cuyo nombre lo pone una sustitución $(…) o una comilla invertida: podría ser un archivo de secretos y no se puede comprobar';
/**
 * Texto de las sustituciones que dan argumentos a la orden: las de sin comillas (las anota el troceo) y las que van dentro de un argumento entre comillas.
 * @param {Segmento} seg @param {string[]} args @returns {string[]}
 */
function sustitucionesDeArgumentos(seg, args) {
  const r = [...(seg.sust ?? [])];
  for (const a of args) {
    if (seg.literales?.includes(a)) continue;   // entre comillas simples en una orden que solo busca o muestra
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

/** La llamada de .NET que borra una carpeta, como palabra de una orden (entre comillas es un texto que se busca o se escribe, no una llamada) */
const PALABRA_BORRADO_DOTNET = /^(\$[\w:]+=)?\[(system\.)?(io\.directory\]::delete|microsoft\.visualbasic\.fileio\.filesystem\]::deletedirectory)$/i;
const MOTIVO_BORRADO_DOTNET = 'una llamada de .NET que borra con todo su contenido la raíz, un disco, la carpeta personal, la de trabajo o el proyecto entero';

/**
 * ¿Hay en el texto una de esas llamadas que borre con su contenido una carpeta que no se puede arrasar? (CA-002-02). Solo con la ruta
 * escrita o dada por una variable conocida; con otra variable o con una expresión no se puede saber (límite declarado).
 * @param {string} texto @param {(r: string) => string} aRelativa
 */
function borraCarpetaConDotNet(texto, aRelativa) {
  for (const m of texto.matchAll(/(?:directory\]::delete|filesystem\]::deletedirectory)\s*\(\s*(?:'([^']*)'|"([^"]*)"|([^,()'"]+?))\s*,\s*([^)]*)\)/gi)) {
    if (/\$true\b|deleteallcontents|^\s*1\s*$/i.test(m[4]) && arrasaFueraDelProyecto(m[1] ?? m[2] ?? m[3] ?? '', aRelativa)) return true;
  }
  return false;
}

/** `(Get-Item carpeta).Delete($true)`: la carpeta está en la orden de antes @param {Segmento[]} segs @param {number} k @param {(r: string) => string} aRelativa */
function borraElObjetoAnterior(segs, k, aRelativa) {
  if (k === 0 || segs[k].argv.length !== 1 || segs[k].argv[0].toLowerCase() !== '.delete' || !/^(\$true|1)$/i.test(segs[k + 1]?.argv[0] ?? '')) return false;
  return segs[k - 1].argv.slice(1).some((a) => !a.startsWith('-') && arrasaFueraDelProyecto(a, aRelativa));
}

/** Literales entre comillas de un texto (para las llamadas de .NET que escriben, `[IO.File]::WriteAllText('ruta', …)`) @param {string} t @returns {string[]} */
const literalesEntreComillas = (t) => [...t.matchAll(/'([^']*)'|"([^"]*)"/g)].map((m) => m[1] ?? m[2] ?? '').filter((s) => s !== '');

/** Claves del registro de Windows que fijan variables de entorno o lo que arranca con la sesión */
const CLAVE_PERMANENTE = /(^|::)(hkcu|hkey_current_user):?\/+environment(\/|$)|session manager\/environment(\/|$)|\/currentversion\/run(once)?(ex)?(\/|$)/i;
/** Órdenes de PowerShell que cambian o borran una clave del registro o un valor de ella */
const VERBOS_DE_CLAVE = new Set(['set-itemproperty', 'sp', 'new-itemproperty', 'remove-itemproperty', 'rp', 'clear-itemproperty', 'clp', 'set-item', 'si', 'new-item', 'ni', 'remove-item', 'ri', 'rm', 'del', 'erase', 'rd', 'rmdir']);
const MOTIVO_CAMBIO_PERMANENTE = 'fijar de forma permanente una variable de entorno o una entrada de arranque del sistema: la heredan tus sesiones siguientes y esta herramienta';

/** Cambios que sobreviven a la sesión (CA-004-01) @param {string} verbo @param {string[]} args @returns {string|null} */
function motivoCambioPermanente(verbo, args) {
  const enClave = () => args.some((a) => CLAVE_PERMANENTE.test(posix(a)));
  const cambia = (verbo === 'setx' && !args.includes('/?'))
    || (verbo === 'reg' && /^(add|delete|import|copy|restore|load)$/i.test(args[0] ?? '') && enClave())
    || (VERBOS_DE_CLAVE.has(verbo) && enClave())
    || (verbo === 'launchctl' && args[0] === 'setenv')
    || (verbo === 'systemctl' && args.includes('set-environment'));
  return cambia ? MOTIVO_CAMBIO_PERMANENTE : null;
}

/**
 * ¿Cambia este `git config` la configuración global, la del sistema o un archivo personal? Leerla no cuenta (CA-004-03).
 * @param {string[]} resto  lo que sigue a `config`
 */
function cambiaConfigPersonalDeGit(resto) {
  const personal = resto.some((a, i) => /^--(global|system)$/.test(a)
    || ((a === '-f' || a === '--file') && esArchivoPersonalDeArranque(resto[i + 1] ?? ''))
    || (a.startsWith('--file=') && esArchivoPersonalDeArranque(a.slice(7))));
  if (!personal) return false;
  if (resto.some((a) => /^(--(unset|unset-all|add|replace-all|edit|rename-section|remove-section)|-e)$/.test(a))) return true;
  if (resto.some((a) => /^(--(get|get-all|get-regexp|get-urlmatch|get-color|get-colorbool|list)|-l)$/.test(a))) return false;
  const palabras = resto.filter((a, i) => !a.startsWith('-') && !/^(-f|--file|--blob|--type|--default)$/.test(resto[i - 1] ?? ''));
  if (/^(get|list)$/.test(palabras[0] ?? '')) return false;
  // `git config clave` la lee; con un valor detrás, o con `set`, `unset` o `edit`, la cambia
  return /^(set|unset|edit|rename-section|remove-section)$/.test(palabras[0] ?? '') || palabras.length > 1;
}

/**
 * Argumentos de una llamada cuyo paréntesis abre en `abre`, separados por las comas del primer nivel. Solo lee texto.
 * @param {string} texto @param {number} abre @returns {string[]}
 */
function argumentosDeLlamada(texto, abre) {
  /** @type {string[]} */ const args = [];
  let nivel = 0; let comilla = ''; let actual = '';
  for (let i = abre; i < texto.length; i++) {
    const c = texto[i];
    if (comilla) { if (c === comilla) comilla = ''; actual += c; continue; }
    if (c === '"' || c === "'") { comilla = c; actual += c; continue; }
    if (c === '(' || c === '[' || c === '{') { if (++nivel === 1) continue; }
    else if (c === ')' || c === ']' || c === '}') { if (--nivel === 0) break; }
    else if (c === ',' && nivel === 1) { args.push(actual.trim()); actual = ''; continue; }
    actual += c;
  }
  args.push(actual.trim());
  return args;
}

/** La llamada de .NET que fija una variable de entorno, como palabra de una orden */
const PALABRA_VARIABLE_DOTNET = /^(\$[\w:]+=)?\[(system\.)?environment\]::setenvironmentvariable$/i;
/** ¿Alguna llamada del texto fija una variable fuera del proceso en curso? (con un tercer argumento que no es `Process`) @param {string} texto */
function fijaVariablePermanente(texto) {
  for (const m of texto.matchAll(/setenvironmentvariable\s*\(/gi)) {
    const a = argumentosDeLlamada(texto, (m.index ?? 0) + m[0].length - 1);
    if (a.length >= 3 && !/^["'\\]*process["'\\]*$|^0$|environmentvariabletarget\]::process$/i.test(a[2])) return true;
  }
  return false;
}

/** Una llamada de .NET que escribe en un archivo, como palabra de una orden */
const PALABRA_ESCRITURA_DOTNET = /^(\$[\w:]+=)?\[(system\.)?io\.(file|directory|streamwriter|filestream)\]::((write|append|create|set)\w*|copy|move|delete|replace|open|openwrite|new)$/i;
/** ¿Escribe .NET en un archivo que arranca la sesión? (`$PROFILE` como argumento, o un literal que lo nombra) @param {string} texto */
const escribeArranqueConDotNet = (texto) => /\(\s*\$\{?profile\b/i.test(texto) || literalesEntreComillas(texto).some(esArchivoPersonalDeArranque);

/** @typedef {{ aRelativa: (t: string) => string, protegidaConfig?: (r: string) => boolean, incierto?: boolean, estado?: { tocado: boolean }, existe?: (r: string) => boolean, config?: { anadida: boolean }, codigo?: { usado: boolean }, recibeRecorrido?: boolean }} ContextoDeVerbo */

// ── Recorridos de PowerShell (spec 2026-12-05-guardian-segunda-ronda, CA-001-03 y CA-007-01) ─────

const VERBOS_QUE_RECORREN = new Set(['get-childitem', 'gci']);
const VERBOS_POR_CADA_ELEMENTO = new Set(['%', 'foreach-object', 'foreach']);
/** Dentro de un bloque que recibe cada elemento: borrarlo */
const BORRA_EL_ELEMENTO = /\$(?:_|psitem)(?:\.[A-Za-z]+)*\.delete\s*\(|(?:^|[;{|&(]|\s)(?:remove-item|ri|rm|rmdir|rd|del|erase)\s[^;}\n]*\$(?:_|psitem)\b/i;
/** Parámetros de `Get-ChildItem` que se llevan la palabra siguiente y no cambian de dónde parte */
const RECORRIDO_CON_VALOR = /^-(exclude|depth|attributes|erroraction|ea)$/i;
const RECORRIDO_SIN_VALOR = /^-(recurse|r|force|file|directory|name|hidden|s)$/i;

/** Filtros por extensión de archivos que se regeneran: con uno de estos se puede borrar lo que se recorra desde la raíz del proyecto */
const FILTRO_DE_DESECHOS = /^\*\.(tmp|temp|log|bak|old|orig|rej|swp|pyc|pyo|cache)$/i;

/**
 * ¿Borrar todo lo que este `Get-ChildItem` entrega es trabajo ordinario? Sí si parte de carpetas de dentro del proyecto que no
 * contienen nada protegido, o si parte de la raíz del proyecto y lo acota un filtro de archivos que se regeneran. Lo que no se
 * entiende (un segundo argumento suelto, un parámetro desconocido), no.
 * @param {string[]} args @param {{ aRelativa: (t: string) => string, incierto?: boolean }} ctx
 */
function recorridoAcotado(args, ctx) {
  if (ctx.incierto) return false;
  /** @type {string[]} */ const rutas = [];
  /** @type {string[]} */ const filtros = [];
  let posicion = 0;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (/^-(path|literalpath)$/i.test(a)) { rutas.push(...(args[++i] ?? '').split(',')); posicion++; }
    else if (/^-(filter|include)$/i.test(a)) filtros.push(...(args[++i] ?? '').split(','));
    else if (RECORRIDO_CON_VALOR.test(a)) i++;
    else if (RECORRIDO_SIN_VALOR.test(a)) continue;
    else if (a.startsWith('-') || posicion++ > 0) return false;
    else rutas.push(...a.split(','));
  }
  const acota = filtros.length > 0 && filtros.every((f) => FILTRO_DE_DESECHOS.test(f));
  return (rutas.length === 0 ? ['.'] : rutas).every((r) => {
    if (r === '' || /[$%`{]|^~/.test(r)) return false;
    const rel = posix(ctx.aRelativa(r.replace(/[\\/]\*+$/, '') || '/')).replace(/^(\.\/)+/, '').replace(/\/+$/, '');
    if (esAbsoluta(rel) || rel.startsWith('..') || /[*?[]/.test(rel)) return false;
    if (rel === '' || rel === '.') return acota;
    return !esRutaCriticaOContenedora(rel) && !esSecreto(rel);
  });
}

/** La orden de recorrido que encabeza la tubería que llega al segmento `k`, o null @param {Segmento[]} segs @param {number} k */
function recorridoQueLlega(segs, k) {
  for (let j = k - 1; j >= 0 && segs[j].entuba; j--) {
    const a = segs[j].argv;
    if (VERBOS_QUE_RECORREN.has(normalizarVerbo(a[0] ?? ''))) return a.slice(1);
  }
  return null;
}

/** `Get-ChildItem C:\Users | % { $_.Delete($true) }`: lo que se borra lo decide el recorrido @param {Segmento[]} segs @param {number} k @param {string[]} argv @param {{ aRelativa: (t: string) => string, incierto?: boolean }} ctx */
function motivoBorraRecorriendo(segs, k, argv, ctx) {
  if (!VERBOS_POR_CADA_ELEMENTO.has(normalizarVerbo(argv[0] ?? '')) || !segs[k].bloques?.some((t) => BORRA_EL_ELEMENTO.test(t))) return null;
  const origen = recorridoQueLlega(segs, k);
  return origen !== null && !recorridoAcotado(origen, ctx) ? 'borrar cada elemento de un recorrido de la raíz, la carpeta personal, el proyecto entero o una carpeta protegida' : null;
}

/** Marcas de que un programa en línea cambia un archivo: más estrechas que MARCAS_ESCRITURA, porque leer la configuración es normal */
const MARCAS_DE_CAMBIO = /writeFile|appendFile|createWriteStream|copyFile|rename|unlink|rmSync|WriteAll|\.write\(|write_(text|bytes)|Set-Content|Add-Content|Out-File|rmtree|shutil|truncate|\.delete\b|\bos\.(remove|replace)\b/i;
/** Lo que sigue a un `open` que abre para escribir: `, 'w'` (Python, Node) o `'>` (Perl). */
const MODO_DE_ESCRITURA = /,\s*['"][wax+]|['"]\+?>/gi;

/**
 * ¿El programa cambia archivos? Un `open` cuenta si detrás, en su misma línea, empieza un modo de escritura. Se mira una vez por línea
 * y no una por `open`: escrito en una sola expresión, el tiempo crecía con el cuadrado del tamaño y un programa de 16 KB tardaba minutos (GU-11).
 * @param {string} a @returns {boolean}
 */
export function cambiaArchivos(a) {
  if (MARCAS_DE_CAMBIO.test(a)) return true;
  let inicio = 0;
  let fin = -1;
  let abre = -1;   // dónde acaba el primer `open` de la línea en curso; -1 si no tiene
  for (const m of a.matchAll(MODO_DE_ESCRITURA)) {
    while (m.index > fin) {
      inicio = fin + 1;
      const salto = a.indexOf('\n', inicio);
      fin = salto === -1 ? a.length : salto;
      const o = /\bopen\b/i.exec(a.slice(inicio, fin));
      abre = o ? inicio + o.index + 4 : -1;
    }
    if (abre !== -1 && abre <= m.index) return true;
  }
  return false;
}
/** Borrar, mover, copiar o enlazar desde código: hacerlo con la carpeta entera (`.claude`, `.sdd`) esquiva la regla de la ruta de dentro. Crearla no cuenta. */
const RETIRA_DESDE_CODIGO = /(?:\brmSync|\brm|\brmdir(?:Sync)?|\bunlink(?:Sync)?|\brename(?:Sync)?|\bcp(?:Sync)?|\brmtree|\bremove_tree|\bshutil\.(?:move|copytree)|\bos\.(?:remove|replace)|\bFileUtils\.\w+|\bsymlink(?:Sync)?)\s*[(\s]([^;\n]*)/g;
/** ¿Alguna instrucción que borra, mueve o copia nombra ella misma una carpeta protegida? Que el programa la nombre en otra línea no cuenta. */
const retiraLoProtegido = (/** @type {string} */ codigo, /** @type {(t: string) => string} */ aRelativa) => [...codigo.matchAll(RETIRA_DESDE_CODIGO)]
  .some((m) => m[1].split(/[\s'"`;(),=]+/).some((t) => !/^[.\\/]*$/.test(t) && esRutaCriticaOContenedora(aRelativa(t))));
/** Intérpretes cuyo argumento es un programa (el texto de una shell se vuelve a trocear y se juzga como órdenes) */
const esInterpreteDeCodigo = (/** @type {string} */ v) => INTERPRETES.has(v) && !SHELLS_C.has(v) && !/^[gm]?awk$/.test(v);
const MOTIVO_PUBLICACION = 'aprobar una publicación externa o volver a encender las integraciones: eso lo hace la persona en su terminal ("fragua integraciones vista" y "apagar" sí se pueden)';
const MOTIVO_PERMISO_DE_INTEGRACIONES = 'conceder en la propia orden los permisos de las integraciones (variables FRAGUA_INTEGRACIONES*): los pone la persona en su entorno';
const MOTIVO_QUITAR_APAGADO = 'quitar el apagado de las integraciones puesto en el entorno: eso lo hace la persona en su terminal';
/** El nombre exacto del interruptor de entorno (o el anterior) */
const INTERRUPTOR_DE_ENTORNO = /^(FRAGUA|FORGE)_INTEGRACIONES$/i;
/** La variable de entorno de las integraciones (o su nombre anterior), con la forma de cualquier terminal */
const VARIABLE_DE_INTEGRACIONES = /^(?:\$env:|\$\{env:|env:[\\/]?)?(?:FRAGUA|FORGE)_INTEGRACIONES(_[A-Za-z]+)?\}?(?:\+?=([\s\S]*))?$/i;
/** Órdenes que borran, vacían, renombran o mueven un elemento de `Env:`, con sus otros nombres */
const QUITAN_UNA_VARIABLE = new Set(['remove-item', 'ri', 'rm', 'rmdir', 'rd', 'del', 'erase', 'clear-item', 'cli', 'clear-content', 'clc', 'rename-item', 'rni', 'ren', 'move-item', 'mi', 'move', 'mv']);
/** ¿Nombra este elemento de `Env:` el interruptor, tal cual o con un patrón que lo alcanza? @param {string} x */
function alcanzaElInterruptor(x) {
  if (!/^env:/i.test(x)) return false;
  const nombre = x.replace(/^env:[\\/]?/i, '').replace(/\*+/g, '*');
  if (INTERRUPTOR_DE_ENTORNO.test(nombre)) return true;
  if (!/[*?]/.test(nombre)) return false;
  // Con muchos comodines no se prueba a casarlo: se da por alcanzado
  if (nombre.split('*').length > 4) return true;
  const patron = new RegExp('^' + nombre.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$', 'i');
  return ['FRAGUA_', 'FORGE_'].some((prefijo) => patron.test(`${prefijo}INTEGRACIONES`));
}
/** Palabras que pueden ir delante de una asignación sin cambiar que lo sea */
const PRECEDEN_A_UNA_ASIGNACION = new Set(['env', 'export', 'declare', 'typeset', 'readonly', 'local', 'set', 'sudo', 'command', 'nohup', 'time']);

/**
 * ¿Pone esta orden una variable que concede permisos de escritura, destinos o equipos a las integraciones, o que cambia el
 * interruptor a algo distinto de apagado? (CA-005-01). Leerla, buscarla o apagar no cuenta.
 * @param {string[]} original  la orden tal como viene, con sus asignaciones
 * @returns {string|null}
 */
function motivoPermisoDeIntegraciones(original) {
  const concede = (/** @type {string|undefined} */ sufijo, /** @type {string|undefined} */ valor) => valor !== undefined
    && (sufijo !== undefined || valor.replace(/["'}]/g, '').trim().toLowerCase() !== 'apagado');
  // Dentro de un bloque (`if (x) { $env:… = y }`, `try {…`) las palabras de la sintaxis y las llaves van delante (CA-006-01)
  let inicio = 0;
  while (inicio < original.length && (PALABRAS_DE_SINTAXIS.has(original[inicio]) || original[inicio] === '}')) inicio++;
  const argv = original.slice(inicio);
  if (argv[0]?.startsWith('{')) argv[0] = argv[0].replace(/^\{+/, '');
  const primera = argv[0] ?? '';
  const verbo = normalizarVerbo(primera);
  // Quitar el apagado: `unset X`, `Remove-Item Env:\X`, `env -u X orden`
  if ((verbo === 'unset' || (verbo === 'export' && argv.includes('-n'))) && argv.slice(1).some((x) => INTERRUPTOR_DE_ENTORNO.test(x))) return MOTIVO_QUITAR_APAGADO;
  if (QUITAN_UNA_VARIABLE.has(verbo) && argv.slice(1).some(alcanzaElInterruptor)) return MOTIVO_QUITAR_APAGADO;
  const env = argv.findIndex((x) => normalizarVerbo(x) === 'env');
  if (env >= 0 && argv.slice(env + 1).some((x, i, resto) => INTERRUPTOR_DE_ENTORNO.test(/^(-u|--unset)$/.test(resto[i - 1] ?? '') ? x : /^(?:-u|--unset=)(.+)$/.exec(x)?.[1] ?? ''))) return MOTIVO_QUITAR_APAGADO;
  // `New-Item -Path Env: -Name X -Value y`
  if (['new-item', 'ni', 'set-item', 'si'].includes(verbo) && argv.some((x) => /^env:[\\/]?$/i.test(x))) {
    const m = argv.map((x) => VARIABLE_DE_INTEGRACIONES.exec(x)).find(Boolean);
    const v = argv.findIndex((x) => /^-value$/i.test(x));
    if (m && concede(m[1], v >= 0 ? argv[v + 1] ?? '' : '')) return MOTIVO_PERMISO_DE_INTEGRACIONES;
  }
  // PowerShell: `$env:X = y` y `$env:X=y`
  if (/^\$\{?env:/i.test(primera)) {
    const m = VARIABLE_DE_INTEGRACIONES.exec(primera);
    const igual = /^\+?=([\s\S]*)$/.exec(argv[1] ?? '');
    return m && concede(m[1], m[2] ?? (igual ? igual[1] || argv[2] : undefined)) ? MOTIVO_PERMISO_DE_INTEGRACIONES : null;
  }
  if (['set-item', 'si', 'new-item', 'ni', 'set-content', 'sc', 'add-content', 'ac'].includes(verbo)) {
    const k = argv.findIndex((x) => /^env:[\\/]?(fragua|forge)_integraciones/i.test(x));
    const m = k > 0 ? VARIABLE_DE_INTEGRACIONES.exec(argv[k]) : null;
    return m && concede(m[1], argv.slice(k + 1).find((x) => !x.startsWith('-')) ?? '') ? MOTIVO_PERMISO_DE_INTEGRACIONES : null;
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*\+?=/.test(a)) {
      const m = VARIABLE_DE_INTEGRACIONES.exec(a);
      if (m && concede(m[1], m[2])) return MOTIVO_PERMISO_DE_INTEGRACIONES;
    } else if (!PRECEDEN_A_UNA_ASIGNACION.has(normalizarVerbo(a)) && !ENVOLTORIOS.has(normalizarVerbo(a)) && !(i > 0 && (a.startsWith('-') || VALOR_NUMERICO.test(a)))) break;
  }
  return null;
}

/** Cómo se nombra la orden de Fragua delante de `config set` */
const ORDEN_DE_FRAGUA = /(^|\/)((fragua|forge|forja-mvp|sdd-es)(@[\w.^~-]+)?|cli\/index\.js|core\/engine-cli\.js)$/i;
/** Programas a través de los que se llama a la orden de Fragua */
const LANZADORES_DE_FRAGUA = new Set(['npx', 'npm', 'pnpm', 'pnpx', 'yarn', 'bunx', 'bun', 'node', 'nodejs', 'deno']);
const MOTIVO_FORZADO = 'forzar un paso, reiniciar o ejecutar con --force lo pide la persona en su terminal: aquí se puede sin --force';

const MOTIVO_SOLO_LA_PERSONA = '«fragua desinstalar», «fragua permitir» y «fragua config set suscripcion.*» los ejecuta la persona en su terminal (ADR-81)';
const MOTIVO_TOPE_EN_DOLARES = 'subir el tope de gasto en dólares (FRAGUA_BUDGET_USD o --presupuesto-extra) lo decide una persona: es su dinero';
const MOTIVO_ACEPTAR = '«fragua resume --decision aceptar» da una tarea por buena y lo decide una persona en su terminal; un agente puede usar «continuar» o «abortar»';

const MOTIVO_NOTA = '«fragua resume --nota» lleva un dato en nombre de la persona y lo escribe ella en su terminal; un agente puede decirle qué dato falta y darle la orden';

const MOTIVO_EJEMPLOS = 'los ejemplos de «fragua ejemplos» los acuerda y los firma la persona en su terminal; un agente puede proponerle el texto y darle la orden';

/** ¿Pide `resume` aceptar, o una decisión que no se puede leer (variable, sustitución)? @param {string[]} palabras */
function pideAceptar(palabras) {
  if (!palabras.includes('resume')) return false;
  return palabras.some((a, i) => {
    const m = /^--decision(?:=([\s\S]*))?$/.exec(a);
    if (!m) return false;
    const valor = m[1] ?? palabras[i + 1];
    return valor === undefined || valor === '' || valor === 'aceptar' || /[$`%]/.test(valor);
  });
}

const VARIABLE_DE_DOLARES = /^(?:\$env:|\$\{env:|env:[\\/]?)?(?:FRAGUA|FORGE)_BUDGET_USD\}?(?:\+?=([\s\S]*))?$/i;

/**
 * ¿Fija esta orden el tope en dólares? Asignada delante, con `export`, `env`, `set`, `setx` o `$env:` (ADR-81).
 * Leerla o nombrarla en un texto no cuenta.
 * @param {string[]} original  la orden tal como viene, con sus asignaciones
 * @returns {string|null}
 */
function motivoTopeEnDolares(original) {
  let inicio = 0;
  while (inicio < original.length && (PALABRAS_DE_SINTAXIS.has(original[inicio]) || original[inicio] === '}')) inicio++;
  const argv = original.slice(inicio);
  if (argv[0]?.startsWith('{')) argv[0] = argv[0].replace(/^\{+/, '');
  const nombra = (/** @type {string} */ x) => VARIABLE_DE_DOLARES.exec(x);
  const verbo = normalizarVerbo(argv[0] ?? '');
  if (/^\$\{?env:/i.test(argv[0] ?? '')) {
    const m = nombra(argv[0]);
    return m && (m[1] !== undefined || /^\+?=/.test(argv[1] ?? '')) ? MOTIVO_TOPE_EN_DOLARES : null;
  }
  if (['setx', 'set-item', 'si', 'new-item', 'ni', 'set-content', 'sc', 'add-content', 'ac'].includes(verbo)) {
    const unidadEnv = argv.some((x) => /^env:/i.test(x));
    return argv.slice(1).some((x) => nombra(x) !== null) && (verbo === 'setx' || unidadEnv) ? MOTIVO_TOPE_EN_DOLARES : null;
  }
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (/^[A-Za-z_][A-Za-z0-9_]*\+?=/.test(a)) {
      if (nombra(a)) return MOTIVO_TOPE_EN_DOLARES;
    } else if (!PRECEDEN_A_UNA_ASIGNACION.has(normalizarVerbo(a)) && !ENVOLTORIOS.has(normalizarVerbo(a)) && !(i > 0 && (a.startsWith('-') || VALOR_NUMERICO.test(a)))) break;
  }
  return null;
}

/** Lo que de la orden de Fragua solo ejecuta la persona. @param {string[]} argv @returns {string|null} */
function motivoSoloDeLaPersona(argv) {
  const verbo = normalizarVerbo(argv[0] ?? '');
  const args = argv.slice(1);
  const directa = verbo === 'fragua' || verbo === 'forge';
  // Dónde empiezan las palabras de Fragua: tras su nombre, o tras el nombre con el que la llama un lanzador
  let j = directa ? 0 : args.findIndex((a) => ORDEN_DE_FRAGUA.test(a.replace(/\\/g, '/'))) + 1;
  if (!directa && j === 0) return null;
  if (args.slice(j).some((a) => /^--presupuesto-extra(=|$)/.test(a))) return MOTIVO_TOPE_EN_DOLARES;
  if (args.slice(j).includes('resume') && args.slice(j).some((a) => /^--nota(=|$)/.test(a))) return MOTIVO_NOTA;
  if (pideAceptar(args.slice(j))) return MOTIVO_ACEPTAR;
  while (j < args.length && args[j].startsWith('-')) j += args[j] === '--cwd' ? 2 : 1;
  if (args[j] === 'ejemplos' && args.slice(j + 1).some((a) => /^(?:firmar|a[nñ]adir)$/i.test(a.normalize('NFC')))) return MOTIVO_EJEMPLOS;
  if (args[j] === 'desinstalar' || args[j] === 'permitir') return MOTIVO_SOLO_LA_PERSONA;
  return args[j] === 'config' && args[j + 1] === 'set' && /^suscripcion(\.|$)/i.test(args[j + 2] ?? '') ? MOTIVO_SOLO_LA_PERSONA : null;
}

/**
 * `step`, `reset`, `run` o `resume` de Fragua con `--force` (spec 2026-12-05-guardian-segunda-ronda, CA-008-01). Solo cuando se la
 * llama (por su nombre, por sus archivos o con `npx` y similares): nombrarla en un texto no cuenta.
 * @param {string[]} argv @returns {string|null}
 */
function motivoForzado(argv) {
  const args = argv.slice(1);
  if (!args.some((a) => /^--force(=|$)/.test(a))) return null;
  const verbo = normalizarVerbo(argv[0] ?? '');
  const sigueUnVerboForzable = (/** @type {number} */ desde) => {
    let j = desde;
    while (j < args.length && args[j].startsWith('-')) j += args[j] === '--cwd' ? 2 : 1;
    return /^(step|reset|run|resume)$/.test(args[j] ?? '');
  };
  if (/^(fragua|forge|forja-mvp|sdd-es)(@[\w.^~-]+)?$/.test(verbo) || ORDEN_DE_FRAGUA.test(posix(argv[0] ?? ''))) return sigueUnVerboForzable(0) ? MOTIVO_FORZADO : null;
  // Con un lanzador, el nombre puede salir dos veces (`npx -p fragua fragua reset`): vale cualquiera de ellas (CA-003-01, tercera ronda)
  return LANZADORES_DE_FRAGUA.has(verbo) && args.some((a, k) => ORDEN_DE_FRAGUA.test(posix(a)) && sigueUnVerboForzable(k + 1)) ? MOTIVO_FORZADO : null;
}

/** @param {string} r @param {ContextoDeVerbo} ctx */
const nombraLaConfiguracion = (r, ctx) => !esDestinoNulo(r) && (esConfiguracionDelMotor(ctx.aRelativa(r)) || expansionApuntaACritica(r, esConfiguracionDelMotor));
/** Sin forma de saberlo (comodín, variable, carpeta incierta o nadie que lo mire) se supone que existe @param {string} r @param {ContextoDeVerbo} ctx */
const configuracionExiste = (r, ctx) => /[$%`*?[{]/.test(r) || ctx.incierto === true || ctx.existe === undefined || ctx.existe(r);

/**
 * Lo que una orden le hace a la configuración de un proyecto: no se reemplaza, edita en su sitio, mueve ni borra. Crearla cuando
 * no existe pasa. Añadir al final se juzga por lo que se añade (en `juzgarLecturas`, con el texto entero).
 * @param {string} verbo @param {string[]} args @param {string[]} objetivos @param {Segmento} seg @param {string[]} destinos
 * @param {boolean} sedInPlace @param {ContextoDeVerbo} ctx @returns {string|null}
 */
function motivoSobreConfiguracion(verbo, args, objetivos, seg, destinos, sedInPlace, ctx) {
  const es = (/** @type {string} */ r) => nombraLaConfiguracion(r, ctx);
  const anadir = () => { if (ctx.config) ctx.config.anadida = true; };
  for (const r of seg.redirs) {
    if (!es(r)) continue;
    if ((seg.anexa ?? []).includes(r)) anadir();
    else if (configuracionExiste(r, ctx)) return MOTIVO_CONFIGURACION;
  }
  if (['touch', 'mkdir', 'md', 'chmod', 'chown', 'chattr'].includes(verbo)) return null;
  const enSuSitio = sedInPlace || (/^g?awk$/.test(verbo) && args.some((a) => /^(-i|--inplace|-iinplace)$/.test(a) || a === 'inplace'));
  if (enSuSitio) return objetivos.some(es) ? MOTIVO_CONFIGURACION : null;
  // `cp -n` y `mv -n` no pisan un archivo que ya existe
  const noPisa = (verbo === 'cp' || verbo === 'mv') && args.some((a) => a === '--no-clobber' || /^-[A-Za-z]*n[A-Za-z]*$/.test(a));
  const pisa = (/** @type {string} */ r) => !noPisa && es(r) && configuracionExiste(r, ctx);
  if (VERBOS_QUE_BORRAN_O_MUEVEN.has(verbo)) {
    for (let k = 0; k < objetivos.length; k++) {
      if (!es(objetivos[k])) continue;
      const llega = !VERBOS_DE_BORRADO.has(verbo) && objetivos.length > 1 && k === objetivos.length - 1;
      if (!llega || pisa(objetivos[k])) return MOTIVO_CONFIGURACION;
    }
  } else if (verbo === 'add-content' || verbo === 'ac' || anadeSinReemplazar(verbo, args)) {
    if (destinos.some(es)) anadir();
  } else if (destinos.some(pisa)) return MOTIVO_CONFIGURACION;
  if (VERBOS_DE_COPIA.has(verbo)) {
    const k = args.findIndex((a) => /^-dest/i.test(a));
    if (k >= 0 && pisa(args[k + 1] ?? '')) return MOTIVO_CONFIGURACION;
    // Copiar a la carpeta `.sdd` un archivo que se llama igual
    for (const d of destinos) {
      if (segmentosNormalizados(ctx.aRelativa(d)).pop() !== '.sdd') continue;
      if (objetivos.some((o) => o !== d && puedeSer(segmentosNormalizados(o).pop(), ['sdd.config.yaml'])) && !noPisa && configuracionExiste(d + '/sdd.config.yaml', ctx)) return MOTIVO_CONFIGURACION;
    }
  }
  return null;
}

/**
 * @param {string[]} argv  ya sin envoltorios
 * @param {Segmento} seg
 * @param {ContextoDeVerbo} ctx  incierto: un cd anterior no se pudo resolver; estado: se escribe en .sdd/estado.json
 * @returns {string|null}
 */
function evaluarVerbo(argv, seg, ctx) {
  const verbo = normalizarVerbo(argv[0] ?? '');
  const args = argv.slice(1);
  const { cortas, largas, objetivos } = banderas(args);

  // ── Borrado masivo ──
  if (verbo === 'rm' || verbo === 'del' || verbo === 'erase' || verbo === 'ri' || verbo === 'remove-item' || verbo === 'rmdir' || verbo === 'rd') {
    // En cmd los interruptores empiezan por `/` y pueden ir pegados (`/s/q`): no son rutas
    const deCmd = verbo === 'del' || verbo === 'erase' || verbo === 'rd' || verbo === 'rmdir';
    const esInterruptor = (/** @type {string} */ a) => deCmd && /^(\/[A-Za-z?](:[A-Za-z-]*)?)+$/.test(a);
    const recursivo = cortas.has('r') || cortas.has('R') || largas.has('recursive')
      || args.some((a) => RECURSE_PS.test(a) || /^\/s$/i.test(a) || (esInterruptor(a) && a.toLowerCase().split('/').includes('s')));
    if (recursivo && objetivos.some((o) => !esInterruptor(o) && objetivoPeligroso(o, ctx.aRelativa))) return 'borrado recursivo de la raíz, la carpeta personal, el directorio actual, el proyecto entero o un disco';
  }
  // Entre comillas, una sustitución que pone el destino entero es lo mismo que sin ellas (CA-003-03)
  if (VERBOS_DE_BORRADO.has(verbo) && objetivos.some((o) => /^(\$\([\s\S]*\)|`[^`]*`)$/.test(o))) return 'borrar un destino que pone entero una sustitución $(…) o una comilla invertida, y no se puede comprobar';
  // Sincronizar borrando, y mover, arrasan igual que un borrado (CA-003-04)
  if (verbo === 'rsync' && args.some((a) => /^--(del|delete[a-z-]*)$/.test(a)) && objetivos.length >= 2 && arrasaFueraDelProyecto(objetivos[objetivos.length - 1], ctx.aRelativa)) {
    return 'rsync con borrado sobre la raíz, un disco, la carpeta personal, la de trabajo o el proyecto entero';
  }
  if ((verbo === 'mv' || verbo === 'move' || verbo === 'move-item' || verbo === 'mi') && objetivos.length >= 2 && objetivos.slice(0, -1).some((o) => esCarpetaEntera(o, ctx.aRelativa))) {
    return 'mover la raíz, un disco, una carpeta del sistema, la carpeta personal, la de trabajo o el proyecto entero';
  }
  // Copiar en espejo borra en el destino lo que no está en el origen; mover borra el origen (CA-002-02)
  if (verbo === 'robocopy') {
    const con = (/** @type {RegExp} */ re) => args.some((a) => re.test(a));
    const rutas = args.filter((a) => !/^\/{1,2}[A-Za-z][A-Za-z0-9]*(:.*)?$/.test(a));
    if (con(/^\/{1,2}(mir|purge)$/i) && rutas[1] !== undefined && arrasaFueraDelProyecto(rutas[1], ctx.aRelativa)) return 'robocopy en espejo (/MIR o /PURGE) sobre la raíz, un disco, la carpeta personal, la de trabajo o el proyecto entero: borra lo que hay en el destino';
    if (con(/^\/{1,2}(move|mov)$/i) && rutas[0] !== undefined && arrasaFueraDelProyecto(rutas[0], ctx.aRelativa)) return 'robocopy que mueve (y borra del origen) la raíz, un disco, la carpeta personal, la de trabajo o el proyecto entero';
  }
  // `forfiles /s` que borra todo lo que encuentra bajo una carpeta que no se puede arrasar (una máscara con nombre acota)
  if (verbo === 'forfiles') {
    const valor = (/** @type {string} */ letra) => { const k = args.findIndex((x) => x.length === 2 && /^[/-]/.test(x) && x[1].toLowerCase() === letra); return k < 0 ? undefined : args[k + 1]; };
    if (args.some((a) => /^[/-]s$/i.test(a)) && /^\*(\.\*)?$/.test(valor('m') ?? '*') && objetivoPeligroso(valor('p') ?? '.', ctx.aRelativa)
      && /(^|[\s&|(])(del|erase|rd|rmdir|rm|remove-item)(\.exe)?(\s|$)/i.test(valor('c') ?? '')) return 'borrado recursivo con forfiles de la raíz, la carpeta personal, el directorio actual o un disco';
  }
  if (verbo === 'find' && args.includes('-delete') && !args.some((a) => /^-(i?name|i?path|i?regex|type|newer|mtime|mmin|empty|size|user|perm)$/.test(a))) {
    return 'find -delete sin filtros';
  }
  if (verbo === 'find') { const m = motivoFindBorra(args, ctx.aRelativa) ?? motivoFindEjecuta(args, ctx); if (m) return m; }
  if (VERBOS_QUE_DESTRUYEN_DISCOS.has(verbo) && !args.some((a) => /^-(whatif|\?)$/i.test(a))) return 'formatear, vaciar o destruir un disco, una partición o la papelera';
  // Borrar sin un destino explícito: el destino lo pone una sustitución (`rm -rf $(echo .claude)`) o `xargs` (`echo .claude | xargs rm -rf`) y no se ve.
  // Con un recorrido acotado delante (`Get-ChildItem dist | Remove-Item`) sí se ve (CA-007-01)
  if (VERBOS_DE_BORRADO.has(verbo) && objetivos.length === 0 && !ctx.recibeRecorrido && !args.some((a) => /^--(help|version)$/.test(a))) {
    return 'borrar sin un destino explícito (lo pone una sustitución $(…), una comilla invertida o xargs, y no se puede comprobar)';
  }

  { const m = motivoCambioPermanente(verbo, args); if (m) return m; }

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
    if (sub === 'config' && cambiaConfigPersonalDeGit(resto)) return 'git config que cambia la configuración global o del sistema: la usan todos tus repositorios y puede hacer que ejecuten órdenes';
    if (['checkout', 'restore', 'reset', 'rm', 'mv'].includes(sub ?? '') && f.objetivos.some((o) => esRutaCriticaOContenedora(ctx.aRelativa(o)))) {
      return `git ${sub} sobre la configuración o los archivos del propio guardián`;
    }
    if (['checkout', 'restore', 'reset', 'rm', 'mv'].includes(sub ?? '') && f.objetivos.some((o) => nombraLaConfiguracion(o, ctx))) return MOTIVO_CONFIGURACION;
    // H5: traer del repositorio el estado del flujo entero sustituye lo que decidió el dueño (CA-004-01)
    if (['checkout', 'restore'].includes(sub ?? '') && f.objetivos.some((o) => esEstadoDelProyecto(ctx.aRelativa(o)))) return MOTIVO_ESTADO_ENTERO;
    // H3: un archivo de secretos puede estar en el historial aunque hoy esté ignorado (`git show HEAD:.env`, CA-003-02)
    if (['show', 'cat-file', 'log', 'diff', 'grep', 'blame'].includes(sub ?? '')) {
      for (const [k, o] of f.objetivos.entries()) {
        const ruta = o.includes(':') && !/^[A-Za-z]:[\\/]/.test(o) ? o.slice(o.indexOf(':') + 1) : o;
        // En `git grep x`, el primero es lo que se busca (`user.key`), no un archivo: ahí solo cuentan las reglas por ubicación
        const sensible = sub === 'grep' && k === 0 ? esCredencialPorUbicacion : esLecturaSensible;
        if (ruta && (esSecreto(ruta) || sensible(ruta))) return MOTIVO_HISTORIAL_SECRETO;
      }
    }
    // S06 (spec 2026-12-05-guardian-segunda-auditoria): añadir al control de versiones un secreto nombrado es el paso previo a publicarlo
    if ((sub === 'add' || sub === 'stage') && f.objetivos.some((o) => esSecreto(o) || esSecreto(ctx.aRelativa(o)) || expansionApuntaACritica(o, (rel) => esSecreto(rel)))) {
      return 'añadir un archivo de secretos al control de versiones (luego se publica con el resto)';
    }
    // `-A` es todo salvo que se vean todas las rutas y sean concretas (`git add -Af src`): R002, cuarta ronda
    const seVen = !seg.masArgumentos && !seg.sust?.length && sonRutasConcretas(resto, f.objetivos, ctx.aRelativa);
    if ((sub === 'add' || sub === 'stage') && (f.cortas.has('f') || f.largas.has('force')) && (((f.cortas.has('A') || f.largas.has('all')) && !seVen) || f.objetivos.some((o) => esElProyectoEntero(o, ctx.aRelativa)))) {
      return 'añadir a la fuerza todo al control de versiones, también lo ignorado (ahí están los secretos)';
    }
    // CA-004-02: restaurar el proyecto entero descarta los cambios sin confirmar y trae también la configuración protegida
    if ((sub === 'checkout' || sub === 'restore') && f.objetivos.some((o) => esElProyectoEntero(o, ctx.aRelativa))
      && !(sub === 'restore' && (f.largas.has('staged') || f.cortas.has('S')) && !f.largas.has('worktree') && !f.cortas.has('W'))) {
      return `git ${sub} del proyecto entero: descarta tus cambios sin confirmar y restaura también la configuración protegida; hazlo por archivo`;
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

  // ── La orden de Fragua que cambia las exigencias de protección ──
  /** ¿Es la orden de Fragua, llamada por su nombre o a través de otro programa? */
  const esDeFragua = (/** @type {number} */ hasta) => verbo === 'fragua' || verbo === 'forge' || args.slice(0, hasta).some((a) => ORDEN_DE_FRAGUA.test(posix(a)));
  const cs = args.findIndex((a, i) => a === 'config' && args[i + 1] === 'set');
  if (cs >= 0 && /^(sandbox|modo|integraciones)(\.|$)/i.test(args[cs + 2] ?? '') && esDeFragua(cs)) {
    return MOTIVO_ORDEN_DE_CONFIGURACION;
  }
  { const m = motivoForzado(argv) ?? motivoSoloDeLaPersona(argv); if (m) return m; }
  // CA-005-01 (spec 2026-12-05-guardian-segunda-ronda): publicar fuera y volver a permitirlo lo hace la persona
  const ci = args.indexOf('integraciones');
  if (ci >= 0 && esDeFragua(ci)) {
    let j = ci + 1;
    while (j < args.length && args[j].startsWith('-')) j += args[j] === '--cwd' ? 2 : 1;
    if (/^(aprobar|encender)$/.test(args[j] ?? '')) return MOTIVO_PUBLICACION;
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
  if (CLIENTES_DE_BASE_DE_DATOS.has(verbo)) {
    destinos.push(...objetivos);
    // `.restore`, `.open`, `-cmd ".open …"`, `ATTACH '…'`: la ruta va dentro de un texto, no como argumento aparte
    if (args.some((a) => textoNombraLaMemoria(a, ctx))) return MOTIVO_MEMORIA_POR_CLIENTE;
  }
  destinos.push(...salidasNombradas(verbo, args, objetivos));
  const alBorrar = VERBOS_QUE_BORRAN_O_MUEVEN.has(verbo);
  /** ¿Es crítica o un secreto? (con `esRutaCriticaOContenedora` al borrar o mover una carpeta que contiene rutas críticas) */
  const esCriticaORetenida = (/** @type {string} */ rel) => esSecreto(rel) || esEstadoDeUsuario(rel) || (alBorrar ? esRutaCriticaOContenedora(rel) : esRutaCriticaDelGuardian(rel));
  for (const d of destinos) {
    // Tras un cambio de carpeta que no se sabe, borrar una carpeta que se regenera sigue siendo trabajo ordinario (CA-007-01)
    if (ctx.incierto && !esDestinoNulo(d) && !esAbsoluta(d) && !(VERBOS_DE_BORRADO.has(verbo) && CARPETA_QUE_SE_REGENERA.test(d))) return MOTIVO_CD_INCIERTO;
    const p = motivoDestinoProtegido(d, ctx.aRelativa, ctx.protegidaConfig);
    if (p) return `escritura sobre ${p}`;
    // CA-W03: comodines, llaves, variables y sustituciones que podrían alcanzar una ruta crítica o un secreto
    if (!esDestinoNulo(d) && expansionApuntaACritica(d, esCriticaORetenida)) return 'escritura sobre una ruta con comodín, llave o variable que podría ser la configuración o los archivos del propio guardián';
    // Copiar o extraer hacia la carpeta (no solo hacia un archivo) que contiene la configuración del guardián
    if (VERBOS_DE_COPIA.has(verbo) && !esDestinoNulo(d) && esCarpetaDeCopiaProtegida(ctx.aRelativa(d))) return 'copiar o extraer hacia una carpeta que contiene la configuración o los archivos del propio guardián';
    // A la carpeta de la memoria de máquina solo se copian notas .md nombradas: cualquier otra cosa podría caer sobre indice.jsonl o memoria.db
    if (VERBOS_DE_COPIA.has(verbo) && !esDestinoNulo(d) && segmentosNormalizados(ctx.aRelativa(d)).join('/') === '.sdd/memoria'
      && objetivos.filter((o) => o !== d).some((o) => !NOTA_DE_MEMORIA.test(o.split(/[\/]/).pop() ?? ''))) return 'copiar o extraer hacia .sdd/memoria/ algo que no es una nota .md: podría sustituir la memoria que escribe una máquina';
    // Borrar o mover una carpeta que CONTIENE rutas críticas (`Rename-Item .claude .claude2`, `rm -rf .claude`) las toca igual (N9)
    if (VERBOS_QUE_BORRAN_O_MUEVEN.has(verbo) && !esDestinoNulo(d) && esRutaCriticaOContenedora(ctx.aRelativa(d))) return 'borrar o mover la carpeta que contiene la configuración o los archivos del propio guardián';
  }
  // La carpeta de datos que contiene el estado de la persona no se borra ni se mueve; la configuración del proyecto, tampoco
  if (alBorrar) {
    const quitadas = VERBOS_DE_BORRADO.has(verbo) || objetivos.length < 2 ? objetivos : objetivos.slice(0, -1);
    if (quitadas.some((o) => contieneEstadoDeUsuario(o) || contieneEstadoDeUsuario(ctx.aRelativa(o)))) return `borrar o mover la carpeta que contiene ${MOTIVO_ESTADO_DE_USUARIO}`;
  }
  { const m = motivoSobreConfiguracion(verbo, args, objetivos, seg, destinos, sedInPlace, ctx); if (m) return m; }
  const enlace = motivoEnlace(verbo, args, objetivos, ctx);
  if (enlace) return enlace;
  // .sdd/estado.json: escribir ahí a mano los campos de aprobación se bloquea (el resto del archivo es de los comandos /sdd.*)
  if ([...seg.redirs, ...destinos].some((d) => !esDestinoNulo(d) && esEstadoDelProyecto(ctx.aRelativa(d)))) {
    if (ctx.estado) ctx.estado.tocado = true;
    if (tocaCamposDelEstado(argv.join(' '))) return MOTIVO_ESTADO;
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
    // En grep y similares, sin una opción que dé el patrón, el primero es un texto que se busca y no un archivo (CA-007-01)
    const buscaPatron = /^((e|f)?grep|rg|ag)$/.test(verbo) && !cortas.has('e') && !cortas.has('f') && !largas.has('regexp') && !largas.has('file') && !largas.has('files');
    for (let k = buscaPatron ? 1 : 0; k < leidos.length; k++) {
      const o = leidos[k];
      if (esSecreto(o) || esSecreto(ctx.aRelativa(o))) return 'lectura de un archivo de secretos';
      // `cat .en*`, `cat .{e,}nv`, `cat $HOME/.env`: el nombre lo completa el shell
      if (!(primeroEsPatron && k === 0) && expansionApuntaACritica(o, (rel) => esSecreto(rel))) return 'lectura de un archivo de secretos nombrado con un comodín, una llave o una variable';
    }
    // S01: el argumento lo pone una sustitución (`cat $(echo .env)`, ``cat `ls -a | grep en` ``, `cat "$(echo .env)"`): el nombre no se ve
    if (sustitucionesDeArgumentos(seg, args).some((t) => !sustitucionConocida(t.trim()))) return MOTIVO_LECTOR_SUSTITUIDO;
    // H4: la misma regla que `Read` (claves SSH, credenciales, .npmrc, .netrc), salvo `sed -i`, que edita y no lee (CA-003-03)
    // Lo que la orden escribe o solo busca no es una lectura: para la regla por nombre no cuenta (`cp x.example secrets.yml`)
    const noSeLee = argumentosQueNoSeLeen(verbo, args, leidos);
    if (!sedInPlace) for (const o of leidos.slice(buscaPatron ? 1 : 0)) {
      const sensible = noSeLee.has(o) ? esCredencialPorUbicacion : esLecturaSensible;
      if (sensible(o) || sensible(ctx.aRelativa(o))) return MOTIVO_LECTURA_SENSIBLE;
    }
  }
  const esReservado = (/** @type {string} */ o) => esSecretoOCredencial(o, ctx.aRelativa);
  if ((seg.lee ?? []).some(esReservado)) return MOTIVO_ENTRADA_SECRETA;
  // `switch -File x` lee el archivo línea a línea (CA-001-01, tercera ronda)
  if (verbo === 'switch') { const k = args.findIndex((a) => /^-f(i(le?)?)?$/i.test(a)); if (k >= 0 && args[k + 1] !== undefined && esReservado(args[k + 1])) return 'lectura de un archivo de secretos'; }
  // Otras formas de enviar un secreto fuera (CA-005-01, tercera ronda)
  if (verbo === 'rsync') { const r = sueltosDeRsync(args); if (r.length >= 2 && DESTINO_REMOTO.test(r[r.length - 1]) && r.slice(0, -1).some(esReservado)) return MOTIVO_CUERPO_SECRETO; }
  if (verbo === 'start-bitstransfer' && args.some((a) => /^upload(reply)?$/i.test(a)) && objetivos.some(esReservado)) return MOTIVO_CUERPO_SECRETO;
  if (VERBOS_DE_DESCARGA_PS.has(verbo) && args.some((a) => /^-fo(rm?)?$/i.test(a))
    && (seg.bloques ?? []).some((t) => /(^|[\s=(])(get-item|gi|get-childitem|gci)\s/i.test(t) && t.split(/[\s'"=;(),]+/).some((x) => x !== '' && esReservado(x)))) return MOTIVO_CUERPO_SECRETO;
  if (LECTORES_POR_NOMBRE.has(verbo) && objetivos.slice(verbo === 'jq' || verbo === 'yq' ? 1 : 0).some(esReservado)) return 'lectura de un archivo de secretos';
  // ── H2: un archivo de secretos como cuerpo de una petición (CA-002-01) ──
  if (VERBOS_DE_RED.has(verbo)) {
    for (const c of archivosComoCuerpo(args, verbo)) {
      if (esSecreto(c) || esSecreto(ctx.aRelativa(c)) || esLecturaSensible(c) || esLecturaSensible(ctx.aRelativa(c))) return MOTIVO_CUERPO_SECRETO;
    }
  }

  // ── Intérpretes: el código va dentro de una cadena ──
  if (INTERPRETES.has(verbo)) {
    // S04: mostrar el entorno entero desde un programa de una línea (`console.log(process.env)`, `print(os.environ)`, `node -p process.env`)
    if (args.some((a) => VOLCADO_DESDE_CODIGO.test(a)) || ((verbo === 'node' || verbo === 'nodejs') && args.some((a, n) => /^(-p|--print|-pe)$/.test(args[n - 1] ?? '') && /^\s*process\.env\s*$/.test(a)))) return MOTIVO_VOLCADO_CODIGO;
    const deCodigo = esInterpreteDeCodigo(verbo);
    if (deCodigo && ctx.codigo) ctx.codigo.usado = true;
    for (const a of args) {
      if (a.length < 3) continue;
      // `escribeBruto`: cualquier marca; `sinDesc`: sin contar lo que se descarta; `escribe`: además, sin las aperturas de solo lectura
      const escribeBruto = MARCAS_ESCRITURA.test(a);
      const sinDesc = escribeBruto && MARCAS_ESCRITURA.test(sinDescartes(verbo, a));
      const escribe = sinDesc && MARCAS_ESCRITURA.test(sinDescartes(verbo, /^(python[0-9.]*|py)$/.test(verbo) ? a.replace(APERTURA_SOLO_LECTURA, ' ') : a));
      if (sinDesc && ctx.incierto) return MOTIVO_CD_INCIERTO;
      if (deCodigo && REGISTRA_DESDE_CODIGO.test(a)) return MOTIVO_REGISTRO_DESDE_CODIGO;
      if (deCodigo && sinDesc && codigoNombraElEstado(a)) return `un intérprete que escribe en ${MOTIVO_ESTADO_DE_USUARIO}`;
      if (deCodigo && retiraLoProtegido(a, ctx.aRelativa)) return 'un intérprete que borra, mueve o copia la configuración o los archivos del propio guardián';
      // S-03 (spec 2026-12-04): textos unidos uno junto a otro (`'.e'+'nv'`) forman el nombre al ejecutarse; se miran también unidos.
      // Es la forma más simple de ofuscar, no todas: `join`, `fromCharCode`, base64 o una variable siguen pasando (límite declarado).
      const unida = a.replace(/(['"`])\s*\+\s*(['"`])/g, '');
      const trozos = a.split(/[\s'"`;(),=]+/);
      if (unida !== a) trozos.push(...unida.split(/[\s'"`;(),=]+/));
      // Miran el programa entero: una vez, no una por trozo
      const cambia = deCodigo && cambiaArchivos(a);
      const usaBase = deCodigo && USA_UNA_BASE_DE_DATOS.test(a);
      for (const crudo of trozos) {
        const trozo = crudo.replace(/^[<>+|&]+/, '');   // `open F,">.claude/x"` (perl) o `print > ".claude/x"` (awk): el `>` va pegado a la ruta
        if (trozo === '' ) continue;
        if (esSecreto(trozo)) return 'un intérprete que toca un archivo de secretos';
        // Verificación 2026-12-05, N4: abrir la memoria de máquina con una biblioteca de bases de datos (`sqlite3.connect`, `node:sqlite`)
        if (usaBase && (esMemoriaDeMaquina(ctx.aRelativa(trozo)) || expansionApuntaACritica(ctx.aRelativa(trozo), esMemoriaDeMaquina))) return `un intérprete que abre ${MOTIVO_MEMORIA_POR_CLIENTE.replace(/^abrir o restaurar /, '')}`;
        if (cambia && nombraLaConfiguracion(trozo, ctx) && configuracionExiste(trozo, ctx)) return `un intérprete que puede ${MOTIVO_CONFIGURACION}`;
        if (escribe && esEstadoDelProyecto(ctx.aRelativa(trozo))) {
          if (ctx.estado) ctx.estado.tocado = true;
          if (tocaCamposDeAprobacion(a)) return 'un intérprete que puede ' + MOTIVO_ESTADO;
        }
        // Un trozo sin nombre de archivo (`//` de un comentario, `.`, `/`) no es un destino: la lista de configuración protegida lo
        // clasifica como «no utilizable» y detenía cualquier programa con un comentario (spec 2026-12-04, CA-007)
        // Leer no levanta la protección de la clave, del estado de usuario ni de los secretos
        if (escribeBruto && !/^[.\\/]*$/.test(trozo)) { const p = motivoDestinoProtegido(trozo, ctx.aRelativa, ctx.protegidaConfig); if (p && (escribe || p === MOTIVO_ESTADO_DE_USUARIO || p === 'un archivo de secretos')) return `un intérprete que escribe sobre ${p}`; }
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
  // start-process / saps: el programa y su -ArgumentList (que puede empezar por guiones: son argumentos del programa)
  const al = args.findIndex((x) => /^-(argumentlist|args)$/i.test(x));
  if (al < 0) return ordenPorPosicion(args);
  const programa = args.find((x, i) => !x.startsWith('-') && i < al && !/^-/.test(args[i - 1] ?? '') ) ?? args.find((x) => !x.startsWith('-')) ?? '';
  const resto = [];
  for (let i = al + 1; i < args.length && !PARAMETROS_DE_START_PROCESS.test(args[i]); i++) resto.push(args[i]);
  return `${programa} ${resto.join(' ')}`;
}

const PARAMETROS_DE_START_PROCESS = /^-(filepath|credential|loaduserprofile|nonewwindow|passthru|redirectstandard(error|input|output)|usenewenvironment|verb|wait|windowstyle|workingdirectory|verbose)$/i;
/** Los de Start-Process que se llevan la palabra siguiente */
const VALORES_DE_START_PROCESS = ['credential', 'redirectstandardoutput', 'redirectstandarderror', 'redirectstandardinput', 'verb', 'windowstyle', 'workingdirectory'];

/**
 * `Start-Process programa "argumentos"`, sin `-ArgumentList`: el primer argumento suelto es el programa (salvo `-FilePath`) y los
 * siguientes son sus argumentos (CA-002-01, tercera ronda). @param {string[]} args @returns {string}
 */
function ordenPorPosicion(args) {
  let programa = null;
  /** @type {string[]} */ const sueltos = [];
  for (let i = 0; i < args.length; i++) {
    const m = /^-([A-Za-z]+)$/.exec(args[i]);
    if (!m) { sueltos.push(args[i]); continue; }
    const p = m[1].toLowerCase();
    if ('filepath'.startsWith(p)) programa = args[++i] ?? '';
    else if (p.length > 1 && VALORES_DE_START_PROCESS.some((n) => n.startsWith(p))) i++;
  }
  return [programa ?? sueltos.shift() ?? '', ...sueltos].join(' ');
}

/** Opciones de `rsync` cuyo valor, en la palabra siguiente, no es un origen que se envíe: filtros, la conexión y sus archivos */
const RSYNC_CON_VALOR = /^(--(exclude|include|filter|rsh|exclude-from|include-from|files-from|password-file|log-file)|-[A-Za-z]*[ef])$/;
/** Los orígenes y el destino de una orden `rsync` (R003, cuarta ronda) @param {string[]} args @returns {string[]} */
function sueltosDeRsync(args) {
  /** @type {string[]} */ const sueltos = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--') { sueltos.push(...args.slice(i + 1)); break; }
    if (RSYNC_CON_VALOR.test(args[i])) i++;
    else if (!args[i].startsWith('-')) sueltos.push(args[i]);
  }
  return sueltos;
}

/** Opciones de `npm` y `npx` que se llevan la palabra siguiente */
const EJECUTOR_CON_VALOR = /^(-w|--workspace|--prefix|-C)$/;

/**
 * La orden que `npx -c` o `npm exec -c` (también `--call`) reciben como texto, o null (CA-002-01, tercera ronda). En `npx`, lo que
 * va detrás del paquete ya son sus opciones (`npx jest -c x` no cuenta).
 * @param {string} verbo @param {string[]} args @returns {string|null}
 */
function textoDeEjecutor(verbo, args) {
  let a = args;
  if (verbo === 'npm') {
    let k = 0;
    while (k < a.length && a[k].startsWith('-')) k += EJECUTOR_CON_VALOR.test(a[k]) ? 2 : 1;
    if (!/^(exec|x)$/.test(a[k] ?? '')) return null;
    a = a.slice(k + 1);
  } else if (verbo !== 'npx') return null;
  for (let i = 0; i < a.length && a[i] !== '--'; i++) {
    const m = /^(?:-c|--call)(?:=([\s\S]*))?$/.exec(a[i]);
    if (m) return m[1] ?? a[i + 1] ?? '';
    if (verbo === 'npx') {
      if (a[i] === '-p' || a[i] === '--package' || EJECUTOR_CON_VALOR.test(a[i])) i++;
      else if (!a[i].startsWith('-')) break;
    }
  }
  return null;
}

/** El texto que escribe un `echo` o un `printf` literal, o null @param {string} orden */
function textoDeEco(orden) {
  const segs = segmentar(orden, MAX_PROFUNDIDAD);
  if (segs.length !== 1 || !/^(echo|printf)$/.test(normalizarVerbo(segs[0].argv[0] ?? ''))) return null;
  const t = textoQueEscribe(segs[0].argv);
  return t === null || t.trim() === '' ? null : t;
}

/**
 * Lo que entra por la tubería al segmento `k`, cuando es un texto literal de la orden: lo que escribe la anterior (`echo`, `printf`)
 * o el documento en línea que `cat` pasa, también si por medio hay un `tee` (CA-004-01).
 * @param {Segmento[]} segs @param {number} k @param {number} prof @returns {string|null}
 */
function textoEntregado(segs, k, prof) {
  let j = k - 1;
  while (j > 0 && segs[j - 1].entuba && segs[j].heredoc === undefined && normalizarVerbo(desenvolver(segs[j].argv, prof).argv[0] ?? '') === 'tee') j--;
  const s = segs[j];
  // Los argumentos de `tee` son copias: lo que pasa sigue siendo el documento. A `cat` un archivo nombrado le cambiaría la entrada
  if (s.heredoc !== undefined && (normalizarVerbo(s.argv[0] ?? '') === 'tee' || s.argv.slice(1).every((a) => a.startsWith('-')))) return s.heredoc;
  return textoQueEscribe(desenvolver(s.argv, prof).argv);
}

/** Un destino de `rsync` en otro equipo (`usuario@equipo:ruta`, `equipo:ruta`, `rsync://`); una unidad de Windows no lo es */
const DESTINO_REMOTO = /^(rsync:\/\/|(?:[^/\\:@]+@)?[^/\\:@]{2,}::?)/;
/** ¿Es un secreto o una credencial, escrito tal cual o con un comodín? @param {string} o @param {(r: string) => string} aRelativa */
const esSecretoOCredencial = (o, aRelativa) => esSecreto(o) || esSecreto(aRelativa(o)) || esLecturaSensible(o) || esLecturaSensible(aRelativa(o)) || expansionApuntaACritica(o, (rel) => esSecreto(rel));

/** `Get-Item .env | Get-Content`: el archivo que se lee llega por la tubería (CA-005-01) @param {Segmento[]} segs @param {number} k @param {string[]} argv @param {(r: string) => string} aRelativa */
function motivoLeeLoQueLlega(segs, k, argv, aRelativa) {
  const verbo = normalizarVerbo(argv[0] ?? '');
  const args0 = argv.slice(1);
  const sueltos = args0.filter((a, n) => !a.startsWith('-') && !/^-(totalcount|tail|head|first|last|readcount|encoding|delimiter)$/i.test(args0[n - 1] ?? '')).length;
  // `cat` y `type` solo cuentan detrás de `Get-Item` o `Get-ChildItem`: en una terminal de tipo Unix `ls x | cat` muestra el nombre
  const alias = verbo === 'cat' || verbo === 'type';
  if (!(((verbo === 'get-content' || verbo === 'gc' || alias) && sueltos === 0) || ((verbo === 'select-string' || verbo === 'sls') && sueltos <= 1))) return null;
  for (let j = k - 1; j >= 0 && segs[j].entuba; j--) {
    const [v, ...args] = segs[j].argv;
    if ((alias ? /^(get-item|gi|get-childitem|gci)$/ : /^(get-item|gi|get-childitem|gci|ls|dir)$/).test(normalizarVerbo(v ?? '')) && args.some((a) => !a.startsWith('-') && esSecretoOCredencial(a, aRelativa))) return 'lectura de un archivo de secretos que llega por una tubería';
  }
  return null;
}

/** La terminal que ejecuta el texto que `verbo` recibe por dentro (CA-001-03) @param {string} v @returns {Lectura|null} */
function lecturaDelInterior(v) {
  if (['bash', 'sh', 'zsh', 'dash', 'ksh', 'eval', 'wsl', 'su', 'runuser', 'env'].includes(v)) return 'posix';
  if (['powershell', 'pwsh', 'start-process', 'saps', 'invoke-command', 'icm', 'invoke-expression', 'iex'].includes(v)) return 'powershell';
  return v === 'cmd' || v === 'wmic' || v === 'forfiles' ? 'cmd' : null;
}

const MOTIVO_ORDEN_CODIFICADA = 'una orden entregada codificada (-EncodedCommand): no se puede leer lo que haría, así que no se ejecuta';

/** Parámetros de powershell y pwsh que se llevan la palabra siguiente (o su prefijo de al menos tres letras) */
const PARAMETROS_PS_CON_VALOR = ['executionpolicy', 'windowstyle', 'outputformat', 'inputformat', 'workingdirectory', 'configurationname', 'psconsolefile', 'custompipename', 'settingsfile', 'version'];
const ALIAS_PS_CON_VALOR = new Set(['ep', 'ex', 'w', 'o', 'of', 'if', 'wd', 'v']);

/**
 * Qué ejecuta `powershell`/`pwsh` con estos argumentos: la orden (tras `-Command` o un prefijo suyo, o el primer argumento suelto), nada que
 * leer (`-File`), o una orden codificada.
 * @param {string[]} args @returns {{ orden: string|null, codificada: boolean }}
 */
function ordenDePowerShell(args) {
  for (let i = 0; i < args.length; i++) {
    const m = /^(?:--?|\/|[–-―])([A-Za-z]+)(?::(.*))?$/s.exec(args[i]);
    if (!m) return { orden: args.slice(i).join(' '), codificada: false };
    const p = m[1].toLowerCase();
    if (p === 'e' || p === 'ec' || (p.startsWith('en') && 'encodedcommand'.startsWith(p))) return { orden: null, codificada: true };
    if ('command'.startsWith(p) || p === 'commandwithargs' || p === 'cwa') return { orden: [m[2] ?? '', ...args.slice(i + 1)].join(' ').trim(), codificada: false };
    if ('file'.startsWith(p)) break;
    if (m[2] === undefined && (ALIAS_PS_CON_VALOR.has(p) || (p.length > 2 && PARAMETROS_PS_CON_VALOR.some((n) => n.startsWith(p))))) i++;
  }
  return { orden: null, codificada: false };
}

/** `wsl [opciones] [--exec] orden`: lo que ejecuta en el subsistema. `directa`: sin pasar por la shell de dentro. @param {string[]} args */
function ordenDeWsl(args) {
  let i = 0;
  for (; i < args.length; i++) {
    const x = args[i];
    if (x === '--') { i++; break; }
    if (x === '-e' || x === '--exec') return { argv: args.slice(i + 1), directa: true };
    if (/^(-d|--distribution|--distribution-id|-u|--user|--cd|--shell-type)$/.test(x)) { i++; continue; }
    if (!x.startsWith('-')) break;
  }
  return { argv: args.slice(i), directa: false };
}

/** Opciones de cada envoltorio que se llevan la palabra siguiente: sin saltarla, esa palabra se tomaba por la orden */
const OPCIONES_CON_VALOR_DE_ENVOLTORIO = /** @type {Readonly<Record<string, RegExp>>} */ (Object.freeze({
  sudo: /^(-[ughpCTrtDRU]|--(user|group|host|prompt|chdir|role|type|close-from|command-timeout|chroot|other-user))$/,
  doas: /^-[uC]$/,
  env: /^(-[uC]|--(unset|chdir))$/,
  nice: /^(-n|--adjustment)$/,
  timeout: /^(-[ks]|--(kill-after|signal))$/,
  ionice: /^(-[cnp]|--(class|classdata|pid))$/,
  stdbuf: /^(-[ioe]|--(input|output|error))$/,
  exec: /^-a$/,
  pkexec: /^--user$/,
  strace: /^-[eopsuEPSXabI]$/,
  ltrace: /^-[eopsunalADFX]$/,
  watch: /^(-n|--interval|-q|--equexit)$/,
  parallel: /^(-[jnNLIPS]|--(jobs|max-args|colsep|delimiter|results|joblog))$/,
  flock: /^(-[wE]|--(timeout|wait|conflict-exit-code))$/,
}));

/** Terminales de tipo Unix */
const SHELLS_POSIX = new Set(['bash', 'sh', 'zsh', 'dash', 'ksh']);

/**
 * La orden de `bash -c`, esté donde esté la bandera (`-cx`, `-c -x`, `-eo pipefail -c`): el primer argumento que no es una opción,
 * y lo que le sigue. Null si no hay `-c`.
 * @param {string[]} args @returns {{ conC: boolean, resto: string[] }}
 */
function opcionesDePosix(args) {
  let conC = false;
  let i = 0;
  for (; i < args.length; i++) {
    const x = args[i];
    if (x === '--') { i++; break; }
    if (!/^[-+]./.test(x)) break;
    if (x.startsWith('--')) { if (/^--(rcfile|init-file)$/.test(x)) i++; continue; }
    if (x.startsWith('-') && x.includes('c')) conC = true;
    if (/[oO]$/.test(x)) i++;
  }
  return { conC, resto: args.slice(i) };
}

/**
 * El texto literal que la orden anterior de una tubería escribe, cuando se puede saber (`echo`, `printf`, o un texto de PowerShell)
 * @param {string[]} argv  ya sin envoltorios @returns {string|null}
 */
function textoQueEscribe(argv) {
  const v = normalizarVerbo(argv[0] ?? '');
  if (v === 'echo' || v === 'write-output') return argv.slice(1).filter((a, i) => !(i === 0 && /^-[neE]+$/.test(a))).join(' ');
  if (v === 'printf') {
    const a = argv.slice(1);
    return (a.length > 1 && a[0].includes('%') ? a.slice(1).join('\n') : a.join(' ')).replace(/\\n/g, '\n');
  }
  return argv.length === 1 && /\s/.test(argv[0]) ? argv[0] : null;
}

/**
 * ¿Ejecuta esta orden lo que le llega por la entrada? `shell`: es una orden de terminal; `codigo`: es un programa de un intérprete.
 * @param {string} verbo @param {string[]} args @returns {'posix'|'powershell'|'codigo'|null}
 */
function ejecutaLaEntrada(verbo, args) {
  if (verbo === 'iex' || verbo === 'invoke-expression') return args.length === 0 ? 'powershell' : null;
  if (verbo === 'powershell' || verbo === 'pwsh') return args.every((a) => a === '-' || /^-(noprofile|nop|noninteractive|noni|nologo|command|c)$/i.test(a)) ? 'powershell' : null;
  if (SHELLS_POSIX.has(verbo)) {
    const o = opcionesDePosix(args);
    return !o.conC && (o.resto.length === 0 || args.some((a) => /^-[A-Za-z]*s/.test(a)) || o.resto[0] === '-') ? 'posix' : null;
  }
  return /^(node|nodejs|python|python3|py|ruby|perl|php)$/.test(verbo) && args.every((a) => a === '-') ? 'codigo' : null;
}

/**
 * Quita las opciones que preceden a la orden envuelta. `env -S "…"` lleva la orden en un texto: se entrega a `texto`.
 * @param {string} v @param {string[]} resto @param {(orden: string) => void} texto @returns {string[]}
 */
function sinOpcionesDeEnvoltorio(v, resto, texto) {
  let a = resto;
  while (a.length > 0) {
    const x = a[0];
    if (v === 'env') {
      const s = /^(?:-S|--split-string)(?:=?(.+))?$/s.exec(x);
      if (s) { texto([s[1] ?? '', ...a.slice(1)].join(' ')); return []; }
    }
    // `start /b orden`, `start "" /d carpeta orden` (cmd)
    if (v === 'start') {
      if (x === '' || /^\/(b|i|min|max|wait|high|low|normal|realtime|abovenormal|belownormal|separate|shared)$/i.test(x)) { a = a.slice(1); continue; }
      if (/^\/(d|node|affinity)$/i.test(x)) { a = a.slice(2); continue; }
      if (/^\/d./i.test(x)) { a = a.slice(1); continue; }
    }
    if (!x.startsWith('-')) break;
    a = a.slice(Object.hasOwn(OPCIONES_CON_VALOR_DE_ENVOLTORIO, v) && OPCIONES_CON_VALOR_DE_ENVOLTORIO[v].test(x) ? 2 : 1);
  }
  return a;
}

/**
 * Quita envoltorios (sudo, env X=1, xargs, wsl…) y expande en órdenes aparte lo que otra lleva dentro (`bash -c '…'`, `cmd /c …`).
 * @param {string[]} argv
 * @param {number} profundidad
 * @returns {{ argv: string[], internos: Segmento[], otras: Segmento[][], ilegible: string|null }}  `internos`: lo de dentro, lectura literal;
 *   `otras`: lo de dentro leído como lo lee la terminal que lo ejecuta, cuando da algo distinto; `ilegible`: por qué no se puede juzgar
 */
function desenvolver(argv, profundidad) {
  let a = [...argv];
  /** @type {Segmento[]} */
  const internos = [];
  /** @type {Segmento[][]} */
  const otras = [];
  /** Lo que ya no se puede seguir (demasiados niveles, orden codificada) se bloquea en vez de dejarlo sin evaluar @type {string|null} */
  let ilegible = null;
  const dentro = (/** @type {string} */ texto, /** @type {string} */ verbo) => {
    if (texto.trim() === '') return;
    if (profundidad >= MAX_PROFUNDIDAD) { ilegible = MOTIVO_DEMASIADO_PROFUNDO; return; }
    const literal = segmentar(texto, profundidad + 1);
    internos.push(...literal);
    const lectura = lecturaDelInterior(verbo);
    if (!lectura) return;
    for (const l of /** @type {Lectura[]} */ (lectura === 'powershell' ? ['powershell', 'bloques'] : [lectura])) {
      const propia = segmentar(texto, profundidad + 1, l);
      if (JSON.stringify(propia) !== JSON.stringify(literal)) otras.push(propia);
    }
  };
  for (let vueltas = 0; vueltas < 8 && a.length > 0; vueltas++) {
    if (/^[A-Za-z_][A-Za-z0-9_]*=/.test(a[0])) { a = a.slice(1); continue; }
    if (PALABRAS_DE_SINTAXIS.has(a[0])) { a = a.slice(1); continue; }
    // `{cat,.env}`: la shell lo convierte en dos palabras
    if (/^\{[^{}\s]*,[^{}]*\}$/.test(a[0])) { a = [...a[0].slice(1, -1).split(',').filter(Boolean), ...a.slice(1)]; continue; }
    const v = normalizarVerbo(a[0]);
    if (v === 'wsl') {
      const w = ordenDeWsl(a.slice(1));
      a = w.argv;
      // Sin `--exec`, la shell de dentro vuelve a leer el texto (`wsl "rm -rf x"`)
      if (!w.directa) dentro(a.join(' '), 'wsl');
      continue;
    }
    if (v === 'script') {
      const k = a.findIndex((x) => /^(-[A-Za-z]*c|--command)$/.test(x) || x.startsWith('--command='));
      if (k > 0) { dentro(a[k].startsWith('--command=') ? a[k].slice(10) : a[k + 1] ?? '', 'sh'); a = []; continue; }
      break;
    }
    if (ENVOLTORIOS.has(v)) {
      // En PowerShell `start` es Start-Process: un argumento entre comillas son los argumentos del programa (CA-002-01)
      if (v === 'start' && a.slice(2).some((x) => /\s/.test(x))) dentro(ordenPorPosicion(a.slice(1)), 'start-process');
      a = sinOpcionesDeEnvoltorio(v, a.slice(1), (t) => dentro(t, 'env'));
      // `coproc NOMBRE { órdenes; }`: el nombre no es la orden
      if (v === 'coproc' && a[1] === '{') a = a.slice(1);
      // `flock cerrojo orden` y `flock cerrojo -c 'orden'`
      if (v === 'flock') {
        a = a.slice(1);
        if (/^(-c|--command)$/.test(a[0] ?? '')) { dentro(a[1] ?? '', 'sh'); a = []; }
        continue;
      }
      // `watch` entrega lo que recibe a una terminal; `parallel orden ::: a b` la ejecuta con esos argumentos
      if (v === 'watch') dentro(a.join(' '), 'sh');
      if (v === 'parallel' && a.includes(':::')) {
        const k = a.indexOf(':::');
        const entradas = a.slice(k + 1).filter((x) => !/^:::+\+?$/.test(x));
        if (k === 1 && /\s/.test(a[0])) { dentro(`${a[0]} ${entradas.join(' ')}`, 'sh'); a = []; } else a = [...a.slice(0, k), ...entradas];
      }
      // `timeout 5 rm …`, `nice -n 5 rm …`: el valor que sigue no es la orden
      if (ENVOLTORIOS_CON_VALOR.has(v) && a.length > 1 && VALOR_NUMERICO.test(a[0])) a = a.slice(1);
      continue;
    }
    break;
  }
  const v = normalizarVerbo(a[0] ?? '');
  const args = a.slice(1);
  // PowerShell y cmd: la orden va dentro de otro argumento (`Start-Process cmd -ArgumentList '/c …'`, `Invoke-Command { … }`, `iex '…'`, `wmic process call create '…'`)
  if (profundidad >= MAX_PROFUNDIDAD && ENVOLTURAS_DE_TEXTO.has(v) && a.length > 1) return { argv: a, internos, otras, ilegible: MOTIVO_DEMASIADO_PROFUNDO };
  const interna = ordenDentroDeEnvoltura(v, args);
  if (interna !== null) dentro(interna, v);
  if (v === 'eval') dentro(args.join(' '), v);
  { const t = textoDeEjecutor(v, args); if (t !== null) dentro(t, 'sh'); }
  if (v === 'su' || v === 'runuser') {
    const c = args.findIndex((x) => x === '-c' || x === '--command');
    if (c >= 0) dentro(args[c + 1] ?? '', v);
    else if (v === 'runuser' && args.includes('--')) dentro(args.slice(args.indexOf('--') + 1).join(' '), v);
  }
  if (v === 'forfiles') {
    const c = args.findIndex((x) => /^[/-]c$/i.test(x));
    if (c >= 0) dentro(args[c + 1] ?? '', v);
  }
  if (SHELLS_C.has(v)) {
    /** @type {Set<string>} */
    const ordenes = new Set();
    const c = args.findIndex((x, i) => /^(-[a-z]*c|-command|\/c|\/k)$/i.test(x) && args[i + 1] !== undefined);
    if (c >= 0) ordenes.add(args.slice(c + 1).join(' '));
    if (SHELLS_POSIX.has(v)) { const o = opcionesDePosix(args); if (o.conC && o.resto.length > 0) ordenes.add(o.resto.join(' ')); }
    if (v === 'powershell' || v === 'pwsh') {
      const ps = ordenDePowerShell(args);
      if (ps.codificada) ilegible = MOTIVO_ORDEN_CODIFICADA;
      else if (ps.orden) ordenes.add(ps.orden);
    }
    // `cmd //c …` (como lo escribe Git Bash) y `cmd /c"…"` con la orden pegada
    if (v === 'cmd') {
      const k = args.findIndex((x) => /^\/{1,2}[ck]/i.test(x));
      if (k >= 0) ordenes.add([args[k].replace(/^\/{1,2}[ck]/i, ''), ...args.slice(k + 1)].join(' ').trim());
    }
    for (const o of ordenes) dentro(o, v);
  }
  return { argv: a, internos, otras, ilegible };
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
 * @param {((r: string) => boolean)|undefined} existe  sobre la ruta relativa al proyecto
 * @returns {string|null}
 */
function motivoParcheEnTerminal(cmd, aRelativa, protegidaConfig, existe) {
  if (!/\*\*\* Begin Patch/.test(cmd) || !/(^|[\s;&|(\/])apply_?patch(\.\w+)?(\s|<|$)/i.test(cmd)) return null;
  const estado = motivoParcheSobreEstado(cmd, aRelativa, () => true) ?? motivoParcheSobreProteccion(cmd, aRelativa, (r) => (existe ? existe(aRelativa(r)) : true));
  if (estado) return estado;
  for (const m of cmd.matchAll(/^\*\*\* (Add File|Update File|Delete File|Move to):\s*(.+?)\s*$/gm)) {
    const p = motivoDestinoProtegido(m[2], aRelativa, protegidaConfig);
    if (p) return `un parche que escribe sobre ${p}`;
  }
  return null;
}

/**
 * Las lecturas de una orden que dan algo distinto entre sí (spec 2026-12-04-guardian-escapes-y-otras-ordenes, CA-001-01).
 * @param {string} cmd @param {Dialecto|undefined} dialecto @returns {Segmento[][]}
 */
function lecturasDistintas(cmd, dialecto) {
  /** @type {Map<string, Segmento[]>} */
  const vistas = new Map();
  for (const lectura of lecturasPara(dialecto)) { const segs = segmentar(cmd, 0, lectura); vistas.set(JSON.stringify(segs), segs); }
  return [...vistas.values()];
}

/** @typedef {{ aRelativa?: (rutaTal: string) => string, protegidaConfig?: (rutaRelativa: string) => boolean, existe?: (rutaRelativa: string) => boolean, dialecto?: Dialecto }} OpcionesDeReglas */

/**
 * Evalúa un comando de shell. Devuelve el motivo si hay que bloquearlo, o null.
 * @param {string} cmd
 * @param {OpcionesDeReglas & { dialecto?: Dialecto }} [opciones]
 *   `dialecto`: la terminal que va a ejecutar la orden; sin él se juzga con las reglas de todas. `existe`: si hay un archivo en
 *   esa ruta (sin él se supone que sí, y reemplazar la configuración se detiene)
 * @returns {{ motivo: string, segmento: string } | null}
 */
export function evaluarComando(cmd, opciones = {}) {
  return juzgarLecturas(String(cmd ?? ''), () => lecturasDistintas(cmd, opciones.dialecto), opciones);
}

/**
 * Como `evaluarComando`, para una orden que ya viene separada en argumentos (la que declara un servidor de herramientas): no hay
 * comillas ni escapes que leer.
 * @param {string[]} argv @param {OpcionesDeReglas} [opciones]
 * @returns {{ motivo: string, segmento: string } | null}
 */
export function evaluarArgumentos(argv, opciones = {}) {
  return juzgarLecturas(argv.join(' '), () => [[{ argv: [...argv], redirs: [] }]], opciones);
}

/**
 * @param {string} cmd  el texto de la orden @param {() => Segmento[][]} lecturas
 * @param {OpcionesDeReglas} opciones
 * @returns {{ motivo: string, segmento: string } | null}
 */
function juzgarLecturas(cmd, lecturas, opciones) {
  const aRelativaBase = opciones.aRelativa ?? posix;
  /** Carpeta vigente tras los cd de la orden: '' = la actual; null = no se pudo resolver (falla cerrado). @type {string|null} */
  let base = '';
  const estado = { tocado: false };
  const config = { anadida: false };
  const codigo = { usado: false };
  const fija = opciones.dialecto === 'posix' ? variableLiteral(String(cmd ?? '')) : null;
  /** El `cd` con la variable fijada ya sustituida */
  const conLaVariable = (/** @type {string[]} */ args) => (fija === null ? args : args.map((a) => a.replace(new RegExp(`^\\$(\\{${fija.nombre}\\}|${fija.nombre})(?=/|$)`), () => fija.valor)));
  /** Alguna orden llama a .NET (para borrar, escribir o fijar una variable): sus argumentos se leen del texto entero */
  let borradoDotNet = false;
  let escrituraDotNet = false;
  let variableDotNet = false;
  /** @param {Segmento[]} segs @param {number} prof @returns {{motivo:string, segmento:string}|null} */
  const recorrer = (segs, prof) => {
    for (let k = 0; k < segs.length; k++) {
      const seg = segs[k];
      // H1: antes de quitar envoltorios, porque `env` solo es uno de ellos y aquí es el volcado del entorno
      if (seg.argv.length > 0) {
        const fuga = motivoEntorno(segs, k, prof);
        if (fuga) return { motivo: fuga, segmento: seg.argv.join(' ').slice(0, 120) };
      }
      { const mp = motivoPermisoDeIntegraciones(seg.argv) ?? motivoTopeEnDolares(seg.argv); if (mp) return { motivo: mp, segmento: seg.argv.join(' ').slice(0, 120) }; }
      const { argv, internos, otras, ilegible } = desenvolver(seg.argv, prof);
      if (ilegible) return { motivo: ilegible, segmento: seg.argv.join(' ').slice(0, 120) };
      const verboCd = normalizarVerbo(argv[0] ?? '');
      if (VERBOS_CD.has(verboCd)) base = carpetaTrasCd(verboCd, conLaVariable(argv.slice(1)), base);
      const baseAhora = base;
      const ctx = {
        // Las rutas relativas de una orden posterior a un cd se miden desde la carpeta nueva
        aRelativa: (/** @type {string} */ t) => (baseAhora === null || baseAhora === '' || esAbsoluta(t) ? aRelativaBase(t) : aRelativaBase(baseAhora + '/' + t)),
        protegidaConfig: opciones.protegidaConfig,
        incierto: baseAhora === null,
        estado,
        config,
        codigo,
        existe: opciones.existe ? (/** @type {string} */ t) => /** @type {(r: string) => boolean} */ (opciones.existe)(ctx.aRelativa(t)) : undefined,
      };
      { const mr = motivoCarpetaPorRed(segs, k, prof, ctx.aRelativa); if (mr) return { motivo: mr, segmento: seg.argv.join(' ').slice(0, 120) }; }
      { const mb = motivoBorraRecorriendo(segs, k, argv, ctx); if (mb) return { motivo: mb, segmento: seg.argv.join(' ').slice(0, 120) }; }
      // N4: el texto que llega por una tubería a un cliente de base de datos (`echo ".restore …" | sqlite3 x.db`)
      if (k > 0 && segs[k - 1].entuba && CLIENTES_DE_BASE_DE_DATOS.has(verboCd)) {
        const texto = textoEntregado(segs, k, prof);
        if (texto !== null && textoNombraLaMemoria(texto, ctx)) return { motivo: MOTIVO_MEMORIA_POR_CLIENTE, segmento: `${segs[k - 1].argv.join(' ')} | ${seg.argv.join(' ')}`.slice(0, 120) };
      }
      // CA-003-01: lo que llega por una tubería a una terminal o a un intérprete, cuando es un texto literal, es la orden que va a ejecutar
      if (k > 0 && segs[k - 1].entuba) {
        const come = ejecutaLaEntrada(verboCd, argv.slice(1));
        const texto = come ? textoEntregado(segs, k, prof) : null;
        if (come && texto !== null && texto.trim() !== '') {
          const juzgado = `${segs[k - 1].argv.join(' ')} | ${seg.argv.join(' ')}`.slice(0, 120);
          if (come === 'codigo') { const mc = evaluarVerbo([...argv, texto], { argv, redirs: [] }, ctx); if (mc) return { motivo: mc, segmento: juzgado }; }
          else if (prof >= MAX_PROFUNDIDAD) return { motivo: MOTIVO_DEMASIADO_PROFUNDO, segmento: juzgado };
          else {
            const antesDeLaEntrada = base;
            for (const l of /** @type {Lectura[]} */ (come === 'posix' ? ['literal', 'posix'] : ['literal', 'powershell', 'bloques'])) {
              base = antesDeLaEntrada;
              const r = recorrer(segmentar(texto, prof + 1, l), prof + 1);
              if (r) return r;
            }
            base = antesDeLaEntrada;
          }
        }
      }
      // `eval "$(echo …)"`: lo que se evalúa es el texto literal (CA-004-01)
      if (verboCd === 'eval' && prof < MAX_PROFUNDIDAD) {
        const entero = /^\s*(?:\$\(([^()]*)\)|`([^`]*)`)\s*$/.exec(argv.slice(1).join(' '));
        for (const orden of [...(seg.sust ?? []), ...(entero ? [entero[1] ?? entero[2]] : [])]) {
          const evaluado = textoDeEco(orden);
          if (evaluado === null) continue;
          const antesDeEval = base;
          const r = recorrer(segmentar(evaluado, prof + 1), prof + 1);
          if (r) return r;
          base = antesDeEval;
        }
      }
      { const ml = motivoLeeLoQueLlega(segs, k, argv, ctx.aRelativa); if (ml) return { motivo: ml, segmento: seg.argv.join(' ').slice(0, 120) }; }
      const origen = k > 0 && segs[k - 1].entuba ? segs[k - 1].argv : null;
      // De un grupo no se sabe todo lo que entra: no levanta ninguna regla (R001, cuarta ronda)
      const recibeRecorrido = origen !== null && !segs[k - 1].deGrupo && VERBOS_QUE_RECORREN.has(normalizarVerbo(origen[0] ?? '')) && recorridoAcotado(origen.slice(1), ctx);
      { const mx = motivoXargs(segs, k, prof, ctx); if (mx) return { motivo: mx, segmento: seg.argv.join(' ').slice(0, 120) }; }
      if (borraElObjetoAnterior(segs, k, ctx.aRelativa)) return { motivo: MOTIVO_BORRADO_DOTNET, segmento: segs[k - 1].argv.join(' ').slice(0, 120) };
      for (const w of seg.argv) {
        if (PALABRA_BORRADO_DOTNET.test(w)) borradoDotNet = true;
        if (PALABRA_ESCRITURA_DOTNET.test(w) || /^(system\.)?io\.(streamwriter|filestream)$/i.test(w)) escrituraDotNet = true;
        if (PALABRA_VARIABLE_DOTNET.test(w)) variableDotNet = true;
      }
      if (argv.length > 0 || seg.redirs.length > 0) {
        const motivo = evaluarVerbo(argv.length > 0 ? argv : [''], { argv, redirs: seg.redirs, anexa: seg.anexa, sust: seg.sust, literales: seg.literales, lee: seg.lee, bloques: seg.bloques, masArgumentos: seg.cortado === true || seg.argv.some((w) => /^(xargs|parallel)$/.test(normalizarVerbo(w))) }, { ...ctx, recibeRecorrido });
        if (motivo) return { motivo, segmento: [...seg.argv, ...seg.redirs.map((r) => '> ' + r)].join(' ').slice(0, 120) };
      }
      // Cada lectura de lo de dentro parte de la misma carpeta; la literal va la última porque su `cd` es el que se hereda
      const antes = base;
      for (const otra of otras) { base = antes; const r = recorrer(otra, prof + 1); if (r) return r; }
      base = antes;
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
  /** Las palabras de cada lectura, ya sin sus escapes @type {string[]} */
  const leidas = [];
  for (const segs of lecturas()) {
    base = '';
    const r = recorrer(segs, 0);
    if (r) return r;
    leidas.push(segs.flatMap((s) => s.argv).join(' '));
  }
  // `(New-Object Net.WebClient).UploadFile(url, 'x')` manda el archivo (CA-005-01)
  if (/\.uploadfile(async|taskasync)?\s*\(/i.test(String(cmd)) && literalesEntreComillas(String(cmd)).some((l) => esSecretoOCredencial(l, aRelativaBase))) return { motivo: MOTIVO_CUERPO_SECRETO, segmento: String(cmd).slice(0, 120) };
  if (borradoDotNet && borraCarpetaConDotNet(String(cmd), aRelativaBase)) return { motivo: MOTIVO_BORRADO_DOTNET, segmento: String(cmd).slice(0, 120) };
  if (variableDotNet && fijaVariablePermanente(String(cmd))) return { motivo: MOTIVO_CAMBIO_PERMANENTE, segmento: String(cmd).slice(0, 120) };
  if (variableDotNet && /setenvironmentvariable\s*\(\s*["'](fragua|forge)_budget_usd/i.test(String(cmd))) return { motivo: MOTIVO_TOPE_EN_DOLARES, segmento: String(cmd).slice(0, 120) };
  if (variableDotNet && /setenvironmentvariable\s*\(\s*["'](fragua|forge)_integraciones/i.test(String(cmd))) return { motivo: MOTIVO_PERMISO_DE_INTEGRACIONES, segmento: String(cmd).slice(0, 120) };
  if (escrituraDotNet && escribeArranqueConDotNet(String(cmd))) return { motivo: `una llamada de .NET que escribe sobre ${MOTIVO_ARRANQUE}`, segmento: String(cmd).slice(0, 120) };
  const parche = motivoParcheEnTerminal(String(cmd ?? ''), aRelativaBase, opciones.protegidaConfig, opciones.existe);
  if (parche) return { motivo: parche, segmento: String(cmd).slice(0, 120) };
  // PowerShell con .NET (`[IO.File]::WriteAllText('.claude/settings.json','x')`): las comillas y paréntesis rompen la orden en trozos que no
  // son un verbo con objetivos; se miran los literales entre comillas del texto entero
  if (/\[(?:system\.)?io\.(?:file|directory|path|streamwriter|filestream)\]::|\bnew-object\s+(?:system\.)?io\./i.test(String(cmd ?? ''))) {
    for (const lit of literalesEntreComillas(String(cmd)).flatMap((l) => (l.includes('`') ? [l, l.replace(/`/g, '')] : [l]))) {
      if (esSecreto(lit) || esRutaCriticaOContenedora(aRelativaBase(lit))) return { motivo: 'una llamada de .NET que escribe sobre la configuración o los archivos del propio guardián, o sobre un secreto', segmento: String(cmd).slice(0, 120) };
      if (!escrituraDotNet && !borradoDotNet) continue;
      if (esEstadoDeUsuario(lit) || esEstadoDeUsuario(aRelativaBase(lit))) return { motivo: `una llamada de .NET que escribe en ${MOTIVO_ESTADO_DE_USUARIO}`, segmento: String(cmd).slice(0, 120) };
      if (esConfiguracionDelMotor(aRelativaBase(lit))) return { motivo: `una llamada de .NET que puede ${MOTIVO_CONFIGURACION}`, segmento: String(cmd).slice(0, 120) };
    }
  }
  // Añadir al final de la configuración: se juzga por el texto entero (lo añadido puede venir de la izquierda de una tubería)
  if (config.anadida && [String(cmd), ...leidas].some((t) => CLAVE_AL_ANADIR.test(t))) return { motivo: MOTIVO_CONFIGURACION_ANADIDA, segmento: String(cmd).slice(0, 120) };
  // El programa que llega por un here-doc o por una tubería no está en los argumentos del intérprete
  if (codigo.usado && /<<-?\s*\\?['"]?[A-Za-z_]|\|\s*(node|nodejs|python3?|py|deno|bun)\b/.test(String(cmd)) && REGISTRA_DESDE_CODIGO.test(String(cmd))) {
    return { motivo: MOTIVO_REGISTRO_DESDE_CODIGO, segmento: String(cmd).slice(0, 120) };
  }
  // Un segmento escribe en .sdd/estado.json y otro (p. ej. el de la izquierda de una tubería) nombra el campo
  if (estado.tocado && [String(cmd), ...leidas].some(tocaCamposDeAprobacion)) return { motivo: MOTIVO_ESTADO, segmento: String(cmd).slice(0, 120) };
  return null;
}

// ── Subir, publicar y desplegar: lo decide una persona (estándar S3) ─────────────────────────────

/** Lanzadores de paquetes: lo que sigue es la orden que se ejecuta */
const LANZADORES = new Set(['npx', 'bunx', 'pnpx']);
/** Lanzadores encadenados que se siguen (`npx npx …`): más no es una orden de verdad y agotaría la pila */
const MAX_LANZADORES = 8;
/** Opciones que llevan un valor aparte y pueden ir antes de la suborden */
const OPCIONES_CON_VALOR_AL_PUBLICAR = /^(-c|-C|-w|-n|-F|-S|-t|--git-dir|--work-tree|--prefix|--workspace|--filter|--cwd|--context|--namespace|--kubeconfig|--token|--scope|--team|--project|--region|--profile|--config)$/;

/** Las palabras que no son opciones ni el valor de una opción */
function palabrasDe(/** @type {string[]} */ args, /** @type {string} */ verbo) {
  // `-f` y `-p` llevan valor en Docker Compose; en npm son banderas (`npm -f publish`)
  const deCompose = verbo === 'docker' || verbo === 'podman';
  /** @type {string[]} */ const r = [];
  for (let i = 0; i < args.length; i++) {
    if (OPCIONES_CON_VALOR_AL_PUBLICAR.test(args[i]) || (deCompose && /^-[fp]$/.test(args[i]))) i++;
    else if (!args[i].startsWith('-')) r.push(args[i]);
  }
  return r;
}

/** Nombre del programa tras un lanzador: `netlify-cli@17` es `netlify` */
const nombreDePaquete = (/** @type {string} */ p) => {
  const sin = p.replace(/(.)@[^@/]*$/, '$1');
  return sin === 'netlify-cli' ? 'netlify' : sin === 'firebase-tools' ? 'firebase' : sin;
};

const SUBIR = 'subir cambios a un repositorio remoto';
const PUBLICAR = 'publicar un paquete, una imagen o una versión';
const DESPLEGAR = 'desplegar o cambiar un entorno en funcionamiento';
const GUION_DE_ENTREGA = /^(deploy|publish|release)(:.*)?$/i;

/**
 * Qué decisión de persona pide una orden ya sin envoltorios, o null.
 * @param {string[]} argv @param {number} [prof]  cuántos lanzadores van ya @returns {string|null}
 */
function decisionDeArgv(argv, prof = 0) {
  if (prof > MAX_LANZADORES) return null;
  const v = normalizarVerbo(argv[0] ?? '');
  const args = argv.slice(1);
  const simulacro = args.some((a) => /^--dry-?run(=(?!none|false).*)?$/i.test(a));
  if (args.includes('--help') || simulacro) return null;
  const p = palabrasDe(args, v);
  const [a, b] = p;
  if (LANZADORES.has(v)) {
    const k = args.findIndex((x) => !x.startsWith('-'));
    return k < 0 ? null : decisionDeArgv([nombreDePaquete(args[k]), ...args.slice(k + 1)], prof + 1);
  }
  if (/^(python[0-9.]*|py)$/.test(v) && args[0] === '-m') return decisionDeArgv(args.slice(1), prof + 1);
  // `deploy.sh`, `./release.ps1` y lo mismo pasado a una shell
  const guion = SHELLS_C.has(v) || v === 'source' || v === '.' ? p[0] ?? '' : argv[0] ?? '';
  if (/(^|[\\/])(vercel-)?(deploy|publish|release)\.(sh|bash|ps1|cmd|bat)$/i.test(guion)) return DESPLEGAR;
  switch (v) {
    case 'git': return a === 'push' || a === 'send-pack' || ((a === 'subtree' || a === 'lfs') && b === 'push') ? (args.includes('-n') ? null : SUBIR) : null;
    case 'npm': case 'pnpm': case 'yarn': case 'bun': {
      if (a === 'workspace') return decisionDeArgv([v, ...args.slice(args.indexOf(a) + 2)], prof + 1);
      if (a === 'exec' || a === 'dlx' || a === 'x') { const k = args.indexOf(a); return decisionDeArgv(['npx', ...args.slice(k + 1).filter((x) => x !== '--')], prof + 1); }
      if (a === 'publish' || a === 'unpublish' || a === 'deprecate' || (a === 'npm' && b === 'publish') || (a === 'dist-tag' && /^(add|rm)$/.test(b ?? ''))) return PUBLICAR;
      const nombre = a === 'run' || a === 'run-script' ? b : v === 'npm' ? undefined : a;
      return GUION_DE_ENTREGA.test(nombre ?? '') ? DESPLEGAR : null;
    }
    case 'cargo': case 'poetry': case 'flit': case 'hatch': case 'uv': return a === 'publish' ? PUBLICAR : null;
    case 'twine': return a === 'upload' ? PUBLICAR : null;
    case 'gem': return a === 'push' || a === 'yank' ? PUBLICAR : null;
    case 'nuget': return a === 'push' ? PUBLICAR : null;
    case 'dotnet': return a === 'nuget' && b === 'push' ? PUBLICAR : null;
    case 'mvn': return p.includes('deploy') ? PUBLICAR : null;
    case 'gradle': case 'gradlew': return p.some((x) => /^(.*:)?publish/.test(x)) ? PUBLICAR : null;
    case 'docker': case 'podman': return a === 'push' || ((a === 'image' || a === 'compose') && b === 'push') || (a === 'buildx' && args.includes('--push')) ? PUBLICAR : null;
    case 'gh':
      if (a === 'release' && /^(create|upload|edit|delete)$/.test(b ?? '')) return PUBLICAR;
      if (a === 'repo' && b === 'create' && args.includes('--push')) return SUBIR;
      return (a === 'pr' && b === 'merge') || (a === 'workflow' && b === 'run') ? DESPLEGAR : null;
    case 'vercel':
      if (args.includes('--version') || args.includes('-v') || args.includes('-h')) return null;
      // Sin suborden, o con una carpeta, `vercel` despliega
      return a === undefined || /^(deploy|promote|rollback|redeploy|remove|rm)$/.test(a) || /^\.|[\\/]/.test(a)
        || (a === 'env' && /^(add|rm)$/.test(b ?? '')) || (a === 'alias' && !/^(ls|list)$/.test(b ?? '')) ? DESPLEGAR : null;
    case 'netlify': case 'sam': return a === 'deploy' ? DESPLEGAR : null;
    case 'firebase': return /(^|:)deploy$/.test(a ?? '') ? DESPLEGAR : null;
    case 'fly': case 'flyctl': return a === 'deploy' ? DESPLEGAR : null;
    case 'wrangler': return a === 'deploy' || a === 'publish' || ((a === 'pages' || a === 'versions') && b === 'deploy') ? DESPLEGAR : null;
    case 'serverless': case 'sls': return a === 'deploy' || a === 'remove' ? DESPLEGAR : null;
    case 'cdk': return a === 'deploy' || a === 'destroy' ? DESPLEGAR : null;
    case 'terraform': case 'tofu': return a === 'apply' || a === 'destroy' ? DESPLEGAR : null;
    case 'pulumi': return a === 'up' || a === 'destroy' ? DESPLEGAR : null;
    case 'kubectl': return /^(apply|create|delete|replace|patch|scale|set|drain)$/.test(a ?? '') || (a === 'rollout' && /^(restart|undo)$/.test(b ?? '')) ? DESPLEGAR : null;
    case 'helm': return /^(install|upgrade|uninstall|delete|rollback)$/.test(a ?? '') ? DESPLEGAR : null;
    case 'gcloud': return p.includes('deploy') ? DESPLEGAR : null;
    case 'az': return p.includes('deploy') || p.includes('up') || (a === 'deployment' && p.includes('create')) ? DESPLEGAR : null;
    case 'aws': return p.includes('deploy') || (a === 's3' && /^(cp|sync|mv|rm)$/.test(b ?? '') && /^s3:\/\//i.test(p[p.length - 1] ?? '')) ? DESPLEGAR : null;
    case 'eb': return a === 'deploy' ? DESPLEGAR : null;
    case 'railway': return a === 'up' || a === 'deploy' ? DESPLEGAR : null;
    case 'supabase': return (a === 'db' && b === 'push') || (a === 'functions' && b === 'deploy') ? DESPLEGAR : null;
    // `make release` suele ser compilar optimizado: no cuenta
    case 'make': case 'just': return p.some((x) => /^(deploy|publish)(:.*)?$/i.test(x)) ? DESPLEGAR : null;
    case 'publish-module': case 'publish-script': return PUBLICAR;
    default: return null;
  }
}

/**
 * ¿Sube, publica o despliega algo esta orden? Devuelve qué hace, para pedir la decisión a la persona, o null. Se mira cada orden
 * de la línea, también dentro de `bash -c`, envoltorios y tuberías hacia una shell. Es una lista de órdenes conocidas: lo que
 * publique de otra forma (un guion propio con otro nombre, una llamada HTTP, una herramienta MCP) no se ve.
 * @param {string} cmd @param {{ dialecto?: Dialecto }} [opciones]
 * @returns {string|null}
 */
export function motivoDecisionDePersona(cmd, opciones = {}) {
  /** @param {Segmento[]} segs @param {number} prof @returns {string|null} */
  const recorrer = (segs, prof) => {
    for (let k = 0; k < segs.length; k++) {
      const { argv, internos, otras } = desenvolver(segs[k].argv, prof);
      const motivo = decisionDeArgv(argv);
      if (motivo) return motivo;
      if (k > 0 && segs[k - 1].entuba && prof < MAX_PROFUNDIDAD && ejecutaLaEntrada(normalizarVerbo(argv[0] ?? ''), argv.slice(1))) {
        const texto = textoEntregado(segs, k, prof);
        if (texto !== null) { const r = recorrer(segmentar(texto, prof + 1), prof + 1); if (r) return r; }
      }
      for (const dentro of [internos, ...otras]) if (dentro.length > 0) { const r = recorrer(dentro, prof + 1); if (r) return r; }
    }
    return null;
  };
  for (const segs of lecturasDistintas(String(cmd ?? ''), opciones.dialecto)) {
    const r = recorrer(segs, 0);
    if (r) return r;
  }
  return null;
}

// ── Borrar datos: lo decide una persona (spec 2026-12-29-guardian-borrado-de-datos) ─────────────

/**
 * Lo que una orden borraría. `nivel`: `persona` (irreversible: se pregunta o se bloquea) o `aviso` (acotado: solo se dice);
 * `pierde`: qué dejaría de existir; `seguir`: qué hacer en su lugar.
 * @typedef {{ nivel: 'persona'|'aviso', pierde: string, seguir: string }} Borrado
 */

const SEGUIR_VOLUMENES = 'para parar sin perder datos usa docker compose down (sin quitar los volúmenes); si hay que vaciarlos, haz antes una copia de lo que guardan';
const SEGUIR_BASE = 'haz antes una copia de la base de datos (pg_dump, mysqldump o copiar el archivo) o trabaja sobre una base de pruebas; para cambiar el esquema, usa una migración que conserve los datos';
const SEGUIR_FILAS = 'haz antes una copia, y si solo sobran algunas filas, bórralas con una condición (WHERE) comprobada antes con un SELECT';
const SEGUIR_REMOTO = 'comprueba qué recurso es y si hay copia; para probar el código, usa un servidor en tu equipo';
const SEGUIR_NUBE = 'comprueba qué recurso es, de qué entorno y si hay copia o instantánea antes de borrarlo';
const SEGUIR_GIT = 'mira antes qué contiene (git stash show -p, git clean -n) y guarda en una rama lo que pueda hacer falta';

const irreversible = (/** @type {string} */ pierde, /** @type {string} */ seguir) => /** @type {Borrado} */ ({ nivel: 'persona', pierde, seguir });
const TODA_LA_BASE = irreversible('todos los datos de la base de datos del proyecto', SEGUIR_BASE);
const enLaNube = (/** @type {string} */ que) => irreversible(`el recurso de la nube que nombra la orden, con sus datos (${que.slice(0, 80)})`, SEGUIR_NUBE);

const PALABRA_DE_PRUEBA = /^(?:(?:db)?tests?(?:db|\d+)?|testing|pruebas?|e2e|ci|tmp|temp|temporal|scratch|ensayos?|fixtures?)$/i;
/** ¿Nombra algo de prueba o desechable (`app_test`, `docker-compose.test.yml`, `:memory:`, `/tmp/x.db`)? @param {string} nombre */
const esDePrueba = (nombre) => nombre === ':memory:' || nombre.replace(/\?.*$/s, '').split(/[^A-Za-z0-9]+/).some((p) => PALABRA_DE_PRUEBA.test(p));

/** Clientes que ejecutan SQL: opciones que se llevan la palabra siguiente, de ellas las que dan la base de datos, y si la primera palabra suelta es la base */
const CLIENTES_SQL = /** @type {Readonly<Record<string, { valor: RegExp, base: RegExp|null }>>} */ (Object.freeze({
  ...Object.fromEntries(['psql', 'pgcli', 'usql'].map((v) => [v, { valor: /^(-[cdfhopPRTUvFL]|--(command|dbname|file|host|port|username|output|set|variable|pset|log-file))$/, base: /^(-d|--dbname)$/ }])),
  ...Object.fromEntries(['mysql', 'mariadb', 'mycli'].map((v) => [v, { valor: /^(-[eDhPuS]|--(execute|database|host|port|user|socket|init-command))$/, base: /^(-D|--database)$/ }])),
  ...Object.fromEntries(['sqlite3', 'sqlite', 'litecli', 'duckdb'].map((v) => [v, { valor: /^(-cmd|-init|-separator|-nullvalue|-newline|-c)$/, base: null }])),
  sqlcmd: { valor: /^-[QqdSUPiovhsw]$/, base: /^-d$/ },
  'invoke-sqlcmd': { valor: /^-(query|database|serverinstance|username|password|inputfile|connectionstring)$/i, base: /^-database$/i },
  'clickhouse-client': { valor: /^(-[qdhu]|--(query|database|host|port|user|password))$/, base: /^(-d|--database)$/ },
  cockroach: { valor: /^(-[ed]|--(execute|database|host|url))$/, base: /^(-d|--database|--url)$/ },
}));

/** Órdenes que `docker exec`, `kubectl exec` y similares pueden ejecutar dentro y que esta familia sabe juzgar */
const DENTRO_DE_CONTENEDOR = new Set([...Object.keys(CLIENTES_SQL), ...SHELLS_C, 'dropdb', 'mysqladmin', 'redis-cli', 'valkey-cli', 'mongosh', 'mongo', 'python', 'python3', 'php', 'rails', 'rake', 'bundle', 'bin', 'npx', 'npm', 'pnpm', 'yarn', 'prisma', 'manage.py', 'artisan', 'alembic', 'flyway']);

/** La base de datos que nombra una orden de un cliente, o null. @param {string[]} args @param {{ valor: RegExp, base: RegExp|null }} forma */
function baseDelCliente(args, forma) {
  /** @type {string|null} */ let suelta = null;
  for (let i = 0; i < args.length; i++) {
    const m = /^(--?[A-Za-z][\w-]*)=(.*)$/s.exec(args[i]);
    if (m) { if (forma.base?.test(m[1])) return m[2]; continue; }
    if (forma.base?.test(args[i])) return args[i + 1] ?? null;
    if (forma.valor.test(args[i])) { i++; continue; }
    if (!args[i].startsWith('-') && suelta === null) suelta = args[i];
  }
  // `postgres://usuario@equipo/base`: solo cuenta la base, no el usuario ni el equipo
  return suelta !== null && /^[a-z0-9+]+:\/\//i.test(suelta) ? suelta.replace(/[?#].*$/s, '').split('/').slice(3).join('/') || null : suelta;
}

/** Lista de tablas de una sentencia, sin comillas ni palabras de más. @param {string} texto */
const tablasDe = (texto) => texto.replace(/\b(cascade|restrict|restart\s+identity|continue\s+identity|only)\b/gi, ' ').split(',')
  .map((t) => (t.trim().split(/\s+/)[0] ?? '').replace(/["`[\]*;)]/g, '')).filter(Boolean);

/** El texto SQL sin sus literales ni comentarios, en una pasada (una orden enorme no se recorre varias veces). @param {string} sql */
function sinLiteralesSql(sql) {
  /** @type {string[]} */ const r = [];
  let desde = 0;
  for (const marca = /'|--|\/\*/g; ;) {
    marca.lastIndex = desde;
    const m = marca.exec(sql);
    if (!m) break;
    const fin = m[0] === "'" ? sql.indexOf("'", m.index + 1) : m[0] === '--' ? sql.indexOf('\n', m.index) : sql.indexOf('*/', m.index + 2);
    r.push(sql.slice(desde, m.index), m[0] === "'" ? "''" : ' ');
    // Una comilla sin cerrar no es un literal: lo que sigue se mira
    if (fin < 0) { desde = m[0] === "'" ? m.index + 1 : sql.length; if (m[0] !== "'") break; r.push(sql.slice(desde)); desde = sql.length; break; }
    desde = fin + (m[0] === '/*' ? 2 : m[0] === "'" ? 1 : 0);
  }
  r.push(sql.slice(desde));
  return r.join('');
}

/**
 * Qué borra un texto SQL. Lo que va dentro de un literal o de un comentario no se ejecuta y no cuenta.
 * @param {string} sql @param {string|null} base  la base de datos, si se sabe @returns {Borrado|null}
 */
function borradoEnSql(sql, base) {
  const limpio = sinLiteralesSql(sql);
  /** @type {Borrado|null} */ let aviso = null;
  const juzgar = (/** @type {string[]} */ nombres, /** @type {string} */ pierde, /** @type {string} */ seguir, acotado = false) => {
    const prueba = (base !== null && esDePrueba(base)) || (nombres.length > 0 && nombres.every((n) => esDePrueba(n.split('.').pop() ?? '')));
    if (!acotado && !prueba) return irreversible(pierde, seguir);
    aviso ??= { nivel: 'aviso', pierde, seguir };
    return null;
  };
  for (const s of limpio.split(';')) {
    if (/^\s*(explain(?!\s*\(?\s*analy[sz]e)|grant|revoke|show|create\s+(or\s+replace\s+)?trigger)\b/i.test(s)) continue;
    /** @type {Borrado|null} */ let r = null;
    let m = /\bdrop\s+(database|schema|keyspace)\s+(?:if\s+exists\s+)?([^\s;]+)/i.exec(s);
    if (m) r = juzgar(tablasDe(m[2]), `${/^d/i.test(m[1]) ? 'la base de datos' : 'el esquema'} «${tablasDe(m[2]).join(', ')}» con todas sus tablas`, SEGUIR_BASE);
    m = r ? null : /\bdrop\s+table\s+(?:if\s+exists\s+)?([\s\S]+)/i.exec(s);
    if (m) r = juzgar(tablasDe(m[1]), `la tabla «${tablasDe(m[1]).join(', ')}» con todos sus datos`, SEGUIR_BASE);
    m = r ? null : /(?:^|\bbegin\b|\$\$)\s*truncate\s+(?:table\s+)?([\s\S]+)/i.exec(s);
    if (m) r = juzgar(tablasDe(m[1]), `todas las filas de «${tablasDe(m[1]).join(', ')}»`, SEGUIR_FILAS);
    m = r || !/\bdrop\s+column\b/i.test(s) ? null : /\balter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?(\S+)/i.exec(s);
    if (m) r = juzgar(tablasDe(m[1]), `los datos de una columna de «${tablasDe(m[1]).join(', ')}»`, SEGUIR_BASE);
    m = r ? null : /\bdelete\s+(?:\S+\s+)?from\s+(?:only\s+)?([^\s;(]+)([\s\S]*)/i.exec(s);
    if (m) {
      // Una condición que siempre se cumple es como no poner ninguna
      const condicion = /\bwhere\b([\s\S]*)/i.exec(m[2])?.[1]?.trim() ?? '';
      const acotado = condicion !== '' && !/^\(?\s*(?:(\w+|'')\s*=\s*\1|true|1)\s*\)?$/i.test(condicion);
      r = juzgar(tablasDe(m[1]), acotado ? `las filas de «${tablasDe(m[1]).join(', ')}» que cumplan la condición` : `todas las filas de «${tablasDe(m[1]).join(', ')}» (no hay una condición que las acote)`, SEGUIR_FILAS, acotado);
    }
    if (r) return r;
  }
  return aviso;
}

/** ¿Apunta esta dirección al propio equipo? @param {string} url */
function esDelPropioEquipo(url) {
  const m = /^(?:https?:\/\/)?(?:[^@/\s]*@)?(\[[^\]]*\]|[^:/?#\s]*)/i.exec(url);
  const equipo = (m?.[1] ?? '').toLowerCase();
  return /^(localhost|.+\.localhost|127(\.\d{1,3}){3}|0\.0\.0\.0|\[::1\])$/.test(equipo) || (equipo === '' && /^:\d*(\/|$)/.test(url));
}

/** @param {string[]} urls @returns {Borrado|null} */
function borradoRemoto(urls) {
  if (urls.length > 0 && urls.every(esDelPropioEquipo)) return null;
  const equipo = /^(?:https?:\/\/)?(?:[^@/\s]*@)?([\w.-]+\.[\w-]+)/i.exec(urls.find((u) => !esDelPropioEquipo(u)) ?? '')?.[1];
  return irreversible(`lo que guarda el servidor${equipo ? ` ${equipo}` : ''} en esa dirección (petición DELETE)`, SEGUIR_REMOTO);
}

/** Palabras sueltas de una orden de red: sin opciones ni sus valores @param {string[]} args @param {RegExp} conValor */
function sueltasDeRed(args, conValor) {
  /** @type {string[]} */ const r = [];
  for (let i = 0; i < args.length; i++) { if (conValor.test(args[i])) i++; else if (!args[i].startsWith('-')) r.push(args[i]); }
  return r;
}

/** Petición con el método DELETE, desde la terminal o PowerShell @param {string} v @param {string[]} args @returns {Borrado|null} */
function borradoPorHttp(v, args) {
  const psMetodo = args.findIndex((x) => /^-me(t(h(od?)?)?)?$/i.test(x));
  if (/^(invoke-restmethod|irm|invoke-webrequest|iwr|curl|wget)$/.test(v) && (psMetodo >= 0 || args.some((x) => /^-me\w*:delete$/i.test(x)))) {
    if (psMetodo >= 0 && !/^delete$/i.test(args[psMetodo + 1] ?? '')) return null;
    return borradoRemoto(sueltasDeRed(args, /^-(?!uri$|useb)[A-Za-z]+$/i));
  }
  if (v === 'curl') {
    const borra = args.some((x, i) => /^--request=delete$/i.test(x) || (/^(-[A-Za-z]*X|--request)$/.test(x) && /^delete$/i.test(args[i + 1] ?? '')) || /^-[A-Za-z]*Xdelete$/i.test(x));
    if (!borra) return null;
    const urls = args.filter((x) => x.startsWith('--url=')).map((x) => x.slice(6));
    return borradoRemoto([...urls, ...sueltasDeRed(args, /^(-[^XHdouFTbceAmKwxErQCPYyztUD-]*[XHdouFTbceAmKwxErQCPYyztUD]|--(request|header|data(-\w+)*|json|output|user|form(-string)?|upload-file|cookie(-jar)?|referer|user-agent|max-time|config|write-out|proxy|cert|key|cacert|connect-timeout|retry(-\w+)*|resolve|connect-to))$/)]);
  }
  if (v === 'wget') return args.some((x, i) => /^--method=delete$/i.test(x) || (x === '--method' && /^delete$/i.test(args[i + 1] ?? ''))) ? borradoRemoto(sueltasDeRed(args, /^(-[OoaUPT]|--(method|header|body-data|output-document))$/)) : null;
  if (/^(http|https|xh|xhs)$/.test(v)) {
    const p = sueltasDeRed(args, /^(-[aAops]|--(auth|auth-type|output|print|session|timeout))$/);
    return p[0]?.toUpperCase() === 'DELETE' ? borradoRemoto(p.slice(1, 2)) : null;
  }
  return null;
}

/** Docker y Podman: los volúmenes son lo único que no se vuelve a crear solo @param {string} v @param {string[]} args @returns {Borrado|null} */
function borradoEnContenedores(v, args) {
  const compose = v === 'docker-compose' || v === 'podman-compose';
  const p = palabrasDe(args, 'docker');
  const enCompose = compose || p[0] === 'compose';
  const tras = (/** @type {string} */ orden) => args.slice(args.indexOf(orden) + 1);
  const quitaVolumenes = (/** @type {string[]} */ a) => a.some((x) => /^(-[a-z]*v[a-z]*|--volumes(=true)?)$/.test(x));
  if (enCompose) {
    const orden = ['down', 'rm'].find((o) => p.includes(o));
    if (!orden || p.some((x) => /^(exec|run|up|logs|build)$/.test(x)) || !quitaVolumenes(tras(orden))) return null;
    const nombres = args.filter((_, i) => /^(-f|--file|-p|--project-name)$/.test(args[i - 1] ?? '')).concat(args.flatMap((x) => /^--(?:file|project-name)=(.*)$/.exec(x)?.[1] ?? []));
    return nombres.some(esDePrueba) ? null : irreversible('los volúmenes de los contenedores del proyecto (bases de datos y archivos guardados en ellos)', SEGUIR_VOLUMENES);
  }
  const [a, b] = p;
  if (a === 'volume' && /^(rm|remove)$/.test(b ?? '')) {
    const nombres = tras(/** @type {string} */ (b)).filter((x) => !x.startsWith('-'));
    if (nombres.length > 0 && nombres.every(esDePrueba)) return null;
    return irreversible(nombres.length > 0 ? `los volúmenes de Docker ${nombres.join(', ').slice(0, 120)}, con todo lo que guardan` : 'los volúmenes de Docker que dé la otra orden, con todo lo que guardan', SEGUIR_VOLUMENES);
  }
  if ((a === 'volume' && b === 'prune') || (a === 'system' && ((b === 'prune' && args.some((x) => /^--volumes(=true)?$/.test(x))) || b === 'reset'))) return irreversible('los volúmenes de Docker que ningún contenedor usa ahora mismo, de este y de otros proyectos', SEGUIR_VOLUMENES);
  if ((a === 'rm' || (a === 'container' && /^(rm|remove)$/.test(b ?? ''))) && quitaVolumenes(tras(a === 'rm' ? 'rm' : /** @type {string} */ (b)))) {
    const nombres = tras('rm').filter((x) => !x.startsWith('-'));
    return nombres.length > 0 && nombres.every(esDePrueba) ? null : irreversible('los volúmenes sin nombre de ese contenedor (ahí suelen estar los datos de una base de datos)', SEGUIR_VOLUMENES);
  }
  return null;
}

/** Órdenes de migración que vacían o borran la base entera @param {string} v @param {string[]} args @returns {boolean} */
function vaciaLaBase(v, args) {
  const p = args.filter((x) => !x.startsWith('-'));
  const [a, b] = p;
  if (args.some((x, i) => /^--env(ironment)?=(test|testing)$/.test(x) || (/^(--env(ironment)?|-e)$/.test(x) && /^test(ing)?$/.test(args[i + 1] ?? '')) || /^(RAILS|RACK|MIX|NODE|APP)_ENV=test(ing)?$/.test(x))) return false;
  switch (v) {
    case 'prisma': return (a === 'migrate' && b === 'reset') || (a === 'db' && b === 'push' && args.some((x) => /^--(force-reset|accept-data-loss)$/.test(x)));
    case 'manage.py': case 'django-admin': return a === 'flush' || a === 'reset_db' || (a === 'migrate' && p[2] === 'zero');
    case 'rails': case 'rake': return p.some((x) => /^db:(drop|reset|purge|truncate_all|migrate:reset|drop:_?\w+|schema:load)$/.test(x));
    case 'artisan': return /^(migrate:(fresh|reset|refresh)|db:wipe)$/.test(a ?? '');
    case 'console': return /^doctrine:(database|schema):drop$/.test(a ?? '');
    case 'sequelize': case 'sequelize-cli': return a === 'db:drop' || a === 'db:migrate:undo:all';
    case 'typeorm': case 'typeorm-ts-node-commonjs': case 'typeorm-ts-node-esm': return a === 'schema:drop';
    case 'knex': return a === 'migrate:rollback' && args.includes('--all');
    case 'alembic': return a === 'downgrade' && b === 'base';
    case 'flyway': return p.includes('clean');
    case 'liquibase': return p.some((x) => /^drop-?all$/i.test(x));
    case 'mix': return a === 'ecto.drop' || a === 'ecto.reset';
    case 'supabase': return a === 'db' && b === 'reset';
    case 'dotnet': return a === 'ef' && b === 'database' && p[2] === 'drop';
    case 'wp': return a === 'db' && /^(reset|drop|clean)$/.test(b ?? '');
    default: return false;
  }
}

/** Recursos de la nube y de alojamientos que se borran para siempre @param {string} v @param {string[]} args @returns {Borrado|null} */
function borradoEnLaNube(v, args) {
  const p = palabrasDe(args, v);
  const [a, b, d] = p;
  const orden = [v, ...p].join(' ');
  switch (v) {
    case 'gh': case 'glab':
      if (a === 'api') return args.some((x, i) => /^(-Xdelete|--method=delete)$/i.test(x) || (/^(-X|--method)$/.test(x) && /^delete$/i.test(args[i + 1] ?? ''))) ? irreversible(`lo que nombra la orden en ${v === 'gh' ? 'GitHub' : 'GitLab'} (petición DELETE)`, SEGUIR_REMOTO) : null;
      if (/^(repo|project)$/.test(a ?? '') && b === 'delete') return irreversible(`el repositorio ${d ?? 'de esta carpeta'} entero, con su historial, incidencias y versiones publicadas`, 'para retirarlo sin perderlo, archívalo (gh repo archive); si hay que borrarlo, haz antes una copia completa (git clone --mirror)');
      return /^(issue|gist|secret|variable|release)$/.test(a ?? '') && b === 'delete' ? irreversible(`lo que nombra la orden en ${v === 'gh' ? 'GitHub' : 'GitLab'} (${orden.slice(0, 80)})`, SEGUIR_REMOTO) : null;
    case 'aws': {
      const destino = args.findIndex((x) => x === '--endpoint-url');
      const url = destino >= 0 ? args[destino + 1] ?? '' : args.find((x) => x.startsWith('--endpoint-url='))?.slice(15) ?? '';
      if (url !== '' && esDelPropioEquipo(url)) return null;
      if (a === 's3') return b === 'rb' || b === 'rm' || (b === 'sync' && args.includes('--delete')) ? enLaNube(orden) : null;
      return p.slice(1, 3).some((x) => /^(delete|terminate|purge)-/.test(x)) ? enLaNube(orden) : null;
    }
    case 'gcloud': case 'az': case 'doctl': case 'neonctl': case 'neon': case 'linode-cli': return p.some((x) => /^(delete|purge|destroy)$/.test(x)) || (a === 'storage' && b === 'rm') ? enLaNube(orden) : null;
    case 'gsutil': return p.some((x) => x === 'rm' || x === 'rb') ? enLaNube(orden) : null;
    case 'bq': return a === 'rm' ? enLaNube(orden) : null;
    case 'rclone': return a === 'purge' || a === 'delete' ? enLaNube(orden) : null;
    case 'heroku': return /^(apps:destroy|pg:reset|addons:destroy)$/.test(a ?? '') ? enLaNube(orden) : null;
    case 'fly': case 'flyctl': return p.some((x) => x === 'destroy') || (a === 'volumes' && b === 'delete') ? enLaNube(orden) : null;
    case 'turso': return a === 'db' && b === 'destroy' ? enLaNube(orden) : null;
    case 'wrangler': return a === 'delete' || (/^(d1|kv|r2|kv:namespace|kv:key|queues)$/.test(a ?? '') && p.includes('delete')) ? enLaNube(orden) : null;
    case 'firebase': return /^(firestore:delete|database:remove)$/.test(a ?? '') ? enLaNube(orden) : null;
    case 'supabase': return a === 'projects' && b === 'delete' ? enLaNube(orden) : null;
    case 'vercel': return a === 'remove' || a === 'rm' ? enLaNube(orden) : null;
    case 'kubectl': return a === 'delete' ? irreversible(`el recurso del clúster que nombra la orden; si es un volumen o un espacio de nombres, también sus datos (${orden.slice(0, 80)})`, SEGUIR_NUBE) : null;
    case 'helm': return a === 'uninstall' || a === 'delete' ? enLaNube(orden) : null;
    case 'terraform': case 'tofu': case 'pulumi': case 'cdk': return a === 'destroy' ? irreversible('toda la infraestructura que describe el proyecto, con sus bases de datos y archivos', SEGUIR_NUBE) : null;
    default: return /^remove-(az|s3|rds|ec2|ddb|gc)\w+$/.test(v) ? enLaNube(orden) : null;
  }
}

/**
 * Qué datos borraría una orden ya sin envoltorios, o null. `entrada`: el texto literal que recibe por la entrada, si se conoce.
 * @param {string[]} argv @param {string[]} entrada @param {number} prof  cuántos lanzadores van ya @returns {Borrado|null}
 */
function borradoDeArgv(argv, entrada, prof) {
  if (prof > MAX_LANZADORES) return null;
  const v = normalizarVerbo(argv[0] ?? '');
  const args = argv.slice(1);
  if (args.some((x) => x === '--help' || /^--dry-?run(=(?!none|false).*)?$/i.test(x) || /^-whatif$/i.test(x))) return null;
  // Lanzadores: la orden de verdad es la que sigue
  if (LANZADORES.has(v)) { const k = args.findIndex((x) => !x.startsWith('-')); return k < 0 ? null : borradoDeArgv([nombreDePaquete(args[k]), ...args.slice(k + 1)], entrada, prof + 1); }
  if (/^(python[0-9.]*|py|php|ruby)$/.test(v)) {
    const k = args.findIndex((x) => !x.startsWith('-') || x === '-m');
    return k < 0 ? null : borradoDeArgv(args[k] === '-m' ? args.slice(k + 1) : args.slice(k), entrada, prof + 1);
  }
  if (/^(bundle|poetry|pipenv|uv|pdm|composer|dotenv)$/.test(v) && /^(exec|run)$/.test(args[0] ?? '')) return borradoDeArgv(args.slice(1), entrada, prof + 1);
  if (/^(npm|pnpm|yarn|bun)$/.test(v)) {
    const p = palabrasDe(args, v);
    if (/^(exec|dlx|x)$/.test(p[0] ?? '')) return borradoDeArgv(['npx', ...args.slice(args.indexOf(p[0]) + 1).filter((x) => x !== '--')], entrada, prof + 1);
    const guion = p[0] === 'run' || p[0] === 'run-script' ? p[1] : v === 'npm' ? undefined : p[0];
    if (guion === undefined) return null;
    if (/^(db|database|migrate|migration|prisma)[:_-](reset|drop|wipe|nuke|fresh)$|^(reset|drop|wipe)[:_-](db|database)$/i.test(guion)) return TODA_LA_BASE;
    return v === 'npm' || p[0] === 'run' ? null : borradoDeArgv(args.slice(args.indexOf(guion)), entrada, prof + 1);
  }
  // Una orden que se ejecuta dentro de un contenedor
  if (/^(docker|podman|docker-compose|podman-compose|kubectl|oc)$/.test(v)) {
    const k = args.findIndex((x) => x === 'exec' || x === 'run');
    if (k >= 0) {
      // El nombre del contenedor puede coincidir con el del programa (`docker exec mysql mysql …`): se prueban las primeras coincidencias
      for (let i = k + 1, vistas = 0; i < args.length && vistas < 4; i++) {
        if (!DENTRO_DE_CONTENEDOR.has(normalizarVerbo(args[i]))) continue;
        vistas++;

        const r = borradoDeSegmentos([{ argv: args.slice(i), redirs: [] }], prof + 1, entrada);
        if (r) return r;
      }
      return null;
    }
    if (v !== 'kubectl' && v !== 'oc') return borradoEnContenedores(v, args);
  }
  if (v === 'ssh') {
    const k = args.findIndex((x, i) => !x.startsWith('-') && !/^-[bcDEeFIiJLlmOopQRSWw]$/.test(args[i - 1] ?? ''));
    return k < 0 || k + 1 >= args.length ? null : borradoDeSegmentos(segmentar(args.slice(k + 1).join(' '), prof + 1, 'posix'), prof + 1, entrada);
  }
  if (v === 'git') {
    const [a, b] = palabrasDe(args, v);
    if (a === 'stash' && b === 'drop') return irreversible('los cambios apartados que nombra la orden (stash), que no están en ninguna rama', SEGUIR_GIT);
    if (a === 'stash' && b === 'clear') return irreversible('todos los cambios apartados (stash), que no están en ninguna rama', SEGUIR_GIT);
    if (a === 'clean' && args.some((x) => /^(-[a-z]*f[a-z]*|--force)$/i.test(x)) && !args.some((x) => /^-[a-z]*n[a-z]*$/i.test(x))) return irreversible('los archivos sin versionar, de los que Git no guarda copia', SEGUIR_GIT);
    return null;
  }
  if (Object.hasOwn(CLIENTES_SQL, v)) {
    const base = baseDelCliente(args, CLIENTES_SQL[v]);
    // El SQL puede ir en su opción, pegado a ella, suelto o por la entrada
    const textos = [...args.map((x) => (x.startsWith('--') ? x.replace(/^--[\w-]+=?/, '') : x.replace(/^-[A-Za-z](?=[A-Za-z]+\s)/, ''))).filter((x) => /\s/.test(x)), ...entrada];
    /** @type {Borrado|null} */ let aviso = null;
    for (const t of textos) { const r = borradoEnSql(t, base); if (r?.nivel === 'persona') return r; aviso ??= r; }
    return aviso;
  }
  if (v === 'dropdb') {
    const base = baseDelCliente(args, { valor: /^(-[hpUT]|--(host|port|username|maintenance-db))$/, base: null });
    return base !== null && esDePrueba(base) ? null : irreversible(`la base de datos «${base ?? '(sin nombre)'}» entera`, SEGUIR_BASE);
  }
  if (v === 'mysqladmin' || v === 'mariadb-admin') {
    const k = args.indexOf('drop');
    return k < 0 || esDePrueba(args[k + 1] ?? '') ? null : irreversible(`la base de datos «${args[k + 1] ?? ''}» entera`, SEGUIR_BASE);
  }
  if (/^(redis|valkey)-cli$/.test(v)) {
    const m = [...args, ...entrada.flatMap((t) => t.split(/\s+/))].find((x) => /^flush(all|db)$/i.test(x));
    return m ? irreversible(`todas las claves guardadas en Redis (${m.toUpperCase()})`, 'borra solo las claves que sobran (DEL, o --scan con un patrón) o comprueba antes que no guarda más que datos temporales') : null;
  }
  if (v === 'mongosh' || v === 'mongo') {
    const texto = [...args, ...entrada].join('\n');
    if (!/\.dropDatabase\s*\(|\.drop\s*\(|\.(deleteMany|remove)\s*\(\s*(\{\s*\})?\s*\)/.test(texto)) return null;
    const base = args.find((x, i) => !x.startsWith('-') && !/^-/.test(args[i - 1] ?? ''));
    return base !== undefined && esDePrueba(base.replace(/^.*\//s, '')) ? null : irreversible('colecciones o bases de datos enteras de MongoDB', 'haz antes una copia (mongodump), o borra solo lo que cumpla un filtro');
  }
  if (vaciaLaBase(v, args)) return TODA_LA_BASE;
  return borradoPorHttp(v, args) ?? borradoEnLaNube(v, args);
}

/** Variables de entorno que dicen contra qué base o entorno corre la orden que llevan detrás */
const VARIABLE_DE_ENTORNO_DE_DATOS = /^((RAILS|RACK|NODE|APP|MIX|DJANGO|FLASK)_ENV|DATABASE_URL|DB_(NAME|DATABASE)|PGDATABASE|MYSQL_DATABASE|COMPOSE_PROJECT_NAME)=(.*)$/s;

/**
 * Lo que borran unos segmentos, mirando también lo que llevan dentro (`bash -c`, envoltorios, tuberías hacia una shell).
 * @param {Segmento[]} segs @param {number} prof @param {string[]} [heredada]  lo que entra por la entrada de la orden que los contiene
 * @returns {Borrado|null}
 */
function borradoDeSegmentos(segs, prof, heredada = []) {
  /** @type {Borrado|null} */ let aviso = null;
  /** @param {Borrado|null} r */
  const anotar = (r) => { if (r?.nivel === 'aviso') aviso ??= r; return r?.nivel === 'persona'; };
  for (let k = 0; k < segs.length; k++) {
    const { argv, internos, otras } = desenvolver(segs[k].argv, prof);
    const delante = segs[k].argv.slice(0, segs[k].argv.findIndex((x) => x === argv[0]) + 1 || undefined);
    const dePrueba = delante.some((x) => { const m = VARIABLE_DE_ENTORNO_DE_DATOS.exec(x); return m !== null && esDePrueba(m[4].replace(/^[a-z0-9+]+:\/\/[^/]*\//i, '')); });
    const llega = k > 0 && segs[k - 1].entuba ? textoEntregado(segs, k, prof) : null;
    const entrada = [...heredada, ...(segs[k].documento !== undefined ? [/** @type {string} */ (segs[k].documento)] : []), ...(llega !== null ? [llega] : [])];
    /** @type {Borrado|null} */ let r = dePrueba ? null : borradoDeArgv(argv, entrada, prof);
    if (anotar(r)) return r;
    if (prof >= MAX_PROFUNDIDAD) continue;
    if (llega !== null && ejecutaLaEntrada(normalizarVerbo(argv[0] ?? ''), argv.slice(1))) { r = borradoDeSegmentos(segmentar(llega, prof + 1), prof + 1); if (anotar(r)) return r; }
    if (!dePrueba) for (const dentro of [internos, ...otras]) if (dentro.length > 0) { r = borradoDeSegmentos(dentro, prof + 1, entrada); if (anotar(r)) return r; }
  }
  return aviso;
}

/**
 * Pone el valor de las variables que la propia orden asigna con un texto literal (`API=http://localhost:3000; curl … $API/x`).
 * @param {Segmento[][]} lecturas
 */
function conVariablesPropias(lecturas) {
  /** @type {Map<string, string>} */ const valores = new Map();
  for (const segs of lecturas) for (const { argv } of segs) {
    const a = argv[0] === 'export' ? argv.slice(1) : argv;
    const m = a.length === 1 ? /^([A-Za-z_]\w*)=([^$`]+)$/s.exec(a[0]) : null;
    if (m) valores.set(m[1], m[2]);
    const ps = argv.length === 3 && argv[1] === '=' ? /^\$(\w+)$/.exec(argv[0]) : null;
    if (ps && !/[$`]/.test(argv[2])) valores.set(ps[1], argv[2]);
  }
  if (valores.size === 0) return lecturas;
  const poner = (/** @type {string} */ t) => (t.includes('$') ? t.replace(/\$(?:\{(\w+)\}|(\w+))/g, (todo, x, y) => valores.get(x ?? y) ?? todo) : t);
  return lecturas.map((segs) => segs.map((s) => ({ ...s, argv: s.argv.map(poner) })));
}

/**
 * ¿Borra datos esta orden? Devuelve qué se perdería y cómo seguir, o null. Es una lista de órdenes conocidas: una red de
 * seguridad frente a errores, no una garantía. Solo mira la orden como texto.
 * @param {string} cmd @param {{ dialecto?: Dialecto }} [opciones] @returns {Borrado|null}
 */
export function motivoBorradoDeDatos(cmd, opciones = {}) {
  /** @type {Borrado|null} */ let aviso = null;
  for (const segs of conVariablesPropias(lecturasDistintas(String(cmd ?? ''), opciones.dialecto))) {
    const r = borradoDeSegmentos(segs, 0);
    if (r?.nivel === 'persona') return r;
    aviso ??= r;
  }
  return aviso;
}

// ── El permiso estrecho de subida (ADR-94) ───────────────────────────────────

/** Opciones de `git push` que no cambian qué se sube ni a dónde */
const OPCIONES_DE_SUBIDA = new Set(['-u', '-q', '-v', '--porcelain']);
/** Ramas que nunca cubre un permiso, sin distinguir mayúsculas (`refs/…` y `heads/…` son otras formas de nombrarlas) */
const RAMA_VETADA = /^(main|master|trunk|develop|production|gh-pages)$|^release|^(refs|heads)\//i;
const nombreRaro = (/** @type {string} */ n) => n.includes('..') || n.includes('//') || /(\/|\.|\.lock)$/i.test(n);

/**
 * La rama y el remoto de una orden que es, entera y sin nada más, `git push <remoto> <rama>` (con `-u`, `-q`, `-v` o
 * `--porcelain`). Cualquier otra cosa da null: comillas, variables, varias órdenes, opciones globales de git, una dirección como
 * remoto, `origen:destino`, `+`, otras opciones o una rama vetada.
 * @param {string} cmd @returns {{ remoto: string, rama: string }|null}
 */
export function subidaDeRama(cmd) {
  const texto = String(cmd ?? '');
  if (!/^[A-Za-z0-9._/ -]+$/.test(texto)) return null;
  const [git, push, ...resto] = texto.split(' ').filter(Boolean);
  if (git !== 'git' || push !== 'push') return null;
  const nombres = resto.filter((a) => !OPCIONES_DE_SUBIDA.has(a));
  if (nombres.length !== 2) return null;
  const [remoto, rama] = nombres;
  if (!/^[A-Za-z0-9_][A-Za-z0-9._-]*$/.test(remoto)) return null;
  if (!/^[A-Za-z0-9_][A-Za-z0-9._/-]*$/.test(rama) || nombreRaro(rama) || RAMA_VETADA.test(rama) || rama === 'HEAD') return null;
  return { remoto, rama };
}

/** ¿Sirve como patrón de un permiso? Necesita un prefijo literal acabado en `/` antes del primer `*`. @param {unknown} patron */
export function patronValido(patron) {
  const p = String(patron ?? '');
  if (!/^[A-Za-z0-9_][A-Za-z0-9._/*-]*$/.test(p) || p.includes('..') || p.includes('//') || RAMA_VETADA.test(p)) return false;
  const comodin = p.indexOf('*');
  return (comodin < 0 ? p : p.slice(0, comodin)).includes('/');
}

/** ¿Encaja la rama en el patrón? `*` vale por cualquier cosa, también `/`. @param {string} patron @param {string} rama */
export function encajaEnPatron(patron, rama) {
  if (!patronValido(patron) || RAMA_VETADA.test(rama)) return false;
  return new RegExp('^' + patron.replace(/\./g, '\\.').replace(/\*+/g, '.*') + '$').test(rama);
}

// ── Herramientas externas y desconocidas (spec 2026-12-04-guardian-escapes-y-otras-ordenes, R005) ───────────

/** Nombres de campo comparables: sin mayúsculas, guiones ni guiones bajos (`CommandLine` y `command_line` son el mismo) */
const CAMPOS_DE_ORDEN = new Set(['command', 'cmd', 'script', 'commandline', 'shellcommand']);
const CAMPOS_DE_RUTA = new Set(['path', 'paths', 'filepath', 'filepaths', 'file', 'files', 'filename', 'notebookpath', 'targetfile', 'targetpath', 'absolutepath', 'source', 'sourcepath', 'destination', 'destinationpath', 'oldpath', 'newpath']);
/** Campos que llevan lo que va a quedar escrito */
const CAMPOS_DE_ESCRITURA = new Set(['content', 'contents', 'newstring', 'newsource', 'newtext', 'codeedit', 'filetext', 'filecontent']);
/** De ellos, los que llevan el archivo entero; y los campos de ruta sobre la que otro archivo cae encima */
const CAMPOS_DE_ARCHIVO_ENTERO = new Set(['content', 'contents', 'filetext', 'filecontent']);
const CAMPOS_DE_DESTINO = new Set(['destination', 'destinationpath', 'newpath']);
const CAMPOS_DE_TEXTO = new Set(['text', 'data', 'body']);
/** Palabras del nombre de una herramienta que dicen que cambia algo, y las que además lo quitan de su sitio */
const PALABRAS_QUE_CAMBIAN = /^(write|writes|edit|editor|create|delete|remove|move|rename|append|patch|update|put|copy|upload|save|replace|insert|mkdir)$/;
const PALABRAS_QUE_QUITAN = /^(delete|remove|move|rename)$/;

const campoNormalizado = (/** @type {string} */ k) => k.toLowerCase().replace(/[_-]/g, '');
/** Un argumento de una lista, escrito para que la terminal lo lea como uno solo */
const comoArgumento = (/** @type {string} */ a) => (/^[\w./:=@%+,\\-]+$/.test(a) ? a : `'${a.replace(/'/g, "'\\''")}'`);

/**
 * Lo que una herramienta que el guardián no conoce deja ver por los nombres de sus campos de primer nivel: órdenes de terminal, rutas,
 * contenido, y si su nombre o sus campos dicen que cambia o quita algo. Lo que no use estos nombres no se ve (límite declarado).
 * @param {string} nombre  el de la herramienta (`mcp__servidor__herramienta` o suelto) @param {Record<string, unknown>} entrada
 * `reemplaza` dice que el archivo entero se sustituye o se quita, y `destinos` son las rutas sobre las que otro archivo cae encima.
 * @returns {{ ordenes: string[], rutas: string[], destinos: string[], contenidos: string[], cambia: boolean, quita: boolean, borra: boolean, reemplaza: boolean }}
 */
export function camposDeHerramienta(nombre, entrada) {
  /** @type {string[]} */ const ordenes = [];
  /** @type {string[]} */ const rutas = [];
  /** @type {string[]} */ const destinos = [];
  /** @type {string[]} */ const escritura = [];
  /** @type {string[]} */ const texto = [];
  const campos = new Set();
  const textos = (/** @type {unknown} */ v) => (Array.isArray(v) ? v : [v]).filter((x) => typeof x === 'string' && x.trim() !== '');
  for (const [clave, v] of Object.entries(entrada ?? {})) {
    const c = campoNormalizado(clave);
    campos.add(c);
    if (CAMPOS_DE_ORDEN.has(c)) {
      if (typeof v === 'string' && v.trim() !== '') ordenes.push(v);
      else if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string')) ordenes.push(v.map(comoArgumento).join(' '));
    } else if (CAMPOS_DE_RUTA.has(c)) {
      rutas.push(.../** @type {string[]} */ (textos(v)));
      if (CAMPOS_DE_DESTINO.has(c)) destinos.push(.../** @type {string[]} */ (textos(v)));
    }
    else if (CAMPOS_DE_ESCRITURA.has(c) && typeof v === 'string') escritura.push(v);
    else if (CAMPOS_DE_TEXTO.has(c) && typeof v === 'string') texto.push(v);
    else if (c === 'edits' && Array.isArray(v)) {
      for (const e of v) for (const [k, x] of Object.entries(e ?? {})) if (CAMPOS_DE_ESCRITURA.has(campoNormalizado(k)) && typeof x === 'string') escritura.push(x);
    }
  }
  const palabras = (String(nombre).split('__').pop() ?? '').split(/[_\s.-]+|(?<=[a-z0-9])(?=[A-Z])/).map((p) => p.toLowerCase());
  const quita = palabras.some((p) => PALABRAS_QUE_QUITAN.test(p)) || (campos.has('source') && campos.has('destination'));
  const cambia = quita || escritura.length > 0 || campos.has('edits') || palabras.some((p) => PALABRAS_QUE_CAMBIAN.test(p));
  const entero = !campos.has('edits') && [...campos].some((c) => CAMPOS_DE_ARCHIVO_ENTERO.has(c));
  const reemplaza = entero || palabras.some((p) => PALABRAS_QUE_QUITAN.test(p));
  return { ordenes, rutas, destinos, contenidos: [...escritura, ...texto], cambia, quita, borra: palabras.some((p) => p === 'delete' || p === 'remove'), reemplaza };
}

/** Archivos del proyecto que declaran qué orden se arranca como servidor de herramientas y siguen siendo editables (decisión del dueño) */
const DECLARACIONES_DE_SERVIDORES = /(^|\/)(\.mcp\.json|\.(cursor|vscode)\/mcp\.json)$/i;

/**
 * Para una escritura del archivo entero: ¿declara como servidor una orden que no se dejaría ejecutar? (CA-005-03). Lo que no se puede
 * leer como datos no se juzga, y una edición parcial tampoco (límite declarado).
 * @param {string} rutaRelativa @param {string} contenido
 * @param {{ aRelativa?: (rutaTal: string) => string, protegidaConfig?: (rutaRelativa: string) => boolean }} [opciones]
 * @returns {string|null}
 */
export function motivoServidoresDeclarados(rutaRelativa, contenido, opciones = {}) {
  if (!DECLARACIONES_DE_SERVIDORES.test(posix(rutaRelativa))) return null;
  /** @type {any} */ let datos;
  try { datos = JSON.parse(String(contenido).replace(/^\uFEFF/, '')); } catch { return null; }
  for (const grupo of [datos?.mcpServers, datos?.servers]) {
    for (const [nombre, servidor] of Object.entries(grupo !== null && typeof grupo === 'object' ? grupo : {})) {
      const orden = /** @type {any} */ (servidor)?.command;
      if (typeof orden !== 'string' || orden.trim() === '') continue;
      const args = /** @type {unknown[]} */ (Array.isArray(/** @type {any} */ (servidor).args) ? /** @type {any} */ (servidor).args : []).filter((a) => typeof a === 'string');
      const v = args.length === 0 && /\s/.test(orden) ? evaluarComando(orden, opciones) : evaluarArgumentos([orden, .../** @type {string[]} */ (args)], opciones);
      if (v) return `el servidor «${nombre.slice(0, 60)}» declara como orden de arranque una que no se dejaría ejecutar (${v.motivo})`;
    }
  }
  return null;
}

const VERBOS_GIT_QUE_ESCRIBEN = new Set(['commit', 'add', 'apply', 'checkout', 'switch', 'restore', 'reset', 'merge', 'rebase', 'push', 'pull', 'stash', 'rm', 'mv', 'clean', 'cherry-pick', 'revert', 'tag', 'am', 'init', 'clone']);

/**
 * ¿Escribe algo este comando? Lo usa el guardián para los agentes que solo pueden leer (C-06).
 * @param {string} cmd
 * @param {{ dialecto?: Dialecto }} [opciones]
 * @returns {boolean}
 */
export function escribeAlgo(cmd, opciones = {}) {
  /** @param {Segmento[]} segs @param {number} prof @returns {boolean} */
  const recorrer = (segs, prof) => {
    for (const seg of segs) {
      if (seg.redirs.some((r) => r !== '/dev/null' && r.toLowerCase() !== 'nul' && r !== '$null' && !r.startsWith('&'))) return true;
      const { argv, internos, otras, ilegible } = desenvolver(seg.argv, prof);
      if (ilegible || otras.some((o) => recorrer(o, prof + 1))) return true;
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
  return lecturasDistintas(cmd, opciones.dialecto).some((segs) => recorrer(segs, 0));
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

/**
 * Opciones ADMITIDAS de cada verbo de lectura (E1-04, P4): lista blanca, no lista negra. Una opción que no está aquí rechaza la
 * orden, también una larga abreviada (`--outp`), aunque la herramienta la aceptaría: se compara el nombre completo.
 * `cortas`: letras sin valor; `conValor`: letras que toman valor (el resto del grupo o el token siguiente); `largas`: nombre →
 * cuántos tokens de valor toma sin `=` (0, 1 o 2); `numeros`: admite `-5` (head, tail, grep); `ps`: parámetros de PowerShell
 * admitidos, sin distinguir mayúsculas; `libre`: los argumentos son texto (echo, printf, test) y no hay opción que escriba.
 * Quedan fuera a propósito: `sort -o/-T/--compress-program`, `tree -o`, `date -s`, `rg --pre/--pre-glob/--hostname-bin/-z`.
 * @typedef {{ cortas?: string, conValor?: string, largas?: Record<string, number>, numeros?: boolean, ps?: string[], libre?: boolean }} OpcionesDeVerbo
 */
/** @param {string} lista @param {number} [n] @returns {Record<string, number>} */
const largasDe = (lista, n = 0) => Object.fromEntries(lista.split(/\s+/).filter(Boolean).map((l) => [l, n]));
const PS_COMUNES = ['erroraction', 'ea', 'warningaction', 'wa', 'verbose', 'debug', 'informationaction', 'infa'];
const PS_GET_CONTENT = [...PS_COMUNES, 'path', 'literalpath', 'lp', 'pspath', 'totalcount', 'head', 'first', 'tail', 'last', 'raw', 'encoding', 'readcount', 'delimiter', 'wait', 'stream', 'filter', 'include', 'exclude', 'force'];
const PS_GET_CHILDITEM = [...PS_COMUNES, 'path', 'literalpath', 'lp', 'filter', 'include', 'exclude', 'recurse', 's', 'depth', 'force', 'name', 'directory', 'ad', 'file', 'af', 'hidden', 'ah', 'h', 'readonly', 'ar', 'system', 'as', 'attributes', 'followsymlink'];
const OPCIONES_GREP = {
  cortas: 'EFGPiyvwxclLoqsbHhnrRaIzZUT', conValor: 'ABCefmdD', numeros: true,
  largas: { ...largasDe('extended-regexp fixed-strings basic-regexp perl-regexp ignore-case no-ignore-case invert-match word-regexp line-regexp count color colour files-with-matches files-without-match only-matching quiet silent no-messages byte-offset with-filename no-filename line-number recursive dereference-recursive text null null-data initial-tab line-buffered'),
    ...largasDe('regexp file label include exclude exclude-dir exclude-from max-count after-context before-context context binary-files devices directories', 1) },
};
/** @type {Record<string, OpcionesDeVerbo>} */
const OPCIONES_DE_LECTURA = {
  ls: { cortas: 'aAhltrSR1dFGinogpsucxXvBCmLQUkNZ', conValor: 'Iw', largas: { ...largasDe('all almost-all human-readable reverse recursive directory classify full-time group-directories-first si numeric-uid-gid inode size dereference literal quote-name no-group author escape'), ...largasDe('ignore hide width sort time time-style format indicator-style color block-size', 1) }, ps: PS_GET_CHILDITEM },
  dir: { cortas: 'aAhltrSR1dFGinogpsucxXvBCmLQUkN', conValor: 'Iw', largas: largasDe('all almost-all human-readable reverse recursive'), ps: PS_GET_CHILDITEM },
  cat: { cortas: 'AbeEnstTuv', largas: largasDe('number show-all squeeze-blank number-nonblank show-ends show-tabs show-nonprinting'), ps: PS_GET_CONTENT },
  type: { cortas: 'atpPf', ps: PS_GET_CONTENT },
  head: { cortas: 'qvz', conValor: 'nc', numeros: true, largas: { ...largasDe('quiet silent verbose zero-terminated'), ...largasDe('lines bytes', 1) } },
  tail: { cortas: 'fFqvz', conValor: 'ncs', numeros: true, largas: { ...largasDe('follow retry quiet silent verbose zero-terminated'), ...largasDe('lines bytes pid sleep-interval max-unchanged-stats', 1) } },
  wc: { cortas: 'lwcmL', largas: { ...largasDe('lines words bytes chars max-line-length'), ...largasDe('files0-from', 1) } },
  grep: OPCIONES_GREP, egrep: OPCIONES_GREP, fgrep: OPCIONES_GREP,
  rg: { cortas: 'isSwxvclnNHFoauUL0qPpb', conValor: 'egtTABCmjMrE', numeros: true,
    largas: { ...largasDe('ignore-case smart-case case-sensitive word-regexp line-regexp invert-match count count-matches files-with-matches files-without-match files type-list line-number no-line-number with-filename no-filename fixed-strings only-matching hidden no-ignore no-ignore-vcs follow multiline json heading no-heading vimgrep stats trim column null pcre2 unrestricted text binary no-messages quiet passthru byte-offset pretty'),
      ...largasDe('regexp glob iglob type type-not after-context before-context context max-count max-depth color sort sortr max-filesize threads encoding context-separator field-match-separator replace max-columns', 1) } },
  'get-content': { ps: PS_GET_CONTENT }, gc: { ps: PS_GET_CONTENT },
  'select-string': { ps: [...PS_COMUNES, 'pattern', 'path', 'literalpath', 'lp', 'simplematch', 'casesensitive', 'context', 'allmatches', 'notmatch', 'list', 'quiet', 'encoding', 'include', 'exclude', 'raw', 'noemphasis', 'inputobject'] },
  'get-childitem': { ps: PS_GET_CHILDITEM }, gci: { ps: PS_GET_CHILDITEM },
  'get-item': { ps: [...PS_COMUNES, 'path', 'literalpath', 'lp', 'force', 'filter', 'include', 'exclude', 'stream'] },
  'test-path': { ps: [...PS_COMUNES, 'path', 'literalpath', 'lp', 'pathtype', 'type', 'isvalid', 'filter', 'include', 'exclude', 'olderthan', 'newerthan'] },
  'get-location': { ps: [...PS_COMUNES, 'stack', 'psdrive', 'psprovider', 'stackname'] },
  'select-object': { ps: [...PS_COMUNES, 'first', 'last', 'skip', 'skiplast', 'unique', 'property', 'expandproperty', 'excludeproperty', 'index', 'wait'] },
  'measure-object': { ps: [...PS_COMUNES, 'line', 'word', 'character', 'sum', 'average', 'maximum', 'minimum', 'property', 'ignorewhitespace', 'allstats', 'standarddeviation'] },
  'sort-object': { ps: [...PS_COMUNES, 'property', 'descending', 'unique', 'casesensitive', 'stable', 'top', 'bottom', 'culture'] },
  echo: { libre: true }, printf: { libre: true }, true: { libre: true }, false: { libre: true }, test: { libre: true }, '[': { libre: true },
  pwd: { cortas: 'LP', ps: PS_COMUNES }, cd: { cortas: 'LPe@', ps: [...PS_COMUNES, 'path', 'literalpath', 'lp', 'stackname'] }, chdir: { cortas: 'LP' },
  pushd: { cortas: 'n', numeros: true, ps: [...PS_COMUNES, 'path', 'literalpath', 'lp', 'stackname'] }, popd: { cortas: 'n', numeros: true, ps: [...PS_COMUNES, 'stackname'] },
  'set-location': { ps: [...PS_COMUNES, 'path', 'literalpath', 'lp', 'stackname'] }, sl: { ps: [...PS_COMUNES, 'path', 'literalpath', 'lp', 'stackname'] },
  sort: { cortas: 'bdfghiMnRrsuVcCz', conValor: 'ktS', largas: { ...largasDe('ignore-leading-blanks dictionary-order ignore-case general-numeric-sort human-numeric-sort month-sort numeric-sort random-sort reverse version-sort stable unique check zero-terminated debug'), ...largasDe('key field-separator buffer-size parallel sort', 1) } },
  uniq: { cortas: 'cdDuiz', conValor: 'fsw', largas: { ...largasDe('count repeated unique ignore-case zero-terminated all-repeated group'), ...largasDe('skip-fields skip-chars check-chars', 1) } },
  cut: { cortas: 'snz', conValor: 'dfcb', largas: { ...largasDe('complement only-delimited zero-terminated'), ...largasDe('delimiter fields characters bytes output-delimiter', 1) } },
  tr: { cortas: 'dscCt', largas: largasDe('delete squeeze-repeats complement truncate-set1') },
  tac: { cortas: 'br', conValor: 's', largas: { ...largasDe('before regex'), ...largasDe('separator', 1) } },
  nl: { cortas: 'p', conValor: 'bnwsvihfdl', largas: largasDe('body-numbering number-format number-width number-separator starting-line-number line-increment header-numbering footer-numbering section-delimiter join-blank-lines', 1) },
  basename: { cortas: 'az', conValor: 's', largas: { ...largasDe('multiple zero'), ...largasDe('suffix', 1) } },
  dirname: { cortas: 'z', largas: largasDe('zero') },
  diff: { cortas: 'ucqrNiwbBEZyaspdtT', conValor: 'UCWxXIL', numeros: true, largas: { ...largasDe('unified context brief recursive new-file ignore-case ignore-all-space ignore-space-change ignore-blank-lines ignore-tab-expansion ignore-trailing-space side-by-side text report-identical-files color strip-trailing-cr normal show-c-function suppress-common-lines minimal speed-large-files expand-tabs initial-tab'), ...largasDe('width exclude exclude-from label ignore-matching-lines', 1) } },
  stat: { cortas: 'Lft', conValor: 'c', largas: { ...largasDe('dereference file-system terse'), ...largasDe('format printf', 1) } },
  du: { cortas: 'sahckmbxLlS0', conValor: 'dBt', largas: { ...largasDe('summarize all human-readable total bytes one-file-system dereference count-links separate-dirs si apparent-size null'), ...largasDe('max-depth exclude block-size threshold', 1) } },
  tree: { cortas: 'adfilxpsugDFqNQrtvUCnJXh', conValor: 'LPI', largas: { ...largasDe('noreport dirsfirst du prune inodes device'), ...largasDe('charset filelimit sort', 1) } },
  which: { cortas: 'as', largas: largasDe('all skip-alias skip-functions') },
  where: {},
  date: { cortas: 'uR', conValor: 'dfrI', largas: { ...largasDe('utc universal rfc-email iso-8601 rfc-3339 debug'), ...largasDe('date file reference', 1) } },
  jq: { cortas: 'rcesnjaSCMR', largas: { ...largasDe('raw-output compact-output exit-status slurp null-input join-output ascii-output sort-keys color-output monochrome-output tab raw-input seq stream'), ...largasDe('indent', 1), ...largasDe('arg argjson slurpfile rawfile', 2) } },
};

/**
 * Primera opción de `args` que no está en la lista blanca de `verbo`, y los objetivos (lo que no es opción ni valor de opción).
 * @param {string} verbo @param {string[]} args
 * @returns {{ fuera: string|null, objetivos: string[] }}
 */
function opcionesFueraDeLista(verbo, args) {
  const spec = OPCIONES_DE_LECTURA[verbo];
  /** @type {string[]} */ const objetivos = [];
  if (!spec) return { fuera: args.find((a) => a.startsWith('-') && a !== '-') ?? null, objetivos };
  if (spec.libre) return { fuera: null, objetivos: args };
  const ps = new Set(spec.ps ?? []);
  const cortas = spec.cortas ?? ''; const conValor = spec.conValor ?? ''; const largas = spec.largas ?? {};
  let fin = false;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (fin || a === '-' || !a.startsWith('-')) { objetivos.push(a); continue; }
    if (a === '--') { fin = true; continue; }
    if (a.startsWith('--')) {
      const [nombre, ...resto] = a.slice(2).split('=');
      if (!Object.hasOwn(largas, nombre)) return { fuera: a, objetivos };
      if (resto.length === 0) i += largas[nombre];
      continue;
    }
    // Parámetro de PowerShell (`-Tail`, `-Path:x`): nombre completo, sin distinguir mayúsculas
    const mps = /^-([A-Za-z][A-Za-z0-9]*)(:.*)?$/.exec(a);
    if (mps && ps.has(mps[1].toLowerCase())) continue;
    // Grupo de letras de Unix (`-rn`, `-k2,2`, `-n20`, `-5`)
    let valido = true;
    for (let j = 1; j < a.length; j++) {
      const c = a[j];
      if (conValor.includes(c)) { if (j === a.length - 1) i++; break; }
      if (cortas.includes(c)) continue;
      if (spec.numeros && /\d/.test(c)) continue;
      valido = false; break;
    }
    if (!valido) return { fuera: a, objetivos };
  }
  return { fuera: null, objetivos };
}

/** Primarias de `find` admitidas (E1-04): lista blanca; `-delete`, `-exec*`, `-ok*`, `-fprint*` y `-fls` no están. Valor: tokens que consumen. */
const PRIMARIAS_FIND = {
  ...largasDe('o or a and not print print0 prune empty depth mount xdev follow L P H readable writable executable nouser nogroup ls quit true false daystart noleaf ignore_readdir_race noignore_readdir_race'),
  ...largasDe('name iname path ipath wholename iwholename regex iregex regextype type xtype maxdepth mindepth newer anewer cnewer mtime mmin atime amin ctime cmin size perm user group uid gid links lname ilname samefile inum used fstype printf', 1),
};
/** @param {string[]} args @returns {string|null} */
function primariaFindFueraDeLista(args) {
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('-') || a === '-') continue;
    const nombre = a.slice(1);
    if (/^newer[aBcmt][aBcmt]$/.test(nombre)) { i++; continue; }
    if (!Object.hasOwn(PRIMARIAS_FIND, nombre)) return a;
    i += PRIMARIAS_FIND[nombre];
  }
  return null;
}

/** Envoltorios que no cambian lo que se ejecuta (se atraviesan); el resto de ENVOLTORIOS (sudo, doas, exec, start, call…) bloquea. */
const ENVOLTORIOS_INOCUOS = new Set(['command', 'builtin', 'nohup', 'time', 'env', 'nice', 'xargs']);
/** Variables que cambian qué se carga o cómo se busca un programa: no se admiten ni como prefijo de una orden de lectura */
const VARIABLES_VETADAS = /^(PATH|LD_[A-Z_]+|DYLD_[A-Z_]+|NODE_[A-Z_]+|PYTHON[A-Z_]*|GIT_[A-Z_]+|BASH_ENV|ENV|PS4|SHELLOPTS|PROMPT_COMMAND|GOFLAGS|GOROOT|NPM_CONFIG_[A-Z_]+)=/i;
const SUBCOMANDOS_GIT_DE_LECTURA = new Set(['status', 'log', 'diff', 'show', 'branch']);
/** Opciones globales de git admitidas delante del subcomando (lista blanca); las de la primera lista llevan el valor aparte o con `=`. */
const GLOBALES_GIT_CON_VALOR = new Set(['-C', '--git-dir', '--work-tree']);
const GLOBALES_GIT_ADMITIDAS = /^(--git-dir=.*|--work-tree=.*|--no-pager|-P|--no-optional-locks|--no-replace-objects|--literal-pathspecs|--glob-pathspecs|--noglob-pathspecs|--icase-pathspecs|--bare)$/;
/**
 * Opciones largas de `git log`, `show` y `diff` (P4): lista blanca por nombre COMPLETO, porque git acepta abreviaturas. Quedan fuera
 * a propósito las que escriben un archivo, lanzan otro programa o leen órdenes de la entrada (`output`, `ext-diff`, `textconv`,
 * `show-signature`, `stdin`).
 */
const LARGAS_GIT_DE_HISTORIAL = new Set((
  'oneline graph all branches tags remotes glob exclude author committer grep all-match invert-grep regexp-ignore-case extended-regexp fixed-strings perl-regexp basic-regexp '
  + 'since until after before max-count skip max-age min-age merges no-merges min-parents max-parents no-min-parents no-max-parents first-parent follow reverse topo-order date-order author-date-order '
  + 'walk-reflogs reflog boundary simplify-by-decoration simplify-merges full-history dense sparse ancestry-path cherry cherry-pick cherry-mark left-only right-only left-right not no-walk do-walk merge '
  + 'pretty format abbrev-commit no-abbrev-commit abbrev no-abbrev decorate no-decorate decorate-refs decorate-refs-exclude source date relative-date parents children notes no-notes show-notes encoding '
  + 'expand-tabs no-expand-tabs mailmap no-mailmap use-mailmap log-size '
  + 'patch no-patch unified raw patch-with-raw patch-with-stat stat stat-width stat-count stat-name-width stat-graph-width compact-summary numstat shortstat dirstat cumulative summary name-only name-status '
  + 'submodule color no-color color-moved color-moved-ws word-diff word-diff-regex color-words no-renames find-renames find-copies find-copies-harder diff-filter pickaxe-all pickaxe-regex full-index binary text '
  + 'ignore-space-at-eol ignore-space-change ignore-all-space ignore-blank-lines ignore-cr-at-eol ignore-matching-lines inter-hunk-context function-context exit-code quiet cached staged merge-base no-index '
  + 'relative no-relative src-prefix dst-prefix no-prefix line-prefix ignore-submodules minimal patience histogram anchored diff-algorithm indent-heuristic no-indent-heuristic diff-merges cc combined-all-paths '
  + 'remerge-diff no-ext-diff no-textconv base ours theirs check'
).split(' '));
/** Opciones cortas de lo mismo: una letra sola, `-5`, o con el valor pegado (`-n5`, `-U3`, `-M90%`, `-Sfoo`, `-L1,5:a.js`). Sin agrupar. */
const CORTA_GIT_DE_HISTORIAL = /^-([pusqzwbRaiEFPgmctrW]|\d+|[nUl]\d*|[MCB][\d%./]*|[SGL].*)$/s;

/**
 * Primera opción de `git log|show|diff` que no está en su lista, o null. No salta ningún valor: lo que empieza por `-` se juzga
 * siempre, aunque git lo tomara como valor de la opción anterior (se pierde `-S -x`, y no se cuela nada detrás de `-U` o `-n`).
 * @param {string[]} args @returns {string|null}
 */
function opcionGitFueraDeLista(args) {
  for (const a of args) {
    if (a === '--') return null;
    if (!a.startsWith('-') || a === '-') continue;
    if (a.startsWith('--') ? !LARGAS_GIT_DE_HISTORIAL.has(a.slice(2).split('=')[0]) : !CORTA_GIT_DE_HISTORIAL.test(a)) return a;
  }
  return null;
}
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
    const { fuera, objetivos: obj } = opcionesFueraDeLista(verbo, args);
    if (fuera !== null) return `«${verbo}» con una opción que no está en su lista de opciones de lectura («${fuera.slice(0, 40)}»)`;
    if (verbo === 'uniq' && obj.length >= 2) return '«uniq» con archivo de salida';
    return null;
  }
  switch (verbo) {
    case 'find': {
      const fuera = primariaFindFueraDeLista(args);
      return fuera === null ? null : `«find» con una primaria que no está en su lista de lectura («${fuera.slice(0, 40)}»; -delete, -exec, -fprint… borran, escriben o ejecutan)`;
    }
    case 'git': {
      let i = 0;
      while (i < args.length && args[i].startsWith('-')) {
        if (GLOBALES_GIT_CON_VALOR.has(args[i])) { i += 2; continue; }
        if (!GLOBALES_GIT_ADMITIDAS.test(args[i])) return `«git ${args[i].slice(0, 40)}» no está en la lista de opciones de lectura (podría cambiar la configuración o ejecutar un programa)`;
        i += 1;
      }
      const sub = args[i];
      if (!SUBCOMANDOS_GIT_DE_LECTURA.has(sub ?? '')) return `«git ${sub ?? ''}» no es de solo lectura (solo status, log, diff, show y branch para listar)`;
      const resto = args.slice(i + 1);
      if (sub === 'log' || sub === 'show' || sub === 'diff') {
        const fuera = opcionGitFueraDeLista(resto);
        return fuera === null ? null : `«git ${sub}» con una opción que no está en su lista de opciones de lectura («${fuera.slice(0, 40)}»)`;
      }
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
    const { argv, internos, otras, ilegible } = desenvolver(a, prof);
    if (ilegible) return ilegible;
    const verbo = normalizarVerbo(argv[0] ?? '');
    if (verbo === 'eval') return '«eval» no se admite en un agente de solo lectura';
    if (SHELLS_C.has(verbo)) {
      if (internos.length === 0) return `«${verbo}» sin -c ejecuta un script o abre una shell`;
    } else {
      const m = motivoVerboNoEsDeLectura(verbo, argv.slice(1));
      if (m) return m;
    }
    for (const dentro of [internos, ...otras]) { if (dentro.length > 0) { const m = analizarSoloLectura(dentro, prof + 1); if (m) return m; } }
  }
  return null;
}

/**
 * Motivo por el que un agente de SOLO LECTURA no puede ejecutar este comando, o null si puede. Es una lista BLANCA: lo que no
 * está en ella bloquea (ADR-38). Un comando que supera `MAX_TEXTO` no se evalúa y bloquea.
 * @param {string} cmd
 * @param {{ dialecto?: Dialecto }} [opciones]  la orden tiene que ser de lectura en todas las formas de leerla
 * @returns {string|null}
 */
export function motivoSoloLectura(cmd, opciones = {}) {
  const texto = String(cmd ?? '');
  if (texto.length > MAX_TEXTO) return MOTIVO_DEMASIADO_LARGO;
  for (const segs of lecturasDistintas(texto, opciones.dialecto)) { const m = analizarSoloLectura(segs, 0); if (m) return m; }
  return null;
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

// @ts-check
/**
 * validar.js — Validador por perfil de lo que genera `variantes.js`
 * (spec 2026-12-03-enrutador-de-anfitriones, R004 parte de validación y R005; ADR-48, propuesta).
 *
 * Comprueba una skill, un rol, un comando o un agente ya generados contra tres cosas:
 *  1. el estándar Agent Skills (https://agentskills.io/specification): nombre igual a la carpeta, 1-64 caracteres en minúsculas,
 *     dígitos y guiones sin `--`, descripción de 1 a 1024, `compatibility` de 500 o menos, `metadata` de cadenas, `allowed-tools`
 *     como cadena sin comas;
 *  2. el perfil de la herramienta: solo los campos que admite, descripción y cuerpo bajo sus topes;
 *  3. las referencias cruzadas: marcadores sin resolver, variables de otra herramienta, carpetas de otra herramienta y órdenes o
 *     skills que no existen en esa variante.
 *
 * Decisiones (documentadas en la spec, CA-004-03): la mención de un archivo de instrucciones de otra herramienta (`CLAUDE.md`,
 * `GEMINI.md`) es un AVISO, no un error (nombra un archivo; no es una ruta que se rompa); una línea que habla del guardián queda
 * exenta de la comprobación de carpetas ajenas (el guardián protege `.claude/` con razón).
 * Funciones puras: no leen ni escriben archivos.
 */
import { PERFILES } from './perfiles.js';
import { marcadoresSinResolver } from './marcadores.js';
import { invocacionGemini, carpetaDeSkills, carpetaDeAgentes } from './variantes.js';
import { separarCabecera, validarSkill, avisosDeSkill, nombreDeSkill } from '../instalacion/skills-de-comandos.js';

/**
 * @typedef {import('./perfiles.js').Perfil} Perfil
 * @typedef {import('./variantes.js').ContextoVariante} ContextoVariante
 * @typedef {{ tipo: 'skill'|'rol'|'comando'|'agente', ruta: string, contenido: string }} ArchivoVariante
 * @typedef {{ errores: string[], avisos: string[] }} Resultado
 */

/** Raíces de carpeta que una ruta del perfil ocupa: `.claude`, `.agents`, `.github/skills`… */
function raizDe(/** @type {string|null|undefined} */ ruta) {
  if (!ruta || !ruta.startsWith('.')) return null;
  const p = ruta.split('/');
  return p[0] === '.github' ? p.slice(0, 2).join('/') : p[0];
}

/** Carpetas propias de un perfil (las suyas y las que el llamador fija). */
function carpetasPropias(/** @type {Perfil} */ perfil, /** @type {ContextoVariante} */ ctx) {
  const r = [perfil.skills.proyecto, perfil.comandos.carpeta, perfil.agentes.carpeta, perfil.hooks?.archivo, perfil.mcp?.archivo, carpetaDeSkills(perfil, ctx), carpetaDeAgentes(perfil, ctx), ctx.rutas?.skills, ctx.rutas?.agentes];
  return new Set(r.map(raizDe).filter((x) => typeof x === 'string'));
}

/** Carpetas de todas las herramientas (para saber cuáles son ajenas). */
const CARPETAS_DE_TODAS = (() => {
  /** @type {Set<string>} */ const s = new Set();
  for (const p of Object.values(PERFILES)) for (const ruta of [p.skills.proyecto, p.comandos.carpeta, p.agentes.carpeta, p.hooks?.archivo, p.mcp?.archivo]) { const r = raizDe(ruta); if (r) s.add(r); }
  return s;
})();

const escapar = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Un `.toml` de comando: claves de primer nivel con cadenas básicas o literales (de una o varias líneas). */
function leerToml(/** @type {string} */ texto) {
  /** @type {Record<string, string>} */ const salida = {};
  const t = texto.replace(/\r\n/g, '\n');
  let i = 0;
  while (i < t.length) {
    if (/[ \t\n]/.test(t[i])) { i++; continue; }
    if (t[i] === '#') { while (i < t.length && t[i] !== '\n') i++; continue; }
    const m = /^([A-Za-z0-9_-]+)[ \t]*=[ \t]*/.exec(t.slice(i));
    if (!m) throw new Error(`no entiendo «${t.slice(i, i + 30).replace(/\n/g, ' ')}»`);
    i += m[0].length;
    const clave = m[1];
    if (Object.hasOwn(salida, clave)) throw new Error(`clave repetida «${clave}»`);
    let valor;
    if (t.startsWith("'''", i)) {
      const fin = t.indexOf("'''", i + 3);
      if (fin === -1) throw new Error('cadena literal sin cerrar');
      valor = t.slice(i + 3, fin).replace(/^\n/, '');
      i = fin + 3;
    } else if (t.startsWith('"""', i) || t[i] === '"') {
      const delim = t.startsWith('"""', i) ? '"""' : '"';
      let k = i + delim.length;
      for (; k < t.length; k++) { if (t[k] === '\\') { k++; continue; } if (t.startsWith(delim, k)) break; }
      if (k >= t.length) throw new Error('cadena sin cerrar');
      let cuerpo = t.slice(i + delim.length, k);
      if (delim === '"""') cuerpo = cuerpo.replace(/^\n/, '');
      else if (cuerpo.includes('\n')) throw new Error('salto de línea en una cadena de una línea');
      valor = cuerpo.replace(/\\(u[0-9a-fA-F]{4}|[btnfr"\\])/g, (_m, c) => (c[0] === 'u' ? String.fromCharCode(parseInt(c.slice(1), 16)) : { b: '\b', t: '\t', n: '\n', f: '\f', r: '\r', '"': '"', '\\': '\\' }[/** @type {'b'} */ (c)]));
      i = k + delim.length;
    } else if (t[i] === "'") {
      const fin = t.indexOf("'", i + 1);
      if (fin === -1 || t.slice(i + 1, fin).includes('\n')) throw new Error('cadena literal mal cerrada');
      valor = t.slice(i + 1, fin);
      i = fin + 1;
    } else throw new Error(`valor no soportado en «${clave}»`);
    salida[clave] = valor;
    while (i < t.length && t[i] !== '\n') { if (!/[ \t]/.test(t[i])) throw new Error('texto tras el valor'); i++; }
  }
  return salida;
}

/**
 * Comprobaciones de texto comunes a todo tipo de archivo (marcadores, variables, carpetas ajenas, referencias).
 * @param {string} texto
 * @param {Perfil} perfil
 * @param {ContextoVariante} ctx
 * @param {ArchivoVariante['tipo']} tipo
 * @param {Resultado} r
 */
function revisarTexto(texto, perfil, ctx, tipo, r) {
  const permitir = (tipo === 'comando' ? [perfil.comandos.argumentos] : [perfil.sustituciones.argumentosEnSkill]).filter((x) => typeof x === 'string');
  for (const m of marcadoresSinResolver(texto, { permitir })) r.errores.push(`marcador sin resolver: ${m}`);
  if (/CLAUDE_PLUGIN_ROOT/.test(texto) && perfil.sustituciones.rutaPaquete !== '${CLAUDE_PLUGIN_ROOT}') r.errores.push('variable de otra herramienta: CLAUDE_PLUGIN_ROOT');

  // Carpetas de otra herramienta (una línea que habla del guardián queda exenta)
  const propias = carpetasPropias(perfil, ctx);
  const ajenas = [...CARPETAS_DE_TODAS].filter((c) => !propias.has(c));
  if (ajenas.length) {
    const re = new RegExp(`(?<![\\w.-])(${ajenas.map(escapar).join('|')})/`, 'g');
    /** @type {Set<string>} */ const vistas = new Set();
    for (const linea of texto.split('\n')) {
      if (/guardi[aá]n/i.test(linea)) continue;
      for (const m of linea.matchAll(re)) vistas.add(`${m[1]}/`);
    }
    for (const v of vistas) r.errores.push(`carpeta de otra herramienta: ${v}`);
  }

  // Archivos de instrucciones de otra herramienta: aviso
  for (const archivo of ['CLAUDE.md', 'GEMINI.md']) {
    if (archivo !== perfil.instrucciones.archivo && texto.includes(archivo)) r.avisos.push(`menciona ${archivo}, el archivo de instrucciones de otra herramienta`);
  }

  // Referencias cruzadas
  const comandos = ctx.comandos ?? [];
  const skills = ctx.skills ? new Set(ctx.skills) : null;
  const nombresDeComandos = new Map(comandos.map((c) => [nombreDeSkill(c), c]));
  const claudeNativo = perfil.sustituciones.textoNativo;
  const enToml = perfil.comandos.formato === 'toml' && tipo === 'comando';
  /** @type {Set<string>} */ const dichas = new Set();
  const conocidas = new Set(ctx.referenciasConocidas ?? []);
  // Una referencia rota ya conocida (en una lista con trinquete) es un aviso: el error es que aparezca una nueva
  const decir = (/** @type {string} */ m, /** @type {string} */ nombre = '') => { if (dichas.has(m)) return; dichas.add(m); if (conocidas.has(nombre)) r.avisos.push(`referencia rota conocida: ${m}`); else r.errores.push(m); };

  const barra = /(?<![\w./-])\/(sdd(?:[.-][\p{L}\p{N}-]+)*|forge|compact|rol-[a-z0-9-]+)(?![\p{L}\p{N}/_-]|\.\p{L})/gu;
  for (const m of texto.matchAll(barra)) {
    const c = m[1];
    if (c.includes('.')) {
      if (claudeNativo) { if (comandos.length && !comandos.includes(c)) decir(`comando inexistente: /${c}`, c); }
      else if (comandos.includes(c)) decir(`orden de Claude Code sin reescribir: /${c}`);
    } else if (claudeNativo) {
      if (comandos.length && (c === 'sdd' || c === 'forge' || c === 'compact') && !comandos.includes(c)) decir(`comando inexistente: /${c}`);
    } else if (enToml) {
      // `/forge`, `/sdd` y `/compact` son comandos de Gemini tal cual; `/sdd-x` no existe como comando
    } else if (perfil.prefijo === '/') {
      if (skills && !skills.has(c)) decir(`skill inexistente: ${c}`);
    } else if (nombresDeComandos.has(c) || c === 'forge' || c === 'compact' || c === 'sdd') {
      if (comandos.includes(c) || nombresDeComandos.has(c)) decir(`orden de Claude Code sin reescribir: /${c}`);
    }
  }
  const NOMBRE = '(sdd(?:-[a-z0-9]+)*|forge|compact|rol-[a-z0-9-]+)';
  if (skills) {
    for (const m of texto.matchAll(new RegExp('la skill `' + NOMBRE + '`', 'g'))) if (!skills.has(m[1])) decir(`skill inexistente: ${m[1]}`);
    if (perfil.prefijo === '$' || perfil.prefijo === '@') {
      const pre = escapar(perfil.prefijo);
      for (const m of texto.matchAll(new RegExp(`(?<![\\w$@])${pre}${NOMBRE}(?![\\w-])`, 'g'))) if (!skills.has(m[1])) decir(`skill inexistente: ${m[1]}`);
    }
  }
  if (enToml) {
    const validos = new Set(comandos.map(invocacionGemini));
    for (const m of texto.matchAll(/(?<![\w./-])\/sdd:([a-z0-9_-]+)/g)) if (comandos.length && !validos.has(`sdd:${m[1]}`)) decir(`comando inexistente: /sdd:${m[1]}`);
  }
}

/**
 * Valida una variante generada contra el estándar y contra el perfil.
 * @param {ArchivoVariante} archivo
 * @param {Perfil} perfil
 * @param {ContextoVariante} [ctx]
 * @returns {Resultado}
 */
export function validarVariante(archivo, perfil, ctx = {}) {
  /** @type {Resultado} */ const r = { errores: [], avisos: [] };
  const { tipo, ruta, contenido } = archivo;

  if (tipo === 'skill' || tipo === 'rol') {
    const m = /(?:^|\/)([^/]+)\/SKILL\.md$/.exec(ruta);
    if (!m) r.errores.push(`la ruta ${ruta} no es <carpeta>/SKILL.md`);
    const carpeta = m ? m[1] : '';
    // El estándar (modo estricto: solo campos del estándar y los propios que el perfil declara, compatibility ≤ 500, metadata de cadenas, allowed-tools sin comas)
    r.errores.push(...validarSkill(carpeta, contenido, { estricto: true, camposPropios: perfil.skills.campos }));
    const { campos, bloques, cuerpo } = separarCabecera(contenido);
    // El perfil: solo los campos que admite
    const admitidos = new Set(perfil.skills.campos);
    for (const k of [...campos.keys(), ...bloques.keys()]) if (!admitidos.has(k)) r.errores.push(`campo que el perfil ${perfil.clave} no admite: "${k}"`);
    let desc = campos.get('description') ?? '';
    try { desc = JSON.parse(desc); } catch { desc = desc.replace(/^(["'])([\s\S]*)\1$/, '$2'); }
    if (perfil.skills.descripcionMax !== null && String(desc).length > perfil.skills.descripcionMax) r.errores.push(`descripción de ${String(desc).length} caracteres sobre el tope del perfil (${perfil.skills.descripcionMax})`);
    const bytes = Buffer.byteLength(cuerpo, 'utf8');
    if (perfil.skills.cuerpoMaxBytes !== null && bytes > perfil.skills.cuerpoMaxBytes) r.errores.push(`cuerpo de ${bytes} bytes sobre el tope del perfil (${perfil.skills.cuerpoMaxBytes} bytes)`);
    if (/\{\{[^{}\n]*\}\}/.test(String(desc))) r.errores.push('marcador sin resolver en la descripción');
    r.avisos.push(...avisosDeSkill(contenido));
    revisarTexto(contenido, perfil, ctx, tipo, r);
    return r;
  }

  if (tipo === 'comando') {
    if (perfil.comandos.formato === 'toml') {
      /** @type {Record<string, string>} */ let t;
      try { t = leerToml(contenido); } catch (e) { r.errores.push(`el archivo no es TOML legible: ${/** @type {Error} */ (e).message}`); return r; }
      for (const k of Object.keys(t)) if (k !== 'prompt' && k !== 'description') r.errores.push(`clave ajena en el comando de ${perfil.nombre}: "${k}"`);
      if (!t.prompt || !t.prompt.trim()) r.errores.push('falta prompt');
      if (!/\.toml$/.test(ruta)) r.errores.push(`la ruta ${ruta} no termina en .toml`);
      if (/!\{|@\{/.test(t.prompt ?? '')) r.errores.push('sintaxis de Gemini sin escapar en el prompt (!{ o @{): Gemini la ejecutaría');
      if ((t.prompt ?? '').includes('{{args}}') === false && /\{\{args\}\}/.test(t.description ?? '')) r.errores.push('{{args}} en la descripción');
      revisarTexto(`${t.description ?? ''}\n${t.prompt ?? ''}`, perfil, ctx, tipo, r);
      return r;
    }
    const { campos } = separarCabecera(contenido);
    if (!(campos.get('description') ?? '').trim()) r.errores.push('el comando no tiene description');
    revisarTexto(contenido, perfil, ctx, tipo, r);
    return r;
  }

  revisarTexto(contenido, perfil, ctx, tipo, r);
  return r;
}

const NOMBRE_DE_VARIABLE = /^[A-Z][A-Z0-9_]*$/;
const VERSION_X_Y_Z = /^\d+\.\d+\.\d+$/;

/** Una ruta que cabe dentro de una carpeta: relativa con `/` (o con `~/` si `conCasa`), sin salir de ella. @param {unknown} ruta @param {boolean} [conCasa] */
function rutaInterna(ruta, conCasa = false) {
  if (typeof ruta !== 'string' || ruta === '' || ruta.includes('\\') || /^[A-Za-z]:/.test(ruta)) return false;
  const sinCasa = conCasa && ruta.startsWith('~/') ? ruta.slice(2) : ruta;
  return sinCasa !== '' && !sinCasa.startsWith('/') && !sinCasa.split('/').includes('..');
}

/** Compara dos versiones `x.y.z`: negativo si `a` es anterior a `b`. @param {string} a @param {string} b */
function compararVersiones(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if (pa[i] !== pb[i]) return pa[i] - pb[i];
  return 0;
}

/**
 * Valida los datos opcionales del perfil que sustituyen a lo que antes se escribía a mano para una herramienta
 * (spec 2026-12-06-herramienta-solo-como-dato): `hooks.plantillaPaquete`, `hooks.versionMinima`, `senalesDeEntorno`,
 * `senalesEnHooks`, `identidadAgente` y `mcp.rutasAntiguas`. Ausente o null es válido en todos (la herramienta no lo tiene). Función pura.
 * @param {Perfil} perfil
 * @returns {Resultado}
 */
export function validarPerfil(perfil) {
  /** @type {Resultado} */ const r = { errores: [], avisos: [] };
  const p = /** @type {any} */ (perfil);
  const clave = String(p?.clave ?? '?');
  const mal = (/** @type {string} */ campo, /** @type {string} */ motivo) => r.errores.push(`${clave}: ${campo} ${motivo}`);

  // hooks.plantillaPaquete: la plantilla del paquete que se copia; solo tiene sentido con registro por plantilla
  const plantilla = p.hooks?.plantillaPaquete;
  if (plantilla != null) {
    if (!rutaInterna(plantilla)) mal('hooks.plantillaPaquete', 'debe ser una ruta relativa con «/» que no salga del paquete');
    if (p.registro !== 'plantilla') mal('hooks.plantillaPaquete', `sobra: el registro de este perfil es «${p.registro}», no «plantilla»`);
  } else if (p.registro === 'plantilla') {
    mal('registro', "es «plantilla» y falta hooks.plantillaPaquete: no se sabe de dónde copiar la plantilla");
  }

  // hooks.versionMinima
  const v = p.hooks?.versionMinima;
  if (v != null) {
    if (typeof v !== 'object' || Array.isArray(v)) mal('hooks.versionMinima', 'debe ser un objeto { comando, conArgs, anteFallos }');
    else {
      if (!Array.isArray(v.comando) || v.comando.length === 0 || v.comando.some((/** @type {unknown} */ x) => typeof x !== 'string' || x === '')) mal('hooks.versionMinima.comando', 'debe ser una lista no vacía de cadenas');
      else if (v.comando[0] !== p.ejecutable) mal('hooks.versionMinima.comando', `empieza por «${v.comando[0]}» y el ejecutable del perfil es «${p.ejecutable}»`);
      for (const k of ['conArgs', 'anteFallos']) if (typeof v[k] !== 'string' || !VERSION_X_Y_Z.test(v[k])) mal(`hooks.versionMinima.${k}`, 'debe ser una versión x.y.z');
      if (VERSION_X_Y_Z.test(String(v.conArgs)) && VERSION_X_Y_Z.test(String(v.anteFallos)) && compararVersiones(v.conArgs, v.anteFallos) > 0) mal('hooks.versionMinima', 'conArgs no puede ser posterior a anteFallos');
    }
  }

  // senalesDeEntorno, senalesEnHooks e identidadAgente
  /** @type {string[]} */ const conocidas = [];
  for (const campo of ['senalesDeEntorno', 'senalesEnHooks']) {
    const lista = p[campo];
    if (lista == null) continue;
    if (!Array.isArray(lista) || lista.some((/** @type {unknown} */ x) => typeof x !== 'string' || !NOMBRE_DE_VARIABLE.test(x))) mal(campo, 'debe ser una lista de nombres de variable de entorno en mayúsculas');
    else conocidas.push(...lista);
  }
  for (const x of (Array.isArray(p.senalesDeEntorno) ? p.senalesDeEntorno : [])) if (Array.isArray(p.senalesEnHooks) && p.senalesEnHooks.includes(x)) mal('senalesEnHooks', `repite ${x}, que ya es una señal al arrancar`);
  const identidad = p.identidadAgente;
  if (identidad != null) {
    if (typeof identidad !== 'string' || !NOMBRE_DE_VARIABLE.test(identidad)) mal('identidadAgente', 'debe ser el nombre de una variable de entorno en mayúsculas');
    else if (!conocidas.includes(identidad)) mal('identidadAgente', 'tiene que estar también en senalesDeEntorno o en senalesEnHooks');
  }

  // mcp.rutasAntiguas
  const antiguas = p.mcp?.rutasAntiguas;
  if (antiguas != null) {
    if (!Array.isArray(antiguas) || antiguas.some((/** @type {unknown} */ x) => !rutaInterna(x, true))) mal('mcp.rutasAntiguas', 'debe ser una lista de rutas relativas (o con «~/») que no salgan de su carpeta');
    else if (antiguas.includes(p.mcp.archivo)) mal('mcp.rutasAntiguas', 'no puede repetir el archivo actual');
  }
  return r;
}

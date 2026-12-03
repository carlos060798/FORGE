// @ts-check
/**
 * variantes.js — Generador de variantes por anfitrión: de una skill, un comando o un agente de la fuente neutral al archivo que
 * cada herramienta lee (spec 2026-12-03-enrutador-de-anfitriones, R003; ADR-48, propuesta).
 *
 * Todo sale de la tabla de perfiles (`perfiles.js`): qué campos de cabecera conserva la herramienta, qué topes tiene, cómo
 * nombra sus comandos, qué formato usan, qué variable expone. Ningún paso pregunta «¿es Claude?»; pregunta por una capacidad
 * del perfil (`sustituciones.textoNativo`, `comandos.formato`, `skills.campos`…). Subsume lo que hacían `adaptarSkill`,
 * `agenteARol`, `construcciones-claude.js` y `skills-de-comandos.js`, que siguen funcionando y delegan aquí.
 *
 * Funciones puras: no leen ni escriben archivos; devuelven `{ ruta, contenido }` (ruta relativa al proyecto, con `/`) y el
 * llamador decide dónde y cómo escribe. Un tope del perfil que se supera es un ERROR (`errores`), no un recorte: el generador
 * no mueve ni corta texto por su cuenta (spec, CA-003-09).
 */
import { resolverMarcadores } from './marcadores.js';
import { separarCabecera, comandoASkill, nombreDeSkill } from '../instalacion/skills-de-comandos.js';
import { aplicarConstrucciones, apartadosDe } from '../instalacion/construcciones-claude.js';
import { herramientasNeutralesDe, nivelDe } from '../instalacion/vocabulario-herramientas.js';
import { agenteAClaude } from '../instalacion/generar-anfitrion.js';
import { agenteANativo } from '../instalacion/agentes-nativos.js';
import { PERFILES } from './perfiles.js';

/**
 * @typedef {import('./perfiles.js').Perfil} Perfil
 * @typedef {Object} ContextoVariante
 * @property {readonly string[]} [comandos]  Nombres de los comandos de la fuente (sin `.md`): las órdenes `/sdd.x` del texto se reescriben a la forma de cada herramienta.
 * @property {readonly string[]} [skills]    Nombres de todas las skills de la variante (para validar referencias cruzadas).
 * @property {'plugin'|'proyecto'} [modo]    `plugin` (por defecto) o `proyecto`: dónde está instalado el paquete (ver `marcadores.js`).
 * @property {string|null} [raizPaquete]     Ruta del paquete ya resuelta por el instalador.
 * @property {string|null} [carpetaSkills]   Carpeta de skills elegida (perfil `generica`: `--carpeta-skills`).
 * @property {readonly string[]} [referenciasConocidas]  Nombres de comandos citados en la fuente que no existen (lista con trinquete; el validador los avisa en vez de fallar).
 * @property {boolean} [conHooks]  Si quedó registrado el guardián de esta herramienta. Sin dato, la nota de anfitrión lo dice como condición.
 * @property {string|null} [carpetaDeAgentesNativos]  Dónde quedan los agentes nativos si no es la carpeta del proyecto (instalación global); null: no se instalan.
 * @property {{ skills?: string|null, agentes?: string|null }} [rutas]  Carpetas que sustituyen a `.claude/skills/` y `.claude/agents/` del texto; vacío `{}`: no se reescriben (uso heredado).
 *
 * @typedef {Object} Variante
 * @property {'skill'|'rol'|'comando'|'agente'} tipo
 * @property {string} ruta        Relativa al proyecto, con `/`.
 * @property {string} contenido
 * @property {string[]} avisos
 * @property {string[]} errores   Topes del perfil superados (descripción, cuerpo) y cabeceras ilegibles.
 * @property {string} origen      Nombre del archivo fuente (`skills/x`, `commands/x`, `agents/x`).
 * @property {string} [omitido]   Motivo por el que el perfil no genera este agente (contenido vacío).
 */

const ZWSP = '​';

/** Carpeta de skills del perfil. */
export function carpetaDeSkills(/** @type {Perfil} */ perfil, /** @type {ContextoVariante} */ ctx = {}) {
  return ctx.carpetaSkills ?? perfil.skills.proyecto ?? '.agents/skills';
}
/** Carpeta de agentes del perfil (sin formato propio: la de skills, como hacía el instalador). */
export function carpetaDeAgentes(/** @type {Perfil} */ perfil, /** @type {ContextoVariante} */ ctx = {}) {
  return perfil.agentes.carpeta ?? carpetaDeSkills(perfil, ctx);
}

/**
 * Opciones del adaptador de texto para un perfil.
 * @param {Perfil} perfil
 * @param {ContextoVariante} ctx
 * @param {'comando'|'skill'|'agente'} tipo
 * @param {readonly string[]} [comandos]
 */
function opcionesDe(perfil, ctx, tipo, comandos = ctx.comandos ?? []) {
  return {
    prefijo: perfil.prefijo, comandos,
    rutas: ctx.rutas ?? { skills: carpetaDeSkills(perfil, ctx), agentes: carpetaDeAgentes(perfil, ctx) },
    perfil, tipo, modo: ctx.modo, raizPaquete: ctx.raizPaquete,
  };
}

/** Resuelve marcadores y, si la herramienta no es aquella para la que se escribió el texto, reescribe sus construcciones. */
function adaptarTexto(/** @type {string} */ texto, /** @type {Perfil} */ perfil, /** @type {ContextoVariante} */ ctx, /** @type {'comando'|'skill'|'agente'} */ tipo, /** @type {readonly string[]} */ comandos = ctx.comandos ?? []) {
  const op = opcionesDe(perfil, ctx, tipo, comandos);
  return perfil.sustituciones.textoNativo ? resolverMarcadores(apartadosDe(texto, perfil.clave), perfil, op) : aplicarConstrucciones(texto, op);
}

// ─── Nota de anfitrión ──────────────────────────────────────────────────────────

// La metodología es neutral: la nota no la presenta como escrita para ninguna herramienta y solo afirma lo que sale del perfil y de
// lo que la instalación registró (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-003).

/** ¿El perfil describe una carpeta de skills (compartida o elegida) y no una herramienta concreta? */
const esCarpeta = (/** @type {Perfil} */ p) => p.clave === 'agents' || p.clave === 'generica';

/** Cómo se hace en esta herramienta lo que la metodología pide delegar a otro agente. */
function vinetaDeDelegacion(/** @type {Perfil} */ p, /** @type {string|null} */ carpeta) {
  const inicio = '> - `delegar_a_rol("agente", prompt)` (o «invocar al agente X»): es pseudocódigo.';
  const rol = 'carga la skill `rol-X` y haz ese trabajo en esta misma conversación, devolviendo solo el informe';
  if (carpeta && p.agentes.formato) return `${inicio} Si tu herramienta delega en subagentes y ese agente está en \`${carpeta}/\`, delégaselo y recoge solo su informe; si no, ${rol} (lo que el texto pida en paralelo se hace en secuencia).`;
  if (esCarpeta(p)) return `${inicio} Si tu herramienta tiene ese agente como subagente, delégaselo; si no, ${rol} (lo que el texto pida en paralelo se hace en secuencia).`;
  return `${inicio} ${rol.charAt(0).toUpperCase()}${rol.slice(1)}. Lo que el texto pida en paralelo se hace en secuencia.`;
}

const SIN_GUARDIAN = 'respeta tú las reglas de `AGENTS.md` y anota tus decisiones en `.sdd/memoria/`';

/** Qué guardián y qué hooks posteriores hay: lo que admite el perfil y, si se sabe, lo que la instalación registró. */
function vinetaDeHooks(/** @type {Perfil} */ p, /** @type {boolean|undefined} */ conHooks) {
  if (esCarpeta(p)) return `> - Qué guardián y qué hooks quedan registrados depende de la herramienta que lea esta carpeta y de cómo se instaló (míralo en \`AGENTS.md\` o con \`fragua doctor\`). Sin guardián, ${SIN_GUARDIAN}.`;
  if (!p.hooks) return `> - Fragua no tiene adaptador de hook para ${p.nombre}: ni guardián ni hooks posteriores. Por eso, ${SIN_GUARDIAN}.`;
  const posteriores = p.hooks.posteriores.length
    ? `el guardián y, después de cada herramienta, los hooks de ${p.hooks.posteriores.join(', ')}`
    : 'el guardián (sin hooks posteriores: anota tus decisiones en `.sdd/memoria/`)';
  if (conHooks === true) return `> - En esta instalación, \`${p.hooks.archivo}\` registra ${posteriores}.${p.hooks.fallaAbierto ? ' El guardián falla abierto: es una red de seguridad, no un límite.' : ''} Que ${p.nombre} los ejecute depende de ella (\`fragua doctor\` dice qué está pendiente).`;
  const orden = `\`fragua init --integracion ${p.clave} --con-hooks\``;
  if (conHooks === false) return `> - El guardián y los hooks posteriores no están registrados en esta instalación (${orden} registra en \`${p.hooks.archivo}\` ${posteriores}). Hasta entonces, ${SIN_GUARDIAN}.`;
  return `> - Si la instalación registró los hooks (${orden}), \`${p.hooks.archivo}\` lleva ${posteriores}; si no, ${SIN_GUARDIAN}.`;
}

/** @typedef {{ conHooks?: boolean, carpetaDeAgentesNativos?: string|null }} OpcionesDeNota  lo que la instalación sabe */

/** Las líneas de la nota que no dependen de cómo se nombran las órdenes. */
const vinetas = (/** @type {Perfil} */ p, /** @type {OpcionesDeNota} */ { conHooks, carpetaDeAgentesNativos }) => [
  vinetaDeDelegacion(p, carpetaDeAgentesNativos === undefined ? p.agentes.carpeta : carpetaDeAgentesNativos),
  '> - `mostrar_lista_de_tareas`: muestra el avance como una lista de tareas en tu respuesta.',
  '> - El esfuerzo de razonamiento se ajusta con el mecanismo de tu herramienta, si lo tiene (la skill `effort-router` solo recomienda); si no, ignora esas líneas.',
  '> - Los scripts de consulta no se llaman por ruta: usa la CLI `fragua` (`fragua indice indexar|consultar`, `fragua memoria consultar`).',
  vinetaDeHooks(p, conHooks),
  '',
];

const encabezado = (/** @type {Perfil} */ p) => `> **Nota de anfitrión${p.clave === 'generica' ? '' : ` (${p.nombre})`}.** Fragua escribe su metodología una sola vez y la adapta a cada herramienta; aquí se aplica así:`;

/**
 * Nota que se antepone al cuerpo de un texto adaptado a una herramienta.
 * @param {Perfil|string} de  el perfil; o solo el prefijo de invocación (uso heredado: sin herramienta concreta)
 * @param {OpcionesDeNota} [opc]
 */
export function notaDeAnfitrion(de, opc = {}) {
  const perfil = typeof de === 'string' ? { ...PERFILES.generica, prefijo: de } : de;
  const como = perfil.prefijo ? `con \`${perfil.prefijo}<nombre>\`` : 'pidiendo «usa la skill <nombre>»';
  const ordenes = perfil.comandos.formato === 'toml'
    ? '> - Los comandos de Fragua son comandos con el punto como espacio de nombres (`sdd.planificar` es el comando `sdd:planificar`, con la barra delante) y además skills, con el punto cambiado por guion (`sdd-planificar`).'
    : `> - Los comandos de Fragua (\`sdd.<nombre>\`) son aquí skills: se invocan ${como}, con el punto cambiado por guion (\`sdd.planificar\` → \`sdd-planificar\`).`;
  return [encabezado(perfil), ordenes, ...vinetas(perfil, opc)].join('\n');
}

/**
 * Nota de un comando de Gemini CLI: las órdenes son comandos con espacio de nombres, no skills.
 * @param {Perfil} [perfil]
 * @param {OpcionesDeNota} [opc]
 */
export function notaDeComandoGemini(perfil = PERFILES.gemini, opc = {}) {
  return [
    encabezado(perfil),
    `> - Los comandos de Fragua son comandos de ${perfil.nombre} con el punto como espacio de nombres: \`sdd.<nombre>\` es \`/sdd:<nombre>\`; \`/forge\` y \`/sdd\` no cambian.`,
    ...vinetas(perfil, opc),
  ].join('\n');
}

// ─── Cabecera ───────────────────────────────────────────────────────────────────

/**
 * Parte la cabecera YAML en campos de primer nivel (cada uno con sus líneas de continuación) y el cuerpo.
 * @param {string} texto
 * @returns {{ grupos: { clave: string, lineas: string[] }[], cuerpo: string } | null}
 */
function partirCabecera(texto) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(texto);
  if (!m) return null;
  /** @type {{ clave: string, lineas: string[] }[]} */ const grupos = [];
  for (const linea of m[1].split('\n')) {
    const k = /^([A-Za-z][\w-]*):/.exec(linea);
    if (k) grupos.push({ clave: k[1], lineas: [linea] });
    else if (grupos.length) grupos[grupos.length - 1].lineas.push(linea);
  }
  return { grupos, cuerpo: texto.slice(m[0].length) };
}

const sinComillas = (/** @type {string} */ v) => v.replace(/^(["'])([\s\S]*)\1$/, '$2');
/** Valor escalar de la primera línea de un campo, ya sin comillas (JSON o YAML simple). */
function valorDe(/** @type {{ lineas: string[] }} */ g) {
  const v = g.lineas[0].replace(/^[^:]+:\s*/, '').trim();
  try { const j = JSON.parse(v); if (typeof j === 'string') return j; } catch { /* no era JSON */ }
  return sinComillas(v);
}
const yamlCadena = (/** @type {string} */ s) => JSON.stringify(s);

/** `allowed-tools` siempre como cadena separada por espacios (estándar Agent Skills). */
function normalizarPermisos(/** @type {{ clave: string, lineas: string[] }} */ g) {
  const crudo = [g.lineas[0].replace(/^[^:]+:/, ''), ...g.lineas.slice(1)].join(' ');
  const herramientas = crudo.replace(/[[\]"']/g, '').split(/[,\s]+/).filter((x) => x && x !== '-');
  return { clave: g.clave, lineas: [`allowed-tools: ${herramientas.join(' ')}`] };
}

/** Líneas del cuerpo que conservan lo que el perfil no admite en la cabecera (CA-003-06). */
function lineasDeCamposQuitados(/** @type {{ clave: string, lineas: string[] }[]} */ quitados, /** @type {(t: string) => string} */ adaptar) {
  /** @type {string[]} */ const salida = [];
  for (const g of quitados) {
    if (g.clave === 'compatibility') salida.push(`> Compatibilidad: ${valorDe(g)}`);
    else if (g.clave === 'license') salida.push(`> Licencia: ${adaptar(valorDe(g))}`);
    else if (g.clave === 'metadata') {
      const pares = g.lineas.slice(1).map((l) => /^\s+([^\s:]+):\s*(.*)$/.exec(l)).filter(Boolean)
        .map((m) => `${/** @type {RegExpExecArray} */ (m)[1]}=${sinComillas(/** @type {RegExpExecArray} */ (m)[2].trim())}`);
      if (pares.length) salida.push(`> Metadatos de la fuente (esta herramienta no los admite en la cabecera): ${adaptar(pares.join('; '))}`);
    }
  }
  return salida;
}

// ─── Skills ─────────────────────────────────────────────────────────────────────

/**
 * Variante de un `SKILL.md` (fuente, generado de un comando o rol) para un perfil.
 * @param {string} skillMd
 * @param {Perfil} perfil
 * @param {ContextoVariante} [ctx]
 * @param {{ tipo?: 'skill'|'rol', origen?: string }} [aparte]
 * @returns {Variante}
 */
export function variantePorSkill(skillMd, perfil, ctx = {}, { tipo = 'skill', origen = '' } = {}) {
  const t = skillMd.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  /** @type {string[]} */ const avisos = [], errores = [];
  const nota = perfil.sustituciones.textoNativo || tipo === 'rol' ? '' : notaDeAnfitrion(perfil, ctx);
  const partes = partirCabecera(t);
  if (!partes) {
    errores.push('la skill no tiene cabecera');
    return { tipo, ruta: `${carpetaDeSkills(perfil, ctx)}/sin-nombre/SKILL.md`, contenido: (nota ? nota + '\n' : '') + adaptarTexto(t, perfil, ctx, 'skill'), avisos, errores, origen };
  }
  const campos = new Set(perfil.skills.campos);
  const conservados = partes.grupos.filter((g) => campos.has(g.clave)).map((g) => (g.clave === 'allowed-tools' ? normalizarPermisos(g) : g));
  const quitados = partes.grupos.filter((g) => !campos.has(g.clave));
  const nombreGrupo = partes.grupos.find((g) => g.clave === 'name');
  const nombre = nombreGrupo ? valorDe(nombreGrupo) : 'sin-nombre';
  // `compatibility` dice para qué herramienta se diseñó la skill: se conserva tal cual, sin adaptar («Diseñada para Claude Code» sigue siendo cierto)
  const cabecera = conservados.flatMap((g) => g.lineas.map((l) => (g.clave === 'compatibility' ? l : adaptarTexto(l, perfil, ctx, 'skill')))).join('\n');
  const extras = lineasDeCamposQuitados(quitados.filter((g) => ['compatibility', 'metadata', 'license'].includes(g.clave)), (x) => adaptarTexto(x, perfil, ctx, 'skill'));
  const cuerpo = adaptarTexto(partes.cuerpo.replace(/^\n+/, ''), perfil, ctx, 'skill');
  const delCuerpo = (nota ? nota + '\n' : '') + (extras.length ? extras.join('\n') + '\n\n' : '') + cuerpo;
  const contenido = `---\n${cabecera}\n---\n\n${delCuerpo}`;

  const desc = (() => { const g = partes.grupos.find((x) => x.clave === 'description'); return g ? valorDe(g) : ''; })();
  const max = perfil.skills.descripcionMax;
  if (max !== null && desc.length > max) errores.push(`descripción de ${desc.length} caracteres: ${perfil.nombre} carga como mucho ${max} en el listado`);
  const tope = perfil.skills.cuerpoMaxBytes;
  const bytes = Buffer.byteLength(delCuerpo, 'utf8');
  if (tope !== null && bytes > tope) errores.push(`cuerpo de ${bytes} bytes: ${perfil.nombre} precarga como mucho ${tope} bytes (mueve el exceso a references/ en la fuente)`);
  return { tipo, ruta: `${carpetaDeSkills(perfil, ctx)}/${nombre}/SKILL.md`, contenido, avisos, errores, origen };
}

/**
 * Skill generada de un comando (la vía común donde la herramienta no tiene comandos propios).
 * @param {string} comando nombre sin `.md`
 * @param {string} texto
 * @param {Perfil} perfil
 * @param {ContextoVariante} [ctx]
 * @returns {Variante}
 */
export function varianteDeSkillDeComando(comando, texto, perfil, ctx = {}) {
  const r = comandoASkill(comando, texto);
  const v = variantePorSkill(r.skillMd, perfil, ctx, { origen: `commands/${comando}` });
  v.errores.unshift(...r.errores);
  return v;
}

// ─── Roles y agentes ────────────────────────────────────────────────────────────

/**
 * `SKILL.md` neutral (sin adaptar) del rol `rol-<agente>` a partir de un agente de `agents/`.
 * @param {string} archivo nombre sin `.md`
 * @param {string} texto
 * @returns {{ nombre: string, skillMd: string, errores: string[] }}
 */
export function rolNeutral(archivo, texto) {
  const errores = [];
  const { campos, cuerpo } = separarCabecera(texto);
  const nombre = `rol-${nombreDeSkill(archivo)}`.slice(0, 64).replace(/-+$/, '');
  let descripcion = sinComillas(String(campos.get('description') ?? '')).replace(/\s+/g, ' ').trim();
  if (!descripcion) errores.push(`el agente ${archivo} no tiene description`);
  if (descripcion.length > 1024) descripcion = descripcion.slice(0, 1023).trimEnd() + '…';
  descripcion = `Rol «${archivo}» de Fragua. ${descripcion}`.slice(0, 1024);
  // Fuente neutral: `herramientas:` y `nivel:` (la cabecera antigua `tools:`/`model:` se sigue leyendo)
  const herramientas = herramientasNeutralesDe(campos).neutrales;
  const metadata = {
    'forge-agente': archivo,
    'forge-nivel': nivelDe(campos),
    ...(herramientas.length ? { 'forge-herramientas': herramientas.join(' ') } : {}),
  };
  const lineas = ['---', `name: ${nombre}`, `description: ${yamlCadena(descripcion)}`, 'metadata:',
    ...Object.entries(metadata).map(([k, v]) => `  ${k}: ${yamlCadena(v)}`), '---', ''];
  const meta = [campos.get('goal') && `**Objetivo:** ${sinComillas(campos.get('goal') ?? '')}`, campos.get('backstory') && `**Criterio:** ${sinComillas(campos.get('backstory') ?? '')}`].filter(Boolean);
  const aviso = '> Este es un **rol**: carga estas instrucciones y trabaja como este agente en la conversación actual. Respeta las herramientas y los límites que indica (los agentes de solo lectura no escriben).';
  return { nombre, skillMd: lineas.join('\n') + aviso + '\n\n' + (meta.length ? meta.join('\n\n') + '\n\n' : '') + cuerpo.replace(/^\n+/, ''), errores };
}

/**
 * El rol `rol-<agente>` como skill, para cualquier perfil (los agentes de la fuente son skills de rol donde no hay formato propio).
 * @param {string} archivo
 * @param {string} texto
 * @param {Perfil} perfil
 * @param {ContextoVariante} [ctx]
 * @returns {Variante}
 */
export function varianteDeRol(archivo, texto, perfil, ctx = {}) {
  const r = rolNeutral(archivo, texto);
  const v = variantePorSkill(r.skillMd, perfil, ctx, { tipo: 'rol', origen: `agents/${archivo}` });
  v.errores.unshift(...r.errores);
  return v;
}

/**
 * El agente en el formato propio de la herramienta (`perfil.agentes.formato`), o `null` si el perfil no tiene uno confirmado.
 * @param {string} archivo
 * @param {string} texto
 * @param {Perfil} perfil
 * @param {ContextoVariante} [ctx]
 * @returns {Variante|null}
 */
export function varianteDeAgente(archivo, texto, perfil, ctx = {}) {
  const formato = perfil.agentes.formato;
  if (!formato) return null;
  const origen = `agents/${archivo}`;
  if (formato === 'claude') {
    const r = agenteAClaude(archivo, texto, { modo: ctx.modo });
    const nombre = r.ruta.slice(r.ruta.lastIndexOf('/') + 1);
    return { tipo: 'agente', ruta: `${carpetaDeAgentes(perfil, ctx)}/${nombre}`, contenido: r.contenido, avisos: r.avisos, errores: [], origen };
  }
  const r = agenteANativo(formato, archivo, texto, opcionesDe(perfil, ctx, 'agente'));
  if (!r) return null;
  if ('omitido' in r) return { tipo: 'agente', ruta: '', contenido: '', avisos: [], errores: [], origen, omitido: r.omitido };
  return { tipo: 'agente', ruta: r.ruta, contenido: r.contenido, avisos: [], errores: [], origen };
}

// ─── Comandos ───────────────────────────────────────────────────────────────────

/**
 * Ruta (sin extensión) del comando de Gemini CLI: el primer punto del nombre es el espacio de nombres (subcarpeta; `git/commit.toml`
 * es `/git:commit`, según la documentación) y los caracteres que Gemini sustituiría por `_` (tildes) se pliegan a ASCII.
 * @param {string} nombre p. ej. `sdd.diseñar`
 * @returns {string} p. ej. `sdd/disenar`
 */
export function rutaDeComandoGemini(nombre) {
  const plano = nombre.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9_.-]+/g, '-');
  const i = plano.indexOf('.');
  return i === -1 ? plano : `${plano.slice(0, i)}/${plano.slice(i + 1).replace(/\./g, '-')}`;
}

/** Nombre con el que se invoca el comando en Gemini CLI: `sdd.planificar` → `sdd:planificar`. */
export const invocacionGemini = (/** @type {string} */ nombre) => rutaDeComandoGemini(nombre).replace('/', ':');

/** `/sdd.x` → `/sdd:x` (solo órdenes de la lista; no toca rutas ni `.sdd/…`). */
export function ordenesGemini(/** @type {string} */ t, /** @type {readonly string[]} */ comandos) {
  if (!comandos.length) return t;
  const alternativas = [...comandos].sort((a, b) => b.length - a.length).map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
  const r = new RegExp(`(?<![\\w./-])/(${alternativas})(?![\\p{L}\\p{N}/_-]|\\.\\w)`, 'gu');
  return t.replace(r, (_m, c) => `/${invocacionGemini(c)}`);
}

/** Rompe la sintaxis propia de Gemini que el texto fuente traiga (`!{`, `@{`, `{{args}}`); devuelve el texto y cuántas rompió. */
function romperSintaxisGemini(/** @type {string} */ t) {
  let n = 0;
  const salida = t.replace(/!\{|@\{|\{\{args\}\}/g, (m) => { n++; return m[0] + ZWSP + m.slice(1); });
  return { texto: salida, n };
}

const CONTROL_TOML = /[\u0000-\u0008\u000b-\u001f\u007f]/g;
const escapeControl = (/** @type {string} */ c) => `\\u${c.charCodeAt(0).toString(16).padStart(4, '0')}`;
/** Cadena básica de una línea. */
const tomlLinea = (/** @type {string} */ s) => JSON.stringify(s).replace(CONTROL_TOML, escapeControl);
/** Cadena de varias líneas: literal (`'''`) si se puede; básica (`"""`) con escapes si no. Termina siempre en salto de línea. */
function tomlVarias(/** @type {string} */ s) {
  const t = s.endsWith('\n') ? s : s + '\n';
  if (!t.includes("'''") && !/[\u0000-\u0008\u000b-\u001f\u007f]/.test(t)) return `'''\n${t}'''`;
  return `"""\n${t.replace(/\\/g, '\\\\').replace(/"""/g, '\\"\\"\\"').replace(CONTROL_TOML, escapeControl)}"""`;
}

/**
 * Archivo de comando de la herramienta (`md` o `toml`), o `null` si su vía de comandos son las skills (o no tiene).
 * @param {string} nombre nombre del comando sin `.md`
 * @param {string} texto fuente
 * @param {Perfil} perfil
 * @param {ContextoVariante} [ctx]
 * @returns {Variante|null}
 */
export function varianteDeComando(nombre, texto, perfil, ctx = {}) {
  const { formato, carpeta, extension } = perfil.comandos;
  const t = texto.replace(/^﻿/, '').replace(/\r\n/g, '\n');
  const origen = `commands/${nombre}`;
  /** @type {string[]} */ const avisos = [];
  if (formato === 'md' && carpeta) {
    const ruta = `${carpeta}/${nombre}${extension ?? '.md'}`;
    // El texto ya está escrito para esta herramienta: la fuente con los marcadores resueltos y nada más
    if (perfil.sustituciones.textoNativo) return { tipo: 'comando', ruta, contenido: adaptarTexto(t, perfil, ctx, 'comando'), avisos, errores: [], origen };
    const partes = partirCabecera(t);
    const cabecera = partes ? t.slice(0, t.length - partes.cuerpo.length) : '';
    const cuerpo = adaptarTexto(partes ? partes.cuerpo : t, perfil, ctx, 'comando').replace(/^\n+/, '');
    return { tipo: 'comando', ruta, contenido: cabecera + '\n' + notaDeAnfitrion(perfil, ctx) + '\n' + cuerpo, avisos, errores: [], origen };
  }
  if (formato === 'toml' && carpeta) {
    const partes = partirCabecera(t);
    const errores = [];
    const grupo = partes?.grupos.find((g) => g.clave === 'description');
    const descripcionCruda = grupo ? valorDe(grupo).replace(/\s+/g, ' ').trim() : '';
    if (!descripcionCruda) errores.push('el comando no tiene description');
    // la descripción también nombra órdenes y construcciones de Claude Code
    const descripcion = adaptarTexto(ordenesGemini(descripcionCruda, ctx.comandos ?? []), perfil, ctx, 'comando', []);
    const cuerpo = (partes ? partes.cuerpo : t).replace(/^\n+/, '');
    // 1) lo que el texto traiga de sintaxis de Gemini se rompe ANTES de resolver los marcadores (que sí producen {{args}})
    const roto = romperSintaxisGemini(cuerpo);
    if (roto.n) avisos.push(`el cuerpo contiene ${roto.n} ocurrencia(s) de sintaxis de Gemini (!{, @{ o {{args}}) que Gemini ejecutaría o sustituiría: se rompieron con un carácter de ancho cero`);
    // 2) las órdenes pasan a `/sdd:x`; 3) construcciones de Claude Code y marcadores (sin reescribir órdenes: ya están)
    const adaptado = adaptarTexto(ordenesGemini(roto.texto, ctx.comandos ?? []), perfil, ctx, 'comando', []);
    const prompt = notaDeComandoGemini(perfil, ctx) + '\n' + adaptado;
    const contenido = [`description = ${tomlLinea(descripcion)}`, `prompt = ${tomlVarias(prompt)}`, ''].join('\n');
    return { tipo: 'comando', ruta: `${carpeta}/${rutaDeComandoGemini(nombre)}${extension ?? '.toml'}`, contenido, avisos, errores, origen };
  }
  return null;
}

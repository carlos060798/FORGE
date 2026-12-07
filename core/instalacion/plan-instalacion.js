// @ts-check
/**
 * plan-instalacion.js — Decisiones del instalador, sin I/O (spec 2026-12-03-instalador-invertido; ADR-48, propuesta).
 *
 * Qué herramientas se instalan (opción, configuración guardada, carpetas detectadas o el valor por compatibilidad), qué variante
 * recibe cada carpeta de skills (una carpeta que leen varias herramientas recibe una sola, neutral entre ellas) y qué archivos
 * produce cada adaptador. Todo sale de los perfiles; nada pregunta por una herramienta concreta.
 */
import { PERFILES, perfilDe } from '../enrutador/perfiles.js';
import { apartadosDe } from './construcciones-claude.js';
import { variantePorSkill, varianteDeSkillDeComando, varianteDeRol, varianteDeComando, varianteDeAgente } from '../enrutador/variantes.js';

/** @typedef {import('../enrutador/perfiles.js').Perfil} Perfil */

/**
 * La herramienta que se instala cuando nadie dice nada y el proyecto no tiene ninguna carpeta que lo diga. Es el
 * comportamiento anterior de `fragua init`; cambiarlo es decisión del dueño (spec, §3).
 */
export const HERRAMIENTA_POR_COMPATIBILIDAD = 'claude';

/** @param {string|null|undefined} texto `a,b , c` → `['a','b','c']` sin repetidos */
export const listaDeClaves = (texto) => [...new Set(String(texto ?? '').split(',').map((s) => s.trim()).filter(Boolean))];

/**
 * Herramientas guardadas en la configuración. `integraciones` solo vale si empieza por `integracion`: quien cambie la primera a
 * mano (`fragua config set instalacion.integracion x`) pide esa y nada más.
 * @param {{ integracion?: string, integraciones?: string }} guardada
 * @returns {string[]}
 */
export function guardadas({ integracion, integraciones }) {
  if (!integracion) return listaDeClaves(integraciones);
  const todas = listaDeClaves(integraciones);
  return todas[0] === integracion ? todas : [integracion];
}

/**
 * Herramientas cuyas señales (carpetas o archivos propios) están en el proyecto.
 * @param {(ruta: string) => boolean} existe  ¿existe esta ruta relativa al proyecto?
 * @returns {string[]}
 */
export function detectarHerramientas(existe) {
  return Object.values(PERFILES).filter((p) => p.senales.some(existe)).map((p) => p.clave);
}

/**
 * @param {{ opcion: string|null, guardada: { integracion?: string, integraciones?: string, perfil?: string }, existe: (r: string) => boolean, global: boolean }} p
 * @returns {{ claves: string[], previas: string[], origen: 'opcion'|'guardada'|'detectada'|'compatibilidad' }}
 *   `claves`: todo lo que debe quedar instalado (acumula). `previas`: lo que ya estaba instalado antes de esta ejecución.
 */
export function resolverHerramientas({ opcion, guardada, existe, global }) {
  const pedidas = listaDeClaves(opcion);
  let previas = global ? [] : guardadas(guardada);
  // Una instalación anterior sin sección `instalacion` (la de siempre, de Claude Code) también cuenta como previa
  if (!global && !previas.length && existe('.sdd') && perfilDe(HERRAMIENTA_POR_COMPATIBILIDAD)?.instalada.some(existe)) previas = [HERRAMIENTA_POR_COMPATIBILIDAD];
  if (pedidas.length) return { claves: global ? pedidas : [...new Set([...previas, ...pedidas])], previas, origen: 'opcion' };
  if (previas.length) return { claves: previas, previas, origen: 'guardada' };
  if (!global) {
    const detectadas = detectarHerramientas(existe);
    if (detectadas.length) return { claves: detectadas, previas, origen: 'detectada' };
  }
  return { claves: [HERRAMIENTA_POR_COMPATIBILIDAD], previas, origen: 'compatibilidad' };
}

/**
 * Perfil con el que se genera una carpeta que leen varias herramientas: el de la carpeta común, sin prefijo de invocación (cada
 * una invoca a su manera) y con los campos que TODAS admiten.
 * @param {Perfil[]} perfiles
 * @returns {Perfil}
 */
export function perfilCompartido(perfiles) {
  const base = PERFILES.agents;
  const campos = base.skills.campos.filter((c) => perfiles.every((p) => p.skills.campos.includes(c)));
  const topes = perfiles.map((p) => p.skills.cuerpoMaxBytes).filter((x) => x !== null);
  return {
    ...base,
    nombre: perfiles.map((p) => p.nombre).join(', '),
    prefijo: '',
    skills: { ...base.skills, campos, cuerpoMaxBytes: topes.length ? Math.min(.../** @type {number[]} */ (topes)) : null },
  };
}

/**
 * Carpetas de skills de un conjunto de herramientas, cada una con el perfil que genera su contenido. Las herramientas con
 * comandos propios en Markdown (la que fusionó comandos y skills) no reciben skills generadas de los comandos ni roles si su
 * formato de agente los cubre; en una carpeta compartida basta que una herramienta los necesite.
 * @param {string[]} claves
 * @param {{ global?: boolean, carpetaGenerica?: string|null }} [opc]
 * @returns {{ carpeta: string, claves: string[], perfil: Perfil, conGeneradas: boolean, conRoles: boolean }[]}
 */
export function carpetasDeSkills(claves, { global = false, carpetaGenerica = null } = {}) {
  /** @type {Map<string, string[]>} */ const por = new Map();
  for (const c of claves) {
    const p = PERFILES[c];
    const carpeta = global ? p.rutasGlobales?.skills ?? null : p.skills.proyecto ?? carpetaGenerica;
    if (!carpeta) continue;
    // Una herramienta que además lee una carpeta que ya se instala para otra no recibe una segunda copia (duplicados)
    const ajena = p.leeTambien.map((x) => (global ? x.usuario : x.proyecto))
      .find((x) => x !== null && claves.some((o) => o !== c && (global ? PERFILES[o].rutasGlobales?.skills : PERFILES[o].skills.proyecto) === x));
    const donde = ajena ?? carpeta;
    por.set(donde, [...(por.get(donde) ?? []), c]);
  }
  return [...por.entries()].map(([carpeta, de]) => {
    const perfiles = de.map((c) => PERFILES[c]);
    return {
      carpeta, claves: de,
      perfil: perfiles.length === 1 ? perfiles[0] : perfilCompartido(perfiles),
      conGeneradas: perfiles.some((p) => p.comandos.formato !== 'md'),
      conRoles: perfiles.some((p) => !p.cubreRoles),
    };
  });
}

/**
 * Herramientas que leerán skills de dos carpetas instaladas sin que su documentación diga cuál usan (spec
 * 2026-12-05-herramientas-al-dia, REQ-004): una frase por herramienta, con las carpetas. Solo instalaciones de proyecto.
 * @param {string[]} claves
 * @param {{ carpetaGenerica?: string|null }} [opc]
 * @returns {string[]}
 */
export function avisosDeSkillsRepetidas(claves, { carpetaGenerica = null } = {}) {
  const grupos = carpetasDeSkills(claves, { carpetaGenerica });
  const instaladas = new Set(grupos.map((g) => g.carpeta));
  return claves.flatMap((c) => {
    const p = PERFILES[c];
    if (p.precedenciaDeSkills) return [];
    const suya = grupos.find((g) => g.claves.includes(c))?.carpeta;
    const lee = [...new Set([suya, ...p.leeTambien.map((x) => x.proyecto), ...p.leeSinCompartir])]
      .filter((x) => typeof x === 'string' && instaladas.has(x)).sort();
    if (lee.length < 2) return [];
    return [`${p.nombre} lee ${lee.map((x) => `${x}/`).join(' y ')}: verá repetidas las skills que estén en más de una. No se puede evitar sin quitar una de las herramientas que las usan.`];
  });
}

/**
 * Lo que hay que saber de una herramienta al instalarla: qué no activa Fragua en ella y qué leerá que se escribió para otras.
 * @param {string} clave
 * @param {string[]} claves  las herramientas instaladas
 * @param {(rutaRelativa: string) => boolean} existe  ¿está ese archivo en el proyecto?
 * @returns {string[]}
 */
export function avisosPropios(clave, claves, existe) {
  const p = PERFILES[clave];
  /** @type {string[]} */ const r = [];
  if (p.noActiva) {
    r.push(`${p.nombre}: ${p.noActiva}`);
    const grupo = carpetasDeSkills(claves).find((g) => g.claves.includes(clave));
    const otras = grupo?.claves.filter((c) => c !== clave) ?? [];
    if (grupo && otras.length) r.push(`${p.nombre} leerá las skills de ${grupo.carpeta}/, que se instalan también para ${otras.map((c) => PERFILES[c].nombre).join(', ')}: verá las generadas para ellas, incluidos los roles.`);
  }
  const antes = p.instruccionesAntes.filter((a) => existe(a));
  if (antes.length) r.push(`${p.nombre} usa solo el primer archivo de instrucciones que encuentra: no leerá AGENTS.md porque antes está ${antes.join(', ')}. Copia en ese archivo lo que quieras que siga, o quítalo.`);
  const otra = p.cargaHooksDe;
  if (otra && (claves.includes(otra.clave) || existe(otra.archivo))) {
    r.push(`${p.nombre} carga además, por defecto, los hooks de ${otra.archivo}, escritos para los nombres de herramienta de ${PERFILES[otra.clave].nombre}: según su documentación se desactiva con «read_config_from.${otra.clave}». Sin probar en la herramienta.`);
  }
  return r;
}

/**
 * ¿Hace falta adaptar este texto para el perfil, o se copia tal cual (byte a byte)? Se copia solo cuando la herramienta es la
 * que lee la fuente sin cambios y la fuente no trae marcadores ni apartados de herramienta.
 * @param {string} texto @param {Perfil} perfil
 */
export function necesitaVariante(texto, perfil) {
  const normal = texto.replace(/\r\n/g, '\n');
  return !perfil.sustituciones.textoNativo || /\{\{(argumentos|raiz-paquete)\}\}/.test(normal) || apartadosDe(normal, perfil.clave) !== normal;
}

/**
 * Archivos de comando propios de una herramienta (`md` o `toml`).
 * @param {Perfil} perfil
 * @param {{ nombre: string, texto: string }[]} comandos  los del perfil de instalación elegido
 * @param {readonly string[]} todos  nombres de todos los comandos (para reescribir referencias)
 * @param {{ conHooks?: boolean, carpetaDeAgentesNativos?: string|null }} [nota]  lo que la instalación sabe, para la nota de anfitrión
 */
export function comandosPropios(perfil, comandos, todos, nota = {}) {
  if (perfil.comandos.formato !== 'md' && perfil.comandos.formato !== 'toml') return [];
  return comandos.map((c) => varianteDeComando(c.nombre, c.texto, perfil, { comandos: todos, modo: 'proyecto', ...nota })).filter((v) => v !== null);
}

/**
 * Agentes en el formato propio de una herramienta; los que no se generan van en `omitidos`.
 * @param {Perfil} perfil
 * @param {{ nombre: string, texto: string }[]} agentes
 * @param {readonly string[]} todos
 */
export function agentesPropios(perfil, agentes, todos) {
  const v = agentes.map((a) => varianteDeAgente(a.nombre, a.texto, perfil, { comandos: todos, modo: 'proyecto' })).filter((x) => x !== null);
  return { archivos: v.filter((x) => !x.omitido), omitidos: v.filter((x) => x.omitido).map((x) => /** @type {string} */ (x.omitido)) };
}

export { variantePorSkill, varianteDeSkillDeComando, varianteDeRol };

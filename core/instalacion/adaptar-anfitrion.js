// @ts-check
/**
 * adaptar-anfitrion.js — Adapta comandos, skills y agentes de Claude Code a otra herramienta.
 * Plan docs/PLAN-AGNOSTICO.md, fases F1 y F2.
 *
 * Funciones puras (no tocan el disco). La fuente sigue siendo `commands/`, `agents/` y `skills/`; Claude Code recibe sus
 * comandos y agentes generados (`anfitriones/claude/`, solo marcadores resueltos). El generador por perfil vive en
 * `core/enrutador/variantes.js`; estas funciones heredadas delegan en él. Para las demás herramientas se hace en la instalación:
 *  - las referencias `/sdd.x` y `/forge` pasan a la forma de invocación de esa herramienta;
 *  - `allowed-tools` (nombres de herramientas de Claude Code) se quita de la cabecera;
 *  - «Claude Code» en prosa pasa a «tu herramienta de código»;
 *  - se antepone una nota con las equivalencias de lo que solo existe en Claude Code
 *    (`Task`, `TodoWrite`, `/effort`, `$CLAUDE_PLUGIN_ROOT`, hooks);
 *  - cada agente se instala como una skill de rol `rol-<agente>`.
 */

import { PLANTILLAS_HOOKS } from './hooks-anfitrion.js';
import { aplicarConstrucciones, referencia } from './construcciones-claude.js';
import { nombreDeSkill } from './skills-de-comandos.js';
import { PERFILES } from '../enrutador/perfiles.js';
import { notaDeAnfitrion, ordenesGemini, rolNeutral, variantePorSkill } from '../enrutador/variantes.js';
import { ordenDe } from './invocacion.js';

/**
 * Prefijo con el que cada herramienta invoca una skill por nombre (spike S0.1).
 * Claves de `INTEGRACIONES`. Sin prefijo: se invoca en lenguaje natural («usa la skill X»).
 * @type {Readonly<Record<string, string>>}
 */
export const PREFIJO_INVOCACION = Object.freeze(Object.fromEntries(Object.values(PERFILES).map((p) => [p.clave, p.prefijo])));

/** Nivel neutral (ADR-19) a partir del nombre de modelo de la cabecera de un agente. */
export function nivelDeModelo(modelo) {
  const m = String(modelo ?? '').toLowerCase();
  if (m.includes('opus')) return 'alto';
  if (m.includes('haiku')) return 'economico';
  return 'medio';
}

/**
 * Nota que se antepone al cuerpo de un texto adaptado. Vive en `core/enrutador/variantes.js` (el generador de
 * variantes por anfitrión); se reexporta aquí por los módulos que la importan.
 */
export { notaDeAnfitrion };

/**
 * Skills que NO se instalan fuera de Claude Code: ninguna desde la spec 2026-12-02-skills-conformes (B6). Las que invocaban
 * scripts de `guardian/` por ruta usan ahora la CLI `fragua` (`fragua indice …`, `fragua memoria consultar …`) y la que depende
 * del esfuerzo de Claude (`effort-router`) se instala con `compatibility` que lo dice. La constante se conserva, vacía y
 * congelada, por los módulos que la importan (instalador, medición de construcciones, pruebas).
 * @type {readonly string[]}
 */
export const SKILLS_SOLO_CLAUDE = Object.freeze(/** @type {string[]} */ ([]));

/**
 * Reescribe el cuerpo para otra herramienta.
 * @param {string} cuerpo
 * @param {{ prefijo: string, comandos: readonly string[], rutas?: { skills?: string|null, agentes?: string|null } }} opciones
 *   `comandos`: nombres de archivo sin `.md`. `rutas`: carpetas (relativas al proyecto, con `/`) donde esta herramienta
 *   tiene las skills y los agentes; sustituyen a `.claude/skills/` y `.claude/agents/` del texto.
 */
export function adaptarCuerpo(cuerpo, { prefijo, comandos, rutas }) {
  return aplicarConstrucciones(cuerpo, { prefijo, comandos, rutas });
}

/**
 * Perfil mínimo de las funciones heredadas, que reciben `{ prefijo, comandos, rutas }` y no una herramienta: sin variables
 * propias y con los campos del estándar (sin `allowed-tools`, que es de Claude Code). Los instaladores nuevos pasan el perfil real.
 * @param {string} prefijo
 */
const perfilHeredado = (prefijo) => ({ ...PERFILES.generica, prefijo, skills: { ...PERFILES.generica.skills, campos: CAMPOS_HEREDADOS } });
const CAMPOS_HEREDADOS = Object.freeze(['name', 'description', 'license', 'compatibility', 'metadata']);

/**
 * Adapta un `SKILL.md` (propio o generado de un comando) a una herramienta que no es Claude Code.
 * Delega en `variantePorSkill` (core/enrutador/variantes.js): quita `allowed-tools` (nombres de herramientas de Claude Code) y
 * `model` (el nombre de un modelo de Claude: no es un campo del estándar y la API de Skills de Claude lo rechaza) y conserva el
 * resto de la cabecera; `compatibility` se conserva tal cual. Solo se quitan los campos de primer nivel: una clave `model`
 * dentro de `metadata` no se toca. Las fuentes no cambian.
 * @param {string} skillMd
 * @param {{ prefijo: string, comandos: readonly string[], rutas?: { skills?: string|null, agentes?: string|null } }} opciones
 * @returns {string}
 */
export function adaptarSkill(skillMd, opciones) {
  return variantePorSkill(skillMd, perfilHeredado(opciones.prefijo), { comandos: opciones.comandos, rutas: opciones.rutas ?? {} }).contenido;
}

/**
 * Convierte un agente de `agents/` en una skill de rol `rol-<agente>` (delega en `variantes.js`).
 * @param {string} archivo nombre sin `.md`
 * @param {string} texto contenido del agente
 * @param {{ prefijo: string, comandos: readonly string[], rutas?: { skills?: string|null, agentes?: string|null } }} opciones
 * @returns {{ nombre: string, skillMd: string, errores: string[] }}
 */
export function agenteARol(archivo, texto, opciones) {
  const r = rolNeutral(archivo, texto);
  const v = variantePorSkill(r.skillMd, perfilHeredado(opciones.prefijo), { comandos: opciones.comandos, rutas: opciones.rutas ?? {} }, { tipo: 'rol' });
  return { nombre: r.nombre, skillMd: v.contenido, errores: r.errores };
}

/** Nombres de las herramientas cuyo hook deja pasar la acción si falla (según su perfil). */
const abiertas = () => Object.values(PERFILES).filter((p) => p.hooks?.fallaAbierto).map((p) => p.nombre).join(', ');

/** ¿Recibe la herramienta agentes en un formato propio? */
const conAgentesNativos = (/** @type {import('../enrutador/perfiles.js').Perfil|undefined} */ p) => Boolean(p?.agentes.carpeta && p.agentes.formato);

/**
 * `AGENTS.md` para un proyecto con varias herramientas: el texto de la fuente y un bloque por herramienta con cómo se invoca
 * y qué pasa con el guardián. No reescribe órdenes: cada herramienta las nombra a su manera y el bloque lo dice.
 * @param {string} texto
 * @param {{ herramientas: { perfil: import('../enrutador/perfiles.js').Perfil, conHooks: boolean }[] }} opciones
 */
export function adaptarAgentsMdVarias(texto, { herramientas }) {
  const cuerpo = texto.replace(/\r\n/g, '\n').replace(/\n+$/, '\n');
  const filas = herramientas.map(({ perfil: p, conHooks }) => {
    const guardian = !p.hooks ? 'sin adaptador de hook: las reglas se piden, no se imponen'
      : conHooks ? `guardián registrado en \`${p.hooks.archivo}\`${p.hooks.fallaAbierto ? ' (falla abierto: es consultivo)' : ''}`
        : 'guardián no registrado (`--con-hooks`)';
    const roles = conAgentesNativos(p) ? `agentes nativos en \`${p.agentes.carpeta}/\`` : 'skills `rol-<agente>`, en la misma conversación';
    return `- **${p.nombre}.** Cómo invocar: ${p.invocacion}; \`sdd.planificar\` se pide como \`${ordenDe(p, 'sdd.planificar')}\`. Roles: ${roles}. Guardián: ${guardian}.`;
  });
  const bloque = [
    '## Flujo Fragua en las herramientas de este proyecto',
    '',
    'Este proyecto usa Fragua, una metodología de desarrollo guiado por especificaciones. Las órdenes `/sdd.x` del texto se piden así en cada herramienta:',
    '',
    ...filas,
    '',
    '- La especificación y el plan los aprueba una persona con `fragua aprobar spec` en una terminal real. Ningún agente marca una aprobación.',
    '- `fragua run` (necesita Docker) y `fragua verificar` funcionan igual en cualquiera.',
    '- Lo instalado sale de la documentación de cada herramienta; qué está probado en la herramienta real está en `.sdd/docs/ANFITRIONES.md`.',
    '',
  ].join('\n');
  return `${cuerpo}\n${bloque}`;
}

/**
 * Adapta el `AGENTS.md` generado para un proyecto instalado en una herramienta que no lee la fuente tal cual: las órdenes `/sdd.x`
 * del texto pasan a la forma de invocar de esa herramienta (la de sus comandos propios, si los tiene) y se añade un bloque «Flujo Fragua en esta herramienta» con
 * cómo se usa Fragua allí y qué NO está activo (guardián, guardias de solo lectura, prueba en la herramienta real).
 * Es determinista: `init` compara el resultado con el archivo existente para decir «ya está al día».
 * Con Claude Code no se llama: ese archivo no cambia.
 * @param {string} texto el `AGENTS.md` ya generado (constitución o plantilla mínima)
 * @param {{ integracion: { clave: string, nombre: string }, prefijo: string, comandos: readonly string[], conHooks: boolean }} opciones
 * @returns {string}
 */
export function adaptarAgentsMd(texto, { integracion, prefijo, comandos, conHooks }) {
  const { clave, nombre } = integracion;
  const perfil = Object.hasOwn(PERFILES, clave) ? PERFILES[clave] : undefined;
  // Una herramienta con comandos de formato propio los nombra a su manera (espacio de nombres), no como skills
  const propios = perfil?.comandos.formato === 'toml';
  const ref = (/** @type {string} */ comando) => (propios ? ordenDe(perfil, comando) : referencia(prefijo, nombreDeSkill(comando)));
  const lf = texto.replace(/\r\n/g, '\n');
  const cuerpo = (propios ? adaptarCuerpo(ordenesGemini(lf, comandos), { prefijo, comandos: [] }) : adaptarCuerpo(lf, { prefijo, comandos })).replace(/\n+$/, '\n');
  const plantilla = PLANTILLAS_HOOKS[clave];
  const guardian = !plantilla
    ? `${nombre} no tiene adaptador de hook en Fragua: el guardián no está instalado, así que las reglas de este archivo se piden al modelo y nada las hace cumplir.`
    : conHooks
      ? `El guardián de Fragua está registrado en \`${plantilla.ruta}\`. Es una red de seguridad, no un límite: donde la herramienta falla abierto (${abiertas()}) es consultivo. No cubre todos los rodeos: qué bloquea y qué no está en \`.sdd/docs/GARANTIAS-Y-LIMITES.md\`.`
      : `El guardián de Fragua (el que bloquea comandos destructivos y escrituras de secretos) **no está instalado** en esta herramienta: las reglas de este archivo se piden al modelo y nada las hace cumplir. \`fragua init --integracion ${clave} --con-hooks\` lo registra.`;
  const roles = conAgentesNativos(perfil)
    ? `- **Roles:** los agentes de Fragua que su formato admite se instalan como agentes nativos en \`${perfil?.agentes.carpeta}/\` (según la documentación de ${nombre}; delegar en ellos no está probado con un modelo) y todos como skills \`rol-<agente>\` (por ejemplo \`rol-revisor\`), que se cargan en la conversación donde se piden.`
    : '- **Roles:** los agentes de Fragua son skills `rol-<agente>` (por ejemplo `rol-revisor`). Se cargan y trabajan en esta misma conversación, sin contexto aislado.';
  const posteriores = conHooks && perfil?.hooks?.posteriores.length
    ? [`- **Después de cada herramienta:** quedan registrados además los hooks de ${perfil.hooks.posteriores.join(', ')}.`]
    : [];
  const bloque = [
    `## Flujo Fragua en esta herramienta (${nombre})`,
    '',
    `Este proyecto usa Fragua, una metodología de desarrollo guiado por especificaciones. Así se usa en ${nombre}:`,
    '',
    `- **Empezar:** pide ${ref('forge')} con tu idea y sigue con ${ref('sdd.especificar')}, ${ref('sdd.planificar')}, ${ref('sdd.tareas')} y ${ref('sdd.implementar')}; ${ref('sdd.estado')} dice en qué punto estás. Son los comandos del perfil esencial; el resto se instala con \`fragua init --integracion ${clave} --perfil completo\`.`,
    roles,
    ...posteriores,
    '- **Aprobar:** la especificación y el plan los aprueba una persona con `fragua aprobar spec` en una terminal real. Ningún agente marca una aprobación.',
    '- **Verificar:** `fragua run` (el ciclo verificado, que necesita Docker) y `fragua verificar` funcionan igual en cualquier herramienta.',
    '',
    '### Qué no está activo en esta herramienta',
    '',
    `- ${guardian}`,
    '- Las guardias de agentes de solo lectura y la memoria por agente no corren fuera de Claude Code: ninguna otra herramienta define `FRAGUA_AGENTE` (el hook de memoria, donde está registrado, anota sin saber qué agente actúa). Un rol «de solo lectura» lo es por su instrucción, no por una barrera.',
    `- Esta instalación **no está probada** con un modelo en ${nombre}: lo comprobado en la herramienta real, si algo, está en \`.sdd/docs/ANFITRIONES.md\`; el resto sale de su documentación.`,
    '',
  ].join('\n');
  return `${cuerpo}\n${bloque}`;
}

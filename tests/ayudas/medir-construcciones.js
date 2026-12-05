// @ts-check
/**
 * Contador reutilizable de construcciones propias de Claude Code (spec 2026-11-29-fuente-neutral-comandos, T2; Anexo A).
 * Lo usan las pruebas de adaptación (`tests/adaptacion-garantias.test.js`). Solo lee; no escribe nada.
 *
 *  - `contarConstrucciones(texto)`: ocurrencias de cada construcción en un texto.
 *  - `inventarioDelFuente()`: cuenta por archivo de `commands/`, `agents/` y `skills/` (lo que Claude Code lee tal cual).
 *  - `artefactosAdaptados(clave)`: lo que el instalador deja en una herramienta que no es Claude Code, sin la nota de
 *    anfitrión, con las mismas funciones y el mismo orden que `cli/comandos/instalar.js` (copiarSkillsDeIntegracion).
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIJO_INVOCACION, SKILLS_SOLO_CLAUDE, adaptarSkill, agenteARol, notaDeAnfitrion } from "../../core/instalacion/adaptar-anfitrion.js";
import { INTEGRACIONES } from "../../core/instalacion/herramientas-destino.js";
import { FORMATOS_NATIVOS } from "../../core/instalacion/agentes-nativos.js";
import { nombreDeSkill } from "../../core/instalacion/skills-de-comandos.js";
import { quitarApartadoClaudeCode } from "../../core/instalacion/construcciones-claude.js";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Expresiones del Anexo A de la spec. Cada una cuenta ocurrencias (`g`). */
export const CONSTRUCCIONES = Object.freeze({
  "Task(": /\bTask\(/g,
  "TodoWrite": /\bTodoWrite\b/g,
  "/effort": /(?<![\w./-])\/effort\b/g,
  "claude-modelo": /\bclaude-(?:opus|sonnet|haiku)-\d/g,
  "Claude Code": /\bClaude Code\b/g,
  ".claude/": /\.claude\//g,
  "CLAUDE_PLUGIN_ROOT": /CLAUDE_PLUGIN_ROOT/g,
  "CLAUDE.md": /CLAUDE\.md/g,
  "CLAUDE_*": /\bCLAUDE_[A-Z_]+/g,
  "agent-memory.js": /agent-memory\.js/g,
  "subagente": /subagent|subagente/gi,
  "$ARGUMENTS": /\$ARGUMENTS|\$[1-9]\b/g,
  "allowed-tools:": /^allowed-tools:/gm,
  "model:": /^model:/gm,
  "tools:": /^tools:/gm,
});

/** Construcciones que la adaptación debe eliminar siempre (CA-N01): no pueden quedar ni una vez. */
export const PROHIBIDAS_TRAS_ADAPTAR = Object.freeze(["Task(", "TodoWrite", "/effort", "claude-modelo", "Claude Code", "allowed-tools:", "model:"]);

/**
 * Cuenta las construcciones de un texto. Solo devuelve las que aparecen.
 * @param {string} texto
 * @returns {Record<string, number>}
 */
export function contarConstrucciones(texto) {
  /** @type {Record<string, number>} */
  const salida = {};
  // La línea `compatibility:` de una skill es una declaración al lector («Diseñada para Claude Code»), no una construcción que
  // la adaptación deba resolver: `adaptarSkill` la conserva tal cual (spec 2026-12-02-skills-conformes, CA-002-03)
  const sinDeclaracion = texto.replace(/^compatibility:.*$/gm, '');
  for (const [nombre, re] of Object.entries(CONSTRUCCIONES)) {
    const n = (sinDeclaracion.match(re) ?? []).length;
    if (n) salida[nombre] = n;
  }
  return salida;
}

/** Cabecera YAML (entre `---`) de un texto; `""` si no la tiene. */
export function cabeceraDe(texto) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---/.exec(texto);
  return m ? m[1] : "";
}

/** @param {string} dir @returns {string[]} rutas relativas (con `/`) de los `.md` bajo `dir` */
function mdDe(dir) {
  /** @type {string[]} */ const salida = [];
  const rec = (/** @type {string} */ d, /** @type {string} */ rel) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.isDirectory()) rec(join(d, e.name), `${rel}${e.name}/`);
      else if (e.name.endsWith(".md")) salida.push(`${rel}${e.name}`);
    }
  };
  rec(dir, "");
  return salida;
}

/**
 * Cuenta de cada archivo `.md` del fuente (lo que Claude Code lee sin pasar por el instalador).
 * @returns {Record<string, Record<string, number>>} `commands/x.md` → { construcción: n }
 */
export function inventarioDelFuente() {
  /** @type {Record<string, Record<string, number>>} */ const inv = {};
  for (const carpeta of ["commands", "agents", "skills"]) {
    for (const rel of mdDe(join(RAIZ, carpeta))) {
      // Lo propio de Claude Code vive en `references/en-*.md` (se copia tal cual) y en los apartados `## En Claude Code`
      // (la adaptación los quita): no es lo que la adaptación tiene que resolver (spec 2026-12-03-limpieza-de-contenido)
      if (/(^|\/)references\/en-[^/]+\.md$/.test(rel)) continue;
      const c = contarConstrucciones(quitarApartadoClaudeCode(readFileSync(join(RAIZ, carpeta, rel), "utf8").replace(/\r\n/g, "\n")));
      if (Object.keys(c).length) inv[`${carpeta}/${rel}`] = c;
    }
  }
  return inv;
}

/** Claves de integración que no son Claude Code (las 11 de la spec). */
export const CLAVES_NO_CLAUDE = Object.freeze(Object.keys(INTEGRACIONES).filter((c) => c !== "claude"));

/**
 * Lo que el instalador deja en `clave` (perfil completo): skills propias instalables, skills generadas de comandos y roles.
 * El texto sale sin la nota de anfitrión, que habla de Claude Code a propósito.
 * @param {string} clave
 * @returns {{ tipo: "skill" | "comando" | "rol", archivo: string, texto: string }[]}
 */
export function artefactosAdaptados(clave) {
  if (clave === "claude") throw new Error("claude no se adapta: Claude Code lee los archivos del paquete tal cual");
  const integ = INTEGRACIONES[clave];
  if (!integ) throw new Error(`integración desconocida: ${clave}`);
  const carpetaSkills = integ.carpetaSkills ?? ".agents/skills";
  const prefijo = PREFIJO_INVOCACION[clave] ?? "";
  const comandos = readdirSync(join(RAIZ, "commands")).filter((x) => x.endsWith(".md")).map((x) => x.slice(0, -3));
  const opciones = { prefijo, comandos, rutas: { skills: carpetaSkills, agentes: /** @type {any} */ (FORMATOS_NATIVOS)[clave]?.carpeta ?? carpetaSkills } };
  const nota = notaDeAnfitrion(prefijo);
  const sinNota = (/** @type {string} */ t) => t.replace(nota, "");
  /** @type {{ tipo: "skill" | "comando" | "rol", archivo: string, texto: string }[]} */ const salida = [];
  for (const e of readdirSync(join(RAIZ, "skills"), { withFileTypes: true })) {
    if (!e.isDirectory() || !existsSync(join(RAIZ, "skills", e.name, "SKILL.md")) || SKILLS_SOLO_CLAUDE.includes(e.name)) continue;
    salida.push({ tipo: "skill", archivo: `skills/${e.name}/SKILL.md`, texto: sinNota(adaptarSkill(readFileSync(join(RAIZ, "skills", e.name, "SKILL.md"), "utf8"), opciones)) });
  }
  for (const c of comandos) {
    const nombre = nombreDeSkill(c);
    if (SKILLS_SOLO_CLAUDE.includes(nombre)) continue;
    const ruta = join(RAIZ, "skills-generadas", nombre, "SKILL.md");
    if (!existsSync(ruta)) continue;
    salida.push({ tipo: "comando", archivo: `commands/${c}.md`, texto: sinNota(adaptarSkill(readFileSync(ruta, "utf8"), opciones)) });
  }
  for (const f of readdirSync(join(RAIZ, "agents")).filter((x) => x.endsWith(".md")).sort()) {
    const rol = agenteARol(f.slice(0, -3), readFileSync(join(RAIZ, "agents", f), "utf8"), opciones);
    if (rol.errores.length) continue;
    salida.push({ tipo: "rol", archivo: `agents/${f}`, texto: sinNota(rol.skillMd) });
  }
  return salida;
}

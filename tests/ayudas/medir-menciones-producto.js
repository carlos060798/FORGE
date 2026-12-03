// @ts-check
/**
 * Contador de menciones a productos (herramientas de código, proveedores y modelos) en la fuente neutral de la metodología
 * (spec 2026-12-03-limpieza-de-contenido, R003). Solo lee; no escribe nada.
 *
 * Una mención solo es válida en una zona permitida (D2): un apartado `## En <herramienta>`, `references/en-*.md` de una skill,
 * la línea `compatibility:` o un archivo de la lista de excepciones, cada una con su motivo.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");

/** Zonas de la fuente neutral. */
export const ZONAS = Object.freeze(["commands", "skills", "agents", "plantillas", "configuracion-ejemplo"]);

/** Umbral por zona: menciones permitidas FUERA de las zonas válidas. Es cero para todas. */
export const UMBRAL_POR_ZONA = Object.freeze({ commands: 0, skills: 0, agents: 0, plantillas: 0, "configuracion-ejemplo": 0 });

/**
 * Productos (D1). Cursor, Zed y Goose solo en mayúscula inicial: en minúscula son una palabra común (`cursor` de paginación).
 * Vercel y GitHub son servicios, no productos de esta lista.
 * @type {ReadonlyArray<readonly [string, RegExp]>}
 */
export const PRODUCTOS = Object.freeze([
  ["claude", /claude/gi],
  ["anthropic", /anthropic/gi],
  ["codex", /\bcodex\b/gi],
  ["gemini", /\bgemini\b/gi],
  ["copilot", /copilot/gi],
  ["windsurf", /windsurf/gi],
  ["antigravity", /antigravity/gi],
  ["openai", /openai/gi],
  ["chatgpt", /chatgpt/gi],
  ["opencode", /\bopencode\b/gi],
  ["kiro", /\bkiro\b/gi],
  ["cursor", /\bCursor\b/g],
  ["zed", /\bZed\b/g],
  ["goose", /\bGoose\b/g],
  ["gpt", /\bgpt-\d/gi],
]);

/** Ids de modelo concretos (CA-002-02). */
export const ID_DE_MODELO = /\b(?:claude-(?:opus|sonnet|haiku)-\d|gpt-\d|gemini-\d)[\w.-]*/gi;

/**
 * Excepciones por archivo (ruta relativa con `/`) y su motivo. Cada una debe seguir teniendo menciones (CA-003-02).
 * @type {Readonly<Record<string, string>>}
 */
export const EXCEPCIONES = Object.freeze({
  "plantillas/.claudeignore": "archivo que Claude Code lee por su nombre; `fragua init` lo instala para esa herramienta",
  "configuracion-ejemplo/.claudeignore": "archivo que Claude Code lee por su nombre; `fragua init` lo instala para esa herramienta",
  "configuracion-ejemplo/.claude/CLAUDE.md": "archivo de instrucciones de Claude Code (su nombre ya es de la herramienta)",
  "configuracion-ejemplo/sdd.config.yaml": "catálogo de proveedores de modelos que soporta el motor (anthropic, openai, ollama, gemini) y sus precios",
  "configuracion-ejemplo/mcp-opcionales.json": "la URL del servidor MCP remoto de GitHub contiene `githubcopilot.com`",
});

const ENCABEZADO_DE_HERRAMIENTA = /^(#{1,6})\s+En (?:Claude Code|Codex|Gemini CLI|Antigravity)\b/;

/**
 * Quita los apartados `En <herramienta>`: desde su encabezado hasta el siguiente del mismo nivel o superior (o el final).
 * Los bloques de código no cuentan como encabezados.
 * @param {string} texto
 */
export function quitarApartadosDeHerramienta(texto) {
  /** @type {string[]} */ const salida = [];
  let nivel = 0, enCodigo = false;
  for (const linea of texto.split("\n")) {
    if (/^\s*(```|~~~)/.test(linea)) enCodigo = !enCodigo;
    const h = enCodigo ? null : /^(#{1,6})\s+\S/.exec(linea);
    if (nivel && h && h[1].length <= nivel) nivel = 0;
    if (!nivel && !enCodigo) {
      const e = ENCABEZADO_DE_HERRAMIENTA.exec(linea);
      if (e) { nivel = e[1].length; continue; }
    }
    if (!nivel) salida.push(linea);
  }
  return salida.join("\n");
}

/**
 * Texto de un archivo sin sus zonas permitidas (D2 a, b, c). La excepción por archivo (d) la resuelve `medirZona`.
 * @param {string} texto
 * @param {string} ruta ruta relativa con `/`
 */
export function sinZonasPermitidas(texto, ruta) {
  if (/(^|\/)references\/en-[^/]+\.md$/.test(ruta)) return "";
  // la ruta `references/en-<herramienta>.md` es el puntero autorizado a lo propio de una herramienta: no cuenta como mención
  const t = texto.replace(/\r\n/g, "\n").replace(/^compatibility:.*$/gm, "").replace(/references\/en-[\w.-]+\.md/g, "")
    // la frase autorizada para el archivo de instrucciones: lista de los archivos que leen las herramientas soportadas
    .replace(/`AGENTS\.md`, `CLAUDE\.md`, `GEMINI\.md`/g, "")
    // tokens que sustituye el generador de variantes por anfitrión (encargo A, spec independencia del anfitrión): no son prosa
    .replace(/\$\{CLAUDE_PLUGIN_ROOT[^}]*\}|\$CLAUDE_PLUGIN_ROOT\b/g, "");
  return quitarApartadosDeHerramienta(t);
}

/**
 * Menciones por producto en un texto.
 * @param {string} texto
 * @returns {Record<string, number>}
 */
export function contarMenciones(texto) {
  /** @type {Record<string, number>} */ const salida = {};
  for (const [nombre, re] of PRODUCTOS) {
    const n = (texto.match(re) ?? []).length;
    if (n) salida[nombre] = n;
  }
  return salida;
}

/** @param {string} texto */
export const contarIdsDeModelo = (texto) => (texto.match(ID_DE_MODELO) ?? []).length;

/** @param {string} dir @returns {string[]} rutas relativas (con `/`) de todos los archivos bajo `dir` */
function archivosDe(dir) {
  /** @type {string[]} */ const salida = [];
  const rec = (/** @type {string} */ d, /** @type {string} */ rel) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.isDirectory()) rec(join(d, e.name), `${rel}${e.name}/`);
      else salida.push(`${rel}${e.name}`);
    }
  };
  rec(dir, "");
  return salida;
}

const suma = (/** @type {Record<string, number>} */ c) => Object.values(c).reduce((a, b) => a + b, 0);

/**
 * Mide una zona.
 * @param {string} zona carpeta de la raíz (`commands`…)
 * @returns {{ zona: string, archivos: number, fuera: number, dentro: number, idsDeModelo: number, porProducto: Record<string, number>, detalle: Record<string, Record<string, number>>, conMenciones: number, excepcionesUsadas: string[] }}
 *   `fuera`: menciones que cuentan contra el umbral; `dentro`: las que están en zonas permitidas o excepciones.
 */
export function medirZona(zona) {
  const rutas = archivosDe(join(RAIZ, zona));
  /** @type {Record<string, number>} */ const porProducto = {};
  /** @type {Record<string, Record<string, number>>} */ const detalle = {};
  let fuera = 0, dentro = 0, ids = 0;
  /** @type {string[]} */ const excepcionesUsadas = [];
  for (const rel of rutas) {
    const ruta = `${zona}/${rel}`;
    const texto = readFileSync(join(RAIZ, ruta), "utf8");
    const total = suma(contarMenciones(texto));
    if (EXCEPCIONES[ruta]) {
      if (total) excepcionesUsadas.push(ruta);
      dentro += total;
      continue;
    }
    const visible = sinZonasPermitidas(texto, ruta);
    const c = contarMenciones(visible);
    const n = suma(c);
    dentro += total - n;
    ids += contarIdsDeModelo(visible);
    if (!n) continue;
    fuera += n;
    detalle[ruta] = c;
    for (const [k, v] of Object.entries(c)) porProducto[k] = (porProducto[k] ?? 0) + v;
  }
  return { zona, archivos: rutas.length, fuera, dentro, idsDeModelo: ids, porProducto, detalle, conMenciones: Object.keys(detalle).length, excepcionesUsadas };
}

/** Mide todas las zonas. */
export const medirTodo = () => ZONAS.map(medirZona);

#!/usr/bin/env node
/**
 * generar-precios-guardian.mjs — genera `guardian/shared/precios-guardian.js` desde `core/precios.js`.
 *
 * Spec 2026-12-03-hooks-y-guardian-neutrales (borrador), D9. Los hooks del guardián se copian a `.claude/hooks/` y a
 * `.fragua/guardian/`, que no tienen `core/`: no pueden importar la tabla de precios del motor. Esta tabla neutral (todos los
 * modelos de todos los proveedores, por identificador, en USD por token) se genera de la fuente única y una prueba la compara con
 * `core/precios.js`. Un modelo que está en varias tablas con precios distintos se valora al más caro (nunca por debajo de lo real),
 * sin preferir a ningún proveedor.
 *
 * Uso:
 *   node scripts/generar-precios-guardian.mjs              escribe el archivo
 *   node scripts/generar-precios-guardian.mjs --verificar  sale con 1 si el archivo no es el que se generaría (CI)
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { leerOpcionesDeGenerador } from "./opciones-generador.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
export const DESTINO = join(RAIZ, "guardian", "shared", "precios-guardian.js");

/** @returns {Promise<string>} el texto del archivo que corresponde a `core/precios.js` */
export async function textoGenerado() {
  const precios = await import(pathToFileURL(join(RAIZ, "core", "precios.js")).href);
  /** @type {Record<string, { input: number, output: number }>} */
  const planos = {};
  for (const tabla of Object.values(precios.tablaPorToken())) {
    for (const [id, p] of Object.entries(/** @type {Record<string, { input: number, output: number }>} */ (tabla))) {
      const previo = planos[id];
      planos[id] = previo ? { input: Math.max(previo.input, p.input), output: Math.max(previo.output, p.output) } : { input: p.input, output: p.output };
    }
  }
  const mas = precios.precioMasCaro();
  const filas = Object.keys(planos).sort().map((id) => `  ${JSON.stringify(id)}: { input: ${planos[id].input}, output: ${planos[id].output} },`);
  return [
    "// GENERADO por scripts/generar-precios-guardian.mjs desde core/precios.js. NO lo edites a mano: cambia core/precios.js y regenera",
    "// (`node scripts/generar-precios-guardian.mjs`); una prueba falla si se separan.",
    `// Revisión de la tabla de Anthropic: ${precios.REVISADA}; OpenAI: ${precios.REVISADA_OPENAI}; Gemini: ${precios.REVISADA_GEMINI}.`,
    "/**",
    " * shared/precios-guardian.js — precios por modelo, en USD por token, de todos los proveedores de la lista incluida.",
    " *",
    " * Sin importaciones a propósito: `init` lo copia a `.claude/hooks/shared/` y a `.fragua/guardian/shared/`, donde no hay `core/`.",
    " * Ningún proveedor tiene preferencia: se busca por identificador de modelo, y uno sin precio se valora al más caro conocido.",
    " */",
    "",
    "/** Precio por identificador de modelo (USD por token). Un identificador en varias tablas lleva el más caro de ellos. */",
    "export const PRECIOS_POR_MODELO = Object.freeze({",
    ...filas.map((f) => f.replace(/: \{ input: ([^,]+), output: ([^}]+) \},$/, ": Object.freeze({ input: $1, output: $2 }),")),
    "});",
    "",
    "/** Precio de un modelo sin precio conocido: el más caro de la lista (como el motor, core/precios.js). */",
    `export const PRECIO_DESCONOCIDO = Object.freeze({ input: ${mas.input}, output: ${mas.output} });`,
    "",
    "/**",
    " * Precio de un modelo por su identificador; sin identificador o sin precio, el más caro conocido.",
    " * @param {unknown} modelo",
    " * @returns {{ input: number, output: number }}",
    " */",
    "export function precioDe(modelo) {",
    "  return typeof modelo === \"string\" && Object.hasOwn(PRECIOS_POR_MODELO, modelo) ? PRECIOS_POR_MODELO[modelo] : PRECIO_DESCONOCIDO;",
    "}",
    "",
  ].join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { verificar } = leerOpcionesDeGenerador("generar-precios-guardian.mjs");
  const texto = await textoGenerado();
  if (verificar) {
    const actual = existsSync(DESTINO) ? readFileSync(DESTINO, "utf8").replace(/\r\n/g, "\n") : null;
    if (actual !== texto) {
      console.error("guardian/shared/precios-guardian.js no coincide con core/precios.js. Regenera con: node scripts/generar-precios-guardian.mjs");
      process.exit(1);
    }
    console.log("guardian/shared/precios-guardian.js al día con core/precios.js");
  } else {
    writeFileSync(DESTINO, texto);
    console.log("escrito guardian/shared/precios-guardian.js");
  }
}

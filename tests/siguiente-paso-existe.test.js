// @ts-check
/**
 * Mejora 1 (informe 802, fricción 10): lo que Fragua sugiere como siguiente paso existe. Recorre `commands/*.md` y los textos
 * de `cli/` y `core/` y falla si nombran una orden `/sdd.*` sin su archivo, un argumento que su orden ya no admite, o una
 * orden o suborden `fragua ...` que la CLI no tiene. Solo lee archivos. `skills/` lo cubre además `ordenes-citadas.test.js`.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
/** @param {string} dir @param {RegExp} ext @returns {string[]} */
const recorrer = (dir, ext) => readdirSync(join(ROOT, dir)).flatMap((n) => (statSync(join(ROOT, dir, n)).isDirectory() ? recorrer(`${dir}/${n}`, ext) : ext.test(n) ? [`${dir}/${n}`] : []));

const COMANDOS = new Set(readdirSync(join(ROOT, "commands")).filter((n) => n.endsWith(".md")).map((n) => n.slice(0, -3).normalize("NFC")));
const CLI = (() => {
  const src = leer("cli/index.js");
  const selector = src.slice(src.indexOf("switch (comando)"));
  return new Set([...selector.slice(0, selector.indexOf("default:")).matchAll(/case\s+"([^"]+)"\s*:/g)].map((m) => m[1]));
})();
/** Argumentos con nombre que admite cada orden; las que no están aquí reciben texto libre. */
const ARGUMENTOS = /** @type {Record<string, readonly string[]>} */ ({ "sdd.implementar": ["continuar", "revisar"] });
/** Subórdenes de la CLI. */
const SUBORDENES = /** @type {Record<string, readonly string[]>} */ ({
  aprobar: ["spec", "delegacion", "modo"], config: ["show", "get", "set", "validate"], diseno: ["comprobar", "pagina"],
  guardian: ["probar", "evaluar"], step: ["idea", "discovery", "ir", "design", "spec", "plan", "tasks", "code", "done"],
});
/** Citas que no sugieren ninguna orden. Cada una debe seguir haciendo falta. */
const EXCEPCIONES = /** @type {{ archivo: string, cita: string, motivo: string }[]} */ ([
  { archivo: "cli/comandos/doctor.js", cita: "fragua no", motivo: "prosa: «fragua» es el nombre del programa, no una orden" },
  { archivo: "core/instalacion/retirados.js", cita: "/sdd.optimizar-memoria", motivo: "lista de lo que ya se retiró, para avisar de restos" },
  ...["task", "node", "tests"].map((n) => ({ archivo: "core/telemetria/trazas.js", cita: `fragua ${n}`, motivo: "nombre de un tramo de las trazas, no una orden" })),
]);

/**
 * Lo que un texto sugiere y no existe.
 * @param {string} texto @returns {string[]}
 */
export function sugerenciasRotas(texto) {
  const t = texto.normalize("NFC");
  const malas = [];
  for (const m of t.matchAll(/(?<![\w./-])\/?(sdd\.[a-zñ]+(?:-[a-zñ]+)*)(?![\w-]|\.\w)(?: +(T\d{3}|[a-záéíóúñ]+(?=\s*(?:[`»"|]|—|$))))?/gmu)) {
    if (m[1] === "sdd.x") continue; // «/sdd.x»: la forma genérica, en explicaciones
    if (!COMANDOS.has(m[1])) malas.push(`/${m[1]}`);
    else if (m[2] && ARGUMENTOS[m[1]] && !ARGUMENTOS[m[1]].includes(m[2])) malas.push(`/${m[1]} ${m[2]}`);
  }
  for (const m of t.matchAll(/(?<![\w/.-])(?<!\bCLI )fragua ([a-z][a-z-]*)(?: +([a-z][a-z-]*))?/g)) {
    if (!CLI.has(m[1])) malas.push(`fragua ${m[1]}`);
    else if (m[2] && SUBORDENES[m[1]] && !SUBORDENES[m[1]].includes(m[2])) malas.push(`fragua ${m[1]} ${m[2]}`);
  }
  return malas;
}

/** El código sin comentarios de línea ni de bloque: solo cuenta lo que puede llegar a leer una persona. */
const sinComentarios = (/** @type {string} */ js) => js.replace(/^\s*\/\*[\s\S]*?\*\//gm, "").replace(/^\s*(\/\/|\*).*$/gm, "").replace(/\s\/\/ .*$/gm, "");

/** @param {string[]} archivos @param {(t: string) => string} [preparar] */
function rotasEn(archivos, preparar = (t) => t) {
  return archivos.flatMap((archivo) => sugerenciasRotas(preparar(leer(archivo)))
    .filter((cita) => !EXCEPCIONES.some((e) => e.archivo === archivo && e.cita === cita)).map((cita) => `${archivo}: «${cita}»`));
}

describe("el siguiente paso que se sugiere existe", () => {
  test("la búsqueda distingue lo que existe de lo que no", () => {
    assert.ok(COMANDOS.has("sdd.implementar") && CLI.has("aprobar"));
    assert.deepEqual(sugerenciasRotas("   /sdd.implementar T001  — ejecutar una\nSigue con `/sdd.inventada`.\n`fragua volar` y `fragua aprobar plan`"),
      ["/sdd.implementar T001", "/sdd.inventada", "fragua volar", "fragua aprobar plan"]);
    assert.deepEqual(sugerenciasRotas("`/sdd.implementar continuar`, `/sdd.diseñar`, .sdd/sdd.config.yaml, `fragua aprobar spec`, `fragua status`"), []);
  });

  test("commands/*.md", () => { assert.deepEqual(rotasEn(recorrer("commands", /\.md$/)), []); });

  test("los mensajes de la CLI y del motor", () => {
    const archivos = [...recorrer("cli", /\.js$/), ...recorrer("core", /\.js$/)];
    assert.ok(archivos.length > 100, `solo ${archivos.length} archivos`);
    assert.deepEqual(rotasEn(archivos, sinComentarios), []);
  });

  test("cada excepción sigue haciendo falta", () => {
    for (const e of EXCEPCIONES) assert.ok(e.motivo.length > 10 && sugerenciasRotas(leer(e.archivo)).includes(e.cita), `${e.archivo}: ${e.cita}`);
  });
});

// @ts-check
/**
 * J-09 (plan Fragua 2.0): el mapa de controles S1–S13 e I1–I8 cita pruebas que existen, y ningún documento dice que
 * Fragua cumpla un marco externo: como mucho, que un control «mapea a» él.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const DOC = "docs/SEGURIDAD-AGENTICA.md";

const mapa = () => leer(DOC).split(/^(?=## )/m).find((s) => s.startsWith("## Mapa de controles\n")) ?? "";
const filas = () => mapa().split("\n").filter((l) => /^\| [SI]\d+ \|/.test(l)).map((l) => l.split("|").map((c) => c.trim()));
const numeradas = (/** @type {string} */ letra, /** @type {number} */ n) => Array.from({ length: n }, (_, i) => `${letra}${i + 1}`);

describe("J-09: mapa de controles", () => {
  test("lista cerrada: S1–S13 e I1–I8, con su marco, su prueba y su estado", () => {
    assert.deepEqual(filas().map((f) => f[1]), [...numeradas("S", 13), ...numeradas("I", 8)]);
    for (const [, id, control, marco, prueba, estado] of filas()) {
      assert.ok(control && marco, id);
      assert.match(estado, /^(Con prueba|Parcial|Planificado)\b/, id);
      const citadas = [...prueba.matchAll(/`(tests\/[\w.-]+\.test\.js)`/g)].map((m) => m[1]);
      if (prueba === "Sin prueba automática") assert.doesNotMatch(estado, /^Con prueba/, id);
      else assert.ok(citadas.length > 0, `${id}: ni cita una prueba ni dice que no la hay`);
      for (const c of citadas) assert.ok(existsSync(join(RAIZ, c)), `${id}: ${c} no existe`);
    }
  });

  test("no trae órdenes ni pasos para reproducir un ataque", () => {
    assert.doesNotMatch(mapa(), /^```/m);
  });

  const MARCO = "(?:OWASP|NIST|SLSA|SSDF|MCP)\\b";
  const VERBO = "(?<!\\p{L})(?:cumpl\\p{L}*|conformes?|certificad\\p{L}*|alinead\\p{L}*)(?!\\p{L})";
  const PROHIBIDO = new RegExp(`${VERBO}[^.|;]{0,60}(?<!\\p{L})${MARCO}|(?<!\\p{L})${MARCO}[^.|;]{0,60}${VERBO}`, "iu");
  /** Sin lo que va entre comillas invertidas (nombres de archivo y de especificaciones) ni formato. @param {string} t */
  const plano = (t) => t.replace(/`[^`]*`/g, " ").replace(/\]\([^)]*\)/g, "]").replace(/\*/g, "");

  test("la búsqueda detecta las formas prohibidas (prueba de la prueba)", () => {
    for (const malo of ["Fragua cumple OWASP", "alineado con NIST", "certificado SLSA 3", "servidor MCP conforme", "conforme a SSDF"]) assert.match(plano(malo), PROHIBIDO, malo);
    for (const bueno of ["mapea a OWASP ASI01", "el modelo de amenazas de MCP. No es conforme con Spec Kit", "tests/x: `mcp-http-conforme`"]) assert.doesNotMatch(plano(bueno), PROHIBIDO, bueno);
  });

  test("ningún documento que viaja dice que cumple, es conforme, está certificado o alineado con un marco", () => {
    const FUERA = ["docs/informes/", "docs/analisis/", "docs/anuncio/", "docs/investigacion/", "docs/archivo/"];
    const recorrer = (/** @type {string} */ rel) => readdirSync(join(RAIZ, rel), { withFileTypes: true }).flatMap((e) => {
      const r = `${rel}/${e.name}`;
      return e.isDirectory() ? recorrer(r) : [r];
    });
    const docs = [...readdirSync(RAIZ).filter((n) => n.endsWith(".md") && n !== "CHANGELOG.md"), ...recorrer("docs").filter((r) => r.endsWith(".md") && !FUERA.some((f) => r.startsWith(f)))];
    const malos = docs.flatMap((d) => leer(d).split("\n").flatMap((l, i) => (PROHIBIDO.test(plano(l)) ? [`${d}:${i + 1} ${l.slice(0, 140)}`] : [])));
    assert.deepEqual(malos, []);
  });
});

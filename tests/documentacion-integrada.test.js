// @ts-check
/**
 * Spec 2026-12-04-documentacion-oficial-integrada: lo valioso de la documentación preparada aparte vive en docs/, con cifras
 * contadas contra el disco, rutas que existen y sin afirmaciones superadas. Que cada frase sea verdad no lo decide una prueba.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { MOTIVOS } from "../core/ciclo/estado.js";
import { CLAVES_HERRAMIENTA } from "../core/enrutador/perfiles.js";
import { LISTA, esNoPublicable, leerLista, motivoDeOmision } from "../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

const CATALOGO = "docs/CATALOGO-DE-FUNCIONALIDADES.md";
const NUEVOS = [
  CATALOGO,
  "docs/CASOS-DE-USO.md",
  "docs/PREGUNTAS-FRECUENTES.md",
  "docs/PARA-NO-TECNICOS.md",
  "docs/analisis/COMPARATIVA-2026-12-02.md",
];
const NO_PUBLICABLES = leerLista(leer(LISTA));
/** En una copia pública faltan los que la lista excluye; en el proyecto completo no se omite ninguno. */
const PRESENTES = NUEVOS.filter((d) => motivoDeOmision(RAIZ, d) === null);

/** @param {string} texto @param {RegExp} titulo */
function apartado(texto, titulo) {
  const trozo = texto.split(/^(?=## )/m).find((t) => titulo.test(t.split("\n")[0]));
  assert.ok(trozo, `falta el apartado ${titulo}`);
  return trozo;
}

/** Rutas del repositorio citadas entre comillas invertidas en las filas de tabla. @param {string} texto */
function rutasCitadas(texto) {
  const filas = texto.split("\n").filter((l) => l.startsWith("|"));
  const rutas = filas.flatMap((l) => [...l.matchAll(/`((?:core|cli|guardian|ui|commands|agents|skills|tests|docs|scripts|utils|hooks|anfitriones)\/[^`\s*<{]*)`/g)].map((m) => m[1]));
  return [...new Set(rutas)];
}

describe("CA-001: la documentación incorporada", () => {
  for (const d of NUEVOS.filter((x) => !PRESENTES.includes(x))) {
    test(`CA-001-01 y CA-001-05: ${d}`, { skip: String(motivoDeOmision(RAIZ, d)) }, () => {});
  }

  test("CA-001-01: existe, declara su tipo y está en el índice", () => {
    const indice = leer("docs/0-INDICE.md");
    for (const d of PRESENTES) {
      assert.ok(existsSync(join(RAIZ, d)), `falta ${d}`);
      assert.match(leer(d).split("\n").slice(0, 8).join("\n"), /^> Tipo: (Tutorial|Guía|Referencia|Explicación)/m, `${d} no declara su tipo`);
    }
    // Spec 2026-12-06-publicar-sin-enlaces-rotos, CA-001-06: un documento publicable no puede enlazar uno que no se publica;
    // el índice lo nombra como análisis interno. Lo publicable se sigue exigiendo enlazado.
    for (const d of NUEVOS) {
      const corto = d.replace(/^docs\//, "");
      if (!esNoPublicable(d, NO_PUBLICABLES)) assert.ok(indice.includes(`](${corto})`), `el índice no enlaza ${d}`);
      else assert.ok(indice.split("\n").some((l) => l.includes(`\`${corto}\``) && /análisis interno/i.test(l)), `el índice no nombra ${d} como análisis interno`);
    }
  });

  test("CA-001-02: las cifras de componentes y las dependencias coinciden con el disco", () => {
    const seccion = apartado(leer(CATALOGO), /Qué contiene/);
    const cifra = (/** @type {string} */ pieza) => Number(new RegExp(`^\\| ${pieza} \\| (\\d+)`, "m").exec(seccion)?.[1]);
    const md = (/** @type {string} */ c) => readdirSync(join(RAIZ, c)).filter((f) => f.endsWith(".md")).length;
    assert.equal(cifra("Agentes"), md("agents"));
    assert.equal(cifra("Comandos"), md("commands"));
    assert.equal(cifra("Skills"), readdirSync(join(RAIZ, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).length);
    assert.equal(cifra("Herramientas de código con perfil propio"), CLAVES_HERRAMIENTA.length);
    const deps = Object.keys(JSON.parse(leer("package.json")).dependencies ?? {});
    const fila = seccion.split("\n").find((l) => l.startsWith("| Dependencias de ejecución |"));
    assert.ok(fila, "falta la fila de dependencias");
    assert.equal(cifra("Dependencias de ejecución"), deps.length);
    for (const d of deps) assert.ok(fila.includes(`\`${d}\``), d);
  });

  test("CA-001-03: las rutas citadas en el catálogo y en las defensas existen", () => {
    const catalogo = rutasCitadas(leer(CATALOGO));
    const defensas = rutasCitadas(apartado(leer("docs/architecture.md"), /amenazas/i));
    assert.ok(catalogo.length > 30, `solo ${catalogo.length} rutas en el catálogo`);
    assert.ok(defensas.length > 5, `solo ${defensas.length} rutas en las defensas`);
    assert.deepEqual([...catalogo, ...defensas].filter((r) => !existsSync(join(RAIZ, r))), []);
  });

  test("CA-001-04: la guía del ciclo explica todos los motivos de pausa", () => {
    const seccion = apartado(leer("docs/ciclo-verificado.md"), /Cuando te pregunta/);
    const enTabla = [...seccion.matchAll(/^\| `([a-z_]+)` \|/gm)].map((m) => m[1]);
    assert.deepEqual([...enTabla].sort(), [...MOTIVOS].sort());
  });

  test("CA-001-05: sin afirmaciones superadas ni tablas de referencia copiadas", () => {
    const superadas = [/sqlite-wasm/i, /claude-hooks\//, /e656da5/, /ramas no fusionadas/i, /precios fijos en el hook/i, /LangGraph/,
      /por turnos[^\n|]*solo (funciona )?(con )?Anthropic/i, /sin nada, `anthropic`/, /12 (herramientas|claves)/i];
    for (const d of PRESENTES) {
      const t = leer(d);
      for (const r of superadas) assert.doesNotMatch(t, r, `${d}: ${r}`);
      assert.doesNotMatch(t, /^##+ .*(Códigos de salida|Variables de entorno)/m, `${d} copia una referencia`);
    }
  });
});

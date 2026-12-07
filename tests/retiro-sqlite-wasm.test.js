// @ts-check
/**
 * Retiro de `@sqlite.org/sqlite-wasm` y aviso de traducción (spec 2026-12-02-retiro-sqlite-wasm; ADR-33, propuesta).
 * El paquete declara las dependencias que usa y los documentos vigentes dicen lo mismo que `package.json`.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { motivoDeOmision } from "../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const paquete = JSON.parse(leer("package.json"));
const bloqueo = JSON.parse(leer("package-lock.json"));

/** Archivos de código bajo una carpeta, sin entrar en node_modules. */
function codigoDe(/** @type {string} */ carpeta) {
  const base = join(RAIZ, carpeta);
  if (!existsSync(base)) return [];
  /** @type {string[]} */ const salida = [];
  const recorrer = (/** @type {string} */ d) => {
    for (const nombre of readdirSync(d)) {
      if (nombre === "node_modules") continue;
      const ruta = join(d, nombre);
      if (statSync(ruta).isDirectory()) recorrer(ruta);
      else if (/\.(mjs|cjs|js)$/.test(nombre)) salida.push(ruta);
    }
  };
  recorrer(base);
  return salida;
}

describe("R001: la dependencia", () => {
  // El SDK pasó a opcional (spec 2026-12-04-sdk-anthropic-opcional, C-10): lo que esta prueba vigila es que no vuelva sqlite-wasm,
  // así que cuenta obligatorias y opcionales juntas
  test("CA-001-01: package.json declara solo @anthropic-ai/sdk (opcional) y acorn", () => {
    assert.deepEqual(Object.keys({ ...paquete.dependencies, ...paquete.optionalDependencies }).sort(), ["@anthropic-ai/sdk", "acorn"]);
  });

  test("CA-001-02: package-lock.json coincide y no guarda el paquete", () => {
    assert.deepEqual(Object.keys({ ...bloqueo.packages[""].dependencies, ...bloqueo.packages[""].optionalDependencies }).sort(), ["@anthropic-ai/sdk", "acorn"]);
    assert.deepEqual(Object.keys(bloqueo.packages).filter((k) => /sqlite-wasm/i.test(k)), []);
  });

  test("CA-001-03: ningún archivo de código nombra @sqlite.org", () => {
    const culpables = ["core", "cli", "guardian", "claude-hooks", "scripts"]
      .flatMap(codigoDe)
      .filter((f) => /@sqlite\.org/.test(readFileSync(f, "utf8")))
      .map((f) => f.slice(RAIZ.length + 1));
    assert.deepEqual(culpables, []);
  });

  const VIGENTES = [
    "CONTRIBUTING.md", "SECURITY.md", "docs/mapa-de-modulos.md",
    "docs/guia-desde-cero/02-estructura.md", "docs/guia-desde-cero/03-primer-recorrido.md",
    "docs/guia-desde-cero/05-fortalezas-debilidades-y-competencia.md",
    "docs/MERCADO-CLASIFICACION.md", "docs-site/assets/data.js",
  ];
  for (const doc of VIGENTES) {
    test(`CA-001-04: ${doc} no lista sqlite-wasm ni dice tres dependencias`, { skip: motivoDeOmision(RAIZ, doc) ?? false }, () => {
      const t = leer(doc);
      assert.doesNotMatch(t, /sqlite-wasm/i);
      assert.doesNotMatch(t, /tres dependencias|3 dependencias|three dependencies|3 \(<code>@anthropic/i);
    });
  }
  test("CA-001-04: la nota de migración dice que son dos y que la que no se usaba se retiró (ADR-33)", () => {
    const t = leer("docs/MIGRACION-5.0.md");
    assert.doesNotMatch(t, /tres dependencias/i);
    assert.match(t, /dependencias de ejecución son dos[^\n]*sqlite-wasm[^\n]*se retiró[^\n]*ADR-33/);
  });
  test("CA-001-04: el mapa de módulos dice que son dos", () => {
    // Integración del 2026-12-04: el cliente del proveedor pasó a opcional y el mapa lo dice así. Se sigue midiendo lo mismo:
    // son dos, las dos nombradas, y la retirada no vuelve.
    const mapa = leer("docs/mapa-de-modulos.md");
    const linea = mapa.split("\n").find((l) => /Solo hay dos dependencias de npm/.test(l)) ?? "";
    assert.match(linea, /`acorn`/);
    assert.match(linea, /`@anthropic-ai\/sdk`/);
    assert.doesNotMatch(linea, /sqlite/);
  });

  for (const doc of ["docs/analisis/DOFA-2026-11-28.md", "docs/informes/SEGURIDAD-CIBER.md", "docs/PROBLEMAS-CONOCIDOS.md"]) {
    // Spec 2026-12-06-publicar-sin-enlaces-rotos, CA-001-05: solo en una copia pública, y solo para lo que la lista excluye
    test(`CA-001-05: ${doc} conserva su texto y lleva la nota de superado por el retiro`, { skip: motivoDeOmision(RAIZ, doc) ?? false }, () => {
      const t = leer(doc);
      assert.match(t, /sqlite-wasm/, "el documento con fecha conserva lo que dijo");
      assert.match(t, /Superado[^\n]*ADR-33|ADR-33[^\n]*superado/i);
    });
  }

  test("CA-001-06: el ADR-33 sigue en propuesta y lleva la nota de la orden del dueño", () => {
    const t = leer(".sdd/arquitectura/ADR-33-retirada-de-sqlite-wasm.md");
    assert.match(t, /^> Estado: propuesta\b/m);
    assert.match(t, /2026-12-02[^\n]*(dueño|propietario)[^\n]*(ordenó|ordenado)[^\n]*(retir)/i);
    assert.match(t, /(cambio de estado|pasar a `?aceptada`?)[^\n]*(dueño|suyo)|(dueño|suyo)[^\n]*(cambio de estado|aceptada)/i);
  });

  // La enmienda 1.2.0 (ADR-61, aceptada por el dueño el 2026-12-03) quitó la cifra: ahora remite a lo que declara el paquete
  test("CA-001-07: la constitución no fija una cifra de dependencias que pueda desfasarse", () => {
    const t = leer(".sdd/memoria/constitucion.md");
    assert.match(t, /sus dependencias de ejecución son las que declara `package.json`/);
    assert.doesNotMatch(t, /el paquete tiene dos dependencias/);
  });
});

describe("R002: aviso de traducción no revisada", () => {
  for (const en of ["README.en.md", "QUICK-START.en.md"]) {
    test(`CA-002-01: ${en} empieza por el aviso de traducción no revisada`, () => {
      const primera = leer(en).split("\n")[0];
      assert.match(primera, /Machine-assisted translation, not reviewed by a person; the Spanish text prevails/);
    });
  }
});

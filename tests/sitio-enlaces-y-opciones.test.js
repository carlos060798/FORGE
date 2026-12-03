// @ts-check
/**
 * Spec 2026-12-01-pruebas-que-detectan-2, CA-003-01 y CA-003-02.
 * (1) Un enlace a una carpeta del sitio se comprueba igual con y sin barra final, y vale solo si la carpeta tiene `index.html`.
 * (2) `--registrar` y `--exigir-revision` se rechazan cada una POR SEPARADO con un modo distinto de comprobar.
 * Lo mutó el barrido V2: `||` por `&&` en ambos sitios sobrevivía a toda la suite.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { comprobarSitio } from "../core/sitio/comprobar.js";
import { leerOpciones } from "../cli/comandos/comprobar-sitio.js";

const pagina = (/** @type {string} */ cuerpo) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>T</title></head>
<body>${cuerpo}</body></html>
`;

/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** @param {Record<string, string>} archivos */
function sitio(archivos) {
  const d = mkdtempSync(join(tmpdir(), "fragua-enl-"));
  creadas.push(d);
  for (const [n, c] of Object.entries(archivos)) {
    mkdirSync(dirname(join(d, n)), { recursive: true });
    writeFileSync(join(d, n), c);
  }
  return d;
}
/** Los códigos de error de enlace de un sitio cuya portada enlaza a `href`. */
function erroresDeEnlace(/** @type {string} */ href, /** @type {Record<string, string>} */ resto) {
  const r = comprobarSitio(sitio({ "index.html": pagina(`<a href="${href}">x</a>`), ...resto }), {});
  return r.errores.filter((e) => e.codigo.startsWith("enlace")).map((e) => e.codigo);
}

describe("enlaces a carpetas del sitio (CA-003-01)", () => {
  const CON_INDEX = { "secciones/index.html": pagina("<p>s</p>") };
  const SIN_INDEX = { "secciones/otra.html": pagina("<p>o</p>") };

  test("con barra final y con index.html en la carpeta: sin error", () => {
    assert.deepEqual(erroresDeEnlace("secciones/", CON_INDEX), []);
  });
  test("SIN barra final y con index.html en la carpeta: sin error (el servidor sirve la carpeta)", () => {
    assert.deepEqual(erroresDeEnlace("secciones", CON_INDEX), []);
  });
  test("con barra final y sin index.html: enlace roto", () => {
    assert.deepEqual(erroresDeEnlace("secciones/", SIN_INDEX), ["enlace_roto"]);
  });
  test("sin barra final y sin index.html: enlace roto (la carpeta existe pero no tiene portada)", () => {
    assert.deepEqual(erroresDeEnlace("secciones", SIN_INDEX), ["enlace_roto"]);
  });
  test("un nombre que no es carpeta ni archivo del sitio: enlace roto, con y sin barra", () => {
    assert.deepEqual(erroresDeEnlace("nada", CON_INDEX), ["enlace_roto"]);
    assert.deepEqual(erroresDeEnlace("nada/", CON_INDEX), ["enlace_roto"]);
  });
  test("un archivo existente se resuelve como archivo, no como carpeta", () => {
    assert.deepEqual(erroresDeEnlace("otra.html", { "otra.html": pagina("<p>o</p>") }), []);
  });
  test("la raíz del sitio como destino (./) resuelve a su index.html", () => {
    assert.deepEqual(erroresDeEnlace("./", {}), []);
  });
  test("desde una subcarpeta, un enlace relativo a otra carpeta sin barra final también se resuelve", () => {
    const d = sitio({
      "index.html": pagina('<a href="a/p.html">a</a>'),
      "a/p.html": pagina('<a href="../b">b</a>'),
      "b/index.html": pagina("<p>b</p>"),
    });
    assert.deepEqual(comprobarSitio(d, {}).errores.filter((e) => e.codigo.startsWith("enlace")), []);
  });
});

describe("--registrar y --exigir-revision solo se usan al comprobar (CA-003-02)", () => {
  const MODOS = [
    ["--copia"],
    ["--pruebas-manuales"],
    ["--marcar", "abre-bien-en-el-movil", "--si", "--quien", "Ana"],
    ["--declarar", "abre-bien-en-el-movil", "--si", "--quien", "Ana", "--literal", "sí, se ve bien"],
  ];
  const nombre = (/** @type {string[]} */ m) => m[0];

  for (const modo of MODOS) {
    test(`${nombre(modo)} sin opciones de comprobación: sin error`, () => {
      assert.equal(/** @type {any} */ (leerOpciones(modo)).error, undefined);
    });
    test(`${nombre(modo)} con --registrar sola: error`, () => {
      const r = /** @type {any} */ (leerOpciones([...modo, "--registrar"]));
      assert.match(String(r.error), /--registrar y --exigir-revision solo se usan al comprobar/);
    });
    test(`${nombre(modo)} con --exigir-revision sola: error`, () => {
      const r = /** @type {any} */ (leerOpciones([...modo, "--exigir-revision"]));
      assert.match(String(r.error), /--registrar y --exigir-revision solo se usan al comprobar/);
    });
    test(`${nombre(modo)} con las dos: error`, () => {
      const r = /** @type {any} */ (leerOpciones([...modo, "--registrar", "--exigir-revision"]));
      assert.match(String(r.error), /--registrar y --exigir-revision solo se usan al comprobar/);
    });
  }

  test("al comprobar (sin modo) se aceptan por separado y juntas", () => {
    for (const extra of [["--registrar"], ["--exigir-revision"], ["--registrar", "--exigir-revision"]]) {
      const r = /** @type {any} */ (leerOpciones(extra));
      assert.equal(r.error, undefined, extra.join(" "));
      assert.equal(r.modo, "comprobar");
      assert.equal(r.registrar, extra.includes("--registrar"));
      assert.equal(r.exigirRevision, extra.includes("--exigir-revision"));
    }
  });
});

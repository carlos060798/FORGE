// @ts-check
/**
 * Spec 2026-12-04-ci-rama-de-pruebas: CA-001-01, CA-001-02, CA-001-03, CA-001-04
 * Se comprueba el texto de los flujos: que se ejecuten de verdad en GitHub solo se ve subiendo la rama.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ f) => readFileSync(join(RAIZ, ".github", "workflows", f), "utf8").replace(/\r\n/g, "\n")
  .split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");

/** Texto de un trabajo. @param {string} yaml @param {string} id */
function trabajo(yaml, id) {
  const m = new RegExp(`^ {2}${id}:\\n((?: {4}.*\\n| *\\n)+)`, "m").exec(yaml + "\n");
  assert.ok(m, `falta el trabajo ${id}`);
  return m[1];
}

/** Órdenes de los pasos de un flujo. @param {string} yaml */
function ordenes(yaml) {
  const lineas = yaml.split("\n");
  const salida = [];
  for (let i = 0; i < lineas.length; i++) {
    const m = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lineas[i]);
    if (!m) continue;
    if (m[2] !== "|") { salida.push(m[2]); continue; }
    const sangria = m[1].length;
    const bloque = [];
    for (i++; i < lineas.length && (lineas[i].trim() === "" || (/^\s*/.exec(lineas[i])?.[0].length ?? 0) > sangria); i++) bloque.push(lineas[i]);
    i--;
    salida.push(bloque.join("\n"));
  }
  return salida;
}

describe("CI de la rama de pruebas", () => {
  const ci = leer("ci.yml");

  test("CA-001-01: se dispara con push y solicitudes hacia pruebas/**, además de a mano", () => {
    for (const disparo of ["push", "pull_request"]) {
      const m = new RegExp(`^ {2}${disparo}:\\n {4}branches: \\[([^\\]]*)\\]`, "m").exec(ci);
      assert.ok(m, disparo);
      for (const r of ["main", "desarrollo", '"pruebas/**"']) assert.ok(m[1].split(",").map((x) => x.trim()).includes(r), `${disparo}: falta ${r}`);
    }
    assert.match(ci, /^ {2}workflow_dispatch:/m);
  });

  test("CA-001-02: la matriz de versiones no se cancela en cadena", () => {
    assert.match(trabajo(ci, "test"), /^ {6}fail-fast: false$/m);
  });

  test("CA-001-03: si la suite falla, su registro completo se sube, con un nombre distinto por trabajo", () => {
    const nombres = [];
    for (const [id, registro] of [["test", "prueba-linux.log"], ["test-windows", "prueba-windows.log"]]) {
      const pasos = trabajo(ci, id).split(/^ {6}- name: /m);
      const subida = pasos.find((p) => /upload-artifact@/.test(p));
      assert.ok(subida, id);
      assert.match(subida, /if: failure\(\)/);
      assert.match(subida, new RegExp(`path: ${registro.replace(".", "\\.")}`));
      nombres.push(/name: (registro-[^\n]+)/.exec(subida)?.[1]);
    }
    assert.equal(new Set(nombres).size, 2);
    assert.match(String(nombres[0]), /matrix\.node-version/);
  });

  test("CA-001-04: las evals con modelo solo a mano, pedidas, con tope y sin expresiones pegadas en órdenes", () => {
    const y = leer("evals-modelo-real.yml");
    const disparos = /^on:\n((?: {2}.*\n|\n)+)/m.exec(y)?.[1] ?? "";
    assert.deepEqual([...disparos.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]), ["workflow_dispatch"]);
    assert.match(disparos, /^ {6}evals:\n(?: {8}.*\n)*? {8}default: false$/m);
    const j = trabajo(y, "evals");
    assert.match(j, /^ {4}if: inputs\.evals$/m);
    assert.match(j, /npm run evals -- --tope "\$TOPE"/);
    assert.match(j, /evals\/resultados\//);
    assert.match(j, /upload-artifact@/);
    for (const o of ordenes(y)) assert.doesNotMatch(o, /\$\{\{/, o);
  });
});

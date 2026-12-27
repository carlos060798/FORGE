// @ts-check
/**
 * E4-06: en guiado solo se ofrece lo que tiene una construcción completa registrada; en técnico decide la persona, Fragua
 * avisa una vez y no cambia la elección.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { avisoDeTecnologia, construccionesRegistradas } from "../core/modos/ofrecible.js";
import { leerEjecucion } from "../core/aprobacion-ejecucion.js";
import { detectStack } from "../core/stack-detector.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** @param {string} config @param {string} lenguaje */
function proyecto(config, lenguaje) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e406-")));
  creadas.push(d);
  for (const [rel, texto] of Object.entries({
    ".sdd/estado.json": JSON.stringify({ spec_activa: "s1" }),
    ".sdd/sdd.config.yaml": config,
    ".sdd/especificaciones/s1/decision-tecnica.yaml": `lenguaje: ${lenguaje}\n`,
  })) {
    mkdirSync(dirname(join(d, rel)), { recursive: true });
    writeFileSync(join(d, rel), texto);
  }
  return d;
}
const veces = (/** @type {string} */ t, /** @type {RegExp} */ r) => [...t.matchAll(r)].length;

describe("E4-06: la lista de lo ofrecible", () => {
  test("cada entrada cita un documento que existe y que nombra el caso", () => {
    const lista = construccionesRegistradas();
    assert.ok(lista.length >= 1);
    for (const c of lista) {
      assert.ok(existsSync(join(RAIZ, c.evidencia)), c.evidencia);
      assert.ok(readFileSync(join(RAIZ, c.evidencia), "utf8").includes(`| ${c.caso} |`), c.caso);
    }
  });
  test("la skill no ofrece en guiado nada que no esté en la lista", () => {
    assert.deepEqual(construccionesRegistradas().map((c) => c.lenguaje), ["javascript"]);
    assert.match(readFileSync(join(RAIZ, "skills", "eleccion-tecnologia", "SKILL.md"), "utf8"), /JavaScript con HTML y CSS, sin marco \|[^\n]*única con construcción completa/);
  });
});

describe("E4-06: el aviso según la ruta", () => {
  test("guiado: lo probado se explica en una frase; lo no probado no se ofrece", () => {
    assert.match(String(avisoDeTecnologia("guiado", "javascript")), /construcción completa registrada/);
    const no = String(avisoDeTecnologia("guiado", "python"));
    assert.match(no, /solo ofrece/);
    assert.match(no, /javascript/);
  });
  test("técnico: avisa solo de lo que no verifica y no cambia la elección", () => {
    assert.equal(avisoDeTecnologia("tecnico", "javascript"), null);
    assert.match(String(avisoDeTecnologia("tecnico", "python")), /no se cambia/);
  });
  test("sitio estático: no hay construcción que acreditar", () => {
    assert.equal(avisoDeTecnologia("guiado", "estatico"), null);
  });
  test("se avisa una vez, al firmar, y la elección de la persona no se altera", () => {
    const d = proyecto("ruta: tecnico\n", "python");
    assert.equal(veces(leerEjecucion(d, { env: {} }).resumen, /construcción completa registrada/g), 1);
    assert.equal(detectStack(d).lenguaje, "python");
    assert.match(leerEjecucion(proyecto("perfil: experto\n", "go"), { env: {} }).resumen, /no se cambia/);
    assert.match(leerEjecucion(proyecto("", "go"), { env: {} }).resumen, /solo ofrece/);
  });
});

// @ts-check
/** CA-001-11 (E2-03): `npm test` sin script que ejecute pruebas no vale como rojo y no se paga al implementador. */

import "./helpers-sin-residuos.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { ejecutar, escenario, lineas, matarPendientes, reglas } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { problemaConOrdenDePruebas } from "../core/stack-detector.js";

const DE_NPM_INIT = 'echo "Error: no test specified" && exit 1';
const paquete = (/** @type {any} */ scripts) => {
  const cwd = mkdtempSync(join(tmpdir(), "ca11-"));
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: "x", ...(scripts === undefined ? {} : { scripts }) }));
  return cwd;
};

describe("CA-001-11: qué orden no sirve como prueba", () => {
  for (const [caso, scripts] of /** @type {[string, any][]} */ ([["sin scripts", undefined], ["sin test", { build: "x" }], ["el de npm init", { test: DE_NPM_INIT }], ["vacío", { test: "  " }]])) {
    test(caso, () => assert.match(problemaConOrdenDePruebas(paquete(scripts), "npm test") ?? "", /package\.json[^]*"test": "node --test"/));
  }
  test("las otras formas de escribirla también, y las que apuntan a otro paquete o a otro script no se miran", () => {
    for (const orden of ["npm t", "npm run test", "npm test --silent", "npm test -- --watch=false"]) assert.ok(problemaConOrdenDePruebas(paquete(undefined), orden), orden);
    for (const orden of ["npm run t", "npm run test:unit", "npm test --workspaces", "npm test -w api", "npm test --prefix api"]) assert.equal(problemaConOrdenDePruebas(paquete(undefined), orden), null, orden);
  });
  test("con la decisión JavaScript y otro manifiesto, sin package.json tampoco hay script", () => {
    const cwd = mkdtempSync(join(tmpdir(), "ca11-"));
    mkdirSync(join(cwd, ".sdd", "especificaciones", "s1"), { recursive: true });
    writeFileSync(join(cwd, ".sdd", "estado.json"), JSON.stringify({ spec_activa: "s1" }));
    writeFileSync(join(cwd, ".sdd", "especificaciones", "s1", "decision-tecnica.yaml"), "lenguaje: javascript\n");
    assert.match(problemaConOrdenDePruebas(cwd, "npm test") ?? "", /script «test»/);
  });
  test("un script propio vale, y las órdenes de otros ejecutores no se miran", () => {
    assert.equal(problemaConOrdenDePruebas(paquete({ test: "node --test" }), "npm test"), null);
    const conBom = paquete(undefined);
    writeFileSync(join(conBom, "package.json"), `\uFEFF${JSON.stringify({ scripts: { test: "node --test" } })}`);
    assert.equal(problemaConOrdenDePruebas(conBom, "npm test"), null, "npm lee un manifiesto con BOM");
    for (const orden of ["npx vitest run", "npx jest", "npx mocha", "node --test", "python -m pytest"]) assert.equal(problemaConOrdenDePruebas(paquete(undefined), orden), null);
  });
});

describe("CA-001-11: `run` se detiene sin llamar al implementador", () => {
  afterEach(() => matarPendientes());

  for (const modo of ["bloque", "turnos"]) {
    for (const [caso, scripts] of /** @type {[string, any][]} */ ([["sin script test", {}], ["script de npm init", { test: DE_NPM_INIT }]])) {
      test(`${modo}, ${caso}`, async () => {
        const e = escenario({ mutacion: "no" });
        writeFileSync(join(e.dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts }));
        appendFileSync(join(e.dir, ".sdd", "sdd.config.yaml"), `  implementador: ${modo}\n`);
        // Con guion de conversación el proveedor de pruebas admite herramientas: el modo por turnos llega al ciclo
        writeFileSync(e.guion, JSON.stringify({ completar: reglas(), conversar: [], registro: e.llamadas }));
        aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
        const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
        assert.equal(r.codigo, 3, r.salida);
        assert.match(r.salida, /no tiene un script «test»[^]*"test": "node --test"/);
        // Solo el planificador: ni el agente de pruebas ni el implementador
        assert.equal(lineas(e.llamadas).filter((l) => l.fase === "inicio").length, 1, r.salida);
      });
    }
  }
});

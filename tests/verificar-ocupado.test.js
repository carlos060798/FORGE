// @ts-check
/**
 * P13 y P12 (E1-10, contrato resultado-verificar 1.6): «ocupado» no es «infraestructura». Con otra verificación en curso
 * en el mismo proyecto, la segunda devuelve el veredicto `ocupado`, sale con 16 (no con 4), lleva el motivo de máquina
 * `motivoCodigo` y no deja registro. El resultado valida contra el esquema publicado, y el validador propio entiende las
 * palabras con que el esquema ata cada veredicto a su código (allOf, if, then).
 * Docker falso; ningún modelo.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { carpetaDeVerificacion } from "../core/verificar/index.js";
import { adquirir } from "../core/ciclo/candado.js";
import { CODIGOS, VEREDICTOS, crearResultado } from "../core/verificar/resultado.js";
import { validar } from "../core/contrato/validar.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const esquema = JSON.parse(readFileSync(join(RAIZ, "docs", "contrato", "resultado-verificar.schema.json"), "utf8"));
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-ocupado-")));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 3 }));

describe("ocupado", () => {
  test("el 16 es suyo: ningún otro código de verificar ni de run lo usa", async () => {
    assert.equal(CODIGOS.OCUPADO, 16);
    assert.equal(Object.values(CODIGOS).filter((c) => c === 16).length, 1);
    const { SALIDA, SALIDA_SIN_HERRAMIENTAS } = await import("../core/engine-cli.js");
    assert.ok(!Object.values(SALIDA).includes(16) && SALIDA_SIN_HERRAMIENTAS !== 16);
    assert.ok(VEREDICTOS.includes(/** @type {any} */ ("ocupado")));
  });

  test("segunda verificación con la primera en curso: ocupado, salida 16, motivoCodigo, sin registro", () => {
    const dir = join(base, "p", "proyecto");
    mkdirSync(join(dir, "tests"), { recursive: true });
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test" } }));
    writeFileSync(join(dir, "tests", "a.test.js"), `import {test} from "node:test"; test("ok", () => {});`);
    const temporal = join(base, "p", "tmp");
    mkdirSync(temporal, { recursive: true });
    const raiz = carpetaDeVerificacion(dir, temporal);
    mkdirSync(raiz, { recursive: true });
    const liberar = adquirir(join(raiz, "verificar.lock"), "La verificación de este proyecto");   // la «primera», en curso
    try {
      const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
      const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, "--json", "--registrar"], {
        encoding: "utf8", timeout: 120_000,
        env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(base, "home"), ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "" },
      });
      assert.equal(r.status, 16, r.stdout + r.stderr);
      const j = JSON.parse(r.stdout);
      assert.equal(j.veredicto, "ocupado");
      assert.equal(j.codigoSalida, 16);
      assert.notEqual(j.codigoSalida, CODIGOS.SIN_AISLAMIENTO);
      assert.equal(j.motivoCodigo, "verificacion_en_curso");
      assert.deepEqual(validar(esquema, j), []);
      assert.equal(existsSync(join(dir, ".sdd", "verificaciones")), false, "no se registra algo que no se ejecutó");
    } finally { liberar(); }
  });
});

describe("contrato 1.6", () => {
  test("cada veredicto del código valida y su código queda atado por el esquema", () => {
    for (const v of VEREDICTOS) assert.deepEqual(validar(esquema, crearResultado({ veredicto: v })), [], v);
    const ok = crearResultado({ veredicto: "ocupado" });
    assert.notDeepEqual(validar(esquema, { ...ok, codigoSalida: 4 }), [], "ocupado con 4 no valida");
    assert.notDeepEqual(validar(esquema, { ...crearResultado({ veredicto: "infraestructura" }), codigoSalida: 16 }), []);
  });

  test("motivoCodigo es abierto: un valor nuevo bien formado vale; uno mal formado no", () => {
    const r = crearResultado({ veredicto: "infraestructura", motivoCodigo: "un_motivo_que_aun_no_existe" });
    assert.deepEqual(validar(esquema, r), []);
    assert.notDeepEqual(validar(esquema, { ...r, motivoCodigo: "Con Espacios" }), []);
  });

  test("validador: allOf, anyOf, oneOf, not, if/then/else", () => {
    const s = { type: "object", allOf: [{ if: { properties: { a: { const: 1 } }, required: ["a"] }, then: { required: ["b"] }, else: { not: { required: ["b"] } } }] };
    assert.deepEqual(validar(s, { a: 1, b: 2 }), []);
    assert.notDeepEqual(validar(s, { a: 1 }), []);
    assert.deepEqual(validar(s, { a: 2 }), []);
    assert.notDeepEqual(validar(s, { a: 2, b: 1 }), []);
    assert.deepEqual(validar({ anyOf: [{ type: "string" }, { type: "null" }] }, null), []);
    assert.notDeepEqual(validar({ anyOf: [{ type: "string" }, { type: "null" }] }, 1), []);
    assert.deepEqual(validar({ oneOf: [{ minimum: 0 }, { maximum: -1 }] }, 3), []);
    assert.notDeepEqual(validar({ oneOf: [{ minimum: 0 }, { minimum: 1 }] }, 3), [], "oneOf con dos que valen no vale");
    assert.throws(() => validar({ allOf: {} }, 1), /allOf/);
    assert.throws(() => validar({ then: { $ref: "#" } }, 1), /palabra clave no soportada/);
  });
});

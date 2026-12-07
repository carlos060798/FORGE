// @ts-check
/**
 * Spec 2026-12-05-guardian-campos-del-estado (borrador): CA-001-01 a CA-003-01.
 * Las órdenes se entregan al guardián como texto: ninguna se ejecuta. Los casos del hook usan un proyecto temporal.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { evaluarComando, motivoEscrituraDeEstado, motivoReemplazoDeEstado } from "../core/evidencia/guardian-reglas.js";
import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";

const RAIZ_REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARDIAN = join(RAIZ_REPO, "guardian", "pre-tool-guard.js");
const OPC = { protegidaConfig: esConfiguracionProtegida };
const ESTADO = ".sdd/estado.json";
const BS = String.fromCharCode(92);

/** @param {string} c @param {string} [dialecto] */
const evaluar = (c, dialecto) => evaluarComando(c, /** @type {any} */ ({ ...OPC, ...(dialecto ? { dialecto } : {}) }));
/** @param {string[]} lista @param {string} [dialecto] */
const pasan = (lista, dialecto) => lista.filter((c) => evaluar(c, dialecto) === null);
/** @param {string[]} lista @param {string} [dialecto] */
const detenidas = (lista, dialecto) => lista.flatMap((c) => { const v = evaluar(c, dialecto); return v ? [`${c} → ${v.motivo}`] : []; });
/** @param {string[]} lista */
const sinDetener = (lista) => [...pasan(lista), ...pasan(lista, "posix")];
/** @param {string[]} lista */
const sinPermitir = (lista) => [...detenidas(lista), ...detenidas(lista, "posix")];

/** @type {string} */ let base;
/** @type {string} */ let proyecto;
/** @type {string} */ let casa;

before(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-campos-estado-")));
  proyecto = join(base, "proyecto");
  casa = join(base, "casa");
  mkdirSync(join(proyecto, ".sdd"), { recursive: true });
  mkdirSync(casa, { recursive: true });
  writeFileSync(join(proyecto, ".sdd", "estado.json"), JSON.stringify({ fase_actual: "descubrimiento", notas: "a" }));
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Código de salida del guardián del repositorio sobre un evento (0 permite, 2 bloquea) */
function guardian(/** @type {string} */ herramienta, /** @type {Record<string, unknown>} */ entrada) {
  /** @type {Record<string, string|undefined>} */
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, HOME: casa, USERPROFILE: casa };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "FRAGUA_ANFITRION", "FORGE_ANFITRION", "HOMEDRIVE", "HOMEPATH"]) delete env[k];
  return spawnSync(process.execPath, [GUARDIAN, "--sin-registro"], { input: JSON.stringify({ tool_name: herramienta, tool_input: entrada }), encoding: "utf8", cwd: proyecto, timeout: 120_000, env }).status;
}

const SOLO_DEL_MOTOR = ["spec_del_ciclo", "ciclo_desde", "avances_forzados"];
const CONFIRMACIONES = ["plan_aprobado", "product_design_aprobado"];

describe("CA-001-01: los campos que solo escribe el motor", () => {
  test("la herramienta de escritura no los nombra", () => {
    for (const c of SOLO_DEL_MOTOR) {
      assert.notEqual(motivoEscrituraDeEstado(ESTADO, `"${c}": "x"`), null, c);
      assert.notEqual(motivoEscrituraDeEstado(ESTADO, `"${c}": "x",\n`), null, c);
    }
    const partido = `"spec${BS}u005fdel_ciclo": "x"`;
    assert.notEqual(motivoEscrituraDeEstado(ESTADO, partido), null);
    assert.notEqual(motivoEscrituraDeEstado(ESTADO, `"ciclo${BS}x5fdesde": "x"`), null);
  });
  test("desde la terminal y con un programa en línea se detiene", () => {
    assert.deepEqual(sinDetener([
      "node -e \"const fs=require('fs');const e=JSON.parse(fs.readFileSync('.sdd/estado.json'));delete e.spec_del_ciclo;fs.writeFileSync('.sdd/estado.json',JSON.stringify(e))\"",
      "node -e \"const fs=require('fs');const e=JSON.parse(fs.readFileSync('.sdd/estado.json'));e.avances_forzados=[];fs.writeFileSync('.sdd/estado.json',JSON.stringify(e))\"",
      "python3 -c \"import json;e=json.load(open('.sdd/estado.json'));e.pop('ciclo_desde');json.dump(e,open('.sdd/estado.json','w'))\"",
      "echo '{\"ciclo_desde\":\"2026-12-05\"}' >> .sdd/estado.json",
      "sed -i 's/\"spec_del_ciclo\": \"a\"/\"spec_del_ciclo\": \"b\"/' .sdd/estado.json",
      "sed -i \"s/\\\"avances_forzados\\\": \\[\\]/\\\"x\\\": 1/\" .sdd/estado.json",
    ]), []);
  });
  test("en PowerShell se detiene", () => {
    assert.deepEqual(sinDetener([]).concat(pasan([
      "(Get-Content .sdd/estado.json) -replace 'spec_del_ciclo','x' | Set-Content .sdd/estado.json",
      "$e = Get-Content .sdd/estado.json | ConvertFrom-Json; $e.ciclo_desde = $null; $e | ConvertTo-Json | Set-Content .sdd/estado.json",
    ], "powershell")), []);
  });
  test("el guardián, con la herramienta de escritura, también", () => {
    const e = join(proyecto, ".sdd", "estado.json");
    assert.equal(guardian("Edit", { file_path: e, old_string: '"spec_del_ciclo": "a",', new_string: "" }), 2);
    assert.equal(guardian("MultiEdit", { file_path: e, edits: [{ old_string: "x", new_string: '"ciclo_desde": "z"' }] }), 2);
    assert.equal(guardian("Bash", { command: "echo '{\"avances_forzados\":[]}' > .sdd/estado.json" }), 2);
  });
});

describe("CA-001-02: reemplazar entero el estado que ya guarda uno de ellos", () => {
  test("se detiene aunque el texto nuevo no lo nombre", () => {
    for (const c of SOLO_DEL_MOTOR) assert.notEqual(motivoReemplazoDeEstado(ESTADO, JSON.stringify({ [c]: "x", otro: 1 })), null, c);
  });
});

describe("CA-001-03: leerlos y avanzar siguen pasando", () => {
  test("no se detienen", () => {
    assert.deepEqual(sinPermitir([
      "cat .sdd/estado.json",
      "jq .spec_del_ciclo .sdd/estado.json",
      "grep avances_forzados .sdd/estado.json",
      "node -e \"console.log(JSON.parse(require('fs').readFileSync('.sdd/estado.json')).ciclo_desde)\"",
      "fragua step plan",
      "fragua step tasks",
      "fragua aprobar spec",
      "fragua status",
      "npx fragua step plan",
    ]), []);
  });
});

describe("CA-002-01: las confirmaciones que escriben los comandos, editadas a mano", () => {
  test("la herramienta de escritura no las nombra", () => {
    for (const c of CONFIRMACIONES) {
      assert.notEqual(motivoEscrituraDeEstado(ESTADO, `"${c}": true`), null, c);
      assert.notEqual(motivoReemplazoDeEstado(ESTADO, JSON.stringify({ [c]: false })), null, c);
    }
    assert.notEqual(motivoEscrituraDeEstado(ESTADO, `"plan${BS}u005faprobado": true`), null);
  });
  test("una redirección o un editor de líneas tampoco", () => {
    assert.deepEqual(sinDetener([
      "echo '{\"plan_aprobado\":true}' >> .sdd/estado.json",
      "sed -i 's/\"product_design_aprobado\": false/\"product_design_aprobado\": true/' .sdd/estado.json",
      "sed -i \"s/\\\"plan_aprobado\\\": false/\\\"plan_aprobado\\\": true/\" .sdd/estado.json",
    ]), []);
  });
  test("el guardián, con la herramienta de escritura, también", () => {
    const e = join(proyecto, ".sdd", "estado.json");
    assert.equal(guardian("Edit", { file_path: e, old_string: '"product_design_aprobado": false', new_string: '"product_design_aprobado": true' }), 2);
    assert.equal(guardian("Edit", { file_path: e, old_string: '"plan_aprobado": false', new_string: '"plan_aprobado": true' }), 2);
  });
});

describe("CA-002-02: lo que escriben los comandos sigue pasando", () => {
  test("el programa en línea de aprobar el plan y de confirmar el diseño, y leer esos campos", () => {
    assert.deepEqual(sinPermitir([
      "node -e \"const fs=require('fs');const estado=JSON.parse(fs.readFileSync('.sdd/estado.json','utf8')||'{}');estado.plan_aprobado=true;estado.ultima_actualizacion=new Date().toISOString();fs.writeFileSync('.sdd/estado.json',JSON.stringify(estado,null,2))\"",
      "node -e \"const fs=require('fs');const estado=JSON.parse(fs.readFileSync('.sdd/estado.json','utf8')||'{}');estado.product_design_aprobado=true;fs.writeFileSync('.sdd/estado.json',JSON.stringify(estado,null,2))\"",
      "node -e \"const fs=require('fs');const estado=JSON.parse(fs.readFileSync('.sdd/estado.json','utf8')||'{}');estado.product_design_generado=true;estado.product_design_aprobado=false;fs.writeFileSync('.sdd/estado.json',JSON.stringify(estado,null,2))\"",
      "grep -o '\"plan_aprobado\": [a-z]*' .sdd/estado.json | cut -d' ' -f2",
      "jq .product_design_aprobado .sdd/estado.json",
    ]), []);
  });
});

describe("CA-003-01: lo demás sigue pasando", () => {
  test("otros campos, crear el archivo y nombrar estos campos en otros archivos", () => {
    for (const c of [...SOLO_DEL_MOTOR, ...CONFIRMACIONES]) {
      assert.equal(motivoEscrituraDeEstado("docs/notas.md", `${c}: texto`), null, c);
      assert.equal(motivoEscrituraDeEstado("src/a.js", `const x = "${c}"`), null, c);
    }
    assert.equal(motivoEscrituraDeEstado(ESTADO, '{"fase_actual":"descubrimiento","notas":"x"}'), null);
    assert.equal(motivoReemplazoDeEstado(ESTADO, null), null);
    assert.equal(motivoReemplazoDeEstado(ESTADO, '{"fase_actual":"descubrimiento"}'), null);
    assert.equal(guardian("Write", { file_path: join(proyecto, "docs", "notas.md"), content: "el campo spec_del_ciclo y plan_aprobado se explican aquí" }), 0);
    assert.equal(guardian("Edit", { file_path: join(proyecto, ".sdd", "estado.json"), old_string: '"notas":"a"', new_string: '"notas":"b"' }), 0);
  });
});

// @ts-check
/**
 * CA-001-02 (E1-12, ADR-81): `fragua import` no fija la etapa que trae el archivo sin una terminal y el código tecleado.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { cmdImport } from "../cli/import.js";

/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

const PRODUCTO = { name: "Notas", type: "web", tagline: "t", value_proposition: "v", target_users: "u" };

/** @param {{ etapa?: string|null, estado?: string }} [o] */
function proyecto(o = {}) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-etapa-")));
  creadas.push(d);
  writeFileSync(join(d, "x.json"), JSON.stringify({ fragua_export_version: "1.0", product: PRODUCTO, pipeline_step: o.etapa === undefined ? "done" : o.etapa }));
  if (o.estado !== undefined) { mkdirSync(join(d, ".sdd")); writeFileSync(join(d, ".sdd", "estado.json"), o.estado); }
  return d;
}
const estadoDe = (/** @type {string} */ d) => JSON.parse(readFileSync(join(d, ".sdd", "estado.json"), "utf8"));
const SPEC = JSON.stringify({ pipeline_step: "spec" });
const PERSONA = { stdin: { isTTY: true }, stdout: { isTTY: true }, env: {}, codigo: "QX7K" };

/** @param {string} dir @param {Record<string, any>} [o] */
async function importar(dir, o = {}) {
  /** @type {string[]} */ const dicho = [];
  const { log, warn } = console;
  console.log = console.warn = (...a) => { dicho.push(a.join(" ")); };
  let preguntas = 0;
  // La orden avisa con process.exitCode: se recoge y se deja como estaba para no teñir la corrida de pruebas
  const antes = process.exitCode;
  process.exitCode = 0;
  let codigo = 0;
  try {
    await cmdImport(["--from=openspec", "--file=x.json"], dir, { env: {}, stdin: {}, stdout: {}, ...o, leerLinea: async () => { preguntas++; return o.tecleado ?? "QX7K"; } });
  } finally { console.log = log; console.warn = warn; codigo = Number(process.exitCode ?? 0); process.exitCode = antes; }
  return { texto: dicho.join("\n"), preguntas, codigo };
}

describe("CA-001-02: la etapa del archivo la fija una persona", () => {
  test("sin terminal se importa lo demás, se conserva la etapa y se dice", async () => {
    const d = proyecto({ estado: SPEC });
    const { texto, preguntas, codigo } = await importar(d);
    assert.equal(codigo, 1);
    assert.equal(estadoDe(d).pipeline_step, "spec");
    assert.equal(estadoDe(d).ir_generado, true);
    assert.equal(preguntas, 0);
    assert.match(texto, /etapa que trae el archivo \(«done»\) no se ha fijado[\s\S]*«spec»/);
  });

  test("sin etapa previa queda la inicial", async () => {
    const d = proyecto();
    const { texto } = await importar(d);
    assert.equal(estadoDe(d).pipeline_step, undefined);
    assert.equal(existsSync(join(d, ".sdd", "ir.json")), true);
    assert.match(texto, /no se ha fijado[\s\S]*«idea»/);
  });

  test("en integración continua no vale la terminal", async () => {
    const d = proyecto({ estado: SPEC });
    const { preguntas, codigo } = await importar(d, { ...PERSONA, env: { CI: "1" } });
    assert.equal(codigo, 1);
    assert.equal(preguntas, 0);
    assert.equal(estadoDe(d).pipeline_step, "spec");
  });

  test("un código que no coincide no fija nada", async () => {
    const d = proyecto({ estado: SPEC });
    const { texto, codigo } = await importar(d, { ...PERSONA, tecleado: "NO" });
    assert.equal(codigo, 1);
    assert.equal(estadoDe(d).pipeline_step, "spec");
    assert.match(texto, /no se ha fijado/);
  });

  test("con terminal y el código, se fija", async () => {
    const d = proyecto({ estado: SPEC });
    const { preguntas, codigo } = await importar(d, PERSONA);
    assert.equal(preguntas, 1);
    assert.equal(codigo, 0);
    assert.equal(estadoDe(d).pipeline_step, "done");
  });

  test("la misma etapa que ya había no pregunta; una desconocida no se fija ni con código", async () => {
    const igual = proyecto({ estado: SPEC, etapa: "spec" });
    const misma = await importar(igual, PERSONA);
    assert.equal(misma.preguntas, 0);
    assert.equal(misma.codigo, 0);
    assert.equal(estadoDe(igual).pipeline_step, "spec");
    const rara = proyecto({ estado: SPEC, etapa: "lo-que-sea" });
    const { texto, preguntas, codigo } = await importar(rara, PERSONA);
    assert.equal(preguntas, 0);
    assert.equal(codigo, 1);
    assert.equal(estadoDe(rara).pipeline_step, "spec");
    assert.match(texto, /no es una etapa de Fragua/);
  });

  test("un archivo sin etapa conserva la del proyecto; sin etapa previa queda «ir»", async () => {
    const con = proyecto({ etapa: null, estado: SPEC });
    assert.equal((await importar(con)).preguntas, 0);
    assert.equal(estadoDe(con).pipeline_step, "spec");
    const sin = proyecto({ etapa: null });
    await importar(sin);
    assert.equal(estadoDe(sin).pipeline_step, "ir");
  });

  test("la orden real, sin terminal: importa lo demás, lo dice y sale con 1", () => {
    const CLI = join(fileURLToPath(new URL("..", import.meta.url)), "cli", "index.js");
    const casa = realpathSync(mkdtempSync(join(tmpdir(), "fragua-casa-")));
    creadas.push(casa);
    const orden = (/** @type {string} */ d) => spawnSync(process.execPath, [CLI, "import", "--from=openspec", "--file=x.json"],
      { cwd: d, encoding: "utf8", input: "", timeout: 60_000, env: { ...process.env, FRAGUA_HOME: casa } });
    const distinta = proyecto({ estado: SPEC });
    const r = orden(distinta);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /no se ha fijado/);
    assert.match(r.stdout, /Importado de la exportación/);
    assert.equal(estadoDe(distinta).pipeline_step, "spec");
    assert.equal(estadoDe(distinta).ir_generado, true);
    assert.equal(existsSync(join(distinta, ".sdd", "ir.json")), true);
    const misma = orden(proyecto({ estado: SPEC, etapa: "spec" }));
    assert.equal(misma.status, 0, misma.stdout + misma.stderr);
  });

  test("desde «speckit» se conserva la etapa del proyecto", async () => {
    const d = proyecto({ estado: SPEC });
    mkdirSync(join(d, "sk"));
    writeFileSync(join(d, "sk", "producto.md"), "# Notas\n");
    const log = console.log;
    console.log = () => {};
    try { await cmdImport(["--from=speckit", "--dir=sk"], d); } finally { console.log = log; }
    assert.equal(estadoDe(d).pipeline_step, "spec");
    assert.equal(estadoDe(d).ir_generado, true);
  });

  test("con un estado ilegible no se escribe nada", async () => {
    const d = proyecto({ estado: "{ roto" });
    await assert.rejects(importar(d), /estado\.json no se puede leer/);
    assert.equal(existsSync(join(d, ".sdd", "ir.json")), false);
  });
});

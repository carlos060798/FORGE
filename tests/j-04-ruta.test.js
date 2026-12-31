// @ts-check
/**
 * J-04 (plan Fragua 2.0): un solo eje, la ruta (guiado o técnico). Cambia palabras y ayuda, ninguna garantía.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { validar } from "../core/contrato/validar.js";
import { estadoCambio, leerRuta } from "../core/estado-local.js";
import { PipelineStateMachine } from "../core/state-machine.js";
import { InMemoryStateStore } from "../core/state-store.js";
import { aprobarSpecDePrueba, usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const ESQUEMA = JSON.parse(readFileSync(join(ROOT, "docs", "contrato", "estado-cambio.schema.json"), "utf8"));

/** @type {string[]} */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** @param {Record<string, any>|null} estado @param {{ spec?: string|null, config?: string, sdd?: boolean }} [o] */
function proyecto(estado, o = {}) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-cambio-")));
  creadas.push(d);
  if (o.sdd === false) return d;
  mkdirSync(join(d, ".sdd", "especificaciones", "s1"), { recursive: true });
  if (estado !== null) writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify(estado));
  if (o.spec) writeFileSync(join(d, ".sdd", "especificaciones", "s1", "spec.md"), o.spec);
  if (o.config) writeFileSync(join(d, ".sdd", "sdd.config.yaml"), o.config);
  return d;
}
/** El objeto, validado contra el contrato. @param {string} cwd */
async function cambio(cwd) {
  const e = await estadoCambio(cwd);
  assert.deepEqual(validar(ESQUEMA, JSON.parse(JSON.stringify(e))), [], JSON.stringify(e));
  return e;
}
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 180_000, env: { ...process.env, NO_COLOR: "1", FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "" } });
  return { codigo: r.status, salida: r.stdout ?? "", todo: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}
const SPEC = "---\nid: s1\n---\n\n# spec\n\nSumar dos números.\n";

// ─── J-04 ────────────────────────────────────────────────────────────────────

describe("J-04: un solo eje, la ruta", () => {
  test("guiado sin preguntar; `perfil:` antiguo vale como alias; `ruta:` manda", () => {
    assert.equal(leerRuta(proyecto(null)), "guiado");
    assert.equal(leerRuta(proyecto(null, { config: "perfil: experto\n" })), "tecnico");
    assert.equal(leerRuta(proyecto(null, { config: "perfil: guiado # x\n" })), "guiado");
    assert.equal(leerRuta(proyecto(null, { config: "perfil: experto\nruta: guiado\n" })), "guiado");
    assert.equal(leerRuta(proyecto(null, { config: "ruta: \"técnico\"\n" })), "tecnico");
  });

  test("`config set ruta` la guarda en el proyecto y cambia la ayuda visible", () => {
    const d = proyecto(null, { config: "perfil: guiado\n" });
    const guiada = fragua(d, ["--help"]).salida;
    const r = fragua(d, ["config", "set", "ruta", "tecnico"]);
    assert.equal(r.codigo, 0, r.todo);
    assert.match(readFileSync(join(d, ".sdd", "sdd.config.yaml"), "utf8"), /^ruta: tecnico$/m);
    assert.equal(fragua(d, ["config", "get", "ruta"]).salida.trim(), "ruta: tecnico");
    assert.notEqual(fragua(d, ["--help"]).salida, guiada);
    assert.equal(fragua(d, ["config", "set", "ruta", "otra"]).codigo, 1);
    assert.equal(fragua(proyecto(null, { sdd: false }), ["config", "set", "ruta", "tecnico"]).codigo, 1);
  });

  test("`init` sin opciones y `doctor` informan la misma ruta; `--persona` antiguo sigue y avisa", () => {
    const d = proyecto(null, { sdd: false });
    const i = fragua(d, ["init"]);
    assert.equal(i.codigo, 0, i.todo);
    const linea = (/** @type {string} */ s) => /^Ruta: .*$/m.exec(s)?.[0];
    assert.match(String(linea(i.salida)), /^Ruta: guiado/);
    assert.equal(linea(fragua(d, ["doctor"]).salida), linea(i.salida));

    const p = proyecto(null, { sdd: false });
    const antiguo = fragua(p, ["init", "--persona", "experto"]);
    assert.equal(antiguo.codigo, 0, antiguo.todo);
    assert.match(antiguo.salida, /--persona.*(retira|alias)/);
    assert.equal(leerRuta(p), "tecnico");
  });

  test("las garantías son idénticas en las dos rutas", async () => {
    const montar = (/** @type {string} */ ruta) => {
      const d = proyecto({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true }, { spec: SPEC, config: `ruta: ${ruta}\n` });
      return d;
    };
    const [a, b] = [montar("guiado"), montar("tecnico")];
    const quitar = (/** @type {any} */ e) => ({ ...e, ruta: null });
    assert.deepEqual(quitar(await cambio(a)), quitar(await cambio(b)));
    for (const d of [a, b]) {
      const r = fragua(d, ["step", "plan"]);
      assert.equal(r.codigo, 1, r.todo);
      assert.match(r.todo, /aprobar spec/);
    }
    // Quien decide un avance no lee la ruta
    const almacen = new InMemoryStateStore();
    almacen.write({ pipeline_step: "tasks", ruta: "tecnico" });
    const fsm = new PipelineStateMachine(almacen, /** @type {any} */ ({ append() {} }));
    assert.equal(fsm.advance("code", false, {}).ok, false);
    for (const f of ["core/state-machine.js", "core/evidencia/etapas.js", "core/aprobaciones-identidad.js", "core/aprobaciones-registro.js", "core/aprobacion-documentos.js", "core/engine-cli.js"]) {
      assert.doesNotMatch(readFileSync(join(ROOT, f), "utf8"), /leerRuta(?![A-Za-z])|estado-local/, f);
    }
  });
});

// @ts-check
/**
 * Lo que la CLI dice y lo que la referencia promete (auditoría de entrega, E-08 y E-09).
 *  - Spec 2026-12-05-estado-recien-iniciado: `state` tras `init` no manda volver a iniciar.
 *  - docs/referencia-cli.md, `resume --decision` y `aprobar modo`: lo escrito es lo que hace la orden.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./helpers.js";
import { EventLog } from "../core/event-log.js";

const CLI = join(ROOT, "cli", "index.js");

function proyecto() {
  const cwd = mkdtempSync(join(tmpdir(), "forge-mensajes-"));
  const home = mkdtempSync(join(tmpdir(), "forge-mensajes-home-"));
  const env = { ...process.env, HOME: home, USERPROFILE: home, FRAGUA_HOME: join(home, "estado"), FORGE_HOME: join(home, "estado"), FORGE_LLM_PROVIDER: "stub", FRAGUA_LLM_PROVIDER: "stub" };
  const fragua = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", timeout: 100_000 });
    return { status: r.status, salida: `${r.stdout}${r.stderr}` };
  };
  return { cwd, fragua, limpiar: () => { for (const d of [cwd, home]) rmSync(d, { recursive: true, force: true }); } };
}

const referencia = () => readFileSync(join(ROOT, "docs", "referencia-cli.md"), "utf8").replace(/\r\n/g, "\n");
const apartado = (/** @type {string} */ nombre) => {
  const t = referencia();
  const i = t.indexOf(`\n### \`${nombre}\`\n`);
  assert.ok(i >= 0, `falta el apartado ${nombre}`);
  return t.slice(i + 1, t.indexOf("\n### ", i + 5));
};

describe("state sin estado.json (E-09)", () => {
  test("CA-001-01 y 03: tras init dice cómo nace el estado y no manda iniciar", () => {
    const p = proyecto();
    try {
      assert.equal(p.fragua("init").status, 0);
      const r = p.fragua("state");
      assert.equal(r.status, 1, r.salida);
      assert.match(r.salida, /sdd\.especificar/);
      assert.doesNotMatch(r.salida, /Ejecuta: fragua init/);
    } finally { p.limpiar(); }
  });

  test("CA-001-02 y 03: sin proyecto iniciado manda iniciar", () => {
    const p = proyecto();
    try {
      const r = p.fragua("state");
      assert.equal(r.status, 1, r.salida);
      assert.match(r.salida, /Ejecuta: fragua init/);
    } finally { p.limpiar(); }
  });
});

describe("referencia de la CLI frente a lo que hacen las órdenes (E-08)", () => {
  /** @param {[string, string][]} eventos pares tipo y tarea */
  const reanudar = (eventos) => {
    const p = proyecto();
    try {
      mkdirSync(join(p.cwd, ".sdd"), { recursive: true });
      const log = new EventLog(join(p.cwd, ".sdd"));
      for (const [tipo, taskId] of eventos) log.append(/** @type {any} */ (tipo), {}, { taskId });
      return p.fragua("resume", "--decision", "zzz", "--force");
    } finally { p.limpiar(); }
  };

  // Antes sin nada que retomar salía con 0; la decisión D15 del dueño lo cambia (spec 2026-12-06-decision-sin-nada-que-decidir)
  test("resume --decision sin nada que retomar sale con 1; con pendientes y ninguna en revisión, también", () => {
    const sinRegistro = reanudar([]);
    assert.equal(sinRegistro.status, 1, sinRegistro.salida);
    assert.match(sinRegistro.salida, /nada que retomar/);
    assert.match(sinRegistro.salida, /--decision no se aplica/);
    const completas = reanudar([["task_completed", "T1"]]);
    assert.equal(completas.status, 1, completas.salida);
    assert.match(completas.salida, /completadas/);
    const pendiente = reanudar([["task_failed", "T1"]]);
    assert.equal(pendiente.status, 1, pendiente.salida);
    assert.match(pendiente.salida, /--decision no se aplica/);
  });

  test("el apartado de resume dice los dos casos", () => {
    const t = apartado("resume");
    assert.doesNotMatch(t, /`--decision` sin ninguna tarea en revisión sale con 1\./);
    assert.match(t, /nada que retomar[^.]*sale con 0/);
  });

  test("el apartado de aprobar incluye aprobar modo", () => {
    const t = apartado("aprobar");
    assert.match(t, /fragua aprobar modo <riesgo> --motivo/);
    assert.match(t, /bajar/i);
  });
});

// @ts-check
/**
 * Spec 2026-12-04-operaciones-y-memoria-veraces: las órdenes de operación se declaran instrucciones al modelo, y la
 * documentación de la memoria de agentes coincide con el código y con lo que el guardián deja hacer.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { AGENTES_SOLO_LECTURA } from "../core/evidencia/guardian-reglas.js";
import { divergencias } from "../scripts/generar-anfitriones.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const ORDENES = ["desplegar", "canary", "release", "compliance"];
const descripcion = (/** @type {string} */ t) => /^description: (.*)$/m.exec(t)?.[1] ?? "";

const AGENTES = readdirSync(join(RAIZ, "agents")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort();
function agentesConMemoria() {
  const m = /const AGENTES_CON_MEMORIA = new Set\(\[([\s\S]*?)\]\)/.exec(leer("guardian/agent-memory.js"));
  assert.ok(m, "no se encontró AGENTES_CON_MEMORIA");
  return [...m[1].matchAll(/["']([a-z-]+)["']/g)].map((x) => x[1]).sort();
}

describe("CA-001: las órdenes de operación no prometen lo que ningún código impone", () => {
  for (const o of ORDENES) {
    test(`CA-001-01: /sdd.${o} se describe como instrucciones al modelo, sin garantía`, () => {
      for (const archivo of [`commands/sdd.${o}.md`, `skills-generadas/sdd-${o}/SKILL.md`]) {
        const d = descripcion(leer(archivo));
        assert.match(d, /instrucciones al modelo/i, `${archivo}: ${d}`);
        assert.match(d, /\bno (es|son|certifica)\b[^.]*garant/i, `${archivo}: ${d}`);
        assert.doesNotMatch(d, /gate duro|cumplimiento regulatorio|no publica si/i, archivo);
        assert.ok(d.length <= 1024, `${archivo}: ${d.length} caracteres`);
      }
    });
    test(`CA-001-02: el cuerpo de /sdd.${o} repite el aviso`, () => {
      const t = leer(`commands/sdd.${o}.md`);
      assert.match(t, /^> \*\*Esto son instrucciones al modelo, no una garantía\.\*\*/m);
      assert.doesNotMatch(t, /\(DURO, bloquea\)|Gate duro/i);
    });
  }

  test("CA-001-02: cumplimiento no certifica, no inventa agentes ni se ejecuta como paso de integración", () => {
    const t = leer("commands/sdd.compliance.md");
    assert.doesNotMatch(t, /CUMPLIMIENTO CERTIFICADO|ready para auditor|Listo para auditoría|Cumplimiento verificado/i);
    assert.doesNotMatch(t, /\b\w+_agent\b/);
    assert.doesNotMatch(t, /^\s*(run:\s*|- )\/sdd\.compliance/m);
    assert.match(t, /no es asesoría legal/i);
    assert.match(t, /^# \/sdd\.compliance — Diagnóstico orientativo/m);
  });

  test("CA-001-03: la tabla de etapas y la ayuda dicen lo mismo", () => {
    const flujos = leer("docs/workflows.md");
    for (const o of ORDENES) {
      const fila = flujos.split("\n").find((l) => l.startsWith(`| \`/sdd.${o}\` |`));
      assert.match(fila ?? "", /instrucciones al modelo/i, `${o}: ${fila}`);
    }
    assert.doesNotMatch(leer("commands/sdd.ayuda.md"), /Reporte de cumplimiento regulatorio/i);
  });

  test("CA-001-04: las variantes generadas están al día", () => {
    assert.deepEqual(divergencias(RAIZ), []);
    const r = spawnSync(process.execPath, [join(RAIZ, "scripts", "generar-skills.mjs"), "--verificar"], { encoding: "utf8", timeout: 120_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });
});

describe("CA-002: memoria de los agentes", () => {
  test("CA-002-01: la tabla de la referencia coincide con el código", () => {
    const seccion = leer("docs/agents.md").split(/^(?=## )/m).find((s) => /^## Memoria/.test(s));
    assert.ok(seccion, "falta el apartado «## Memoria…»");
    const filas = [...seccion.matchAll(/^\| `([a-z-]+)` \| (sí|no) \| (sí|no) \|/gm)].map((m) => ({ agente: m[1], lista: m[2], lectura: m[3] }));
    assert.deepEqual(filas.map((f) => f.agente).sort(), AGENTES);
    assert.deepEqual(filas.filter((f) => f.lista === "sí").map((f) => f.agente).sort(), agentesConMemoria());
    assert.deepEqual(filas.filter((f) => f.lectura === "sí").map((f) => f.agente).sort(), [...AGENTES_SOLO_LECTURA].sort());
    assert.match(seccion, /no consta/i);
  });

  const enLaListaYSoloLectura = agentesConMemoria().filter((a) => AGENTES_SOLO_LECTURA.includes(a));

  test("CA-002-02: un agente de solo lectura de la lista no puede escribir su memoria", { timeout: 120_000 }, () => {
    assert.ok(enLaListaYSoloLectura.length > 0);
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "memoria-lectura-")));
    mkdirSync(join(dir, ".sdd", "memoria", "compartida"), { recursive: true });
    for (const agente of enLaListaYSoloLectura) {
      const eventos = [
        { tool_name: "Write", tool_input: { file_path: join(dir, ".sdd", "memoria", `agente-${agente}.md`), content: "nota de memoria" } },
        { tool_name: "Bash", tool_input: { command: "cat >> .sdd/memoria/compartida/decisiones-clave.md << EOF\n- decisión\nEOF" } },
      ];
      for (const evento of eventos) {
        const r = spawnSync(process.execPath, [join(RAIZ, "guardian", "pre-tool-guard.js")], {
          cwd: dir, input: JSON.stringify(evento), encoding: "utf8", timeout: 30_000, env: { ...process.env, CLAUDE_AGENT_NAME: agente, CLAUDE_PROJECT_DIR: dir },
        });
        assert.equal(r.status, 2, `${agente} ${evento.tool_name}: ${r.stderr}`);
      }
    }
    assert.equal(existsSync(join(dir, ".sdd", "memoria", "compartida", "decisiones-clave.md")), false);
  });

  test("CA-002-03: ningún agente de solo lectura promete que sus cambios se registrarán solos", () => {
    for (const a of AGENTES_SOLO_LECTURA) {
      assert.doesNotMatch(leer(`agents/${a}.md`), /registrará[^.\n]*(cambios|hallazgos)|agent-memory\.js/i, a);
    }
    for (const a of enLaListaYSoloLectura) assert.match(leer(`agents/${a}.md`), /Eres de solo lectura/, a);
  });
});

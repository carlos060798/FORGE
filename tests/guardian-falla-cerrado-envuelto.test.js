// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2 (CA-002): en Codex y Antigravity, que dejan pasar la acción si el hook
 * falla o se pasa de tiempo, la orden registrada lanza el guardián como proceso hijo con un límite de 20 s y convierte cualquier
 * fallo o demora en un bloqueo explícito en el formato de cada uno. Límite declarado: si el arnés no lanza la orden, no hay bloqueo.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ordenAutonoma } from "../core/instalacion/hooks-anfitrion.js";
import { instalarGuardianAutonomo } from "../core/instalacion/guardian-autonomo.js";

/** @type {string[]} */ const carpetas = [];
after(() => { for (const c of carpetas) try { rmSync(c, { recursive: true, force: true }); } catch { /* temporal */ } });

const EVENTO = {
  codex: { tool_name: "Bash", tool_input: { command: "ls" } },
  antigravity: { toolCall: { name: "run_command", args: { CommandLine: "ls" } } },
};

/** Proyecto con una copia «rota» del guardián: `entrada.js` sustituido por `cuerpo`. */
function proyectoCon(/** @type {string|null} */ cuerpo, /** @type {'codex'|'antigravity'} */ anfitrion) {
  const p = mkdtempSync(join(tmpdir(), "fragua-env-"));
  carpetas.push(p);
  writeFileSync(join(p, "package.json"), "{}");
  if (cuerpo === null) instalarGuardianAutonomo({ proyecto: p, anfitriones: [anfitrion], memoria: false, version: "9.9.9" });
  else { mkdirSync(join(p, ".fragua", "guardian"), { recursive: true }); writeFileSync(join(p, ".fragua", "guardian", "entrada.js"), cuerpo); }
  return p;
}

/**
 * `limite`: el límite del guardián en ms. Solo las pruebas DEL límite lo fijan (800 ms: que se agote es lo que miden). Las que miden
 * qué decide un guardián sano usan el de la orden (20 s, `null`): con 800 ms el arranque en frío bajo carga se agotaba y la prueba
 * confundía «el guardián tardó» con «el guardián decidió» (verificación 2026-12-05, N6).
 */
function correr(/** @type {'codex'|'antigravity'} */ anfitrion, /** @type {string} */ cwd, /** @type {any} */ evento = EVENTO[anfitrion], /** @type {string[]} */ extra = [], /** @type {string|null} */ limite = "800") {
  const orden = ordenAutonoma(anfitrion) + (extra.length ? " " + extra.join(" ") : "");
  const t0 = Date.now();
  const entorno = { ...process.env };
  if (limite === null) delete entorno.FRAGUA_GUARDIAN_LIMITE_MS; else entorno.FRAGUA_GUARDIAN_LIMITE_MS = limite;
  const r = spawnSync(orden, [], { shell: true, cwd, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, env: entorno });
  return { codigo: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "", ms: Date.now() - t0 };
}

const deniega = {
  codex: (/** @type {string} */ s) => JSON.parse(s.trim()).hookSpecificOutput.permissionDecision === "deny",
  antigravity: (/** @type {string} */ s) => JSON.parse(s.trim()).decision === "deny",
};

for (const anfitrion of /** @type {const} */ (["codex", "antigravity"])) {
  describe(`${anfitrion}: fallo o demora del guardián → bloqueo explícito`, () => {
    test("el guardián sale con un error (código 1, sin respuesta) → deny con código 0", () => {
      const r = correr(anfitrion, proyectoCon("process.stderr.write('roto');process.exit(1);", anfitrion));
      assert.equal(r.codigo, 0, r.stderr);
      assert.ok(deniega[anfitrion](r.stdout), r.stdout);
    });
    test("el guardián no responde → deny al agotar el límite (aquí 800 ms; por defecto 20 s)", () => {
      const r = correr(anfitrion, proyectoCon("setInterval(() => {}, 1000);", anfitrion));
      assert.equal(r.codigo, 0, r.stderr);
      assert.ok(deniega[anfitrion](r.stdout), r.stdout);
      assert.match(r.stderr, /tiempo/i);
      assert.ok(r.ms < 20_000, `tardó ${r.ms} ms`);
    });
    // Estas dos miden la DECISIÓN del guardián sano, no el límite: con el límite por defecto, para que el arranque en frío bajo carga no cuente
    test("la copia sana deja pasar lo inocuo (decide ella, no el límite)", () => {
      const r = correr(anfitrion, proyectoCon(null, anfitrion), EVENTO[anfitrion], [], null);
      assert.equal(r.codigo, 0, r.stderr);
      assert.doesNotMatch(r.stderr, /tiempo/i, "se agotó el tiempo: no es una decisión del guardián");
      assert.ok(r.stdout.trim() === "" || !deniega[anfitrion](r.stdout), r.stdout);
    });
    test("la copia sana bloquea rm -rf en su formato (lo decide ella, no el límite)", () => {
      const p = proyectoCon(null, anfitrion);
      const rm = anfitrion === "codex" ? { tool_name: "local_shell", tool_input: { command: ["bash", "-lc", "rm -rf .claude"] } } : { toolCall: { name: "run_command", args: { CommandLine: "rm -rf .claude" } } };
      const r = correr(anfitrion, p, rm, [], null);
      assert.equal(r.codigo, 0, r.stderr);
      assert.ok(deniega[anfitrion](r.stdout), r.stdout);
      assert.doesNotMatch(r.stderr, /tiempo/i, "se agotó el tiempo: no es una decisión del guardián");
    });
    // Revisión de seguridad 2026-12-05: un límite negativo o raro llegaba a spawnSync, lanzaba fuera de try y la acción pasaba
    for (const limite of ["-1", "abc", "1.5", "0", "Infinity"]) {
      test(`FRAGUA_GUARDIAN_LIMITE_MS=${limite} no abre la puerta: rm -rf sigue bloqueado`, () => {
        const p = proyectoCon(null, anfitrion);
        const rm = anfitrion === "codex" ? { tool_name: "Bash", tool_input: { command: "rm -rf .claude" } } : { toolCall: { name: "run_command", args: { CommandLine: "rm -rf .claude" } } };
        const r = correr(anfitrion, p, rm, [], limite);
        assert.equal(r.codigo, 0, r.stderr);
        assert.ok(deniega[anfitrion](r.stdout), `stdout: ${r.stdout} stderr: ${r.stderr}`);
      });
    }
    test("un hook posterior que falla no bloquea", () => {
      const r = correr(anfitrion, proyectoCon("process.exit(1);", anfitrion), EVENTO[anfitrion], ["--memoria"]);
      assert.equal(r.codigo, 0);
      assert.doesNotMatch(r.stdout, /deny/);
    });
  });
}

test("el límite no se puede subir por encima de 20 s desde el entorno", () => {
  assert.match(ordenAutonoma("codex"), /Math\.min\(/);
  assert.match(ordenAutonoma("codex"), /20000/);
});

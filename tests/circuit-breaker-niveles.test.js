// @ts-check
/**
 * Spec 2026-11-29-pruebas-que-detectan (CA-P): el nivel del CircuitBreaker (.sdd/execution-level.json)
 * visto por el hook real. tests/guardian-endurecido.test.js cubre «sandbox» (bloquea); aquí se cubren los
 * controles negativos que lo hacen discriminar: «local», «confirmado», ausente, corrupto o desconocido NO
 * bloquean lo que el nivel «sandbox» sí bloquea, y «sandbox» bloquea también un Edit fuera del proyecto.
 * La violación de ADR por el hook ya la cubre tests/guarda-adr-arquitectura.test.js.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const HOOK = join(dirname(fileURLToPath(import.meta.url)), "..", "guardian", "pre-tool-guard.js");

/** @param {any} evento @param {string} cwd */
function correr(evento, cwd) {
  const r = spawnSync(process.execPath, [HOOK], {
    input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000, cwd,
    env: { ...process.env, CLAUDE_AGENT_NAME: "", FORGE_EDITAR_GUARDIAN: "" },
  });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}

/** @param {string | null} contenido  null: sin archivo de nivel */
function proyecto(contenido) {
  const tmp = realpathSync(mkdtempSync(join(tmpdir(), "cb-nivel-")));
  mkdirSync(join(tmp, ".sdd"), { recursive: true });
  if (contenido !== null) writeFileSync(join(tmp, ".sdd", "execution-level.json"), contenido);
  return tmp;
}

describe("CircuitBreaker: solo «sandbox» bloquea; el resto de niveles deja pasar", () => {
  const bash = { tool_name: "Bash", tool_input: { command: "ls" } };

  test("sandbox bloquea un Bash inocente, con el mensaje del CircuitBreaker", () => {
    const tmp = proyecto(JSON.stringify({ nivel: "sandbox" }));
    try {
      const r = correr(bash, tmp);
      assert.equal(r.codigo, 2, r.stderr);
      assert.match(r.stderr, /CircuitBreaker/);
    } finally { rmSync(tmp, { recursive: true, force: true }); }
  });

  for (const [rotulo, contenido] of /** @type {[string, string | null][]} */ ([
    ["local", JSON.stringify({ nivel: "local" })],
    ["confirmado", JSON.stringify({ nivel: "confirmado" })],
    ["sin archivo de nivel", null],
    ["archivo corrupto", "{ no es json"],
    ["nivel desconocido", JSON.stringify({ nivel: "paranoico" })],
  ])) {
    test(`${rotulo}: el mismo Bash inocente pasa`, () => {
      const tmp = proyecto(contenido);
      try {
        const r = correr(bash, tmp);
        assert.equal(r.codigo, 0, r.stderr);
        assert.doesNotMatch(r.stderr, /CircuitBreaker activo/);
      } finally { rmSync(tmp, { recursive: true, force: true }); }
    });
  }

  test("sandbox bloquea también un Edit fuera del proyecto, y lo dice el CircuitBreaker (local no lo dice)", () => {
    const fuera = join(tmpdir(), "cb-fuera.txt");
    const evento = { tool_name: "Edit", tool_input: { file_path: fuera, old_string: "a", new_string: "b" } };
    const sb = proyecto(JSON.stringify({ nivel: "sandbox" }));
    const lo = proyecto(JSON.stringify({ nivel: "local" }));
    try {
      const rs = correr(evento, sb);
      assert.equal(rs.codigo, 2, rs.stderr);
      assert.match(rs.stderr, /CircuitBreaker nivel sandbox/);
      assert.doesNotMatch(correr(evento, lo).stderr, /CircuitBreaker/);
    } finally { rmSync(sb, { recursive: true, force: true }); rmSync(lo, { recursive: true, force: true }); }
  });
});

// @ts-check
/**
 * Ninguna skill queda fuera de otras herramientas por depender de Claude Code (spec 2026-12-02-skills-conformes, CA-002-01;
 * enmienda la CA-004-05 de la spec 2026-11-10-metodologia-agnostica, que excluía cinco): las que invocaban scripts de
 * `guardian/` usan la CLI `fragua` y `effort-router` se instala con `compatibility`. Los identificadores de modelo de
 * Claude de los comandos siguen pasando a niveles neutrales (informe de agnosticismo del 2026-11-24, H-B3 y H-B4;
 * CA-004-06).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { SKILLS_SOLO_CLAUDE, adaptarCuerpo, notaDeAnfitrion } from "../core/instalacion/adaptar-anfitrion.js";
import { ROOT, forge } from "./instalacion-ayudas.js";

const temporal = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const LISTA = ["cache-audit", "effort-router", "indexar-proyecto", "sdd-crear-agente"]; // `compresion-tokens` se retiró (spec 2026-12-04-limpieza-del-repositorio)

describe("SKILLS_SOLO_CLAUDE", () => {
  test("está vacía: ninguna skill se excluye por el anfitrión", () => assert.deepEqual([...SKILLS_SOLO_CLAUDE], []));
  test("las que lo estuvieron y siguen existiendo son skill propia o generada", () => {
    for (const n of LISTA) {
      assert.ok(existsSync(join(ROOT, "skills", n, "SKILL.md")) || existsSync(join(ROOT, "skills-generadas", n, "SKILL.md")), n);
    }
  });
});

describe("instalar para otra herramienta", () => {
  for (const clave of ["codex", "cursor"]) {
    test(`${clave}: instala también esas skills (menos las de comandos fuera del perfil), sin ids de modelo de Claude y sin decir que son solo de Claude Code`, () => {
      const cwd = temporal("forge-sc-"); const home = temporal("forge-sc-h-");
      try {
        const r = forge(cwd, home, "init", "--integracion", clave, "--perfil", "completo");
        assert.doesNotMatch(r.salida, /solo de Claude Code/i);
        const raiz = join(cwd, clave === "cursor" ? ".cursor" : ".agents", "skills");
        const instaladas = readdirSync(raiz);
        // `sdd-crear-agente` es la skill del comando `sdd.crear-agente`, que el perfil esencial no incluye
        for (const n of LISTA.filter((x) => x !== "sdd-crear-agente")) assert.ok(instaladas.includes(n), `${n} debe instalarse`);
        for (const n of instaladas) {
          const md = readFileSync(join(raiz, n, "SKILL.md"), "utf8");
          assert.doesNotMatch(md, /claude-(opus|sonnet|haiku)-\d/, n);
        }
      } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
    });
  }
  test("con Claude Code se instalan todas", () => {
    const cwd = temporal("forge-sc-"); const home = temporal("forge-sc-h-");
    try {
      forge(cwd, home, "init", "--perfil", "completo");
      for (const n of LISTA.filter((x) => x !== "sdd-crear-agente")) assert.ok(existsSync(join(cwd, ".claude", "skills", n, "SKILL.md")), n);
    } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
  });
});

describe("adaptarCuerpo: identificadores de modelo", () => {
  const ad = (t) => adaptarCuerpo(t, { prefijo: "", comandos: [] });
  test("los ids de Claude pasan a niveles neutrales", () => {
    assert.equal(ad("usa claude-opus-4-8"), "usa «alto»");
    assert.equal(ad("claude-sonnet-4-6"), "«medio»");
    assert.equal(ad("claude-haiku-4-5-20251001"), "«economico»");
  });
  test("no se come la puntuación que sigue al id", () => {
    assert.equal(ad("usa claude-sonnet-4-5. Luego sigue"), "usa «medio». Luego sigue");
    assert.equal(ad("(claude-opus-4-8), y más"), "(«alto»), y más");
  });
  test("texto sin ids no cambia", () => assert.equal(ad("modelo medio"), "modelo medio"));
});

describe("la nota de anfitrión", () => {
  test("deploy-vercel es neutral (usa el MCP de la herramienta) y sigue instalándose", () => {
    assert.ok(!SKILLS_SOLO_CLAUDE.includes("deploy-vercel"));
  });
  test("ya no dice que haya skills que no se instalan: manda a la CLI fragua para los scripts de consulta", () => {
    const n = notaDeAnfitrion("$");
    assert.doesNotMatch(n, /Tampoco se instalan las skills/);
    assert.match(n, /fragua indice/);
    assert.match(n, /effort-router/);
  });
});

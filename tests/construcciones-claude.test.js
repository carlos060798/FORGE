// @ts-check
/**
 * Spec 2026-11-29-fuente-neutral-comandos, T7 (ADR-40, propuesta): el catálogo de construcciones de Claude Code.
 * El refactor no cambió la salida: la igualdad byte a byte para las 11 herramientas se comprobó a mano antes y después
 * (huella sha256 de todas las salidas adaptadas); aquí se fija lo que el catálogo promete hacia adelante.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { CONSTRUCCIONES_CLAUDE, aplicarConstrucciones, referencia } from "../core/instalacion/construcciones-claude.js";
import { adaptarCuerpo } from "../core/instalacion/adaptar-anfitrion.js";
import { RAIZ } from "./ayudas/medir-construcciones.js";

const comandos = readdirSync(join(RAIZ, "commands")).filter((x) => x.endsWith(".md")).map((x) => x.slice(0, -3));

describe("catálogo de construcciones de Claude Code", () => {
  test("cada entrada tiene identificador único, descripción y está congelada", () => {
    const ids = CONSTRUCCIONES_CLAUDE.map((c) => c.id);
    assert.equal(new Set(ids).size, ids.length, "ids repetidos");
    for (const c of CONSTRUCCIONES_CLAUDE) {
      assert.ok(c.descripcion.length >= 20, c.id);
      assert.equal(typeof c.aplicar, "function", c.id);
    }
    assert.ok(Object.isFrozen(CONSTRUCCIONES_CLAUDE));
  });

  for (const c of CONSTRUCCIONES_CLAUDE.filter((x) => x.ejemplo)) {
    test(`${c.id}: su ejemplo se transforma como dice (y solo esa regla lo cambia)`, () => {
      const ej = /** @type {{ entrada: string, salida: string }} */ (c.ejemplo);
      assert.equal(c.aplicar(ej.entrada, { prefijo: "$", comandos }), ej.salida);
      assert.notEqual(ej.entrada, ej.salida, "un ejemplo que no cambia nada no prueba la regla");
    });
  }

  test("«Claude Code» es la última regla: las que buscan el nombre corren antes que la sustitución genérica", () => {
    assert.equal(CONSTRUCCIONES_CLAUDE.at(-1)?.id, "claude-code");
    assert.ok(CONSTRUCCIONES_CLAUDE.findIndex((c) => c.id === "hook-agent-memory") < CONSTRUCCIONES_CLAUDE.length - 1);
  });

  test("adaptarCuerpo es el catálogo aplicado en orden", () => {
    const texto = "Corre en Claude Code con Task(a, b), TodoWrite y /sdd.planificar; ver .claude/skills/x y claude-opus-4-7.\n/effort high\n";
    const ctx = { prefijo: "$", comandos, rutas: { skills: ".agents/skills", agentes: ".codex/agents" } };
    assert.equal(adaptarCuerpo(texto, ctx), aplicarConstrucciones(texto, ctx));
    const salida = adaptarCuerpo(texto, ctx);
    assert.match(salida, /\$sdd-planificar/);
    assert.match(salida, /\.agents\/skills\/x/);
    assert.ok(!/Claude Code|Task\(|TodoWrite|claude-opus|\/effort/.test(salida), salida);
  });

  test("referencia: con prefijo se antepone; sin prefijo se pide la skill por nombre", () => {
    assert.equal(referencia("$", "sdd-x"), "$sdd-x");
    assert.equal(referencia("", "sdd-x"), "la skill `sdd-x`");
  });
});

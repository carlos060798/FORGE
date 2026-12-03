// @ts-check
/**
 * La raíz del proyecto y la identidad del agente no dependen de las variables de un solo producto (spec
 * 2026-12-01-independencia-del-anfitrion, CA-004-04; fase B7). Lista de fuentes, propias primero: FRAGUA_PROYECTO / FORGE_PROYECTO,
 * luego las que define cada anfitrión (CLAUDE_PROJECT_DIR en Claude Code, CURSOR_PROJECT_DIR en Cursor). Sin ninguna, `null` y el
 * guardián usa el directorio de trabajo (como hasta ahora).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { raizDelProyecto, identidadesDelAgente, FUENTES_DE_RAIZ } from "../guardian/shared/entorno.js";

describe("raizDelProyecto: lista de fuentes por anfitrión", () => {
  test("la variable propia de Fragua manda sobre la del anfitrión", () => {
    assert.equal(raizDelProyecto({ FRAGUA_PROYECTO: "C:/p/propia", CLAUDE_PROJECT_DIR: "C:/p/claude" }), "C:/p/propia");
    assert.equal(raizDelProyecto({ FORGE_PROYECTO: "/p/antigua", CLAUDE_PROJECT_DIR: "/p/claude" }), "/p/antigua");
  });
  test("Claude Code (CLAUDE_PROJECT_DIR) y Cursor (CURSOR_PROJECT_DIR) son fuentes, no la única fuente", () => {
    assert.equal(raizDelProyecto({ CLAUDE_PROJECT_DIR: "/p/claude" }), "/p/claude");
    assert.equal(raizDelProyecto({ CURSOR_PROJECT_DIR: "/p/cursor" }), "/p/cursor");
    assert.equal(raizDelProyecto({ CLAUDE_PROJECT_DIR: "/p/claude", CURSOR_PROJECT_DIR: "/p/cursor" }), "/p/claude", "el orden de la lista decide");
  });
  test("sin ninguna fuente, null; una vacía o con espacios no cuenta", () => {
    assert.equal(raizDelProyecto({}), null);
    assert.equal(raizDelProyecto({ CLAUDE_PROJECT_DIR: "   " }), null);
    assert.equal(raizDelProyecto({ CLAUDE_PROJECT_DIR: "", CURSOR_PROJECT_DIR: " /p/c " }), "/p/c");
  });
  test("la lista de fuentes es pública, empieza por las propias y una prueba la mantiene documentada", () => {
    assert.deepEqual(FUENTES_DE_RAIZ.slice(0, 2), ["FRAGUA_PROYECTO", "FORGE_PROYECTO"]);
    assert.ok(FUENTES_DE_RAIZ.includes("CLAUDE_PROJECT_DIR") && FUENTES_DE_RAIZ.includes("CURSOR_PROJECT_DIR"));
  });
});

describe("identidadesDelAgente: la propia primero, la del anfitrión después", () => {
  test("FRAGUA_AGENTE antes que CLAUDE_AGENT_NAME; sin repetidos", () => {
    assert.deepEqual(identidadesDelAgente({ CLAUDE_AGENT_NAME: "revisor", FRAGUA_AGENTE: "tester" }), ["tester", "revisor"]);
    assert.deepEqual(identidadesDelAgente({ CLAUDE_AGENT_NAME: "Revisor", FRAGUA_AGENTE: "revisor" }), ["revisor"]);
    assert.deepEqual(identidadesDelAgente({}), []);
  });
});

// @ts-check
/**
 * Las fuentes de la tabla de integraciones apuntan a la página vigente, no a una URL que redirige (informe de
 * investigación web del 2026-11-24, leído de nuevo ese día). Criterios CA-005-01 y CA-005-02 de la spec 2026-11-10-metodologia-agnostica.
 *  - Codex: `developers.openai.com/codex/skills` redirige (308) a `learn.chatgpt.com/docs/build-skills`; la carpeta
 *    `.agents/skills`, la invocación `$nombre` o `/skills` y `name` + `description` obligatorios se comprobaron allí.
 *  - Windsurf: `docs.windsurf.com/windsurf/cascade/skills` redirige (307) a `docs.devin.ai/desktop/cascade/skills`, que documenta
 *    `/nombre`. Releído el 2026-12-05 (spec 2026-12-05-herramientas-al-dia, CA-003-02): Fragua dejó de generar `@nombre`.
 *    No se ha probado en la herramienta, y los documentos lo dicen.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

import { PERFILES } from "../core/enrutador/perfiles.js";
import { INTEGRACIONES } from "../core/instalacion/herramientas-destino.js";

describe("fuentes de la tabla de integraciones", () => {
  test("Codex y la carpeta común apuntan a la página vigente de Codex, con la fecha en que se releyó", () => {
    // Codex se releyó el 2026-12-02 (spike de transversalidad); la fila de la carpeta común conserva su fecha
    for (const [clave, fecha] of [["codex", "2026-12-02"], ["agents", "2026-11-24"]]) {
      assert.equal(INTEGRACIONES[clave].fuente, "https://learn.chatgpt.com/docs/build-skills", clave);
      assert.equal(INTEGRACIONES[clave].consultado, fecha, clave);
    }
  });
  test("ninguna fuente apunta a una URL que se sabe que redirige", () => {
    for (const [clave, i] of Object.entries(INTEGRACIONES)) {
      assert.doesNotMatch(i.fuente ?? "", /developers\.openai\.com\/codex|docs\.windsurf\.com/, clave);
    }
  });
  test("Windsurf apunta a la documentación vigente e indica `/<nombre>`, ya no `@nombre`", () => {
    assert.equal(INTEGRACIONES.windsurf.fuente, "https://docs.devin.ai/desktop/cascade/skills");
    assert.equal(INTEGRACIONES.windsurf.consultado, "2026-12-05");
    assert.match(INTEGRACIONES.windsurf.invocacion, /\/<nombre>/);
    assert.doesNotMatch(INTEGRACIONES.windsurf.invocacion, /@/);
    assert.equal(INTEGRACIONES.windsurf.ejemplo, "/forge");
    assert.equal(PERFILES.windsurf.prefijo, "/");
  });
  test("Windsurf: lo no confirmado sigue declarado y los límites dicen que `/<nombre>` no se probó en la herramienta", () => {
    assert.ok(PERFILES.windsurf.sinConfirmar.some((s) => /Cascade/.test(s)));
    const fila = readFileSync(new URL("../docs/limitations.md", import.meta.url), "utf8").split("\n")
      .find((l) => l.startsWith("| La invocación") && l.includes("Windsurf"));
    assert.match(String(fila), /La invocación `\/<nombre>`/);
    assert.match(String(fila), /no está probada en la herramienta/);
  });
  test("la carpeta de skills de Codex y de Windsurf no cambia con la relectura", () => {
    assert.equal(INTEGRACIONES.codex.carpetaSkills, ".agents/skills");
    assert.equal(INTEGRACIONES.agents.carpetaSkills, ".agents/skills");
    assert.equal(INTEGRACIONES.windsurf.carpetaSkills, ".devin/skills");
  });
});

// @ts-check
/** D1-12 (consenso3 330): las instrucciones que leen los anfitriones dicen dónde está el diseño, y las skills no descargan nada. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { generarAgentsMd } from "../core/agents-md.js";
import { ROOT, SKILLS_DISENO, campo, leer, skill } from "./d1-ayudas.js";

const plantilla = leer("plantillas", "AGENTS.md");
const CONSTITUCION = "# Constitución del Proyecto: Notas\n\n## Propósito y Misión\n\nGuardar notas.\n";

describe("D1-12: anfitriones e instrucciones", () => {
  test("AGENTS.md remite a DESIGN.md antes de tocar pantallas, con constitución y sin ella, y cabe en 32 KiB", () => {
    for (const constitucion of [CONSTITUCION, null]) {
      const { contenido } = generarAgentsMd({ constitucion, plantilla });
      assert.match(contenido, /\| Diseño de la interfaz[^\n]*antes de tocar pantallas[^\n]*`DESIGN\.md`[^\n]*`\.sdd\/diseno\/index\.html`/);
      assert.ok(Buffer.byteLength(contenido) < 32 * 1024);
    }
  });
  test("ninguna skill de diseño pasa de 1024 caracteres de descripción ni de 24000 de cuerpo", () => {
    for (const n of SKILLS_DISENO) {
      assert.ok(String(campo(skill(n), "description")).length <= 1024, n);
      assert.ok(skill(n).length <= 24000, n);
    }
  });
  test("ni skills ni roles de diseño ni anfitriones piden npx o @latest para diseñar", () => {
    const archivos = SKILLS_DISENO.flatMap((n) => readdirSync(join(ROOT, "skills", n), { withFileTypes: true, recursive: true })
      .filter((e) => e.isFile()).map((e) => join(e.parentPath, e.name)));
    for (const f of archivos) assert.doesNotMatch(readFileSync(f, "utf8"), /\bnpx\s|@latest/, f);
  });
});

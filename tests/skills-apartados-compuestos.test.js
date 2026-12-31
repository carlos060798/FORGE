// @ts-check
/**
 * Spec 2026-12-02-skills-y-comandos-que-no-danan, R007 (hallazgo H16): un apartado cuyo título nombra varias herramientas solo
 * lo reciben esas herramientas, y las skills declaran en `compatibility` lo que necesitan.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { apartadosDe, filtrarApartados } from "../core/instalacion/construcciones-claude.js";
import { separarCabecera } from "../core/instalacion/skills-de-comandos.js";
import { ROOT, forge } from "./instalacion-ayudas.js";
import { temporal } from "./ayudas/guiones-falsos.js";

const COMPUESTO = "# T\n\nNeutral.\n\n## En Gemini CLI y Antigravity\n\nDe las dos.\n\n## En Codex, Cursor y Zed\n\nDe tres.\n\n## En resumen y para terminar\n\nProsa.\n";

describe("CA-007-01: encabezados que nombran varias herramientas", () => {
  for (const [clave, dos, tres] of /** @type {const} */ ([["claude", false, false], ["codex", false, true], ["gemini", true, false], ["antigravity", true, false], ["cursor", false, true], ["zed", false, true], ["agents", true, true]])) {
    test(clave, () => {
      const t = apartadosDe(COMPUESTO, clave);
      assert.equal(t.includes("De las dos."), dos, t);
      assert.equal(t.includes("De tres."), tres, t);
      assert.ok(t.includes("Prosa.") && t.includes("Neutral."), t);
    });
  }
  test("un apartado compartido con Claude Code se conserva donde va alguna de las suyas", () => {
    const t = "## En Claude Code y Codex\n\nx\n";
    assert.ok(apartadosDe(t, "claude").includes("x"));
    assert.ok(apartadosDe(t, "codex").includes("x"));
    assert.ok(!apartadosDe(t, "gemini").includes("x"));
    assert.ok(apartadosDe(t, "agents").includes("x"), "la carpeta compartida lo lee Codex");
    assert.ok(!filtrarApartados(t, () => false).includes("x"));
  });

  test("sdd.configurar: el apartado de Gemini CLI y Antigravity no sale en Claude Code ni en Codex y sí en Gemini", () => {
    const re = /^## En Gemini CLI y Antigravity/m;
    assert.match(readFileSync(join(ROOT, "commands", "sdd.configurar.md"), "utf8"), re);
    assert.doesNotMatch(readFileSync(join(ROOT, "anfitriones", "claude", "commands", "sdd.configurar.md"), "utf8"), re);
    for (const [clave, ruta, hay] of /** @type {const} */ ([["codex", ".agents/skills/sdd-configurar/SKILL.md", false], ["gemini", ".gemini/commands/sdd/configurar.toml", true]])) {
      const cwd = temporal("fragua-apart-");
      const r = forge(cwd, temporal("fragua-apart-h-"), "init", "--integracion", clave, "--perfil", "completo");
      assert.equal(r.status, 0, r.salida);
      assert.equal(readFileSync(join(cwd, ruta), "utf8").includes("En Gemini CLI y Antigravity"), hay, clave);
    }
  });
});

const SKILLS = readdirSync(join(ROOT, "skills"));
const compat = (/** @type {string} */ n) => {
  const v = separarCabecera(readFileSync(join(ROOT, "skills", n, "SKILL.md"), "utf8").replace(/\r\n/g, "\n")).campos.get("compatibility") ?? "";
  return v.replace(/^"([\s\S]*)"$/, "$1");
};
/** ¿Algún texto de la skill ejecuta o pide una orden de la CLI `fragua`? */
function usaLaCli(/** @type {string} */ n) {
  const dir = join(ROOT, "skills", n);
  const fs = ["SKILL.md", ...["references", "scripts"].flatMap((s) => (existsSync(join(dir, s)) ? readdirSync(join(dir, s)).map((f) => `${s}/${f}`) : []))];
  return fs.some((f) => {
    const t = readFileSync(join(dir, f), "utf8").replace(/\r\n/g, "\n");
    const codigo = f.endsWith(".sh") ? [t] : [...t.matchAll(/```[\s\S]*?```|`[^`\n]+`/g)].map((m) => m[0]);
    return codigo.some((c) => /(?<![\w./-])fragua [a-z]/.test(c));
  });
}

describe("CA-007-02: compatibility declara las dependencias", () => {
  test("toda skill que pide una orden de la CLI la nombra en compatibility", () => {
    const usan = SKILLS.filter(usaLaCli);
    assert.ok(usan.length >= 8, usan.join());
    assert.deepEqual(usan.filter((n) => !/fragua/i.test(compat(n))), []);
  });

  /** skill → lo que su ficha debe decir que necesita */
  const DEPENDENCIAS = {
    "deploy-vercel": [/skill vercel-deploy/],
    "modo-guiado": [/perfil completo/],
    "critica-diseno": [/sdd\.diseñar|paquete/],
    "elegir-direccion": [/paquete/],
    // 540 §1.2: el alias critica-diseno salió del perfil de diseño; se nombra la skill que lo sustituye
    "wireframe-mvp": [/paquete/, /critica-con-ojo-externo/],
    "resource-selector": [/paquete/],
  };
  for (const [n, exigidas] of Object.entries(DEPENDENCIAS)) {
    test(n, () => { for (const re of exigidas) assert.match(compat(n), re); });
  }

  test("ninguna ficha pasa de 500 caracteres", () => {
    assert.deepEqual(SKILLS.filter((n) => compat(n).length > 500), []);
  });
});

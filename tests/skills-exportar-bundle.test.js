// @ts-check
/**
 * Spec 2026-12-02-skills-y-comandos-que-no-danan, R004 (hallazgo H11): el bloque que crea el paquete de `sdd.exportar`,
 * ejecutado de verdad en un proyecto temporal (instalado para otra herramienta y en la variante del plugin).
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";

import { ROOT, forge } from "./instalacion-ayudas.js";
import { bloquesBash, buscarBash, ejecutarTexto, entornoFalso, fraguaReal, temporal } from "./ayudas/guiones-falsos.js";

const bash = buscarBash();
const salto = bash ? false : "no hay bash en este equipo: el bloque no se ejecuta";
const archivos = (/** @type {string} */ d) => /** @type {string[]} */ (readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? archivos(join(d, n)) : [join(d, n)])));
const bloqueDe = (/** @type {string} */ f) => {
  const b = bloquesBash(readFileSync(f, "utf8")).find((x) => x.includes("forge-bundle") && x.includes("INSTALL.md"));
  assert.ok(b, `${f}: no hay bloque que cree el paquete`);
  return b;
};

/** @type {string} */ let instalado;
before(() => {
  instalado = temporal("fragua-exp-i-");
  const r = forge(instalado, temporal("fragua-exp-h-"), "init", "--integracion", "codex", "--perfil", "completo");
  assert.equal(r.status, 0, r.salida);
}, { timeout: 200_000 });

function proyecto(o = {}, nombre = "Mi App") {
  const e = entornoFalso(o);
  e.escribir(".sdd/ir.json", JSON.stringify({ product: { name: nombre } }));
  e.escribir(".sdd/estado.json", JSON.stringify({ product_design_generado: true, design_direction: "neutral-modern", spec_activa: "x", api_key: "clave-que-no-sale" }));
  e.escribir(".sdd/product-design.json", "{}");
  e.escribir(".sdd/diseño/wireframe-pantalla-principal.html", "<!doctype html>");
  e.escribir(".sdd/spec-draft.json", "{}");
  e.escribir(".sdd/forge.config.json", '{"clave":"no"}');
  return e;
}

/** Comprueba que lo anunciado es lo que hay. */
function coincide(e, salida, carpeta = "mi-app-forge-bundle") {
  const dir = join(e.proyecto, carpeta);
  const reales = archivos(dir).map((f) => relative(dir, f).replaceAll("\\", "/")).sort();
  assert.equal(Number(/Archivos incluidos: (\d+)/.exec(salida)?.[1]), reales.length, salida);
  const listados = [...readFileSync(join(dir, "INSTALL.md"), "utf8").matchAll(/^- `([^`]+)`$/gm)].map((m) => m[1]).sort();
  assert.deepEqual(listados, reales);
  return reales;
}

describe("R004: sdd.exportar", { skip: salto }, () => {
  const skill = () => bloqueDe(join(instalado, ".agents", "skills", "sdd-exportar", "SKILL.md"));

  test("CA-004-01: desde la skill instalada copia lo que dice, con la raíz del paquete, y cuenta solo lo copiado", () => {
    const e = proyecto({ falsos: { fragua: fraguaReal() } });
    // Hay spec activa: el PASO 1 lo dice y la orden pide añadir la variable (el programa que escribe no lee la etapa)
    const r = ejecutarTexto(/** @type {string} */ (bash), e, skill(), { FRAGUA_EXPORTAR_CONSTRUCCION: "1" });
    assert.equal(r.codigo, 0, r.salida);
    const reales = coincide(e, r.salida);
    for (const f of ["fragua/commands/sdd.md", "fragua/commands/sdd.interpretar.md", "fragua/commands/sdd.diseñar.md", "fragua/commands/sdd.construir.md",
      "fragua/skills/descubrir-idea/SKILL.md", "fragua/skills/interpretar-idea/SKILL.md", "fragua/agents/product-designer.md", "fragua/core/ir.types.js",
      "fragua/core/project-memory.js", "craft/anti-ai-slop.md", "design-systems/neutral-modern/DESIGN.md", ".sdd/ir.json", ".sdd/estado.json",
      ".sdd/product-design.json", ".sdd/diseño/wireframe-pantalla-principal.html", ".sdd/spec-draft.json", "INSTALL.md"]) assert.ok(reales.includes(f), `${f} no está: ${reales.join()}`);
    assert.ok(!reales.some((f) => f.includes("forge.config.json")));
    assert.doesNotMatch(e.leer("mi-app-forge-bundle/.sdd/estado.json"), /clave-que-no-sale/);
  });

  test("CA-004-01: la variante del plugin resuelve la raíz con la variable del plugin", () => {
    const e = proyecto();
    const r = ejecutarTexto(/** @type {string} */ (bash), e, bloqueDe(join(ROOT, "anfitriones", "claude", "commands", "sdd.exportar.md")), { CLAUDE_PLUGIN_ROOT: ROOT.replaceAll("\\", "/") });
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(coincide(e, r.salida).length > 15);
  });

  test("CA-004-01: con --completo van todos los comandos, skills y agentes", () => {
    const e = proyecto({ falsos: { fragua: fraguaReal() } });
    const r = ejecutarTexto(/** @type {string} */ (bash), e, skill(), { FRAGUA_EXPORTAR_COMPLETO: "1" });
    assert.equal(r.codigo, 0, r.salida);
    const reales = coincide(e, r.salida);
    assert.equal(reales.filter((f) => /^fragua\/commands\//.test(f)).length, readdirSync(join(ROOT, "commands")).length);
  });

  test("CA-004-02: si falta un archivo, sale con error, lo nombra y no toca el resultado anterior", () => {
    const raiz = temporal("fragua-exp-r-");
    for (const d of ["commands", "skills", "agents", "craft", "design-systems", "core"]) cpSync(join(ROOT, d), join(raiz, d), { recursive: true });
    rmSync(join(raiz, "craft", "anti-ai-slop.md"));
    const e = proyecto({ falsos: { fragua: fraguaReal(raiz) } });
    e.escribir("mi-app-forge-bundle/anterior.txt", "se conserva");
    const r = ejecutarTexto(/** @type {string} */ (bash), e, skill());
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /anti-ai-slop\.md/);
    assert.doesNotMatch(r.salida, /Bundle generado/);
    assert.deepEqual(readdirSync(join(e.proyecto, "mi-app-forge-bundle")), ["anterior.txt"]);
  });

  test("CA-004-02: sin la raíz del paquete o con una dirección de diseño inexistente, error", () => {
    const sin = proyecto({ falsos: { fragua: "#!/usr/bin/env bash\nexit 127\n" } });
    assert.notEqual(ejecutarTexto(/** @type {string} */ (bash), sin, skill()).codigo, 0);
    assert.ok(!existsSync(join(sin.proyecto, "mi-app-forge-bundle")));
    const mala = proyecto({ falsos: { fragua: fraguaReal() } });
    mala.escribir(".sdd/estado.json", JSON.stringify({ product_design_generado: true, design_direction: "no-existe" }));
    const r = ejecutarTexto(/** @type {string} */ (bash), mala, skill());
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /no-existe/);
  });

  test("CA-004-03: un nombre de producto con barras no saca el resultado del proyecto", () => {
    const e = proyecto({ falsos: { fragua: fraguaReal() } }, "../../Fuera Total");
    const r = ejecutarTexto(/** @type {string} */ (bash), e, skill());
    assert.equal(r.codigo, 0, r.salida);
    assert.deepEqual(readdirSync(e.proyecto).filter((n) => n.endsWith("-forge-bundle")), ["fuera-total-forge-bundle"]);
    assert.deepEqual(readdirSync(e.base).filter((n) => n.endsWith("-forge-bundle")), []);
  });
});

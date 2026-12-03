// @ts-check
/**
 * Modelos de Anthropic por nivel, a la generación vigente (spec 2026-12-02-modelos-vigentes).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { AnthropicProvider } from "../core/llm-providers/anthropic-provider.js";
import { TABLA, REVISADA } from "../core/precios.js";
import { PRECIOS_POR_MODELO } from "../guardian/shared/precios-guardian.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");

const NUEVOS = { alto: "claude-opus-5-5", medio: "claude-sonnet-5-5", economico: "claude-haiku-5-5" };
const VIEJOS = ["claude-opus-4-8", "claude-sonnet-4-6", "claude-haiku-4-5-20251001"];

/** El documento y, si es una skill, los `references/*.md` que enlaza (un enlace roto hace fallar la lectura). */
function conReferencias(/** @type {string} */ r) {
  const t = leer(r);
  if (!r.endsWith("/SKILL.md")) return t;
  const enlazadas = new Set([...t.matchAll(/\]\((references\/[^)#\s]+\.md)\)/g)].map((m) => m[1]));
  return [t, ...[...enlazadas].map((e) => leer(`${dirname(r)}/${e}`))].join("\n");
}

describe("R001: el proveedor", () => {
  test("CA-001-01: los tres niveles, en los dos juegos de nombres, resuelven a la generación 5.5", () => {
    const p = new AnthropicProvider({ apiKey: "x" });
    for (const [nivel, id] of Object.entries(NUEVOS)) assert.equal(p.resolveModelId(nivel), id, nivel);
    assert.equal(p.resolveModelId("opus"), NUEVOS.alto);
    assert.equal(p.resolveModelId("sonnet"), NUEVOS.medio);
    assert.equal(p.resolveModelId("haiku"), NUEVOS.economico);
  });
  test("CA-001-02: lo configurado en modelos: manda, con los dos juegos de nombres", () => {
    const p = new AnthropicProvider({ apiKey: "x", modelos: { alto: "claude-opus-4-8", sonnet: "claude-sonnet-4-6" } });
    assert.equal(p.resolveModelId("alto"), "claude-opus-4-8");
    assert.equal(p.resolveModelId("opus"), "claude-opus-4-8");
    assert.equal(p.resolveModelId("medio"), "claude-sonnet-4-6");
    assert.equal(p.resolveModelId("economico"), NUEVOS.economico, "el nivel sin configurar usa el valor por defecto");
  });
  test("CA-001-03: los tres identificadores por defecto tienen precio en la tabla", () => {
    for (const id of Object.values(NUEVOS)) assert.ok(Object.hasOwn(TABLA.anthropic, id), id);
  });
});

describe("R002: la tabla de precios", () => {
  test("CA-002-01: REVISADA es del 2026-12-01 o posterior y la cabecera dice cómo se contrastó", () => {
    assert.ok(REVISADA >= "2026-12-01", REVISADA);
    const t = leer("core/precios.js");
    assert.match(t, /2026-12-01/);
    assert.match(t, /buscador|lectura directa/i, "la cabecera declara la limitación del contraste");
  });
  test("CA-002-02: la fuente oficial sigue citada", () => {
    const t = leer("core/precios.js");
    assert.match(t, /platform\.claude\.com\/docs\/en\/about-claude\/pricing/);
    assert.match(t, /models\/overview/);
  });
});

describe("R003: documentación y ejemplos", () => {
  test("CA-003-01: runtime, architecture, guía y effort-router listan los nuevos como valores por defecto", () => {
    for (const r of ["docs/runtime.md", "docs/architecture.md", "docs/guia-desde-cero/06-ejemplos.md", "skills/effort-router/SKILL.md"]) {
      // Una skill puede llevar la tabla en un documento de referencia: cuenta el conjunto de SKILL.md y lo que enlaza en references/
      // (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-001-02). Los identificadores viejos no pueden estar en ninguno
      const t = conReferencias(r);
      for (const id of Object.values(NUEVOS)) assert.ok(t.includes(id), `${r} (con sus referencias) no cita ${id}`);
      for (const id of VIEJOS) assert.ok(!t.includes(id), `${r} sigue citando ${id} como valor por defecto`);
    }
  });
  test("CA-003-02: presets usan los nuevos; la estimación del guardián tiene precio para los tres", () => {
    for (const r of ["presets/templates/api-rest/sdd.config.yaml", "presets/templates/cli-tool/sdd.config.yaml", "presets/templates/saas-mvp/sdd.config.yaml"]) {
      const t = leer(r);
      for (const id of VIEJOS) assert.ok(!t.includes(id), `${r} sigue con ${id}`);
    }
    // Spec 2026-12-03-hooks-y-guardian-neutrales: el registro del guardián ya no fija ids de modelo (solo niveles neutrales) y la
    // estimación de precios sale de la tabla generada de core/precios.js: tiene precio para los tres
    for (const id of Object.values(NUEVOS)) assert.ok(Object.hasOwn(PRECIOS_POR_MODELO, id), `la tabla del guardián sin precio para ${id}`);
  });
  test("CA-003-03: fragua doctor con Anthropic elegido muestra los tres identificadores nuevos", () => {
    const cwd = mkdtempSync(join(tmpdir(), "forge-modelos-"));
    try {
      mkdirSync(join(cwd, ".sdd"), { recursive: true });
      writeFileSync(join(cwd, "package.json"), '{"name":"d","version":"1.0.0"}');
      const env = { ...process.env, FORGE_LLM_PROVIDER: "anthropic" };
      delete env.ANTHROPIC_API_KEY;
      const s = spawnSync(process.execPath, [CLI, "doctor"], { cwd, env, encoding: "utf8", timeout: 100_000 }).stdout;
      const linea = s.split(/\r?\n/).find((l) => /anthropic:\s+alto/.test(l)) ?? "";
      for (const id of Object.values(NUEVOS)) assert.ok(linea.includes(id), `doctor no muestra ${id}:\n${linea}`);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });
  test("CA-003-04: el CHANGELOG anota el cambio de comportamiento y de coste, y la migración dice cómo conservar los anteriores", () => {
    const c = leer("CHANGELOG.md");
    assert.match(c, /modelos-vigentes/);
    assert.match(c, /Cambia el comportamiento[^\n]*coste|coste[^\n]*Cambia el comportamiento/i);
    const m = leer("docs/MIGRACION-5.0.md");
    assert.match(m, /claude-opus-4-8/);
    assert.match(m, /modelos:/);
  });
});

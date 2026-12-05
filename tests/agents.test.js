// @ts-check
/**
 * Tests de integridad de agents/*.md
 *
 * Qué verifica:
 *  1. Todos tienen frontmatter con description, model, tools
 *  2. model es uno de los valores válidos (opus | sonnet | haiku)
 *  3. Los agentes READ-ONLY no declaran Write en tools
 *  4. Todos tienen al menos una sección "## Skills obligatorios" o "## Cuándo"
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mdFiles, parseFrontmatter, readFile, stem } from "./helpers.js";

const AGENTS_DIR = "agents";
const agentFiles = mdFiles(AGENTS_DIR);

// Niveles neutrales (ADR-19): la fuente de agents/ no nombra modelos ni productos (spec independencia-del-anfitrion, R003)
const VALID_MODELS = new Set(["alto", "medio", "economico"]);

// Agentes que son READ-ONLY por diseño (no deben tener Write en tools)
const READ_ONLY_AGENTS = new Set([
  "arquitecto",
  "revisor",
  "critico",
  "seguridad",
  "asesor-datos",
  "investigador",
]);

// ─── 1. Frontmatter mínimo ────────────────────────────────────────────────────

describe("agents — frontmatter", () => {
  for (const file of agentFiles) {
    const name = stem(file);

    test(`${name} tiene 'description'`, () => {
      const fm = parseFrontmatter(file);
      assert.ok(
        fm.description && String(fm.description).trim().length > 0,
        `${name}: falta 'description'`
      );
    });

    test(`${name} tiene 'nivel' (fuente neutral; antes 'model')`, () => {
      const fm = parseFrontmatter(file);
      assert.ok(fm.nivel, `${name}: falta 'nivel'`);
      assert.equal(fm.model, undefined, `${name}: la fuente ya no lleva 'model' (es del destino Claude Code)`);
    });

    test(`${name} tiene 'herramientas' (fuente neutral; antes 'tools')`, () => {
      const fm = parseFrontmatter(file);
      assert.ok(fm.herramientas, `${name}: falta declaración 'herramientas'`);
      assert.equal(fm.tools, undefined, `${name}: la fuente ya no lleva 'tools'`);
      assert.equal(fm.color, undefined, `${name}: la fuente ya no lleva 'color' (vive en la tabla del destino Claude Code)`);
    });
  }
});

// ─── 2. Modelo válido ─────────────────────────────────────────────────────────

describe("agents — nivel válido", () => {
  for (const file of agentFiles) {
    const name = stem(file);
    test(`${name}: nivel es alto | medio | economico`, () => {
      const fm = parseFrontmatter(file);
      assert.ok(
        VALID_MODELS.has(String(fm.nivel)),
        `${name}: nivel='${fm.nivel}' no es válido (alto|medio|economico)`
      );
    });
  }
});

// ─── 3. Agentes READ-ONLY no declaran Write ───────────────────────────────────

describe("agents — READ-ONLY no tienen escribir ni editar en herramientas, y lo declaran con solo_lectura", () => {
  for (const file of agentFiles) {
    const name = stem(file);
    if (!READ_ONLY_AGENTS.has(name)) continue;

    test(`${name} (READ-ONLY) no declara escribir ni editar`, () => {
      const fm = parseFrontmatter(file);
      const herramientas = String(fm.herramientas || "");
      assert.ok(
        !herramientas.includes("escribir") && !herramientas.includes("editar"),
        `${name}: es READ-ONLY pero declara escritura: '${herramientas}'`
      );
      assert.equal(String(fm.solo_lectura), "true", `${name}: debe declarar solo_lectura: true`);
    });
  }
});

// ─── 4. Estructura mínima del cuerpo ─────────────────────────────────────────

describe("agents — estructura del cuerpo", () => {
  for (const file of agentFiles) {
    const name = stem(file);
    const content = readFile(file);

    test(`${name} tiene sección '## Skills obligatorios' o '## Cuándo'`, () => {
      const hasSkills = content.includes("## Skills obligatorios");
      const hasCuando = content.includes("## Cuándo");
      assert.ok(
        hasSkills || hasCuando,
        `${name}: falta sección '## Skills obligatorios' o '## Cuándo te'`
      );
    });

    test(`${name} tiene sección '## Lo que NO haces'`, () => {
      assert.ok(
        content.includes("## Lo que NO haces"),
        `${name}: falta sección '## Lo que NO haces'`
      );
    });
  }
});

// ─── 5. RAG por capas — los Skills obligatorios tienen carga estructurada ────

describe("agents — RAG por capas en Skills obligatorios", () => {
  for (const file of agentFiles) {
    const name = stem(file);
    const content = readFile(file);

    // Solo agentes que tienen la sección Skills obligatorios
    if (!content.includes("## Skills obligatorios")) continue;

    test(`${name} tiene CAPA 0 (estado.json) en Skills obligatorios`, () => {
      assert.ok(
        content.includes("estado.json"),
        `${name}: Skills obligatorios no carga estado.json (CAPA 0)`
      );
    });

    test(`${name} tiene CAPA 1 (spec activa) en Skills obligatorios`, () => {
      assert.ok(
        content.includes("SPEC_ID") || content.includes("contexto-descubrimiento"),
        `${name}: Skills obligatorios no carga la spec activa (CAPA 1)`
      );
    });
  }
});

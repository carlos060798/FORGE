// @ts-check
/**
 * Tests de consistencia cruzada entre archivos del framework.
 *
 * Qué verifica:
 *  1. Cada agente en sdd.config.yaml de ejemplo coincide con agents/
 *  2. sdd.ayuda.md lista los mismos agentes que agents/
 *  3. Los skills referenciados en agentes existen en skills/
 *  4. Plantillas requeridas existen en plantillas/
 *  5. Los docs referenciados en sdd.ayuda.md existen en docs/
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { mdFiles, yamlFiles, readFile, stem, ROOT, skillNamesAll } from "./helpers.js";

const agentNames = mdFiles("agents").map((f) => stem(f));
// Incluye skills planas (.md) y en formato carpeta (SKILL.md)
const skillNames = skillNamesAll();

// ─── 1. sdd.config.yaml de ejemplo tiene todos los agentes ───────────────────

describe("consistency — sdd.config.yaml ↔ agents/", () => {
  const configPath = join(ROOT, "configuracion-ejemplo", "sdd.config.yaml");
  const configContent = readFile(configPath);

  for (const agent of agentNames) {
    test(`sdd.config.yaml menciona agente '${agent}'`, () => {
      assert.ok(
        configContent.includes(`${agent}:`),
        `sdd.config.yaml no tiene entrada para el agente '${agent}'`
      );
    });
  }
});

// ─── 2. sdd.ayuda.md lista todos los agentes ─────────────────────────────────

describe("consistency — sdd.ayuda.md ↔ agents/", () => {
  const ayudaContent = readFile(join(ROOT, "commands", "sdd.ayuda.md"));

  for (const agent of agentNames) {
    test(`sdd.ayuda.md menciona agente '${agent}'`, () => {
      assert.ok(
        ayudaContent.includes(agent),
        `sdd.ayuda.md no menciona el agente '${agent}'`
      );
    });
  }
});

// ─── 3. Skills referenciados en agentes existen ───────────────────────────────

describe("consistency — skills referenciados en agentes existen", () => {
  // Los agentes referencian skills con: @skill/nombre o cat .../skills/nombre.md
  // Buscamos menciones de skills/X.md en el cuerpo de cada agente
  const agentFiles = mdFiles("agents");

  for (const file of agentFiles) {
    const agentName = stem(file);
    const content = readFile(file);

    // Extraer referencias del tipo "skills/nombre-skill.md"
    const refs = [...content.matchAll(/skills\/([a-z-]+)\.md/g)].map(
      (m) => m[1]
    );

    for (const ref of refs) {
      test(`${agentName}: skill referenciado '${ref}' existe en skills/`, () => {
        assert.ok(
          skillNames.includes(ref),
          `${agentName}: referencia a skills/${ref}.md pero ese archivo no existe`
        );
      });
    }
  }
});

// ─── 4. Plantillas requeridas existen ────────────────────────────────────────

describe("consistency — plantillas requeridas existen", () => {
  const REQUIRED_TEMPLATES = [
    "especificacion",
    "plan",
    "tareas",
    "constitucion",
    "checklist-especificacion",
    "analisis",
    "snapshot",
    "glosario",
    "decision-arquitectura",
    "verificacion",
  ];

  const templateFiles = mdFiles("plantillas").map((f) => stem(f));

  for (const t of REQUIRED_TEMPLATES) {
    test(`existe plantillas/${t}.md`, () => {
      assert.ok(
        templateFiles.includes(t),
        `falta plantilla requerida: plantillas/${t}.md`
      );
    });
  }

  // Una decisión nace sin aceptar: la acepta el dueño (GOVERNANCE.md, «Cómo se aprueba»)
  test("la plantilla de decisión de arquitectura nace en «propuesta»", () => {
    const plantilla = readFile(join(ROOT, "plantillas", "decision-arquitectura.md"));
    assert.match(plantilla, /^> Estado: propuesta\b/m);
  });

  // El informe de verificación usa un vocabulario cerrado de tres veredictos: los mismos que fija commands/sdd.verificar.md
  test("la plantilla de verificación usa los tres veredictos de /sdd.verificar y ninguno más", () => {
    const VEREDICTOS = ["APROBADA", "APROBADA_CON_OBSERVACIONES", "RECHAZADA"];
    const plantilla = readFile(join(ROOT, "plantillas", "verificacion.md"));
    const comando = readFile(join(ROOT, "commands", "sdd.verificar.md"));

    const enPlantilla = plantilla.match(/^veredicto: \[([^\]]+)\]\s*$/m);
    assert.ok(enPlantilla, "la plantilla no declara «veredicto: [...]» en su frontmatter");
    assert.deepEqual(enPlantilla[1].split("|").map((v) => v.trim()), VEREDICTOS);

    const enComando = comando.match(/^veredicto: ([A-Z_]+(?: \| [A-Z_]+)*)\s*$/m);
    assert.ok(enComando, "commands/sdd.verificar.md no declara «veredicto: A | B | C» en su informe");
    assert.deepEqual(enComando[1].split("|").map((v) => v.trim()), VEREDICTOS);

    // El título de la plantilla lleva el veredicto en un solo marcador
    assert.match(plantilla, /^## Veredicto: \*\*\[VEREDICTO\]\*\*/m);
  });
});

// ─── 5. Constitutional AI — skill existe y es referenciado ───────────────────

describe("consistency — skill constitucion-constraint existe y se referencia", () => {
  test("existe skills/constitucion-constraint.md", () => {
    assert.ok(
      skillNames.includes("constitucion-constraint"),
      "falta skills/constitucion-constraint.md (Constitutional AI skill)"
    );
  });

  test("sdd.planificar.md referencia el skill constitucion-constraint", () => {
    const content = readFile(join(ROOT, "commands", "sdd.planificar.md"));
    assert.ok(
      content.includes("constitucion-constraint"),
      "sdd.planificar.md no referencia el skill 'constitucion-constraint'"
    );
  });

  test("arquitecto.md referencia el skill constitucion-constraint", () => {
    const content = readFile(join(ROOT, "agents", "arquitecto.md"));
    assert.ok(
      content.includes("constitucion-constraint"),
      "arquitecto.md no referencia el skill 'constitucion-constraint'"
    );
  });
});

// ─── 6. Docs referenciados en sdd.ayuda.md existen ───────────────────────────

describe("consistency — docs/ referenciados en sdd.ayuda.md existen", () => {
  const ayudaContent = readFile(join(ROOT, "commands", "sdd.ayuda.md"));

  // Extraer menciones del tipo docs/ARCHIVO.md
  const refs = [...ayudaContent.matchAll(/docs\/([A-Z]+\.md)/g)].map(
    (m) => m[1]
  );

  for (const ref of refs) {
    test(`docs/${ref} existe`, () => {
      const fullPath = join(ROOT, "docs", ref);
      assert.ok(
        existsSync(fullPath),
        `sdd.ayuda.md referencia docs/${ref} pero ese archivo no existe`
      );
    });
  }
});

// ─── 7. Guard de drift: plugin.json ↔ archivos reales ─────────────────────────
// Evita que .claude-plugin/plugin.json se desincronice de commands/agents/skills.
// (Causa raíz del fallo histórico: commands/ se movió y nadie lo detectó.)

describe("consistency — plugin.json ↔ commands/agents/skills reales", () => {
  const plugin = JSON.parse(
    readFileSync(join(ROOT, ".claude-plugin", "plugin.json"), "utf8")
  );

  // Desde la spec 2026-12-01-independencia-del-anfitrion el manifiesto sigue la referencia oficial: `commands` y `skills`
  // son rutas a sus carpetas (`./anfitriones/claude/commands/` generada, `./skills/`) y `agents` es la lista de archivos `.md`. Las reglas de forma
  // están en tests/plugin-manifest.test.js; aquí se comprueba que no se desincronice del disco.
  const commandNames = mdFiles("commands").map((f) => stem(f));

  // 7a. La carpeta de comandos declarada es la real y tiene los comandos
  test("plugin.json declara ./anfitriones/claude/commands/ (generada) y la carpeta tiene los comandos de la fuente", () => {
    assert.deepEqual(plugin.commands, ["./anfitriones/claude/commands/"]);
    assert.ok(commandNames.length > 0);
    for (const cmd of commandNames) assert.ok(existsSync(join(ROOT, "anfitriones", "claude", "commands", `${cmd}.md`)), cmd);
  });

  // 7b. Todo agente de la fuente neutral tiene su artefacto de Claude Code declarado en plugin.json, y viceversa
  for (const agent of agentNames) {
    test(`plugin.json declara el agente generado './anfitriones/claude/agents/${agent}.md'`, () => {
      assert.ok(
        plugin.agents.includes(`./anfitriones/claude/agents/${agent}.md`),
        `agents/${agent}.md existe pero su artefacto de Claude Code no está en plugin.json (agents)`
      );
    });
  }
  test("plugin.json no declara agentes que no existen", () => {
    for (const r of plugin.agents) assert.ok(existsSync(join(ROOT, r)), `${r} declarado y ausente`);
  });

  // 7c. La carpeta de skills declarada es la real y contiene toda skill del disco
  test("plugin.json declara ./skills/ y toda skill del disco está ahí", () => {
    assert.deepEqual(plugin.skills, ["./skills/"]);
    for (const skill of skillNames) assert.ok(existsSync(join(ROOT, "skills", skill)), skill);
  });
});

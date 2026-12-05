// @ts-check
/**
 * Spec 2026-12-04-skills-compactas: CA-001-01, CA-001-02, CA-001-03, CA-002-01, CA-003-01
 * Los comandos de los que salen las skills generadas: longitud, pasos sin repetir, nada inventado y dependencias con salida.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { avisosDeSkill, generarSkills } from "../core/instalacion/skills-de-comandos.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const comandos = readdirSync(join(RAIZ, "commands")).filter((f) => f.endsWith(".md")).sort()
  .map((f) => ({ comando: f.slice(0, -3), texto: readFileSync(join(RAIZ, "commands", f), "utf8").replace(/\r\n/g, "\n") }));
const texto = (/** @type {string} */ n) => { const c = comandos.find((x) => x.comando === n); assert.ok(c, n); return c.texto; };

/** Líneas fuera de los bloques de código. @param {string} t */
function fueraDeCodigo(t) {
  let dentro = false;
  return t.split("\n").filter((l) => { if (/^\s*```/.test(l)) { dentro = !dentro; return false; } return !dentro; });
}

describe("longitud y estructura (HU-001)", () => {
  test("CA-001-01: ninguna skill generada pasa de la longitud recomendada", () => {
    const largas = [...generarSkills(comandos).skills].filter(([, md]) => avisosDeSkill(md).length > 0).map(([n]) => n);
    assert.deepEqual(largas, []);
  });

  test("CA-001-02: en cada comando, cada paso numerado aparece una sola vez", () => {
    for (const { comando, texto: t } of comandos) {
      const pasos = fueraDeCodigo(t).map((l) => /^## PASO (\d+(?:\.\d+)?[a-z]?)\b/.exec(l)?.[1]).filter(Boolean);
      assert.deepEqual(pasos.filter((p, i) => pasos.indexOf(p) !== i), [], comando);
    }
  });

  test("CA-001-03: nada presentado como salida real ni órdenes de agente lanzadas en integración continua", () => {
    for (const { comando, texto: t } of comandos) {
      assert.doesNotMatch(t, /salidas? real(es)?\b/i, comando);
      assert.doesNotMatch(t, /^\s*(?:-\s+)?(?:run:\s*)?\/sdd\.[a-z-]+[^\n]*>\s*\S+\.json/m, `${comando}: lanza una orden de agente como un programa`);
    }
  });
});

describe("dependencias con salida (HU-002)", () => {
  test("CA-002-01: planificar dice qué hacer si falta cada skill que invoca", () => {
    const t = texto("sdd.planificar");
    const propias = readdirSync(join(RAIZ, "skills")).filter((n) => existsSync(join(RAIZ, "skills", n, "SKILL.md")));
    const citadas = propias.filter((n) => new RegExp(`(?:skill\\s+\`${n}\`|\`${n}\`\\s+skill)`, "i").test(t));
    assert.ok(citadas.includes("resource-selector") && citadas.includes("constitucion-constraint"), citadas.join(", "));
    for (const n of citadas) assert.match(t, new RegExp(`Si (?:la skill )?\`${n}\` no está disponible`), n);
  });
});

describe("lo que no se puede perder (HU-003)", () => {
  test("CA-003-01: el plan sigue exigiendo aprobación humana, constitución y secciones obligatorias", () => {
    const t = texto("sdd.planificar");
    assert.match(t, /No avances a tareas sin (una )?aprobación/i);
    assert.match(t, /## PASO 8 — Pedir aprobación del plan/);
    assert.match(t, /## PASO 9 — Aprobación/);
    assert.match(t, /estado\.plan_aprobado = true/);
    assert.match(t, /constitucion-constraint/);
    assert.match(t, /detén el plan/);
    for (const s of ["## 2. Verificación de Constitución", "## 4. Decisiones Técnicas", "## 6. Archivos Afectados", "## 10. Dependencias Nuevas", "## 11. Riesgos Técnicos", "## 12. Plan de Implementación"]) assert.ok(t.includes(s), s);
    for (const r of ["cambio", "rechazar", "guiado", "experto"]) assert.ok(t.includes(r), r);
  });
});

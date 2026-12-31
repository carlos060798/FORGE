// @ts-check
/**
 * J-08 (consenso4 440, §2.1 y §4.2): DevOps mínimo. Una sola skill de despliegue y reversión, opcional y fuera del perfil
 * esencial; el contrato de despliegue en la plantilla del plan; el alias `deploy-vercel` retirado sin romper a quien ya lo
 * tiene; y un solo documento con lo que NO se construye. Es texto: nada de esto impide publicar por código.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { AGENTES_DE_RUTA, PERFILES, SKILLS_DE_RUTA, incluyeSkill } from "../core/instalacion/perfiles.js";
import { separarCabecera } from "../core/instalacion/skills-de-comandos.js";
import { ROOT } from "./helpers.js";

const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const SKILLS = readdirSync(join(ROOT, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const cabecera = (/** @type {string} */ n) => leer(`skills/${n}/SKILL.md`).split("\n---\n")[0];
const descripcion = (/** @type {string} */ n) => separarCabecera(leer(`skills/${n}/SKILL.md`)).campos.get("description") ?? "";
const retirada = (/** @type {string} */ n) => /^ {2}forge-retirada: "[^"]+"$/m.test(cabecera(n));
/** Skills de despliegue: las que se presentan para desplegar o publicar un proyecto. */
const DE_DESPLIEGUE = SKILLS.filter((n) => /desplie|desplegar/i.test(descripcion(n)));

describe("J-08: una sola skill de despliegue y reversión, opcional", () => {
  test("solo hay una vigente; el alias queda marcado como retirado", () => {
    assert.deepEqual(DE_DESPLIEGUE.filter((n) => !retirada(n)), ["vercel-deploy"]);
    assert.deepEqual(DE_DESPLIEGUE.filter(retirada), ["deploy-vercel"]);
  });

  test("una instalación por defecto no trae ninguna, ni la ruta guiada; el perfil completo sí", () => {
    const extra = Object.values(SKILLS_DE_RUTA).flat();
    for (const n of DE_DESPLIEGUE) {
      assert.equal(incluyeSkill("esencial", n, extra), false, `${n} entra en la instalación por defecto`);
      assert.equal(incluyeSkill("completo", n), true, n);
    }
    assert.ok(Object.keys(PERFILES).length === 2 && Object.keys(AGENTES_DE_RUTA).length > 0);
  });

  test("no está atada a una herramienta ni a un proveedor, y pide contrato, confirmación y reversión", () => {
    const t = leer("skills/vercel-deploy/SKILL.md");
    assert.match(descripcion("vercel-deploy"), /despliega.*revierte/i);
    assert.match(t, /## Contrato de despliegue/);
    assert.match(t, /## Con cualquier destino/);
    assert.match(t, /## Reversión/);
    assert.match(t, /confirmaci[oó]n expl[ií]cita/i);
    assert.doesNotMatch(t, /Claude|Codex|Gemini|Cursor|Copilot/);
  });

  test("las formas antiguas de pedirlo siguen declaradas en la skill vigente", () => {
    for (const forma of ["/forge deploy", "/forge.desplegar vercel", "/sdd.desplegar vercel"]) {
      assert.ok(cabecera("vercel-deploy").includes(forma), forma);
    }
  });

  test("el alias retirado no tiene procedimiento propio: remite a la vigente", () => {
    const t = leer("skills/deploy-vercel/SKILL.md");
    assert.match(t, /retirad/i);
    assert.match(t, /\.\.\/vercel-deploy\/SKILL\.md/);
    assert.doesNotMatch(t, /```/);
  });

  test("ni la configuración de ejemplo ni el selector de recursos activan el alias", () => {
    assert.doesNotMatch(leer("configuracion-ejemplo/agent-manifest.yaml"), /deploy-vercel/);
    assert.doesNotMatch(leer("skills/resource-selector/SKILL.md"), /deploy-vercel/);
    assert.match(leer("skills/resource-selector/SKILL.md"), /vercel-deploy[^\n]*perfil completo/);
  });
});

describe("J-08: el contrato de despliegue está en la plantilla del plan", () => {
  const plan = leer("plantillas/plan.md");
  const seccion = plan.slice(plan.indexOf("## 18. Contrato de despliegue"));

  test("tiene la sección, y dice que se borra si no se publica nada", () => {
    assert.match(plan, /^## 18\. Contrato de despliegue/m);
    assert.match(seccion, /si no se publica nada/i);
  });

  test("pide entornos, criterio de éxito, vuelta atrás, secretos y quién confirma", () => {
    for (const campo of [/Entornos/, /Criterio de éxito/, /Vuelta atrás/, /Secretos/, /Quién confirma/, /producción/i, /nunca (el|su) valor/i]) {
      assert.match(seccion, campo);
    }
  });
});

describe("J-08: un solo documento de DevOps, con su estado y lo que no se construye", () => {
  test("dice el estado, lo que no se construye y dónde está lo que sí hay", () => {
    assert.ok(existsSync(join(ROOT, "docs", "archivo", "PLAN-DEVOPS-CERRADO.md")), "falta docs/archivo/PLAN-DEVOPS-CERRADO.md");
    const t = leer("docs/archivo/PLAN-DEVOPS-CERRADO.md");
    assert.match(t, /^> Tipo: /m);
    assert.match(t, /^> Última revisión: \d{4}-\d{2}-\d{2}/m);
    assert.match(t, /no se ejecuta en 2\.0/);
    assert.match(t, /## Lo que NO se construye/);
    for (const cosa of ["guardian-git", "verificar-commits", "revision-de-codigo", "revision-de-seguridad", "salud-repositorio", "orden propia para revisar un cambio", "despliegue progresivo"]) {
      assert.ok(t.includes(cosa), cosa);
    }
    assert.match(t, /no (hay|existe) motor de despliegue/i);
  });

  test("las rutas y órdenes que cita existen", () => {
    const t = leer("docs/archivo/PLAN-DEVOPS-CERRADO.md");
    for (const [, ruta] of t.matchAll(/`((?:skills|plantillas|\.github|\.sdd|agents|commands|core)\/[\w./áéíóúñ-]+)`/g)) {
      assert.ok(existsSync(join(ROOT, ruta)), ruta);
    }
    for (const [, orden] of t.matchAll(/`\/(sdd\.[\wñ-]+)`/g)) assert.ok(existsSync(join(ROOT, "commands", `${orden}.md`)), orden);
  });
});

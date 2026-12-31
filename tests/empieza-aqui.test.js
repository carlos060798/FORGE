// @ts-check
/**
 * E2-16 (plan Fragua 2.0): «Empieza aquí» en cinco pasos, tabla de modos, cinco funciones en lugar de nombres de agentes
 * en la ruta principal, y ninguna promesa para quien no programa mientras no haya una prueba con personas.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const seccion = (/** @type {string} */ r, /** @type {string} */ titulo) => leer(r).split(/^(?=## )/m).find((s) => s.startsWith(`## ${titulo}\n`)) ?? "";
/** Los nombres en negrita de la lista numerada. */
const pasos = (/** @type {string} */ t) => [...t.matchAll(/^\d\. \*\*([^*]+)\*\*/gm)].map((m) => m[1]);
const CINCO = ["Instalar", "Definir", "Aprobar", "Construir", "Comprobar"];

describe("E2-16: la ruta principal", () => {
  test("la portada abre con «Empieza aquí» en cinco pasos y trae la tabla de modos", () => {
    const primera = leer("README.md").split(/^(?=## )/m)[1];
    assert.match(primera, /^## Empieza aquí\n/);
    assert.deepEqual(pasos(primera), CINCO);
    const modos = seccion("README.md", "Modos");
    assert.match(modos, /^\| Modo \|[^\n]*\| Estado \|$/m);
    for (const orden of ["demostracion", "suscripción", "fragua verificar", "fragua comprobar-sitio", "clave de API"]) assert.ok(modos.includes(orden), `modos: falta ${orden}`);
  });

  test("la guía corta trae los mismos cinco pasos", () => {
    assert.deepEqual(pasos(seccion("QUICK-START.md", "Empieza aquí: cinco pasos")), CINCO);
  });

  test("habla de cinco funciones y no de nombres de agentes", () => {
    assert.match(leer("README.md"), /cinco funciones: definir, diseñar, planear, construir y verificar/);
    // Solo los identificadores reconocibles como nombre de agente: «seguridad» o «revisor» son además palabras corrientes
    const agentes = readdirSync(join(RAIZ, "agents")).map((f) => f.replace(/\.md$/, ""));
    for (const [nombre, texto] of /** @type {[string, string][]} */ ([
      ["README.md (Empieza aquí)", seccion("README.md", "Empieza aquí")],
      ["QUICK-START.md", leer("QUICK-START.md")],
      ["docs/PARA-NO-TECNICOS.md", leer("docs/PARA-NO-TECNICOS.md")],
      ["docs/QUIERO-CREAR-ALGO.md", leer("docs/QUIERO-CREAR-ALGO.md")],
    ])) {
      assert.ok(texto.length > 0, nombre);
      assert.deepEqual(agentes.filter((a) => texto.includes(`\`${a}\``) || (a.includes("-") && texto.includes(a))), [], nombre);
    }
  });

  test("las cifras de «Qué incluye» son las del repositorio", () => {
    const agentes = readdirSync(join(RAIZ, "agents")).filter((f) => f.endsWith(".md")).length;
    const skills = readdirSync(join(RAIZ, "skills"), { withFileTypes: true }).filter((d) => d.isDirectory() && existsSync(join(RAIZ, "skills", d.name, "SKILL.md"))).length;
    for (const [doc, a] of /** @type {[string, string][]} */ ([["README.md", "Agentes"], ["README.en.md", "Agents"]])) {
      assert.match(leer(doc), new RegExp(`^\\| ${a} \\| ${agentes} `, "m"), doc);
      assert.match(leer(doc), new RegExp(`^\\| Skills \\| ${skills} \\|`, "m"), doc);
    }
  });

  test("ninguna entrada promete a quien no programa", () => {
    const PROMESA = /sin conocimientos técnicos|sin saber programar|aunque no sepas programar|cualquiera puede crear|sin escribir (una línea de )?código/i;
    assert.match("puedes crear sin conocimientos técnicos", PROMESA);
    for (const doc of ["README.md", "QUICK-START.md", "docs/0-INDICE.md", "docs/PARA-NO-TECNICOS.md", "docs/QUIERO-CREAR-ALGO.md"]) {
      assert.doesNotMatch(leer(doc), PROMESA, doc);
    }
    assert.doesNotMatch(leer("README.md"), /^\| No programas y quieres/m);
    assert.match(leer("docs/QUIERO-CREAR-ALGO.md"), /no prometemos que puedas hacerlo sin ayuda/i);
  });
});

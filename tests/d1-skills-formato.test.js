// @ts-check
/**
 * D1 (330 §4, regla general; 400 §1 «Agent Skills»): toda skill del paquete, y en especial las de diseño, cumple el formato
 * abierto Agent Skills: `name` de 1 a 64 caracteres en minúsculas, dígitos y guiones, sin guion inicial ni final ni `--`, igual
 * a su carpeta; `description` de 1 a 1024 caracteres; SKILL.md de menos de 500 líneas; apoyo solo en scripts/, references/ y
 * assets/ a un nivel. Validador propio con las mismas reglas que `skills-ref validate` (sin dependencias ni red).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, statSync } from "node:fs";
import { join } from "node:path";

import { separarCabecera } from "../core/instalacion/skills-de-comandos.js";
import { ROOT, SKILLS_DISENO, campo, existe, leer } from "./d1-ayudas.js";

const NOMBRE = /^(?!-)(?!.*--)[a-z0-9-]{1,64}(?<!-)$/;

/**
 * Errores de formato Agent Skills de una carpeta de skill.
 * @param {string} carpeta nombre de la carpeta
 * @param {string} md texto de SKILL.md
 * @param {string[]} entradas entradas de la carpeta (`references/x.md`, …) a un nivel
 */
export function erroresAgentSkills(carpeta, md, entradas = []) {
  /** @type {string[]} */ const e = [];
  if (!md.startsWith("---\n")) e.push("sin cabecera YAML");
  const nombre = campo(md, "name");
  if (!nombre) e.push("sin name");
  else {
    if (!NOMBRE.test(nombre)) e.push(`name inválido: ${nombre}`);
    if (nombre !== carpeta) e.push(`name (${nombre}) distinto de la carpeta (${carpeta})`);
  }
  const d = campo(md, "description") ?? "";
  if (d.length < 1 || d.length > 1024) e.push(`description de ${d.length} caracteres`);
  const lineas = md.replace(/\n$/, "").split("\n").length;
  if (lineas >= 500) e.push(`SKILL.md de ${lineas} líneas`);
  for (const f of entradas) {
    const partes = f.split("/");
    if (partes.length === 1 && f !== "SKILL.md") e.push(`archivo suelto en la raíz: ${f}`);
    if (partes.length > 2) e.push(`más de un nivel: ${f}`);
    if (partes.length === 2 && !["scripts", "references", "assets"].includes(partes[0])) e.push(`carpeta no estándar: ${partes[0]}`);
  }
  return e;
}

/** @param {string} n */
function entradasDe(n) {
  const dir = join(ROOT, "skills", n);
  /** @type {string[]} */ const salida = [];
  for (const e of readdirSync(dir)) {
    if (statSync(join(dir, e)).isDirectory()) for (const f of readdirSync(join(dir, e))) salida.push(`${e}/${f}`);
    else salida.push(e);
  }
  return salida;
}

/** En la raíz de una skill solo va SKILL.md (lo demás, en scripts/, references/ o assets/). */
const RAIZ_PERMITIDA = new Set(["SKILL.md"]);

describe("validador Agent Skills (prueba de la prueba)", () => {
  const ok = "---\nname: buena-skill\ndescription: \"Hace algo. Úsala cuando haga falta.\"\n---\n\ncuerpo\n";
  test("una skill correcta no da errores", () => assert.deepEqual(erroresAgentSkills("buena-skill", ok, ["SKILL.md", "references/a.md"]), []));
  test("detecta nombre con mayúsculas, guion doble, carpeta distinta, descripción larga y niveles de más", () => {
    assert.ok(erroresAgentSkills("Mala", ok.replace("buena-skill", "Mala")).some((x) => /name inválido/.test(x)));
    assert.ok(erroresAgentSkills("a--b", ok.replace("buena-skill", "a--b")).some((x) => /name inválido/.test(x)));
    assert.ok(erroresAgentSkills("otra", ok).some((x) => /distinto de la carpeta/.test(x)));
    assert.ok(erroresAgentSkills("buena-skill", ok.replace("Hace algo.", "x".repeat(1100))).some((x) => /description/.test(x)));
    assert.ok(erroresAgentSkills("buena-skill", ok, ["references/a/b.md"]).some((x) => /más de un nivel/.test(x)));
    assert.ok(erroresAgentSkills("buena-skill", ok + "l\n".repeat(500)).some((x) => /líneas/.test(x)));
  });
});

describe("todas las skills del paquete cumplen Agent Skills", () => {
  const carpetas = readdirSync(join(ROOT, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
  for (const n of carpetas) {
    test(n, () => {
      const entradas = entradasDe(n).filter((f) => !RAIZ_PERMITIDA.has(f));
      assert.deepEqual(erroresAgentSkills(n, leer("skills", n, "SKILL.md"), ["SKILL.md", ...entradas]), []);
    });
  }
});

describe("las skills de diseño existen y no dependen de un anfitrión concreto", () => {
  for (const n of SKILLS_DISENO) {
    test(n, () => {
      assert.ok(existe("skills", n, "SKILL.md"), `falta skills/${n}/SKILL.md`);
      const md = leer("skills", n, "SKILL.md");
      const cuerpo = separarCabecera(md).cuerpo;
      // Agnóstica: no manda usar herramientas con nombre de un anfitrión (Task, Agent, WebFetch…) ni rutas de .claude/
      assert.doesNotMatch(cuerpo, /\.claude\/|\bTask tool\b|herramienta `?(?:Task|Agent|WebFetch)`?\b/, n);
      assert.doesNotMatch(md, /\bnpx\s|@latest\b/, `${n}: sin npx ni @latest`);
    });
  }
});

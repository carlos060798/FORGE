// @ts-check
/**
 * Las órdenes del terminal que citan los comandos y skills existen en la CLI (spec 2026-11-27-honestidad-documental-2, HU-005).
 *
 * Qué verifica:
 *  1. Toda orden `fragua <palabra>` o `forge <palabra>` citada en commands/ y skills/ (incluidos los bloques de código)
 *     figura como `case` del selector `switch (comando)` de cli/index.js.
 *  2. Las menciones con barra inicial (`/forge why`, `/forge.explicame`) son alias de Claude Code, no órdenes del terminal:
 *     se excluyen por su forma, y cada alias citado se comprueba aparte contra su declaración.
 *  3. Una lista de excepciones (prosa que sigue a «forge» sin ser una orden) con justificación; una entrada que ya no
 *     hace falta hace fallar la prueba.
 *
 * Solo lee archivos: no ejecuta ninguna orden ni llama a un modelo.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { ROOT } from "./helpers.js";

const leer = (/** @type {string} */ ruta) => readFileSync(join(ROOT, ruta), "utf8").replace(/\r\n/g, "\n");

/** @param {string} dir @returns {string[]} rutas relativas de los .md, con recursión */
function mdRecursivo(dir) {
  /** @type {string[]} */
  const salida = [];
  for (const nombre of readdirSync(join(ROOT, dir))) {
    const abs = join(ROOT, dir, nombre);
    if (statSync(abs).isDirectory()) salida.push(...mdRecursivo(`${dir}/${nombre}`));
    else if (nombre.endsWith(".md")) salida.push(relative(ROOT, abs).split(sep).join("/"));
  }
  return salida;
}

/** Órdenes que declara el selector de cli/index.js (`case "x":` dentro de `switch (comando)`). */
export function ordenesDeLaCli() {
  const src = leer("cli/index.js");
  const i = src.indexOf("switch (comando)");
  assert.ok(i >= 0, "cli/index.js ya no tiene `switch (comando)`");
  const resto = src.slice(i);
  const f = resto.indexOf("default:");
  assert.ok(f > 0, "el selector de órdenes ya no termina en `default:`");
  return new Set([...resto.slice(0, f).matchAll(/case\s+"([^"]+)"\s*:/g)].map((m) => m[1]));
}

/**
 * Excepciones: `archivo|texto de la línea que contiene la cita` → motivo.
 * Cada una debe seguir haciendo falta: si deja de aplicarse, la prueba falla.
 * @type {Array<{ archivo: string, orden: string, motivo: string }>}
 */
const EXCEPCIONES = [];

// Una orden citada: «fragua» o «forge», un espacio y una palabra; sin barra, letra, punto o guion delante.
// Tampoco es una orden «la CLI fragua en …»: tras «CLI », el nombre es un sustantivo (spec 2026-12-02-salidas-y-textos-instalados-honestos,
// CA-001-03). Las órdenes se citan entre comillas invertidas o en bloques, donde esto no aplica.
const RE_ORDEN = /(?<![/\w.-])(?<!\bCLI )(fragua|forge) ([a-z][\w-]*)/g;

/** @returns {Array<{ archivo: string, linea: number, orden: string, texto: string }>} */
export function ordenesCitadas() {
  const archivos = [...mdRecursivo("commands"), ...mdRecursivo("skills")];
  const citas = [];
  for (const archivo of archivos) {
    leer(archivo).split("\n").forEach((texto, idx) => {
      for (const m of texto.matchAll(RE_ORDEN)) citas.push({ archivo, linea: idx + 1, orden: m[2], texto });
    });
  }
  return citas;
}

describe("órdenes del terminal citadas en commands/ y skills/", () => {
  const cli = ordenesDeLaCli();
  const citas = ordenesCitadas();

  test("el selector de la CLI tiene órdenes y la prueba encuentra citas", () => {
    assert.ok(cli.has("status") && cli.has("doctor"), "no se leyó bien el selector de cli/index.js");
    assert.ok(citas.length > 0, "no se encontró ninguna cita: la expresión dejó de funcionar");
  });

  test("toda orden citada existe en la CLI (o está en la lista de excepciones)", () => {
    const fallos = citas
      .filter((c) => !cli.has(c.orden) && !EXCEPCIONES.some((e) => e.archivo === c.archivo && e.orden === c.orden))
      .map((c) => `${c.archivo}:${c.linea}: «${c.orden}» no es una orden de cli/index.js`);
    assert.deepEqual(fallos, [], `órdenes citadas que no existen:\n${fallos.join("\n")}`);
  });

  test("cada excepción sigue haciendo falta", () => {
    for (const e of EXCEPCIONES) {
      assert.ok(e.motivo.length > 10, `la excepción ${e.archivo}/${e.orden} no tiene justificación`);
      const vigente = citas.some((c) => c.archivo === e.archivo && c.orden === e.orden && !cli.has(c.orden));
      assert.ok(vigente, `la excepción ${e.archivo}/${e.orden} ya no se necesita: quítala`);
    }
  });

  test("los alias con barra inicial no se toman por órdenes del terminal", () => {
    const re = new RegExp(RE_ORDEN.source, "g");
    assert.equal([...("/forge why y /forge.explicame").matchAll(re)].length, 0);
    assert.equal([...("ejecuta forge inexistente ya").matchAll(re)].length, 1);
    assert.equal([...("funciona con la CLI fragua en cualquier herramienta").matchAll(re)].length, 0);
    assert.equal([...("con la CLI `fragua inexistente`").matchAll(re)].length, 1);
  });

  test("cada alias `/forge <palabra>` citado está declarado en el skill o comando que lo define", () => {
    const declarados = new Set();
    for (const archivo of [...mdRecursivo("commands"), ...mdRecursivo("skills")]) {
      const t = leer(archivo);
      for (const m of t.matchAll(/forge-aliases:\s*"(.*)"/g)) {
        for (const a of m[1].matchAll(/\/forge ([a-z][\w-]*)/g)) declarados.add(a[1]);
      }
    }
    assert.ok(declarados.size > 0, "no se encontró ningún forge-aliases");
    const citados = new Set();
    for (const archivo of [...mdRecursivo("commands"), ...mdRecursivo("skills")]) {
      for (const m of leer(archivo).matchAll(/(?<![\w.])\/forge ([a-z][\w-]*)/g)) citados.add(m[1]);
    }
    // Prosa o alias fuera de la lista: «siempre» (commands/forge.md:20, comentario) no es un alias.
    const PROSA = new Set(["siempre"]);
    const sinDeclarar = [...citados].filter((a) => !declarados.has(a) && !PROSA.has(a));
    assert.deepEqual(sinDeclarar, [], `alias citados sin declarar en forge-aliases: ${sinDeclarar.join(", ")}`);
    assert.ok(citados.has("siempre"), "la excepción de prosa «siempre» ya no hace falta: quítala");
  });
});

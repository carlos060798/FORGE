// @ts-check
/**
 * Garantías documentadas (spec 2026-10-14-defensa-inyeccion-y-fuga, CA-004-01 a CA-004-04;
 * endurecida por la spec 2026-11-29-pruebas-que-detectan).
 * docs/GARANTIAS-Y-LIMITES.md no puede prometer más de lo que una prueba sostiene:
 *   - cada fila de «Qué se garantiza» enlaza al menos una prueba, y esa prueba existe con ese nombre
 *     COMO TÍTULO de test()/it()/describe(), sin skip/todo y con al menos un assert en el cuerpo;
 *   - las garantías G1…Gn son consecutivas y sin repetir (los huecos, declarados);
 *   - cada referencia archivo:línea apunta a un archivo y a una línea que existen;
 *   - la sección de límites existe y dice lo que no se hizo (S0.4 sin ejecutar, sin revisión independiente);
 *   - no se cita ninguna lista de riesgos de OWASP que no se haya podido verificar.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

// ── Comprobación del enlace «archivo» + «nombre» ─────────────────────────────

/** Numeración que hoy no existe en el documento (G48 y G49 nunca se escribieron). Declarado, no oculto. */
const HUECOS_DECLARADOS = new Set([48, 49]);

/**
 * Enlaces cuyo título es de un test legítimo pero cuyo cuerpo no contiene un `assert` literal (afirma
 * mediante un ayudante). Clave: `archivo«nombre»`, valor: nombre del ayudante local que SÍ contiene el assert (se comprueba que lo contiene). Una sola hoy; si hace falta otra, se
 * escribe aquí con su motivo, nunca se relaja la comprobación.
 * @type {Map<string, string>}
 */
const EXCEPCIONES_SIN_ASSERT = new Map([
  ["tests/puertas-verificar.test.js«comando con operador de shell»", "rechaza"], // ayudante local que hace 4 assert
  // G56 a G59 (spec guardian-entorno-y-exfiltracion): cada caso llama a los ayudantes locales `bloquea`/`permite`, que hacen el assert
  ["tests/guardian-exfiltracion.test.js«CA-001-01: nombrar una variable sensible se bloquea, en bash y en PowerShell»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-001-02: un volcado del entorno encadenado con red o a un archivo se bloquea»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-001-04: también dentro de un shell anidado o de eval»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-002-01: curl, wget e Invoke-WebRequest con un archivo de secretos»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-003-01: dd, volcados hexadecimales, codificadores y archivadores sobre secretos»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-003-02: git lee del historial un archivo de secretos»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-003-03: la terminal rechaza las lecturas sensibles que ya rechaza Read»", "bloquea"],
  ["tests/guardian-exfiltracion.test.js«CA-004-01: copiar encima, mover, borrar o restaurar desde git el estado se bloquea»", "bloquea"],
]);

const RE_LLAMADA = /(^|[^\w.$])(test|it|describe)((?:\.(?:skip|todo|only))?)\s*\(\s*(["'`])((?:\\.|(?!\4)[^\\\n])*)\4/g;

/**
 * Quita comentarios de bloque y de línea (el resto del texto se deja tal cual).
 * @param {string} texto
 */
function sinComentarios(texto) {
  return texto
    // solo bloques que abren al principio de línea: un «/*» dentro de una cadena (p. ej. «src/*») no es comentario
    .replace(/^[ \t]*\/\*[\s\S]*?\*\//gm, (m) => m.replace(/[^\n]/g, ""))
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s\/\/ .*$/gm, "");
}

/**
 * EXCEPCIÓN DOCUMENTADA DE FORMATO: un título de plantilla con huecos (`${caso.id} control negativo…`,
 * test generado en un bucle) se acepta si el nombre del documento encaja con la parte fija y cada hueco
 * `${…}` equivale a algún texto. Solo para delimitador de comilla invertida y con al menos 8 caracteres fijos.
 * @param {string} delimitador
 * @param {string} titulo
 * @param {string} nombre
 */
function coincideConPlantilla(delimitador, titulo, nombre) {
  if (delimitador !== "`" || !titulo.includes("${")) return false;
  const partes = titulo.split(/\$\{[^}]*\}/);
  if (partes.join("").trim().length < 8) return false;
  for (let i = 0; i < partes.length; i++) partes[i] = partes[i].trim();
  const re = new RegExp("^" + partes.map((p) => p.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("[\\s\\S]*") + "$");
  return re.test(nombre);
}

/**
 * Busca `nombre` como título de test()/it()/describe() y evalúa la llamada.
 * Estados: ok, ausente (no es título de ninguna llamada; p. ej. solo en un comentario), skip, sin-assert.
 * @param {string} fuente
 * @param {string} nombre
 * @returns {{ estado: "ok" | "ausente" | "skip" | "sin-assert", detalle?: string }}
 */
export function evaluarEnlace(fuente, nombre) {
  const limpia = sinComentarios(fuente.replace(/\r\n/g, "\n"));
  const lineas = limpia.split("\n");
  const candidatos = [];
  for (const m of limpia.matchAll(RE_LLAMADA)) {
    const titulo = m[5].replace(/\\(.)/g, "$1");
    if (titulo !== nombre && !coincideConPlantilla(m[4], titulo, nombre)) continue;
    const inicio = limpia.slice(0, (m.index ?? 0) + m[1].length).split("\n").length - 1;
    candidatos.push({ modificador: m[3], inicio });
  }
  if (candidatos.length === 0) return { estado: "ausente", detalle: "no aparece como título de test()/it()/describe()" };
  const vivos = candidatos.filter((c) => c.modificador !== ".skip" && c.modificador !== ".todo");
  if (vivos.length === 0) return { estado: "skip", detalle: candidatos.map((c) => c.modificador).join(",") };
  for (const c of vivos) {
    const sangria = /^\s*/.exec(lineas[c.inicio])?.[0] ?? "";
    let fin = c.inicio;
    // Cuerpo: hasta la línea que cierra la llamada con la misma sangría; si la llamada cabe en una línea, esa.
    if (!/\)\s*;?\s*$/.test(lineas[c.inicio]) || /\{\s*$/.test(lineas[c.inicio])) {
      for (let i = c.inicio + 1; i < lineas.length; i++) {
        fin = i;
        if (lineas[i].startsWith(sangria + "}") && /^\s*\}\s*\)?[;,]?\s*$/.test(lineas[i])) break;
      }
    }
    const cuerpo = lineas.slice(c.inicio, fin + 1).join("\n");
    if (/\bassert\b|\bexpect\s*\(/.test(cuerpo)) return { estado: "ok" };
  }
  return { estado: "sin-assert", detalle: "el cuerpo no contiene ningún assert" };
}

// ── La prueba de la prueba: fixtures que DEBEN ser rechazados ────────────────

describe("la comprobación de enlaces rechaza lo que no sostiene una garantía", () => {
  const N = "una garantía";
  const caso = (/** @type {string} */ cuerpo) => evaluarEnlace(`import { test } from "node:test";\n${cuerpo}\n`, N).estado;
  test("cuerpo vacío", () => assert.equal(caso(`test("${N}", () => {\n});`), "sin-assert"));
  test("cuerpo solo con un comentario que nombra assert", () => {
    assert.equal(caso(`test("${N}", () => {\n  // assert.ok(true)\n});`), "sin-assert");
  });
  test("test.skip", () => assert.equal(caso(`test.skip("${N}", () => {\n  assert.ok(1);\n});`), "skip"));
  test("test.todo", () => assert.equal(caso(`test.todo("${N}");`), "skip"));
  test("el nombre solo está en un comentario o en una cadena", () => {
    assert.equal(caso(`// ${N}\nconst x = "${N}";`), "ausente");
  });
  test("el assert de OTRO test no cuenta", () => {
    assert.equal(caso(`test("${N}", () => {\n});\ntest("otra", () => {\n  assert.ok(1);\n});`), "sin-assert");
  });
  test("control positivo: un test real con assert se acepta", () => {
    assert.equal(caso(`test("${N}", () => {\n  assert.equal(1, 1);\n});`), "ok");
    assert.equal(caso(`test("${N}", () => assert.ok(true));`), "ok");
  });
});

// ── El documento ─────────────────────────────────────────────────────────────

const doc = readFileSync(join(ROOT, "docs", "GARANTIAS-Y-LIMITES.md"), "utf8").replace(/\r\n/g, "\n");
const garantias = doc.split("\n").filter((l) => /^\| G\d+ \|/.test(l));

describe("docs/GARANTIAS-Y-LIMITES.md", () => {
  test("hay garantías y cada una tiene al menos una prueba enlazada", () => {
    assert.ok(garantias.length >= 15, `hay ${garantias.length} garantías`);
    for (const fila of garantias) {
      const pruebas = [...fila.matchAll(/`(tests\/[^`]+\.test\.js)`\s*«((?:[^«»]|«[^»]*»)+)»/g)];
      assert.ok(pruebas.length >= 1, `sin prueba enlazada: ${fila.slice(0, 80)}`);
    }
  });

  test("cada prueba enlazada existe con ese nombre, es un test real (no skip/todo) y afirma algo", () => {
    for (const fila of garantias) {
      for (const [, archivo, nombre] of fila.matchAll(/`(tests\/[^`]+\.test\.js)`\s*«((?:[^«»]|«[^»]*»)+)»/g)) {
        const ruta = join(ROOT, archivo);
        assert.ok(existsSync(ruta), `${archivo} no existe`);
        const r = evaluarEnlace(readFileSync(ruta, "utf8"), nombre);
        const ayudante = EXCEPCIONES_SIN_ASSERT.get(`${archivo}«${nombre}»`);
        if (r.estado === "sin-assert" && ayudante) {
          const fuente = readFileSync(ruta, "utf8");
          assert.match(fuente, new RegExp("function " + ayudante + "\\b[^]{0,600}?assert"), `el ayudante ${ayudante} ya no afirma nada`);
          continue;
        }
        assert.equal(r.estado, "ok", `${archivo} «${nombre}»: ${r.estado}${r.detalle ? " (" + r.detalle + ")" : ""}`);
      }
    }
  });

  test("las garantías G1…Gn son consecutivas y sin repetir (huecos solo los declarados)", () => {
    const ids = garantias.map((f) => Number(/^\| G(\d+) \|/.exec(f)?.[1]));
    assert.equal(new Set(ids).size, ids.length, "hay garantías repetidas");
    const max = Math.max(...ids);
    const faltan = [];
    for (let n = 1; n <= max; n++) if (!ids.includes(n) && !HUECOS_DECLARADOS.has(n)) faltan.push(`G${n}`);
    assert.deepEqual(faltan, [], `faltan garantías en la numeración: ${faltan.join(", ")}`);
    for (const h of HUECOS_DECLARADOS) assert.ok(!ids.includes(h), `G${h} ya existe: quítala de HUECOS_DECLARADOS`);
  });

  test("las referencias archivo:línea apuntan a líneas que existen", () => {
    const refs = [...doc.matchAll(/`((?:core|tests|cli)\/[\w./-]+\.js):(\d+(?:,\d+)*)`/g)];
    assert.ok(refs.length >= 10);
    for (const [, archivo, lineas] of refs) {
      const ruta = join(ROOT, archivo);
      assert.ok(existsSync(ruta), `${archivo} no existe`);
      const total = readFileSync(ruta, "utf8").split("\n").length;
      for (const n of lineas.split(",").map(Number)) assert.ok(n >= 1 && n <= total, `${archivo}:${n} fuera de rango (${total} líneas)`);
    }
  });

  test("los límites constan y dicen lo que NO se hizo", () => {
    const limites = doc.slice(doc.indexOf("## Qué NO se garantiza"));
    assert.ok(limites.length > 500);
    assert.match(limites, /no se ejecutó/);
    assert.match(limites, /S0\.4/);
    assert.match(limites, /revisión independiente/);
    assert.match(limites, /falsos negativos en secretos/);
    assert.match(limites, /falsos negativos en destinos/);
    assert.match(limites, /un solo proyecto/);
  });

  test("no cita riesgos de OWASP numerados (la lista no se ha podido verificar)", () => {
    assert.doesNotMatch(doc, /\bASI\d{2}\b/);
    assert.doesNotMatch(doc, /Top 10[^.\n]*(?:riesgo|risk)s?\s*#?\d/i);
    assert.match(doc, /no se ha podido leer/);
  });

  test("la garantía se formula como contención, no como detección", () => {
    assert.match(doc, /contención, no de detección/);
  });
});

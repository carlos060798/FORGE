// @ts-check
/**
 * ADR-43 (propuesta): en esta versión solo Windows está admitido; Linux es experimental y macOS está sin probar.
 * Un documento vigente no puede afirmar que algo funciona, vale o es compatible en Linux o macOS sin decir, en la misma
 * línea, que es experimental, que está sin probar o que no se promete. Las líneas que niegan la compatibilidad se admiten.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

const EXCLUIDAS = ["docs/archivo/", "docs/analisis/", "docs/informes/", "docs/investigacion/", ".sdd/", "node_modules/", ".git/", "tests/", "CHANGELOG.md", "RELEASE-CHECKLIST.md"];

const AFIRMA = /\b(vale|valen|funciona|funcionan|compatible|compatibles|soporta|soportan|soportado|soportada|admitido|admitida|admitidos|admitidas)\b.{0,70}\b(Linux|macOS)\b|\b(Linux|macOS)\b.{0,70}\b(vale|valen|funciona|funcionan|compatible|compatibles|soportado|soportada|admitido|admitida)\b/i;
const MATIZA = /experimental|sin probar|no probad|no (est[aá]|es|se|vale|funciona|promete|prueba|garantiza)\b|ni (en )?(Linux|macOS)|nunca|sin evidencia|sin comprobar|no verificado|fuera de Windows|no lo (uses|des)|solo (en )?Windows/i;

/** @param {string} dir @param {string[]} acc */
function md(dir, acc = []) {
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre === ".git") continue;
    const ruta = join(dir, nombre);
    const rel = relative(RAIZ, ruta).split(sep).join("/");
    if (EXCLUIDAS.some((e) => (rel + "/").startsWith(e) || rel === e)) continue;
    if (statSync(ruta).isDirectory()) md(ruta, acc);
    else if (/\.md$/.test(nombre)) acc.push(ruta);
  }
  return acc;
}

/**
 * @param {string} texto
 * @returns {{ linea: number, texto: string }[]}
 */
export function afirmacionesSinMatiz(texto) {
  /** @type {{ linea: number, texto: string }[]} */
  const salida = [];
  texto.split(/\r?\n/).forEach((l, i) => {
    if (AFIRMA.test(l) && !MATIZA.test(l)) salida.push({ linea: i + 1, texto: l.trim().slice(0, 160) });
  });
  return salida;
}

describe("alcance de plataforma (ADR-43)", () => {
  test("ningún documento vigente afirma compatibilidad con Linux o macOS sin matizarla", () => {
    const malos = [];
    for (const ruta of md(RAIZ)) {
      for (const h of afirmacionesSinMatiz(readFileSync(ruta, "utf8"))) malos.push(`${relative(RAIZ, ruta)}:${h.linea} ${h.texto}`);
    }
    assert.deepEqual(malos, [], "di en la misma línea que Linux es experimental o que macOS está sin probar");
  });

  test("el README declara la plataforma admitida, Linux experimental y macOS sin probar", () => {
    const readme = readFileSync(join(RAIZ, "README.md"), "utf8");
    assert.match(readme, /Windows 10 y 11[^|\n]*única plataforma admitida/);
    assert.match(readme, /Linux[^|\n]*experimental/);
    assert.match(readme, /macOS[^|\n]*sin probar/i);
  });

  test("prueba de la prueba: detecta una afirmación sin matiz y admite las que niegan o matizan", () => {
    assert.equal(afirmacionesSinMatiz("Vale en Linux y macOS.").length, 1);
    assert.equal(afirmacionesSinMatiz("Fragua funciona en Linux").length, 1);
    assert.equal(afirmacionesSinMatiz("macOS es compatible con todo").length, 1);
    assert.equal(afirmacionesSinMatiz("Linux es experimental: no se promete que funcione").length, 0);
    assert.equal(afirmacionesSinMatiz("En macOS no funciona todavía (sin probar)").length, 0);
    assert.equal(afirmacionesSinMatiz("Solo Windows está admitido; Linux, experimental").length, 0);
    assert.equal(afirmacionesSinMatiz("Una frase que no habla de plataformas.").length, 0);
  });
});

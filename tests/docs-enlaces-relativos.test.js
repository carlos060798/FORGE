// @ts-check
/**
 * Spec 2026-12-02-documentacion-al-dia, CA-004: ningún enlace relativo de los documentos de la raíz ni de `docs/` apunta a
 * un archivo que no existe, comparando mayúsculas y minúsculas (en Linux `Ejemplo.md` y `EJEMPLO.md` son archivos distintos).
 * No comprueba enlaces externos ni anclas (`#sección`). Los bloques y fragmentos de código no cuentan. `docs/archivo/` es historia
 * (documentos superados que nadie reescribe) y queda fuera.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const HISTORIA = join(RAIZ, "docs", "archivo");

/** @param {string} dir @param {boolean} recursivo @param {string[]} acc */
function markdown(dir, recursivo, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const ruta = join(dir, e.name);
    if (ruta === HISTORIA) continue;
    if (e.isDirectory()) { if (recursivo) markdown(ruta, true, acc); }
    else if (e.name.endsWith(".md")) acc.push(ruta);
  }
  return acc;
}

/** Destinos relativos de los enlaces e imágenes de un texto, sin contar el código. @param {string} texto */
export function destinosRelativos(texto) {
  const sinCodigo = texto.replace(/\r\n/g, "\n")
    .replace(/^[ \t]*(```|~~~)[\s\S]*?^[ \t]*\1[ \t]*$/gm, "")
    .replace(/(`+)[^\n]*?\1/g, "``");
  const salida = [];
  for (const m of sinCodigo.matchAll(/!?\[(?:[^[\]]|\[[^[\]]*\])*\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g)) {
    const d = m[1];
    if (/^([a-z][a-z0-9+.-]*:|#)/i.test(d)) continue;
    salida.push(d);
  }
  return salida;
}

/** ¿Existe `ruta` con esas mayúsculas exactas? @param {string} raiz @param {string} ruta ruta absoluta */
export function existeExacta(raiz, ruta) {
  if (!existsSync(ruta)) return false;
  const dentro = relative(raiz, ruta);
  if (dentro === "" || dentro.startsWith("..")) return true;
  let actual = raiz;
  for (const tramo of dentro.split(sep)) {
    if (!readdirSync(actual).includes(tramo)) return false;
    actual = join(actual, tramo);
  }
  return true;
}

/** @param {string} raiz @param {string[]} archivos */
export function enlacesRotos(raiz, archivos) {
  const rotos = [];
  for (const archivo of archivos) {
    for (const d of destinosRelativos(readFileSync(archivo, "utf8"))) {
      const camino = d.split("#")[0].split("?")[0];
      if (camino === "") continue;
      let limpio = camino;
      try { limpio = decodeURIComponent(camino); } catch { /* se compara tal cual */ }
      if (!existeExacta(raiz, resolve(dirname(archivo), limpio))) rotos.push(`${relative(raiz, archivo).split(sep).join("/")} -> ${d}`);
    }
  }
  return rotos;
}

describe("documentación: enlaces relativos", () => {
  const archivos = [...markdown(RAIZ, false), ...markdown(join(RAIZ, "docs"), true)];

  test("CA-004-01: ningún enlace relativo de la raíz ni de docs/ está roto", () => {
    assert.ok(archivos.length > 60, "no se encontraron los documentos");
    assert.deepEqual(enlacesRotos(RAIZ, archivos), []);
  });

  test("CA-004-02: la prueba distingue enlaces, código y direcciones externas (prueba de la prueba)", () => {
    const texto = "[a](no-existe.md) `[b](tampoco.md)` [c](https://example.com) [d](#ancla)\n```\n[e](ni-esto.md)\n```\n![f](img/falta.png \"t\")";
    assert.deepEqual(destinosRelativos(texto), ["no-existe.md", "img/falta.png"]);
    assert.equal(existeExacta(RAIZ, join(RAIZ, "docs", "anfitriones.md")), false, "las mayúsculas cuentan");
    assert.equal(existeExacta(RAIZ, join(RAIZ, "docs", "ANFITRIONES.md")), true);
  });
});

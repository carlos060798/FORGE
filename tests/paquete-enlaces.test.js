// @ts-check
/**
 * Spec 2026-12-06-publicar-sin-enlaces-rotos, requisito 002: los documentos que viajan en el paquete no enlazan archivos que
 * no viajan. La lista de archivos es la que calcula el propio `npm pack`, no una imitación. No comprueba anclas ni sitios de
 * terceros, ni que las direcciones del repositorio respondan por la red.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { LISTA, destinos, esNoPublicable, leerLista, rutasDelRepositorio } from "../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");
const lista = () => leerLista(leer(LISTA));

/** Enlaces relativos de los .md del paquete cuyo destino no está en él. @param {string[]} archivos @param {(r: string) => string} texto */
function fueraDelPaquete(archivos, texto) {
  const dentro = new Set(archivos);
  for (const a of archivos) for (let d = posix.dirname(a); d !== "."; d = posix.dirname(d)) dentro.add(d);
  dentro.add(".");
  const rotos = [];
  for (const a of archivos.filter((f) => f.endsWith(".md"))) {
    for (const d of destinos(texto(a))) {
      if (/^([a-z][a-z0-9+.-]*:|#)/i.test(d)) continue;
      const camino = d.split("#")[0].split("?")[0];
      if (camino === "") continue;
      let limpio = camino;
      try { limpio = decodeURIComponent(camino); } catch { /* se compara tal cual */ }
      const destino = posix.normalize(posix.join(posix.dirname(a), limpio)).replace(/\/$/, "");
      if (!dentro.has(destino)) rotos.push(`${a} -> ${d}`);
    }
  }
  return rotos;
}

/** Archivos que irían en el paquete. */
function archivosDelPaquete() {
  const junto = dirname(process.execPath);
  const npm = [process.env.npm_execpath, join(junto, "node_modules", "npm", "bin", "npm-cli.js"), join(junto, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")]
    .find((c) => c && c.endsWith(".js") && existsSync(c));
  assert.ok(npm, "no se encontró npm junto a Node");
  const r = spawnSync(process.execPath, [npm, "pack", "--dry-run", "--ignore-scripts", "--json"], { cwd: RAIZ, encoding: "utf8", timeout: 180_000, maxBuffer: 32 * 1048576 });
  assert.equal(r.status, 0, r.stderr || String(r.error));
  return /** @type {string[]} */ (JSON.parse(r.stdout)[0].files.map((/** @type {{ path: string }} */ f) => f.path));
}

/** ¿Existe con esas mayúsculas exactas? @param {string} ruta */
function existeExacta(ruta) {
  let actual = RAIZ;
  for (const tramo of ruta.split("/").filter(Boolean)) {
    if (!existsSync(actual) || !readdirSync(actual).includes(tramo)) return false;
    actual = join(actual, tramo);
  }
  return true;
}

/** @param {string} dir @param {string[]} acc */
function documentos(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".claude", ".sdd", "FORGE", "logs", "tests"].includes(e.name) && dir === RAIZ) continue;
    const ruta = join(dir, e.name);
    if (e.isDirectory()) documentos(ruta, acc);
    else if (e.name.endsWith(".md")) acc.push(relative(RAIZ, ruta).split(sep).join("/"));
  }
  return acc;
}

describe("el paquete instalable", () => {
  /** @type {string[]} */
  let archivos = [];
  before(() => { archivos = archivosDelPaquete(); });

  test("CA-002-01: todo enlace relativo de sus documentos lleva a algo que también viaja", () => {
    assert.ok(archivos.length > 300 && archivos.includes("README.md"), `lista inesperada: ${archivos.length} archivos`);
    assert.deepEqual(fueraDelPaquete(archivos, leer), []);
  });

  test("CA-002-02: no lleva informes internos, especificaciones del proyecto ni comprobaciones", () => {
    const l = lista();
    assert.deepEqual(archivos.filter((a) => esNoPublicable(a, l) || /^(\.sdd|tests|docs\/(informes|analisis|archivo))\//.test(a)), []);
    for (const d of ["SECURITY.md", "CONTRIBUTING.md", "GOVERNANCE.md", "SUPPORT.md", "CODE_OF_CONDUCT.md", "LICENSE"]) assert.ok(archivos.includes(d), `falta ${d}`);
  });

  test("CA-002-01: distingue lo que viaja de lo que no (prueba de la prueba)", () => {
    const textos = /** @type {Record<string, string>} */ ({ "docs/a.md": "[1](b.md) [2](../.sdd/x.md) [3](.) [4](https://e.test/x) [5](#y) [6](falta.md)", "docs/b.md": "" });
    assert.deepEqual(fueraDelPaquete(Object.keys(textos), (r) => textos[r]), ["docs/a.md -> ../.sdd/x.md", "docs/a.md -> falta.md"]);
  });
});

describe("direcciones del repositorio público", () => {
  test("CA-002-03: las escritas en la documentación apuntan a archivos que existen y se publican", () => {
    const l = lista();
    const fuentes = [...documentos(RAIZ), "docs-site/assets/data.js", "docs-site/index.html"].filter((r) => !esNoPublicable(r, l) && !r.startsWith("docs/archivo/"));
    const malas = [];
    let vistas = 0;
    for (const f of fuentes) {
      for (const ruta of rutasDelRepositorio(leer(f))) {
        vistas++;
        if (!existeExacta(ruta) || esNoPublicable(ruta, l)) malas.push(`${f} -> ${ruta}`);
      }
    }
    assert.ok(vistas > 20, `solo ${vistas} direcciones`);
    assert.deepEqual(malas, []);
  });
});

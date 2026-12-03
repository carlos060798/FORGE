// @ts-check
/**
 * Spec 2026-12-04-dos-portadas: dos puertas desde la primera página, tres documentos como máximo cada una y menos de
 * 1500 palabras hasta el primer resultado. Cómo se cuenta: palabras son los trozos entre espacios que tienen alguna letra
 * o cifra, incluidos los bloques de órdenes (hay que leerlos); no cuentan los comentarios, las etiquetas HTML, las imágenes
 * ni las direcciones de los enlaces. Que un texto se entienda no lo mide ninguna prueba.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { buscarAprobacion, registrarAprobacion } from "../core/aprobaciones-identidad.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

const MARCA = "<!-- primer-resultado -->";
const TOPE_PALABRAS = 1500;
const PUERTAS = [
  { nombre: "Quiero crear algo", archivo: "docs/QUIERO-CREAR-ALGO.md" },
  { nombre: "Quiero integrarlo en mi equipo", archivo: "docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md" },
];

/** @param {string} texto */
export function contarPalabras(texto) {
  const limpio = texto
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[\s*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/<[^>\n]+>/g, (m) => (/^<\/?[a-z][^>]*>$/i.test(m) ? " " : m));
  return limpio.split(/\s+/).filter((p) => /[\p{L}\p{N}]/u.test(p)).length;
}

/** La primera página desde el principio hasta el final de su primer apartado. */
function cabezaDelReadme() {
  const t = leer("README.md");
  const primero = t.search(/^## /m);
  const siguiente = t.slice(primero + 3).search(/^## /m);
  return { cabeza: t.slice(0, primero + 3 + siguiente), apartado: t.slice(primero, primero + 3 + siguiente) };
}

/** @param {string} texto */
const enlacesMd = (texto) => [...texto.matchAll(/\[[^\]]*\]\(\s*([^)\s#]+\.md)(?:#[^)]*)?\)/g)].map((m) => m[1]).filter((d) => !/^[a-z]+:/i.test(d));

/** Rutas (desde la raíz) de la lista numerada de «## Tu ruta». @param {string} portada */
function rutaDe(portada) {
  const t = leer(portada);
  const apartado = t.split(/^(?=## )/m).find((s) => /^## Tu ruta\b/.test(s));
  assert.ok(apartado, `${portada}: falta «## Tu ruta»`);
  const items = apartado.split("\n").filter((l) => /^\d+\.\s/.test(l));
  return items.map((l) => {
    const [destino, ...otros] = enlacesMd(l);
    assert.ok(destino && otros.length === 0, `${portada}: cada paso de la ruta lleva exactamente un documento: ${l}`);
    return relative(RAIZ, resolve(RAIZ, dirname(portada), destino)).replace(/\\/g, "/");
  });
}

describe("CA-001: las dos puertas", () => {
  test("CA-001-01: la primera página las ofrece en su primer apartado", () => {
    const { apartado } = cabezaDelReadme();
    for (const p of PUERTAS) assert.ok(apartado.includes(`[${p.nombre}](${p.archivo})`), `falta la puerta «${p.nombre}» en el primer apartado:\n${apartado}`);
  });

  for (const p of PUERTAS) {
    test(`CA-001-02: ${p.nombre}: ruta de tres documentos como máximo y sin enlaces fuera de ella`, () => {
      const ruta = rutaDe(p.archivo);
      assert.equal(ruta[0], p.archivo, "el primer documento de la ruta es la propia portada");
      assert.ok(ruta.length <= 3, `${ruta.length} documentos`);
      assert.equal(new Set(ruta).size, ruta.length);
      for (const d of ruta) assert.ok(existsSync(join(RAIZ, d)), d);
      const fuera = enlacesMd(leer(p.archivo)).map((d) => relative(RAIZ, resolve(RAIZ, "docs", d)).replace(/\\/g, "/")).filter((d) => !ruta.includes(d));
      assert.deepEqual(fuera, [], "documentos enlazados fuera de la ruta");
    });

    test(`CA-001-03: ${p.nombre}: menos de ${TOPE_PALABRAS} palabras hasta el primer resultado`, (t) => {
      const textos = rutaDe(p.archivo).map(leer);
      assert.equal(textos.join("\n").split(MARCA).length - 1, 1, "exactamente un primer resultado marcado en la ruta");
      const hasta = textos.findIndex((x) => x.includes(MARCA));
      const palabras = contarPalabras(cabezaDelReadme().cabeza)
        + textos.slice(0, hasta).reduce((n, x) => n + contarPalabras(x), 0)
        + contarPalabras(textos[hasta].split(MARCA)[0]);
      t.diagnostic(`${p.nombre}: ${palabras} palabras hasta el primer resultado`);
      assert.ok(palabras > 100, `${palabras}: la cuenta no puede ser casi nula`);
      assert.ok(palabras < TOPE_PALABRAS, `${palabras} palabras`);
    });
  }

  test("la cuenta distingue texto, enlaces, imágenes y comentarios (prueba de la prueba)", () => {
    assert.equal(contarPalabras("uno [dos tres](a/b.md) ![x y](z.png) <!-- no cuenta --> <div align=\"center\"> `fragua init` | --- |"), 5);
    assert.equal(contarPalabras("[![CI](a.svg)](b) fin"), 1);
  });
});

describe("CA-002: honestidad y utilidad", () => {
  const llana = () => leer("docs/QUIERO-CREAR-ALGO.md");

  test("CA-002-01: la portada para quien no programa no usa jerga en su texto", () => {
    // «Gemini CLI» es el nombre propio de un producto, no jerga
    const prosa = llana().replaceAll("Gemini CLI", "Gemini").replace(/```[\s\S]*?```/g, " ").replace(/`[^`\n]*`/g, " ").replace(/\]\([^)]*\)/g, "]");
    const jerga = prosa.match(/\b(pipeline|SDD|TDD|sandbox|hooks?|runtime|commit|spec|backend|frontend|endpoint|CLI|IR)\b/gi);
    assert.deepEqual(jerga, null);
  });

  test("CA-002-01: sus pasos producen un informe sobre una página sencilla, sin clave ni Docker", { timeout: 200_000 }, () => {
    const t = llana();
    assert.match(t, /fragua init --integracion claude/);
    assert.match(t, /fragua comprobar-sitio/);
    const dir = realpathSync(mkdtempSync(join(tmpdir(), "portada-llana-")));
    /** @type {NodeJS.ProcessEnv} */
    const env = { ...process.env };
    for (const k of Object.keys(env)) if (/^(path|ANTHROPIC_API_KEY|CLAUDE_API_KEY|OPENAI_API_KEY|GEMINI_API_KEY|NODE_TEST_CONTEXT)$/i.test(k)) delete env[k];
    env.PATH = dirname(process.execPath);
    const correr = (/** @type {string[]} */ args) => spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), ...args], { cwd: dir, env, encoding: "utf8", timeout: 90_000 });
    const instalado = correr(["init", "--integracion", "claude"]);
    assert.equal(instalado.status, 0, instalado.stdout + instalado.stderr);
    writeFileSync(join(dir, "index.html"), '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Mi página</title><meta name="viewport" content="width=device-width"></head><body><h1>Hola</h1></body></html>');
    const informe = correr(["comprobar-sitio"]);
    assert.equal(informe.status, 0, informe.stdout + informe.stderr);
    assert.match(informe.stdout, /PENDIENTE DE REVISIÓN HUMANA/);
    assert.ok(t.includes("PENDIENTE DE REVISIÓN HUMANA"), "la portada dice lo que se va a ver");
  });

  test("CA-002-02: declara lo que no garantiza y lo no probado", () => {
    const t = llana();
    assert.match(t, /no (se )?ha probado|sin probar/i);
    assert.match(t, /no garantiza/i);
    assert.match(t, /ayuda/i);
  });

  test("CA-002-03: la portada técnica cita la demostración que existe y declara los límites de equipo", () => {
    const t = leer("docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md");
    assert.match(t, /node scripts\/demostracion\.mjs/);
    assert.ok(existsSync(join(RAIZ, "scripts", "demostracion.mjs")));
    assert.match(t, /no (hay|existen) funciones de equipo/i);
    assert.match(t, /aprobaci[^\n]*(no vale|no se puede comprobar)/i);
    assert.match(t, /\.sdd\/aprobaciones\.jsonl/);
    assert.match(t, /sin probar|no se ha probado|no está probad/i);
  });

  test("CA-002-04: una aprobación registrada con la clave de una persona no vale con la de otra", () => {
    const base = realpathSync(mkdtempSync(join(tmpdir(), "portada-equipo-")));
    const proyecto = mkdtempSync(join(base, "proyecto-"));
    const persona = (/** @type {string} */ n) => ({ ...process.env, FORGE_HOME: join(base, n), FRAGUA_HOME: join(base, n) });
    const una = persona("una"), otra = persona("otra");
    mkdirSync(join(proyecto, ".sdd"), { recursive: true });
    const sha = "a".repeat(64);
    registrarAprobacion(proyecto, { tipo: "spec", id: "s1", artefacto: ".sdd/especificaciones/s1/spec.md", sha256: sha, quien: { email: "a@ejemplo.test", nombre: "A", usuarioSO: "a" } }, { env: una });
    assert.ok(buscarAprobacion(proyecto, { id: "s1", sha256: sha }, una), "vale para quien la registró");
    assert.equal(buscarAprobacion(proyecto, { id: "s1", sha256: sha }, otra), null, "no vale con la clave de otra persona");
    // Y si el archivo viaja con el proyecto, la otra persona tampoco puede añadir la suya encima
    assert.throws(() => registrarAprobacion(proyecto, { tipo: "spec", id: "s1", artefacto: ".sdd/especificaciones/s1/spec.md", sha256: sha, quien: { email: "b@ejemplo.test", nombre: "B", usuarioSO: "b" } }, { env: otra }), /no es íntegro/);
  });
});

// @ts-check
/**
 * Spec 2026-12-05-copia-publica-probada-y-avisos-completos, requisito 001: lo que se publica se prueba tal como se recibe.
 * La última prueba ejecuta, dentro de una copia generada de lo CONFIRMADO en este repositorio, solo los archivos de prueba que
 * miran qué archivos hay: la suite entera dentro de la copia es `npm run probar:copia`.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { LISTA, MARCA } from "../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "probar-copia.mjs");

const temporal = () => realpathSync(mkdtempSync(join(tmpdir(), "fragua-copia-probada-prueba-")));

/** Sin variables de git ni del ejecutor de pruebas heredadas, y con una identidad de prueba. @param {Record<string, string>} [extra] */
function entorno(extra = {}) {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_") && k !== "NODE_TEST_CONTEXT"));
  return { ...env, GIT_AUTHOR_NAME: "Prueba", GIT_AUTHOR_EMAIL: "prueba@ejemplo.test", GIT_COMMITTER_NAME: "Prueba", GIT_COMMITTER_EMAIL: "prueba@ejemplo.test", ...extra };
}

/** @param {string} cwd @param {...string} args */
function git(cwd, ...args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: entorno() });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

/** Mira, desde dentro de la copia, que está como la recibiría quien la descarga. Sale con el código que diga `SALIR`. */
const SONDA = `import { spawnSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import valor from 'dependencia';

assert.equal(existsSync('docs/interno/secreto.md'), false, 'lo no publicable no está');
assert.equal(existsSync(${JSON.stringify(MARCA)}), true, 'está marcada como copia pública');
assert.match(spawnSync('git', ['ls-files', '-s', 'bin/orden'], { encoding: 'utf8' }).stdout, /^100755 /, 'conserva el permiso de ejecución');
assert.equal(spawnSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).stdout, '', 'sin cambios sobre lo publicado');
assert.equal(valor, 7, 'las dependencias se encuentran');
if (process.env.TESTIGO) writeFileSync(process.env.TESTIGO, process.cwd());
process.exit(Number(process.env.SALIR ?? 0));
`;

/** @param {Record<string, string>} [extra] archivos añadidos al origen */
function repositorio(extra = {}) {
  const raiz = temporal();
  git(raiz, "init", "-q");
  git(raiz, "config", "core.autocrlf", "false");
  const archivos = {
    [LISTA]: "docs/interno/\n", "docs/interno/secreto.md": "x\n", "docs/publico.md": "x\n", ".gitignore": "node_modules/\n",
    "bin/orden": "#!/bin/sh\n", "sonda.mjs": SONDA, "node_modules/dependencia/package.json": '{"name":"dependencia","type":"module","main":"i.js"}\n',
    "node_modules/dependencia/i.js": "export default 7;\n", ...extra,
  };
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
  git(raiz, "add", "-A");
  git(raiz, "update-index", "--chmod=+x", "bin/orden");
  git(raiz, "commit", "-qm", "origen");
  return raiz;
}

/** @param {string} cwd @param {Record<string, string>} env @param {...string} args */
const probar = (cwd, env, ...args) => spawnSync(process.execPath, [GUION, ...args], { cwd, encoding: "utf8", env: entorno(env), timeout: 600_000, maxBuffer: 64 * 1048576 });

/** Lo que podría cambiar en el repositorio de origen. @param {string} raiz */
const estado = (raiz) => [git(raiz, "for-each-ref"), git(raiz, "rev-parse", "HEAD"), git(raiz, "worktree", "list"), git(raiz, "status", "--porcelain")].join("\n");

describe("CA-001-02: una orden que prueba la copia tal como se recibe", () => {
  test("CA-001-02: ejecuta dentro de una extracción fiel, no toca el origen y no deja restos", () => {
    const raiz = repositorio();
    const zona = temporal();
    const testigo = join(temporal(), "donde.txt");
    const antes = estado(raiz);
    const r = probar(raiz, { TEMP: zona, TMP: zona, TMPDIR: zona, TESTIGO: testigo }, "--", "node", "sonda.mjs");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const dentro = readFileSync(testigo, "utf8");
    assert.notEqual(realpathSync(raiz), dentro);
    assert.equal(existsSync(dentro), false, "la extracción se borra");
    assert.deepEqual(readdirSync(zona), []);
    assert.equal(estado(raiz), antes);
    assert.equal(existsSync(join(raiz, "node_modules", "dependencia", "i.js")), true, "borrar la extracción no sigue el enlace a las dependencias");
  });

  test("CA-001-02: con la zona temporal en un nombre corto de Windows, la copia se abre con su nombre completo", { skip: process.platform === "win32" ? false : "solo Windows" }, (t) => {
    const larga = join(temporal(), "zona temporal con nombre largo");
    mkdirSync(larga);
    const cmd = join(process.env.SystemRoot ?? "C:\\Windows", "System32", "cmd.exe");
    const corta = spawnSync(cmd, ["/d", "/s", "/c", `"for %I in ("${larga}") do @echo %~sI"`], { encoding: "utf8", windowsVerbatimArguments: true }).stdout.trim();
    if (!/~\d/.test(corta)) return t.skip("NO VERIFICADO: este disco no crea nombres cortos");
    const testigo = join(temporal(), "donde.txt");
    const r = probar(repositorio(), { TEMP: corta, TMP: corta, TESTIGO: testigo }, "--", "node", "sonda.mjs");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.doesNotMatch(readFileSync(testigo, "utf8"), /~\d/);
  });

  test("CA-001-02: falla si las pruebas fallan, con su código", () => {
    const raiz = repositorio();
    const r = probar(raiz, { SALIR: "5" }, "--", "node", "sonda.mjs");
    assert.equal(r.status, 5, r.stdout + r.stderr);
    assert.match(r.stderr, /FALL/i);
  });

  test("CA-001-02: si la copia no se puede generar, no ejecuta nada", () => {
    const raiz = repositorio({ "docs/publico.md": "[x](interno/secreto.md)\n" });
    const testigo = join(temporal(), "donde.txt");
    const r = probar(raiz, { TESTIGO: testigo }, "--", "node", "sonda.mjs");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /enlazan lo que no se publica/);
    assert.equal(existsSync(testigo), false);
  });

  test("CA-001-02: hay una orden del paquete, que por defecto ejecuta la suite completa", () => {
    const paquete = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8"));
    assert.equal(paquete.scripts["probar:copia"], "node scripts/probar-copia.mjs");
    assert.match(readFileSync(GUION, "utf8"), /\['node', 'scripts\/pruebas\.mjs', 'todo'\]/);
  });
});

describe("CA-001-04: la secuencia de publicación", () => {
  test("CA-001-04: pide probar dentro de la copia antes de enviarla", () => {
    const t = readFileSync(join(RAIZ, "RELEASE-CHECKLIST.md"), "utf8");
    const secuencia = t.slice(t.indexOf("### Secuencia del dueño"));
    const probarAntes = secuencia.indexOf("npm run probar:copia");
    const enviar = secuencia.search(/git push/);
    assert.ok(probarAntes >= 0 && enviar >= 0 && probarAntes < enviar, `probar: ${probarAntes}, enviar: ${enviar}`);
  });
});

/** Los archivos de prueba que miran qué hay en el árbol o en el paquete: los que pueden fallar solo en la copia. */
const MIRAN_EL_ARBOL = [
  "release-safety", "copia-publica", "paquete-enlaces", "publicacion-paquete", "publicacion-flujos", "documentacion-integrada",
  "retiro-sqlite-wasm", "consistencia-cifras", "consistency", "higiene-proyecto-abierto", "docs-sin-afirmaciones-retiradas",
  "alcance-plataforma", "garantias-documentadas", "sitio-docs", "textos-beta-publica",
].map((n) => `tests/${n}.test.js`);

/** De una salida TAP, cada prueba que falla con su explicación entera, y el recuento. @param {string} tap */
function loQueFallo(tap) {
  let dentro = false;
  return tap.split("\n").filter((l) => {
    if (/^\s*not ok /.test(l)) dentro = true;
    else if (/^\s*(ok |# Subtest)/.test(l)) dentro = false;
    return dentro || /^# (pass|fail)/.test(l);
  }).join("\n");
}

const conGit = spawnSync("git", ["rev-parse", "--verify", "HEAD"], { cwd: RAIZ, env: entorno() }).status === 0;

describe("CA-001-03: dentro de una copia de lo confirmado", () => {
  test("CA-001-03: las comprobaciones que dependen de qué archivos hay pasan allí", { skip: conGit ? false : "no es un repositorio de git" }, () => {
    const presentes = MIRAN_EL_ARBOL.filter((a) => existsSync(join(RAIZ, a)));
    assert.equal(presentes.length, MIRAN_EL_ARBOL.length, "una prueba de la lista ya no existe: ponla al día");
    const r = probar(RAIZ, {}, "--", "node", "--test", "--test-concurrency=1", "--test-reporter=tap", ...presentes);
    assert.equal(r.status, 0, `${loQueFallo(r.stdout)}\n${r.stderr}`);
    assert.match(r.stdout, /^# fail 0$/m);
  });
});

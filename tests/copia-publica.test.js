// @ts-check
/**
 * Spec 2026-12-06-publicar-sin-enlaces-rotos, requisito 001: la copia pública deja fuera lo listado en
 * `docs/no-publicables.txt`, y lo publicable no depende de ello. Que lo listado sea todo lo interno no lo decide una prueba.
 */
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { LISTA, MARCA, destinos, enlacesAlNoPublicable, esNoPublicable, leerLista, motivoDeOmision } from "../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "copia-publica.mjs");
const lista = () => leerLista(readFileSync(join(RAIZ, LISTA), "utf8"));
const temporales = /** @type {string[]} */ ([]);
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });

function temporal() {
  const d = mkdtempSync(join(tmpdir(), "fragua-copia-prueba-"));
  temporales.push(d);
  return d;
}

/** @param {string} raiz @param {Record<string, string>} archivos */
function escribir(raiz, archivos) {
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
}

/** Entorno sin variables de git heredadas y con una identidad de prueba. */
function entorno() {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  return { ...env, GIT_AUTHOR_NAME: "Prueba", GIT_AUTHOR_EMAIL: "prueba@ejemplo.test", GIT_COMMITTER_NAME: "Prueba", GIT_COMMITTER_EMAIL: "prueba@ejemplo.test" };
}

/** @param {string} cwd @param {...string} args */
function git(cwd, ...args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8", env: entorno() });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
}

/** @param {Record<string, string>} archivos */
function repositorio(archivos) {
  const raiz = temporal();
  git(raiz, "init", "-q");
  git(raiz, "config", "core.autocrlf", "false");
  escribir(raiz, { [LISTA]: "# comentario\ndocs/interno/\ndocs/a-solas.md\n", ...archivos });
  git(raiz, "add", "-A");
  git(raiz, "commit", "-qm", "origen");
  return raiz;
}

/** @param {string} cwd @param {...string} args */
const copiar = (cwd, ...args) => spawnSync(process.execPath, [GUION, ...args], { cwd, encoding: "utf8", env: entorno(), timeout: 60_000 });

/** Todos los .md de un árbol. @param {string} dir @param {string[]} acc */
function markdown(dir, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if (["node_modules", ".git", ".claude", "FORGE", "logs"].includes(e.name) && dir === RAIZ) continue;
    const ruta = join(dir, e.name);
    if (e.isDirectory()) markdown(ruta, acc);
    else if (e.name.endsWith(".md")) acc.push(relative(RAIZ, ruta).split(sep).join("/"));
  }
  return acc;
}

describe("CA-001-01: una sola lista de lo que no se publica", () => {
  test("CA-001-01: nombra los informes internos", () => {
    const l = lista();
    for (const r of [
      "docs/informes/plan-maestro-2026-12-02/PLAN-MAESTRO.md",
      "docs/analisis/COMPARATIVA-2026-12-02.md",
      "docs/analisis/COMPETIDORES-2026-11-28.md",
      "docs/analisis/DEPENDENCIA-CLAUDE-CODE-2026-12-01.md",
      "docs/analisis/DOFA-2026-11-28.md",
      "docs/analisis/INFORME-GENERAL-2026-11-28.md",
    ]) assert.ok(esNoPublicable(r, l), r);
    assert.equal(esNoPublicable("docs/0-INDICE.md", l), false);
  });

  test("CA-001-01: en el proyecto completo todo lo listado existe; en una copia pública, nada", () => {
    const copia = existsSync(join(RAIZ, MARCA));
    for (const r of lista()) assert.equal(existsSync(join(RAIZ, r)), !copia, `${r}${copia ? " no debería estar en la copia" : " falta"}`);
  });
});

describe("CA-001-02: lo publicable no enlaza lo que no se publica", () => {
  test("CA-001-02: ningún documento publicable del proyecto lo hace", () => {
    const l = lista();
    const documentos = markdown(RAIZ).filter((r) => !esNoPublicable(r, l)).map((ruta) => ({ ruta, texto: readFileSync(join(RAIZ, ruta), "utf8") }));
    assert.ok(documentos.length > 100, `solo ${documentos.length} documentos`);
    assert.deepEqual(enlacesAlNoPublicable(documentos, l), []);
  });

  test("CA-001-02: distingue enlaces, referencias, carpetas, direcciones del repositorio y código (prueba de la prueba)", () => {
    const l = ["docs/interno/", "docs/a-solas.md"];
    const texto = [
      "[a](interno/x.md#y) [b](a-solas.md) [c](interno) [d](publico.md)",
      "[ref]: ./a-solas.md",
      '<a href="interno/z.md">z</a>',
      "[e](https://github.com/carlos060798/FORGE/blob/main/docs/a-solas.md) [f](https://example.com/docs/a-solas.md)",
      "`[g](a-solas.md)`",
      "```\n[h](a-solas.md)\n```",
      "docs/a-solas.md citado en texto",
    ].join("\n");
    assert.equal(enlacesAlNoPublicable([{ ruta: "docs/d.md", texto }], l).length, 6);
    assert.deepEqual(destinos("[x](#ancla) ![y](img.png \"t\")"), ["#ancla", "img.png"]);
  });
});

describe("CA-001-03 y CA-001-04: la orden que prepara la copia", () => {
  test("CA-001-03: crea una entrega sobre la anterior, sin lo listado, marcada y sin tocar el trabajo en curso", () => {
    const raiz = repositorio({
      "docs/interno/secreto.md": "interno\n",
      "docs/a-solas.md": "interno\n",
      "docs/publico.md": "cita `docs/a-solas.md` (análisis interno)\n",
      "codigo.txt": "uno\n",
    });
    const origen = git(raiz, "rev-parse", "HEAD");
    const padre = git(raiz, "commit-tree", "-m", "copia anterior", git(raiz, "mktree"));
    escribir(raiz, { "codigo.txt": "sin confirmar\n", "nuevo.txt": "sin seguimiento\n" });
    const antes = git(raiz, "status", "--porcelain");

    const r = copiar(raiz, "--padre", padre, "--mensaje", "copia de prueba");
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const copia = r.stdout.trim();
    assert.match(copia, /^[0-9a-f]{40}$/);
    assert.equal(git(raiz, "rev-parse", `${copia}^`), padre);
    assert.equal(git(raiz, "log", "-1", "--format=%s", copia), "copia de prueba");
    assert.deepEqual(git(raiz, "ls-tree", "-r", "--name-only", copia).split("\n").sort(),
      ["codigo.txt", MARCA, LISTA, "docs/publico.md"].sort());
    assert.equal(git(raiz, "show", `${copia}:codigo.txt`), "uno", "sale de lo confirmado, no del trabajo en curso");

    assert.equal(git(raiz, "rev-parse", "HEAD"), origen);
    assert.equal(git(raiz, "status", "--porcelain"), antes);
    assert.equal(existsSync(join(raiz, "docs", "a-solas.md")), true);
    assert.equal(existsSync(join(raiz, MARCA)), false);
  });

  test("CA-001-03: sin la entrega anterior no hace nada", () => {
    const raiz = repositorio({ "docs/interno/x.md": "x\n", "docs/a-solas.md": "x\n" });
    const r = copiar(raiz);
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.equal(r.stdout, "");
  });

  test("CA-001-04: se niega si un documento publicable enlaza lo que no se publica", () => {
    const raiz = repositorio({ "docs/interno/x.md": "x\n", "docs/a-solas.md": "x\n", "docs/publico.md": "[mal](a-solas.md)\n" });
    const r = copiar(raiz, "--padre", "HEAD");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.equal(r.stdout, "");
    assert.match(r.stderr, /docs\/publico\.md -> a-solas\.md/);
  });

  test("CA-001-03: el guion no contiene ninguna orden de envío", () => {
    assert.doesNotMatch(readFileSync(GUION, "utf8"), /["'](push|send-pack)["']/);
  });
});

describe("CA-001-05: la omisión solo vale en una copia pública y solo para lo listado", () => {
  test("CA-001-05: sin la marca no se omite nada, aunque falte", () => {
    const raiz = temporal();
    escribir(raiz, { [LISTA]: "docs/a-solas.md\n" });
    assert.equal(motivoDeOmision(raiz, "docs/a-solas.md"), null);
  });

  test("CA-001-05: con la marca se omite lo listado y ausente, con motivo, y nada más", () => {
    const raiz = temporal();
    escribir(raiz, { [LISTA]: "docs/a-solas.md\ndocs/interno/\n", [MARCA]: "copia\n", "docs/interno/presente.md": "x\n" });
    assert.match(String(motivoDeOmision(raiz, "docs/a-solas.md")), /copia pública/);
    assert.equal(motivoDeOmision(raiz, "docs/interno/presente.md"), null, "si está, se exige");
    assert.equal(motivoDeOmision(raiz, "docs/otro.md"), null, "lo que no está listado se exige");
  });
});

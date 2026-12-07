// @ts-check
/**
 * La copia sobre la que scripts/probar-en-linux.mjs ejecuta la suite: nombres no
 * ASCII, finales de línea y desempaquetado sin el `tar` del anfitrión.
 * Spec 2026-12-05-copia-fiel-para-probar-en-linux.
 *
 * La última prueba arranca un contenedor `node:22` y solo corre con
 * FORGE_TEST_DOCKER=1.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";

import * as guion from "../scripts/probar-en-linux.mjs";

const NOMBRE = "commands/sdd.diseñar.md";
// Más de 100 bytes: obliga al formato extendido del archivo.
const LARGO = `docs/${"explicación-de-la-señal-".repeat(5)}añadida.md`;

/** @param {string} cwd @param {string[]} args */
function git(cwd, args) {
  const r = spawnSync("git", args, { cwd, encoding: "utf8" });
  assert.equal(r.status, 0, `git ${args.join(" ")}: ${r.stderr}`);
}

/** Repositorio temporal configurado como un Windows que convierte finales de línea. */
function repoDeWindows(t, extra = {}) {
  const base = mkdtempSync(join(tmpdir(), "fragua-copia-"));
  t.after(() => rmSync(base, { recursive: true, force: true }));
  git(base, ["init", "-q"]);
  git(base, ["config", "core.autocrlf", "true"]);
  git(base, ["config", "core.safecrlf", "false"]);
  git(base, ["config", "user.email", "prueba@ejemplo.invalid"]);
  git(base, ["config", "user.name", "prueba"]);
  const archivos = {
    [NOMBRE]: "# Diseñar\nsegunda línea\n",
    [LARGO]: "largo\n",
    "guiones/saluda.sh": "#!/bin/sh\necho hola\n",
    ...extra,
  };
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(base, ruta)), { recursive: true });
    writeFileSync(join(base, ruta), texto);
  }
  git(base, ["add", "-A"]);
  git(base, ["commit", "-q", "-m", "inicial"]);
  return base;
}

/** Lector mínimo de tar (ustar y cabeceras extendidas pax): ruta -> contenido. @param {Buffer} b */
function leerTar(b) {
  /** @type {Map<string,Buffer>} */
  const m = new Map();
  const cadena = (ini, largo) => b.subarray(ini, ini + largo).toString("utf8").split("\0")[0];
  let rutaExtendida = null;
  for (let p = 0; p + 512 <= b.length; ) {
    const nombre = cadena(p, 100);
    if (!nombre) break;
    const tam = parseInt(cadena(p + 124, 12).trim() || "0", 8);
    const tipo = cadena(p + 156, 1);
    const prefijo = cadena(p + 345, 155);
    const datos = b.subarray(p + 512, p + 512 + tam);
    if (tipo === "x") rutaExtendida = /\d+ path=([^\n]*)\n/.exec(datos.toString("utf8"))?.[1] ?? null;
    else if (tipo !== "g") {
      if (tipo === "0" || tipo === "") m.set(rutaExtendida ?? (prefijo ? `${prefijo}/${nombre}` : nombre), Buffer.from(datos));
      rutaExtendida = null;
    }
    p += 512 + Math.ceil(tam / 512) * 512;
  }
  return m;
}

describe("la copia de la última versión confirmada", () => {
  test("conserva los nombres no ASCII, también en rutas largas", (t) => {
    const copia = guion.prepararCopia(repoDeWindows(t));
    t.after(() => rmSync(copia.base, { recursive: true, force: true }));
    const entradas = leerTar(readFileSync(copia.tar));
    assert.ok(entradas.has(NOMBRE), [...entradas.keys()].join("\n"));
    assert.ok(entradas.has(LARGO), [...entradas.keys()].join("\n"));
  });

  test("deja los .sh y el resto de textos con LF aunque el equipo convierta a CRLF", (t) => {
    const copia = guion.prepararCopia(repoDeWindows(t));
    t.after(() => rmSync(copia.base, { recursive: true, force: true }));
    const entradas = leerTar(readFileSync(copia.tar));
    assert.equal(entradas.get("guiones/saluda.sh")?.toString("utf8"), "#!/bin/sh\necho hola\n");
    assert.equal(entradas.get(NOMBRE)?.toString("utf8"), "# Diseñar\nsegunda línea\n");
  });

  test("limpiar quita la copia y deja sitio para el registro", (t) => {
    const copia = guion.prepararCopia(repoDeWindows(t));
    t.after(() => rmSync(copia.base, { recursive: true, force: true }));
    copia.limpiar();
    assert.equal(existsSync(copia.tar), false);
    assert.equal(existsSync(copia.base), true);
  });
});

describe("el desempaquetado ocurre dentro del contenedor", () => {
  test("monta el archivo en solo lectura y lo extrae allí, con código 70 si falla", () => {
    const { args } = guion.construirOrdenDocker({ node: "22", archivo: null, rutaTar: "C:\\tmp\\x\\repo.tar", conDockerReal: false });
    assert.ok(args.includes("C:\\tmp\\x\\repo.tar:/repo.tar:ro"), args.join(" "));
    assert.equal(args.filter((a) => a === "-v").length, 1, "no se monta ninguna carpeta del anfitrión");
    assert.equal(args.at(-1), "mkdir -p /home/node/work && tar -xf /repo.tar -C /home/node/work && cd /home/node/work || exit 70; npm ci && npm test");
  });
});

describe("por la otra vía", () => {
  test("si no se puede extraer, también sale 70", () => {
    const { args } = guion.construirOrdenWsl({ distro: "Ubuntu", archivo: null, rutaTar: "/t/r.tar" });
    assert.ok((args.at(-1) ?? "").includes(`tar -xf '/t/r.tar' -C "$D" || exit 70;`), args.at(-1));
  });
});

const CON_DOCKER = process.env.FORGE_TEST_DOCKER === "1";

describe("en un contenedor de verdad", { skip: CON_DOCKER ? false : "requiere FORGE_TEST_DOCKER=1" }, () => {
  test("las pruebas del contenedor ven el nombre con eñe y ejecutan el .sh", { timeout: 600_000 }, (t) => {
    const dentro = [
      'import { test } from "node:test";',
      'import assert from "node:assert/strict";',
      'import { readdirSync, readFileSync } from "node:fs";',
      'import { execFileSync } from "node:child_process";',
      'test("copia fiel", () => {',
      '  assert.ok(readdirSync("commands").includes("sdd.dise\\u00f1ar.md"));',
      '  assert.ok(!readFileSync("guiones/saluda.sh", "utf8").includes("\\r"));',
      '  assert.equal(execFileSync("sh", ["guiones/saluda.sh"], { encoding: "utf8" }).trim(), "hola");',
      "});",
      "",
    ].join("\n");
    const paquete = { name: "copia", version: "1.0.0" };
    const raiz = repoDeWindows(t, {
      "package.json": JSON.stringify(paquete),
      "package-lock.json": JSON.stringify({ ...paquete, lockfileVersion: 3, requires: true, packages: { "": paquete } }),
      "tests/dentro.test.mjs": dentro,
    });
    const copia = guion.prepararCopia(raiz);
    t.after(() => rmSync(copia.base, { recursive: true, force: true }));
    const { cmd, args } = guion.construirOrdenDocker({ node: "22", archivo: "tests/dentro.test.mjs", rutaTar: copia.tar, conDockerReal: false });
    const r = spawnSync(cmd, args, { encoding: "utf8", timeout: 590_000 });
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`);
    assert.equal(guion.resumirRegistro(r.stdout)?.pass, 1, r.stdout);
  });
});

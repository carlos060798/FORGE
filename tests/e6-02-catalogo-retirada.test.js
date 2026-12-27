// @ts-check
/**
 * E6-02 / J-07: hay una tabla de retirada en el código, las cifras del catálogo salen del disco, ningún alias retirado entra
 * en la instalación por defecto ni en la ayuda corta, y cada alias sigue existiendo y dice a qué sustituye.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { ALIAS_RETIRADOS, cifrasDelCatalogo } from "../core/instalacion/catalogo.js";
import { PERFILES, AGENTES_DE_RUTA, COMANDOS_DE_RUTA, SKILLS_DE_RUTA } from "../core/instalacion/perfiles.js";
import { ROOT, mdFiles, skillNamesAll, stem } from "./helpers.js";

const archivo = (/** @type {string} */ tipo, /** @type {string} */ n) => (tipo === "skill" ? join(ROOT, "skills", n, "SKILL.md") : join(ROOT, tipo === "comando" ? "commands" : "agents", `${n}.md`));
const leer = (/** @type {string} */ p) => readFileSync(p, "utf8").replace(/\r\n/g, "\n");

describe("E6-02: tabla de retirada", () => {
  test("cada alias existe, dice que está retirado o es un alias, y su sustituto existe", () => {
    assert.ok(ALIAS_RETIRADOS.length >= 7);
    for (const a of ALIAS_RETIRADOS) {
      assert.ok(existsSync(archivo(a.tipo, a.nombre)), `falta el alias ${a.nombre}`);
      assert.match(leer(archivo(a.tipo, a.nombre)).slice(0, 700), /alias|retirad/i, a.nombre);
      if (a.sustituto.archivo) assert.ok(existsSync(archivo(a.tipo, a.sustituto.archivo)), `${a.nombre}: falta ${a.sustituto.archivo}`);
      assert.ok(a.sustituto.texto, a.nombre);
    }
  });

  test("todo comando, agente o skill cuya descripción se declara alias o retirado está en la tabla", () => {
    const declara = /^description:\s*"?(Alias\b|Retirad)/m;
    const enTabla = new Set(ALIAS_RETIRADOS.map((a) => `${a.tipo}:${a.nombre}`));
    const faltan = [
      ...mdFiles("commands").map((f) => ["comando", stem(f)]),
      ...mdFiles("agents").map((f) => ["agente", stem(f)]),
      ...skillNamesAll().filter((s) => existsSync(archivo("skill", s))).map((s) => ["skill", s]),
    ].filter(([t, n]) => declara.test(leer(archivo(t, n)).split("\n---")[0]) && !enTabla.has(`${t}:${n}`));
    assert.deepEqual(faltan, []);
  });

  test("las cifras salen del disco: total, retirados y vigentes", () => {
    const c = cifrasDelCatalogo();
    assert.equal(c.comandos.total, mdFiles("commands").length);
    assert.equal(c.agentes.total, mdFiles("agents").length);
    assert.equal(c.skills.total, skillNamesAll().length);
    for (const [tipo, k] of /** @type {const} */ ([["comando", "comandos"], ["agente", "agentes"], ["skill", "skills"]])) {
      assert.equal(c[k].retirados, ALIAS_RETIRADOS.filter((a) => a.tipo === tipo).length);
      assert.equal(c[k].vigentes, c[k].total - c[k].retirados);
    }
  });
});

describe("J-07: lo retirado no está a la vista", () => {
  const nombres = (/** @type {string} */ tipo) => ALIAS_RETIRADOS.filter((a) => a.tipo === tipo).map((a) => a.nombre);

  test("ni el perfil esencial ni la ruta guiada, la de por defecto, instalan un alias retirado", () => {
    const e = /** @type {any} */ (PERFILES.esencial);
    for (const [tipo, lista] of /** @type {const} */ ([
      ["comando", [...e.comandos, ...COMANDOS_DE_RUTA.guiado]], ["agente", [...e.agentes, ...AGENTES_DE_RUTA.guiado]], ["skill", [...e.skills, ...SKILLS_DE_RUTA.guiado]],
    ])) assert.deepEqual(lista.filter((n) => nombres(tipo).includes(n)), [], tipo);
  });

  test("la ayuda corta, en las dos rutas, no nombra ninguna orden retirada", () => {
    const cwd = mkdtempSync(join(tmpdir(), "fragua-e602-"));
    try {
      const r = spawnSync(process.execPath, [join(ROOT, "cli", "index.js"), "--help"], { cwd, encoding: "utf8", timeout: 60_000 });
      assert.equal(r.status, 0, r.stderr);
      for (const n of [...nombres("comando"), "dispatch", "adapters"]) assert.ok(!r.stdout.includes(n), n);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });
});

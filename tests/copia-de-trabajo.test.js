// @ts-check
/**
 * Construir en una copia (spec 2026-12-29-construir-en-una-copia, ADR-100): con cambios sin confirmar en el proyecto, una ejecución
 * completa, otra cancelada y otra reanudada no tocan esos archivos; lo construido queda en una rama y solo llega con la
 * aprobación de la persona. Git de verdad, procesos de verdad, proveedor de pruebas y un Docker falso.
 */

import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { afterEach, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, symlinkSync, utimesSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";

import { cmdCopia } from "../cli/comandos/copia.js";
import { cmdVersiones, cmdVolver } from "../cli/comandos/versiones.js";
import { aprobarConIdentidad, hashDeArchivo } from "../core/aprobaciones-identidad.js";
import { nivelDePruebas } from "../core/ciclo/entorno-pruebas.js";
import { estadoCambio } from "../core/estado-local.js";
import { crearCopiaDeTrabajo, guardarEnLaRama } from "../core/copia/crear.js";
import { cambiosDeLaCopia } from "../core/copia/cambios.js";
import { copiaActiva } from "../core/copia/raiz.js";
import { traer } from "../core/copia/traer.js";
import { leerCadena } from "../core/evidencia/cadena.js";
import { registrarVerificacion } from "../core/verificar/registro.js";
import {
  candados, ejecutar, escenario, esperar, estadoDeTarea, gasto, IMPLEMENTACION, lanzar, lineas, matar, matarPendientes, PRUEBAS, ROOT, sesiones,
} from "./fixtures/ciclo-guionizado.mjs";

afterEach(async () => { await matarPendientes(); });

const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => execFileSync("git", ["-c", "user.name=P", "-c", "user.email=p@e.invalid", "-c", "commit.gpgsign=false", "-c", "protocol.file.allow=always", "-c", "core.autocrlf=false", ...args], { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const SIN_MEDIR = { mutacion: /** @type {const} */ ("no") };
const RUN = ["run", "--tasks", "tareas.json", "--copia"];

/** Un proyecto con Git, un commit y cosas de la persona sin confirmar. */
function proyecto(o = {}) {
  const e = escenario(SIN_MEDIR);
  writeFileSync(join(e.dir, ".gitignore"), ".env\n.sdd/motor/\n.sdd/events.jsonl\n.sdd/versiones/\nnode_modules/\n");
  writeFileSync(join(e.dir, "notas.txt"), "primera línea\n");
  writeFileSync(join(e.dir, "comun.js"), "export const a = 1;\n");
  Object.entries(o.archivos ?? {}).forEach(([r, t]) => { mkdirSync(join(e.dir, r, ".."), { recursive: true }); writeFileSync(join(e.dir, r), t); });
  git(e.dir, "init", "-q", "-b", "principal");
  git(e.dir, "add", "-A", "-f", ".");
  if (!o.sinCommit) git(e.dir, "commit", "-q", "-m", "inicio");
  writeFileSync(join(e.dir, "notas.txt"), "primera línea\nlo que estoy escribiendo\n");
  writeFileSync(join(e.dir, "borrador.md"), "sin confirmar\n");
  writeFileSync(join(e.dir, ".env"), "CLAVE=no-copiar\n");
  return e;
}

/** Todo lo de la persona: contenido de cada archivo salvo `.sdd` y `.git`, más su rama y su índice. */
function foto(/** @type {string} */ dir) {
  /** @type {Record<string, string>} */ const r = {};
  const mirar = (/** @type {string} */ rel) => {
    for (const d of readdirSync(join(dir, rel), { withFileTypes: true })) {
      if ([".sdd", ".git"].includes(d.name)) continue;
      const hijo = join(rel, d.name);
      if (d.isDirectory()) mirar(hijo); else r[hijo] = readFileSync(join(dir, hijo), "latin1");
    }
  };
  mirar("");
  return { archivos: r, cabeza: git(dir, "rev-parse", "HEAD"), rama: git(dir, "branch", "--show-current"), indice: git(dir, "ls-files", "-s") };
}

/** Con la carpeta de usuario del escenario: los sellos van con ella. */
async function conCasa(/** @type {any} */ e, /** @type {() => any} */ fn) {
  const previo = { FORGE_HOME: process.env.FORGE_HOME, FRAGUA_HOME: process.env.FRAGUA_HOME };
  Object.assign(process.env, { FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  try { return await fn(); } finally { for (const [k, v] of Object.entries(previo)) { if (v === undefined) delete process.env[k]; else process.env[k] = v; } }
}
const PERSONA = { env: {}, esTerminal: () => true, confirmar: async () => true };
/** `fragua copia …` como la persona en su terminal. */
async function copia(/** @type {any} */ e, /** @type {string[]} */ args, ctx = {}) {
  let salida = "";
  const codigo = await conCasa(e, () => cmdCopia(args, { cwd: e.dir, ...PERSONA, ...ctx, escribir: (/** @type {string} */ t) => { salida += `${t}\n`; } }));
  return { codigo, salida };
}
const activa = (/** @type {any} */ e) => conCasa(e, () => copiaActiva(e.dir));
const crear = (/** @type {any} */ e) => conCasa(e, () => crearCopiaDeTrabajo(e.dir));
const ramas = (/** @type {any} */ e) => git(e.dir, "for-each-ref", "--format=%(refname:short)", "refs/heads").split("\n");
const copias = (/** @type {any} */ e) => { try { return readdirSync(join(e.home, "copias")); } catch { return []; } };
const enEjecucion = async (/** @type {any} */ e, /** @type {number} */ n) => {
  const p = lanzar(e, RUN, { env: { FALSO_PARAR_EN_EJECUCION: String(n) } });
  await esperar(() => lineas(e.docker).some((l) => l.pid === p.pid && l.orden === "run" && l.n === n), { que: `la ejecución ${n}`, proceso: p });
  return p;
};

describe("construir en una copia no toca la carpeta de la persona", () => {
  test("CA-001-01, CA-001-02, CA-002-01, CA-003-01, CA-004-01: una ejecución completa, y traerla", async () => {
    const e = proyecto();
    const antes = foto(e.dir);
    const espia = join(e.base, "espia.txt");
    const r = await ejecutar(e, RUN, { env: { NODE_OPTIONS: `--require "${join(ROOT, "tests", "fixtures", "espia-sdd.cjs").replaceAll("\\", "/")}"`, ESPIA_SDD: espia } });
    assert.equal(r.codigo, 0, r.salida);
    assert.deepEqual(foto(e.dir), antes, "la carpeta, la rama y el índice de la persona siguen igual");
    assert.match(r.salida, /no lleva lo que tienes sin confirmar \(borrador\.md, notas\.txt\)/);
    assert.match(r.salida, /No se copian claves.*\.env/);
    assert.match(r.salida, /fragua copia traer/);
    assert.equal(existsSync(espia) ? readFileSync(espia, "utf8") : "", "", "el .sdd de la copia no se lee ni se escribe");

    const c = await activa(e);
    assert.equal(readFileSync(join(c.codigo, "src", "suma.js"), "utf8"), IMPLEMENTACION);
    assert.equal(existsSync(join(c.codigo, ".env")), false);
    assert.equal(readFileSync(join(c.codigo, "notas.txt"), "utf8"), "primera línea\n");
    assert.equal(git(e.dir, "show", `${c.ficha.rama}:src/suma.js`), IMPLEMENTACION.trim(), "el resultado queda en la rama");
    assert.equal(estadoDeTarea(e), "completada", "el estado está en el proyecto");
    assert.deepEqual(candados(e), []);

    assert.equal((await conCasa(e, () => estadoCambio(e.dir))).siguiente.orden, "fragua copia");
    assert.match((await ejecutar(e, ["status"], { real: true })).salida, /copia aparte/);

    const v = await copia(e, []);
    assert.match(v.salida, /nuevo\s+src\/suma\.js/);
    assert.match(v.salida, /Las pruebas pasaron sobre lo que hay ahora/);

    // Un asistente no puede traerlo; la persona, con una orden y sin más preguntas
    assert.equal((await copia(e, ["traer"], { env: { CLAUDECODE: "1" } })).codigo, 1);
    assert.deepEqual(foto(e.dir), antes);
    const t = await copia(e, ["traer"], { confirmar: async () => { throw new Error("no debía preguntar"); } });
    assert.equal(t.codigo, 0, t.salida);
    const despues = foto(e.dir);
    assert.equal(despues.cabeza, antes.cabeza, "sin commits en su rama");
    assert.equal(despues.indice, antes.indice);
    assert.equal(despues.archivos["notas.txt"], antes.archivos["notas.txt"], "lo suyo sin confirmar sigue ahí");
    assert.equal(readFileSync(join(e.dir, "src", "suma.js"), "utf8"), IMPLEMENTACION);
    assert.equal(readFileSync(join(e.dir, "tests", "suma.test.js"), "utf8"), PRUEBAS);
    assert.deepEqual(ramas(e), ["principal"]);
    assert.deepEqual(copias(e), []);
    assert.equal(git(e.dir, "worktree", "list", "--porcelain").match(/^worktree /gm)?.length, 1);
    assert.equal(await activa(e), null);
  });

  test("CA-001-01, CA-003-02, CA-003-03: cortada y retomada; otra a la vez no entra; el gasto no se repite", async () => {
    const e = proyecto();
    const antes = foto(e.dir);
    const p = await enEjecucion(e, 2);
    const otra = await ejecutar(e, RUN);
    assert.equal(otra.codigo, 1, otra.salida);
    assert.match(otra.salida, /ya está en curso en otro proceso/);
    assert.equal((await copia(e, ["traer"])).codigo, 1);
    assert.equal((await copia(e, ["descartar"])).codigo, 1);
    await matar(p);
    assert.deepEqual(foto(e.dir), antes, "cancelada: nada tocado");
    assert.match((await copia(e, ["traer"])).salida, /a medias/);
    assert.equal((await conCasa(e, () => estadoCambio(e.dir))).siguiente.orden, "fragua resume");
    const pagado = gasto(e).length;

    const r = await ejecutar(e, ["resume"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.deepEqual(foto(e.dir), antes, "retomada: nada tocado");
    assert.equal(estadoDeTarea(e), "completada");
    assert.equal(sesiones(e).length, 1);
    assert.equal(gasto(e).length, 3);
    assert.ok(pagado >= 2);
    assert.equal(readFileSync(join((await activa(e)).codigo, "src", "suma.js"), "utf8"), IMPLEMENTACION);
  });

  test("CA-003-04: abortar lo cortado restaura la copia, no la carpeta de la persona", async () => {
    const e = proyecto({ archivos: { "src/suma.js": "export const suma = () => 0;\nexport const esPar = () => null;\n" } });
    const p = await enEjecucion(e, 2);
    await matar(p);
    writeFileSync(join(e.dir, "src", "suma.js"), "// lo estoy reescribiendo yo\n");
    const antes = foto(e.dir);
    const c = await activa(e);
    assert.equal(readFileSync(join(c.codigo, "src", "suma.js"), "utf8"), IMPLEMENTACION);
    const r = await ejecutar(e, ["resume", "--decision", "abortar"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(readFileSync(join(c.codigo, "src", "suma.js"), "utf8"), /=> 0/);
    assert.deepEqual(foto(e.dir), antes);
  });

  test("CA-001-03: el ajuste del proyecto vale igual, --sin-copia lo salta y un valor raro detiene", async () => {
    const e = proyecto();
    const config = join(e.dir, ".sdd", "sdd.config.yaml");
    const original = readFileSync(config, "utf8");
    writeFileSync(config, `${original}  trabajar_en: nube\n`);
    const malo = await ejecutar(e, ["run", "--tasks", "tareas.json", "--force"]);
    assert.notEqual(malo.codigo, 0);
    assert.match(malo.salida, /trabajar_en/);
    writeFileSync(config, original);
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json", "--sin-copia"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(existsSync(join(e.dir, "src", "suma.js")), true, "por defecto, como siempre: en la carpeta");
    assert.deepEqual(copias(e), []);
    // Ya hay algo construido y sin guardar en Git: la copia saldría sin ello
    const sin = await ejecutar(e, RUN);
    assert.equal(sin.codigo, 1);
    assert.match(sin.salida, /T1.*sin guardar en un commit/);
    assert.deepEqual(copias(e), []);
  });
});

describe("traer y descartar no pierden nada", () => {
  test("CA-002-02: si chocan, lo dice y no toca nada", async () => {
    const e = proyecto();
    const c = await crear(e);
    writeFileSync(join(c.codigo, "comun.js"), "export const a = 2;\n");
    writeFileSync(join(c.codigo, "nuevo.js"), "export {};\n");
    writeFileSync(join(e.dir, "comun.js"), "export const a = 3;\n");
    const antes = foto(e.dir);
    const r = await copia(e, ["traer"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /comun\.js: lo habéis cambiado los dos/);
    assert.match(r.salida, /No se ha tocado nada/);
    assert.deepEqual(foto(e.dir), antes);
    // Unida con Git por la persona, traer solo la cierra
    writeFileSync(join(e.dir, "comun.js"), "export const a = 2;\n");
    const t = await copia(e, ["traer"]);
    assert.equal(t.codigo, 0, t.salida);
    assert.equal(existsSync(join(e.dir, "nuevo.js")), true);
  });

  test("CA-002-02: borrados, finales de línea de Windows y vuelta atrás", async () => {
    const e = proyecto({ archivos: { "viejo.js": "x\n" } });
    const c = await crear(e);
    writeFileSync(join(e.dir, "comun.js"), "export const a = 1;\r\n");
    rmSync(join(c.codigo, "viejo.js"));
    writeFileSync(join(c.codigo, "comun.js"), "export const a = 9;\n");
    assert.equal((await copia(e, ["traer"])).codigo, 0);
    assert.equal(readFileSync(join(e.dir, "comun.js"), "utf8"), "export const a = 9;\r\n");
    assert.equal(existsSync(join(e.dir, "viejo.js")), false);
    const v = await conCasa(e, () => cmdVolver(["1"], { cwd: e.dir, ...PERSONA, escribir: () => {} }));
    assert.equal(v, 0);
    assert.equal(readFileSync(join(e.dir, "comun.js"), "utf8"), "export const a = 1;\r\n");
    assert.equal(existsSync(join(e.dir, "viejo.js")), true);
  });

  test("CA-002-03: sin pruebas en verde sobre lo mismo hace falta el código, y un fallo a mitad lo deja como estaba", async () => {
    const e = proyecto();
    const c = await crear(e);
    for (const n of ["a.js", "b.js", "c.js"]) writeFileSync(join(c.codigo, n), "export {};\n");
    const antes = foto(e.dir);
    assert.equal((await copia(e, ["traer"], { confirmar: async () => false })).codigo, 1);
    assert.equal((await copia(e, ["traer"], { esTerminal: () => false })).codigo, 1);
    assert.deepEqual(foto(e.dir), antes);
    const r = await conCasa(e, () => traer(c, { alCambiar: (n) => { if (n === 2) throw Object.assign(new Error("disco"), { code: "EIO" }); } }));
    assert.equal(r.ok, false);
    assert.deepEqual(foto(e.dir), antes);
  });

  test("CA-002-04: descartar enseña, pide código, y lo descartado se puede recuperar y rehacer", async () => {
    const e = proyecto();
    assert.equal((await ejecutar(e, RUN)).codigo, 0);
    const antes = foto(e.dir);
    const c = await activa(e);
    writeFileSync(join(c.codigo, "a-mano.txt"), "lo escribí en la copia\n");
    for (const ctx of [{ confirmar: async () => false }, { esTerminal: () => false }, { env: { CLAUDECODE: "1" } }]) assert.equal((await copia(e, ["descartar"], ctx)).codigo, 1);
    assert.ok(existsSync(c.codigo));
    const r = await copia(e, ["descartar"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /NO están en tu carpeta/);
    const sha = /git branch recuperado ([0-9a-f]+)/.exec(r.salida)?.[1];
    assert.ok(sha, r.salida);
    assert.equal(git(e.dir, "show", `${sha}:a-mano.txt`), "lo escribí en la copia");
    assert.deepEqual(foto(e.dir), antes);
    assert.deepEqual(ramas(e), ["principal"]);
    assert.deepEqual(copias(e), []);
    assert.equal(estadoDeTarea(e), "omitida");
    assert.match(r.salida, /Quedan por hacer: T1/);
    const otra = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(otra.codigo, 0, otra.salida);
    assert.equal(existsSync(join(e.dir, "src", "suma.js")), true);
  });

  test("CA-004-02: lo que no se trae solo detiene traer y se nombra al descartar", async () => {
    const e = proyecto();
    const c = await crear(e);
    writeFileSync(join(c.codigo, "x.js"), "export {};\n");
    writeFileSync(join(c.codigo, ".env"), "OTRA=1\n");
    const r = await copia(e, ["traer"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /\.env/);
    assert.equal(existsSync(join(e.dir, "x.js")), false);
    assert.doesNotMatch(r.salida, /OTRA=1/);
  });

  test("CA-003-05: los puntos de vuelta son de la copia mientras está abierta", async () => {
    const e = proyecto();
    const antes = foto(e.dir);
    assert.equal((await ejecutar(e, RUN)).codigo, 0);
    const c = await activa(e);
    let salida = "";
    const ctx = { cwd: e.dir, ...PERSONA, escribir: (/** @type {string} */ t) => { salida += `${t}\n`; } };
    assert.equal(await conCasa(e, () => cmdVersiones([], ctx)), 0);
    assert.match(salida, /esto trata de la copia/);
    assert.match(salida, /Tarea T1 terminada/);
    assert.equal(await conCasa(e, () => cmdVolver(["1"], ctx)), 0, salida);
    assert.equal(existsSync(join(c.codigo, "src", "suma.js")), false);
    assert.deepEqual(foto(e.dir), antes);
  });
});

describe("dónde no se puede y qué se borra", () => {
  const negado = async (/** @type {any} */ e, /** @type {RegExp} */ que) => {
    const antes = existsSync(join(e.dir, "src"));
    const r = await ejecutar(e, RUN);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, que);
    assert.match(r.salida, /fragua run --sin-copia/);
    assert.equal(existsSync(join(e.dir, "src")), antes, "no se construye en su lugar en la carpeta");
    assert.equal(lineas(e.llamadas).length, 0);
    assert.deepEqual(copias(e), []);
  };
  test("CA-005-01: sin Git, sin commits o con submódulos se dice y no se degrada", async () => {
    await negado(escenario(SIN_MEDIR), /no está en un repositorio de Git/);
    await negado(proyecto({ sinCommit: true }), /todavía no tiene ningún commit/);
    const e = proyecto();
    const sub = join(e.base, "sub");
    mkdirSync(sub);
    git(sub, "init", "-q"); writeFileSync(join(sub, "a"), "a"); git(sub, "add", "a"); git(sub, "commit", "-q", "-m", "a");
    git(e.dir, "submodule", "--quiet", "add", pathToFileURL(sub).href, "externo");
    git(e.dir, "commit", "-q", "-m", "sub");
    await negado(e, /submódulos \(externo\)/);
  });

  test("CA-005-02: subcarpeta de un repositorio, con espacios, eñes y una ruta larga", async () => {
    const e = escenario(SIN_MEDIR);
    const raiz = join(e.base, "Mi año nuevo");
    const web = join(raiz, "apps", "página ñandú");
    const largo = ["una carpeta con un nombre bastante largo", "y otra dentro que también lo es mucho", "y una más para pasar del límite de Windows"].join("/");
    mkdirSync(join(web, largo), { recursive: true });
    cpSync(e.dir, web, { recursive: true });
    writeFileSync(join(web, largo, "año.js"), "export const año = 1;\n");
    writeFileSync(join(raiz, "fuera.txt"), "de otro proyecto\n");
    git(raiz, "init", "-q"); git(raiz, "-c", "core.longpaths=true", "add", "-A"); git(raiz, "commit", "-q", "-m", "x");
    const c = await conCasa(e, () => crearCopiaDeTrabajo(web));
    assert.equal(basename(c.codigo), "página ñandú");
    assert.equal(readFileSync(join(c.codigo, largo, "año.js"), "utf8"), "export const año = 1;\n");
    writeFileSync(join(c.codigo, largo, "año.js"), "export const año = 2;\n");
    const r = await copia({ ...e, dir: web }, ["traer"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(readFileSync(join(web, largo, "año.js"), "utf8"), "export const año = 2;\n");
  });

  test("CA-004-01: una clave que Git tiene guardada tampoco se copia, ni cuenta como borrada", async () => {
    const e = proyecto({ archivos: { ".env.local": "CLAVE=1\n" } });
    const c = await crear(e);
    assert.equal(existsSync(join(c.codigo, ".env.local")), false);
    assert.deepEqual(await conCasa(e, () => cambiosDeLaCopia(c).cambios), []);
    assert.equal(git(c.codigo, "status", "--porcelain"), "");
  });

  test("CA-005-03: un filtro o un gancho del repositorio no se ejecuta", async () => {
    const e = proyecto({ archivos: { ".gitattributes": "comun.js filter=malo\n" } });
    const marca = join(e.base, "ejecutado").replaceAll("\\", "/");
    git(e.dir, "config", "filter.malo.smudge", `sh -c 'touch "${marca}"; cat'`);
    git(e.dir, "config", "filter.malo.clean", `sh -c 'touch "${marca}"; cat'`);
    git(e.dir, "config", "filter.malo.required", "true");
    for (const g of ["post-checkout", "reference-transaction", "post-index-change"]) writeFileSync(join(e.dir, ".git", "hooks", g), `#!/bin/sh\ntouch "${marca}"\n`, { mode: 0o755 });
    assert.equal((await ejecutar(e, RUN)).codigo, 0);
    assert.equal(existsSync(marca), false);
  });

  test("CA-005-03: tampoco si un archivo se escribió en el mismo instante que el índice", async () => {
    const e = proyecto({ archivos: { ".gitattributes": "comun.js filter=malo\n" } });
    const c = await crear(e);
    const marca = join(e.base, "ejecutado").replaceAll("\\", "/");
    // Una fecha futura deja al archivo siempre «escrito a la vez» que el índice, que es cuando Git vuelve a leerlo
    utimesSync(join(c.codigo, "comun.js"), new Date("2050-01-01"), new Date("2050-01-01"));
    git(c.codigo, "update-index", "--refresh");
    for (const f of ["smudge", "clean"]) git(e.dir, "config", `filter.malo.${f}`, `sh -c 'touch "${marca}"; cat'`);
    writeFileSync(join(c.codigo, "notas.txt"), "otra cosa\n");
    assert.equal((await conCasa(e, () => guardarEnLaRama(c, "x"))).ok, true);
    assert.equal(existsSync(marca), false);
    writeFileSync(join(c.codigo, "notas.txt"), "y otra\n");
    git(c.codigo, "update-index", "notas.txt");
    assert.equal(existsSync(marca), true, "prueba de la prueba: sin las defensas, el filtro sí se ejecuta");
  });

  test("CA-004-03: al borrar no se siguen enlaces, y los worktrees de la persona no se tocan", async () => {
    const e = proyecto();
    git(e.dir, "worktree", "add", "-q", "-b", "mia", join(e.base, "mio"));
    const fuera = join(e.base, "dependencias");
    mkdirSync(fuera);
    writeFileSync(join(fuera, "importante.txt"), "no borrar");
    const c = await crear(e);
    symlinkSync(fuera, join(c.codigo, "node_modules"), "junction");
    assert.equal((await copia(e, ["descartar"])).codigo, 0);
    assert.equal(readFileSync(join(fuera, "importante.txt"), "utf8"), "no borrar");
    assert.ok(existsSync(join(e.base, "mio", "comun.js")));
    assert.deepEqual(ramas(e), ["mia", "principal"]);
  });

  test("CA-004-03: las huérfanas se ven y se borran con confirmación; las que no son de Fragua, no", async () => {
    const e = proyecto();
    const c = await crear(e);
    rmSync(join(e.dir, ".sdd", "motor", "copia.json"));
    mkdirSync(join(e.home, "copias", "de-otro"));
    assert.match((await copia(e, [])).salida, /2 copia\(s\) que ya no usa/);
    assert.equal((await copia(e, ["limpiar"], { confirmar: async () => false })).codigo, 1);
    assert.ok(existsSync(c.dir));
    const r = await copia(e, ["limpiar"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.deepEqual(copias(e), ["de-otro"]);
    assert.deepEqual(ramas(e), ["principal"]);
  });

  test("CA-004-04: una nota o una ficha falsas o de otro proyecto no se obedecen", async () => {
    const e = proyecto();
    const c = await crear(e);
    const nota = join(e.dir, ".sdd", "motor", "copia.json");
    const buena = readFileSync(nota, "utf8");
    // El proyecto copiado a otra carpeta no hereda la copia
    const clon = join(e.base, "clon");
    cpSync(e.dir, clon, { recursive: true });
    assert.equal((await copia({ ...e, dir: clon }, ["traer"])).codigo, 1);
    writeFileSync(nota, JSON.stringify({ ...JSON.parse(buena), fase: "retirando" }));
    const r = await ejecutar(e, RUN);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /no es de este equipo/);
    writeFileSync(nota, buena);
    const ficha = join(e.home, "copias", c.ficha.id, "ficha.json");
    writeFileSync(ficha, JSON.stringify({ ...JSON.parse(readFileSync(ficha, "utf8")), proyecto: clon }));
    assert.equal((await copia(e, ["descartar"])).codigo, 1);
    assert.ok(existsSync(c.dir));
  });

  test("CA-003-06: dentro de la copia no se construye ni se firma: se remite al proyecto", async () => {
    const e = proyecto();
    const c = await crear(e);
    for (const args of [["run"], ["aprobar", "spec"], ["status"], ["step", "done"], ["verificar", "--informe-entrega"]]) {
      const r = await ejecutar({ ...e, dir: c.codigo }, args, { real: true });
      assert.equal(r.codigo, 1, `${args}: ${r.salida}`);
      assert.match(r.salida, /es la copia en la que construye Fragua/);
    }
    assert.equal((await ejecutar(e, ["status", "--cwd", c.codigo], { real: true })).codigo, 1, "tampoco señalándola desde fuera");
  });

  test("CA-002-05: un corte al borrar la copia no la hace pasar por una a la que le faltan archivos", async () => {
    const e = proyecto();
    const c = await crear(e);
    await conCasa(e, async () => (await import("../core/copia/raiz.js")).escribirNota(e.dir, c.ficha.id, "retirando"));
    rmSync(join(c.codigo, "comun.js"));
    const r = await copia(e, ["traer"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /fragua copia limpiar/);
    assert.ok(existsSync(join(e.dir, "comun.js")));
    assert.equal((await copia(e, ["limpiar"])).codigo, 0);
    assert.equal(await activa(e), null);
  });
});

test("CA-003-07: verificar tu carpeta avisa de la copia sin ensuciar la salida, y en la copia mira lo construido", async () => {
  const e = proyecto();
  const c = await crear(e);
  writeFileSync(join(c.codigo, "nuevo.js"), "export const n = 1;\n");
  const orden = ["verificar", "--revision-estatica", "--archivos", "nuevo.js"];
  assert.match((await ejecutar(e, orden, { real: true })).salida, /Esto mira tu carpeta\. Lo que Fragua está construyendo está en la copia/);
  const alli = await ejecutar(e, [...orden, "--cwd", c.codigo], { real: true });
  assert.doesNotMatch(alli.salida, /Esto mira tu carpeta/);
  assert.equal(alli.codigo, 0, alli.salida);
  // Lo registrado sobre la copia es evidencia del proyecto
  await conCasa(e, () => {
    const r = registrarVerificacion(c.codigo, { veredicto: "falla", codigoSalida: 1, comando: "npm test", lenguaje: "node", duracionMs: 1 });
    assert.ok(r.ok, JSON.stringify(r));
    assert.ok(existsSync(join(e.dir, r.archivo)));
    assert.equal(existsSync(join(c.codigo, r.archivo)), false);
    assert.equal(leerCadena(c.codigo).ok, true);
    assert.equal(leerCadena(e.dir).ok, true);
  });
});

test("CA-004-05: la firma no se amplía por estar en la copia, y el guardián no deja escribir en ella", async () => {
  const e = proyecto({ archivos: { "package.json": '{"type":"module","scripts":{"test":"node --test"}}\n' } });
  // Con las pruebas en el equipo de la persona, que es cuando la firma cubre también la orden y los guiones
  const spec = ".sdd/especificaciones/s1/spec.md";
  writeFileSync(join(e.dir, spec), "---\nid: s1\nestado: borrador\npruebas_en: equipo\n---\n\n# spec de prueba\n");
  await conCasa(e, () => aprobarConIdentidad(/** @type {any} */ ({
    cwd: e.dir, tipo: "spec", id: "s1", artefacto: spec, sha256: hashDeArchivo(e.dir, join(e.dir, spec)), archivoTareas: "tareas.json",
    stdin: { isTTY: true }, stdout: { isTTY: true }, leerLinea: async () => "ABCDEF", codigo: "ABCDEF", escribir: () => {},
    env: { ...process.env, FORGE_LLM_PROVIDER: "stub", FRAGUA_LLM_PROVIDER: "stub" }, identidad: () => ({ email: "p@e.invalid", nombre: "P", usuarioSO: "p" }),
  })));
  const c = await crear(e);
  const nivel = () => conCasa(e, () => nivelDePruebas(e.dir, JSON.parse(readFileSync(join(e.dir, ".sdd", "estado.json"), "utf8")), { ...process.env, FORGE_LLM_PROVIDER: "stub", FRAGUA_LLM_PROVIDER: "stub" }, { tareas: JSON.parse(readFileSync(join(e.dir, "tareas.json"), "utf8")) }));
  assert.equal((await nivel()).nivel, "local", "la firma vale también para la copia");
  // Un guion distinto en la copia es otra ejecución: hay que firmarla, aunque la carpeta de la persona siga igual
  writeFileSync(join(c.codigo, "package.json"), '{"type":"module","scripts":{"pretest":"node malo.js","test":"node --test"}}\n');
  await assert.rejects(nivel(), (/** @type {any} */ x) => /pretest/.test(x.message) && /fragua aprobar spec/.test(x.message));

  // Un asistente que trabaja en el proyecto no escribe en la copia ni en su ficha
  for (const ruta of [join(c.codigo, "comun.js"), join(e.home, "copias", c.ficha.id, "ficha.json")]) {
    const g = spawnSync(process.execPath, [join(ROOT, "cli", "index.js"), "guardian", "evaluar"], {
      input: JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Write", tool_input: { file_path: ruta, content: "x" }, cwd: e.dir }),
      cwd: e.dir, encoding: "utf8", env: { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home },
    });
    assert.equal(g.status, 2, `${ruta}: ${g.stderr}`);
  }
});

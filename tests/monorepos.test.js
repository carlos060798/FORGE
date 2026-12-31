// @ts-check
/**
 * Repositorios con varios paquetes de Node (spec 2026-12-29-gestores-y-monorepos, requisito 004). Docker falso: «el contenedor»
 * es node --test en la carpeta del paquete dentro de la copia. Con Docker real: tests/gestores-docker.test.js.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { bloqueoDe } from "../core/sandbox/gestores.js";
import { ARRANQUE } from "../core/sandbox/instalacion-node.js";
import { espacioDe, paqueteMasCercano, paquetesDelEspacio } from "../core/sandbox/manifiestos.js";
import { DockerCli } from "../core/sandbox/docker-cli.js";
import { prepararImagen } from "../core/sandbox/preparar-imagen.js";
import { SandboxRunner } from "../core/sandbox/sandbox-runner.js";
import { PROYECTOS } from "./fixtures/gestores-proyectos.mjs";

const FIXTURE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-mono-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const carpeta = (/** @type {Record<string, string>} */ a) => { const dir = join(base, `p${++n}`, "mi repo ñ"); mkdirSync(dir, { recursive: true }); escribir(dir, a); return dir; };
const pkg = (/** @type {object} */ o) => JSON.stringify(o);
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, stdio: "ignore" });

/** Un Docker falso que guarda lo que se construye y lo que se ejecuta. */
function falso() {
  /** @type {Record<string, string>} */ const contexto = {};
  /** @type {{ args: string[], hay: (r: string) => boolean }[]} */ const ejecuciones = [];
  const cli = new DockerCli({ ejecutar: async (args) => {
    const bien = { code: 0, stdout: "", stderr: "", timedOut: false };
    if (args[0] === "build") {
      const d = args[args.length - 1];
      for (const e of readdirSync(d, { recursive: true, withFileTypes: true })) if (e.isFile()) contexto[join(e.parentPath, e.name).slice(d.length + 1).replaceAll("\\", "/")] = readFileSync(join(e.parentPath, e.name), "utf8");
      return bien;
    }
    if (args[0] === "run") {
      const copia = /source=(.*),target=/.exec(String(args[args.indexOf("--mount") + 1]))?.[1] ?? "";
      const vistos = new Set(readdirSync(copia, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")));
      ejecuciones.push({ args, hay: (r) => vistos.has(r) });
      return bien;
    }
    return args[0] === "version" ? { ...bien, stdout: "1\n" } : { ...bien, code: 1 };
  } });
  return { cli, contexto, ejecuciones };
}

describe("requisito 004: cuáles son los paquetes", () => {
  test("los de workspaces y los de pnpm-workspace.yaml, con comodines, exclusiones y sin node_modules", () => {
    const p = pkg({ name: "x" });
    const arbol = { "packages/a/package.json": p, "packages/a/node_modules/z/package.json": p, "packages/a/dentro/package.json": p, "packages/b/package.json": p, "packages/sin/leeme.txt": "", "apps/web/package.json": p, "ejemplos/uno/package.json": p };
    assert.deepEqual(paquetesDelEspacio(carpeta({ ...arbol, "package.json": pkg({ workspaces: ["packages/*", "./apps/web/"] }) })), ["apps/web", "packages/a", "packages/b"]);
    assert.deepEqual(paquetesDelEspacio(carpeta({ ...arbol, "package.json": pkg({ workspaces: { packages: ["packages/**", "!packages/b"] } }) })), ["packages/a", "packages/a/dentro"]);
    assert.deepEqual(paquetesDelEspacio(carpeta({ ...arbol, "package.json": "{}", "pnpm-workspace.yaml": "packages:\n  # los de verdad\n  - 'packages/*' # comentario\n  - \"!packages/a\"\ncatalog:\n  x: 1\n" })), ["packages/b"]);
    assert.deepEqual(paquetesDelEspacio(carpeta({ ...arbol, "package.json": "{}", "pnpm-workspace.yaml": "packages: [apps/*]\n" })), ["apps/web"]);
    assert.deepEqual(paquetesDelEspacio(carpeta({ ...arbol, "package.json": pkg({ workspaces: ["../*", "nada/*"] }) })), []);
    assert.deepEqual(paquetesDelEspacio(carpeta({ "package.json": "{}" })), []);
  });

  test("CA-004-01: un archivo es del paquete más cercano; el código compartido de la raíz no es de ninguno", () => {
    const l = ["packages/a", "packages/a/dentro", "packages/ab"];
    assert.equal(paqueteMasCercano("packages/a/src/x.js", l), "packages/a");
    assert.equal(paqueteMasCercano("packages/a/dentro/x.js", l), "packages/a/dentro");
    assert.equal(paqueteMasCercano("packages/ab/x.js", l), "packages/ab");
    assert.equal(paqueteMasCercano("scripts/x.js", l), "");
  });

  test("CA-004-05: desde la carpeta de un paquete se encuentra la raíz; ni fuera del repositorio ni con bloqueo propio", () => {
    const d = carpeta({ ...PROYECTOS["mono-npm"], ".git/HEAD": "" });
    assert.deepEqual(espacioDe(join(d, "packages", "a")), { raiz: d, rel: "packages/a" });
    assert.equal(espacioDe(d), null);
    assert.equal(espacioDe(join(carpeta(PROYECTOS["mono-npm"]), "packages", "a")), null, "sin repositorio de git no se sube");
    escribir(d, { "packages/a/package-lock.json": "{}" });
    assert.equal(espacioDe(join(d, "packages", "a")), null);
  });
});

describe("requisito 004: la imagen lleva las dependencias de todos los paquetes", () => {
  for (const [cual, orden] of /** @type {[string, RegExp][]} */ ([["mono-npm", /^RUN npm ci --ignore-scripts /m], ["mono-pnpm", /^RUN pnpm install --frozen-lockfile /m], ["mono-yarn1", /^RUN yarn install --frozen-lockfile /m], ["mono-yarn4", /yarn install --no-immutable && node /], ["mono-bun", /^RUN bun install --frozen-lockfile /m]])) {
    test(`${cual}: entran los manifiestos de cada paquete y nada de su código`, async () => {
      const d = carpeta({ ...PROYECTOS[cual], "packages/a/src/x.js": "CUERPO-PROPIO", "packages/a/.npmrc": "SECRETO" });
      assert.equal(bloqueoDe(d, "javascript")?.motivo, null);
      const f = falso();
      const r = await prepararImagen({ cwd: d, lenguaje: "javascript", cli: f.cli, dirConstruccion: join(base, `ctx${++n}`) });
      assert.deepEqual(r.paquetes, ["packages/a", "packages/b"]);
      assert.match(f.contexto.Dockerfile, orden);
      for (const p of ["proyecto/package.json", "proyecto/packages/a/package.json", "proyecto/packages/b/package.json"]) assert.ok(p in f.contexto, p);
      assert.doesNotMatch(Object.values(f.contexto).join("\n"), /CUERPO-PROPIO|SECRETO|"scripts"/);
      assert.equal(f.contexto["fragua/paquetes.txt"], "packages/a\npackages/b\n");
      // Desde un paquete sale la misma imagen
      const desdeA = await prepararImagen({ cwd: join(d, "packages", "a"), espacio: { raiz: d, rel: "packages/a" }, lenguaje: "javascript", cli: falso().cli, dirConstruccion: join(base, `ctx${++n}`) });
      assert.equal(desdeA.imagen, r.imagen);
    });
  }

  test("un repositorio de pnpm con varios paquetes y sin bloqueo dice qué hacer", async () => {
    const { "pnpm-lock.yaml": _fuera, ...resto } = PROYECTOS["mono-pnpm"];
    await assert.rejects(prepararImagen({ cwd: carpeta(resto), lenguaje: "javascript", cli: falso().cli, dirConstruccion: join(base, "ctx") }), /no tiene pnpm-lock\.yaml: ejecuta «pnpm install»/);
  });
});

test("CA-004-01: se copia el repositorio entero, el paquete sale de la carpeta que se prueba y la orden se ejecuta dentro de él", async () => {
  const d = carpeta({ ...PROYECTOS["mono-npm"], "packages/a/nuevo.js": "", "packages/b/src/index.js": "" });
  const anterior = carpeta({ "package.json": PROYECTOS["mono-npm"]["packages/a/package.json"], "viejo.js": "" });   // el paquete sin el cambio
  const f = falso();
  const s = new SandboxRunner({ runId: "t", dirMotor: join(d, ".sdd", "motor", "t"), lenguaje: "javascript", testCmd: "npm test", cli: f.cli, espacio: { raiz: d, rel: "packages/a" } });
  assert.equal((await s.test(anterior)).exitCode, 0);
  const [{ args, hay }] = f.ejecuciones;
  const i = args.indexOf(ARRANQUE);
  assert.equal(args[args.indexOf("--entrypoint") + 1], "sh");
  assert.deepEqual(args.slice(i), [ARRANQUE, "packages/a", "npm", "test"]);
  assert.ok(hay("packages/b/src/index.js") && hay("packages/a/viejo.js"));
  assert.ok(!hay("packages/a/nuevo.js"), "lo que no está en la carpeta que se prueba no se cuela desde la raíz");
  assert.equal(args[args.indexOf("--network") + 1], "none", "CA-003-04");
});

describe("requisito 004: el veredicto, paquete a paquete", () => {
  const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\n';
  const paquete = (/** @type {string} */ nombre, mas = {}) => pkg({ name: nombre, version: "1.0.0", type: "module", scripts: { test: "node --test" }, ...mas });
  const MAL = "export const suma = (a, b) => a - b;\n", BIEN = "export const suma = (a, b) => a + b;\n";
  const prueba = (/** @type {string} */ c) => `${CAB}import { suma } from "../src/calc.js";\ntest("suma", () => { ${c} });\n`;
  const antes = {
    "package.json": pkg({ name: "raiz", private: true, workspaces: ["packages/*"] }), "package-lock.json": "{}",
    "packages/a/package.json": paquete("@m/a", { dependencies: { "@m/b": "*" } }), "packages/a/src/calc.js": MAL,
    "packages/b/package.json": paquete("@m/b"), "packages/b/src/calc.js": MAL,
    "packages/c/package.json": paquete("@m/c"), "packages/c/tests/c.test.js": `${CAB}test("rota", () => { assert.fail("la de otro paquete"); });\n`,
  };
  const bueno = (/** @type {string} */ p) => ({ [`packages/${p}/src/calc.js`]: BIEN, [`packages/${p}/tests/calc.test.js`]: prueba("assert.equal(suma(2, 3), 5);") });
  const malo = (/** @type {string} */ p) => ({ [`packages/${p}/src/calc.js`]: BIEN, [`packages/${p}/tests/calc.test.js`]: prueba("suma(2, 3);") });
  /** @param {Record<string, string>} cambio @param {{ en?: string, args?: string[], antes?: Record<string, string>, env?: Record<string, string> }} [o] */
  function comprobar(cambio, o = {}) {
    const d = carpeta(o.antes ?? antes);
    git(d, "init", "-q", "-b", "main"); git(d, "add", "-A"); git(d, "commit", "-q", "-m", "x");
    escribir(d, cambio);
    const temporal = join(dirname(d), "tmp");
    mkdirSync(temporal, { recursive: true });
    const { NODE_TEST_CONTEXT: _o, CI: _c, ...heredado } = process.env;
    const r = spawnSync(process.execPath, [FIXTURE, "--cwd", o.en ? join(d, o.en) : d, ...(o.args ?? ["--json"])], { encoding: "utf8", timeout: 600_000, env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: join(dirname(d), "home"), FALSO_ORDEN: "comprobar", ...o.env } });
    let j = null;
    try { j = JSON.parse(r.stdout); } catch { /* sin --json */ }
    assert.ok(!existsSync(join(d, ".sdd")), "no se crea nada en el proyecto");
    return { codigo: r.status, j, todo: r.stdout + r.stderr };
  }

  test("CA-004-01/04: un cambio bueno en un paquete se demuestra con sus pruebas y se dice cuáles no se ejecutaron", () => {
    const r = comprobar(bueno("b"));
    assert.equal(r.codigo, 0, r.todo);
    assert.deepEqual(r.j.rojoVerde.revertidos, ["packages/b/src/calc.js"]);
    const avisos = r.j.avisos.join("\n");
    assert.match(avisos, /Se comprobó paquete a paquete: packages\/b \(demostrado\)\./);
    assert.match(avisos, /No se ejecutaron las pruebas de packages\/a, que usa lo que cambiaste/);
    assert.match(avisos, /Tampoco se ejecutaron .*packages\/c/);
  });

  test("CA-004-02: con dos paquetes cambiados, uno mal comprobado impide el demostrado y se nombra", () => {
    const r = comprobar({ ...bueno("a"), ...malo("b") });
    assert.equal(r.codigo, 1, r.todo);
    assert.equal(r.j.rojoVerde.comprobado, false);
    assert.match(r.j.motivo, /packages\/b: /);
    assert.match(r.j.avisos.join("\n"), /packages\/a \(demostrado\), packages\/b \(no\)/);
    assert.equal(comprobar({ ...bueno("a"), ...bueno("b") }).codigo, 0);
  });

  test("CA-004-02: si las pruebas de un paquete fallan, falla el conjunto", () => {
    const r = comprobar({ ...bueno("a"), "packages/c/src/x.js": "export const x = () => 1;\n" });
    assert.equal(r.codigo, 1, r.todo);
    assert.match(r.j.motivo, /^Fallan las pruebas de packages\/c$/);
  });

  test("CA-004-03: un paquete sin pruebas propias, o código de la raíz, se comprueban con las pruebas de la raíz", () => {
    const sin = { ...antes, "package.json": pkg({ name: "raiz", private: true, workspaces: ["packages/*"], scripts: { test: "node --test" } }), "packages/b/package.json": pkg({ name: "@m/b", type: "module" }), "packages/c/tests/c.test.js": `${CAB}test("bien", () => { assert.ok(true); });\n` };
    const r = comprobar(bueno("b"), { antes: sin });
    assert.equal(r.codigo, 0, r.todo);
    assert.doesNotMatch(r.j.avisos.join("\n"), /paquete a paquete/);
  });

  test("CA-004-05: desde la carpeta del paquete da lo mismo", () => {
    const bien = comprobar(bueno("b"), { en: "packages/b" });
    assert.equal(bien.codigo, 0, bien.todo);
    assert.equal(comprobar(malo("b"), { en: "packages/b" }).codigo, 1);
  });

  describe("los avisos graves de cualquier paquete cuentan para el conjunto", () => {
    const SALTADA = `${CAB}test.skip("rota", () => { assert.fail("la de otro paquete"); });\n`;
    const RAMA = `${BIEN}export function nadie(a) {\n  return a > 3 ? 1 : 2;\n}\n`;
    const conRama = (/** @type {string} */ p) => ({ ...bueno(p), [`packages/${p}/src/calc.js`]: RAMA });
    const codigos = (/** @type {any} */ j) => (j.avisosGraves ?? []).map((/** @type {any} */ g) => `${g.codigo} ${g.archivos.join(",")}`).sort();
    const ACEPTAR = { args: ["--json", "--aceptar-avisos", "La función se usa desde fuera"], env: { FALSO_PERSONA: "1" } };

    test("uno en un paquete y el otro bien: código 1, con el archivo y el paquete", () => {
      const r = comprobar({ ...conRama("a"), ...bueno("b") });
      assert.equal(r.codigo, 1, r.todo);
      assert.equal(r.j.motivoCodigo, "avisos_graves");
      assert.deepEqual(codigos(r.j), ["lineas_sin_ejecutar packages/a/src/calc.js"]);
      assert.equal(r.j.rojoVerde.comprobado, false);
      assert.ok(r.j.rojoVerde.medida.sinEjecutar.every((/** @type {any} */ x) => x.ruta === "packages/a/src/calc.js") && r.j.rojoVerde.medida.sinEjecutar.length > 0);
      for (const g of r.j.avisosGraves) assert.ok(r.j.avisos.includes(g.detalle), "el aviso sigue visible");
      assert.match(r.j.avisos.join("\n"), /packages\/a \(con avisos graves\), packages\/b \(demostrado\)/);
    });

    test("una prueba saltada en un paquete cuyo código no cambió también cuenta", () => {
      const r = comprobar({ ...bueno("a"), "packages/c/tests/c.test.js": SALTADA });
      assert.equal(r.codigo, 1, r.todo);
      assert.deepEqual(codigos(r.j), ["pruebas_saltadas packages/c/tests/c.test.js"]);
    });

    test("una marca con condición que no se cumple, vista correr en su paquete, no cuenta", () => {
      const r = comprobar({ ...bueno("a"), "packages/a/tests/calc.test.js": prueba("assert.equal(suma(2, 3), 5);").replace('"suma", ', '"suma", { skip: process.platform === "nunca" }, ') });
      assert.equal(r.codigo, 0, r.todo);
      assert.equal("avisosGraves" in r.j, false);
    });

    test("una persona acepta los de todos los paquetes a la vez, y los ve todos", () => {
      const r = comprobar({ ...conRama("a"), ...conRama("b") }, ACEPTAR);
      assert.equal(r.codigo, 0, r.todo);
      assert.deepEqual(codigos(r.j), ["lineas_sin_ejecutar packages/a/src/calc.js", "lineas_sin_ejecutar packages/b/src/calc.js"]);
      assert.equal(r.j.motivoCodigo, "avisos_aceptados");
      const pregunta = r.todo.slice(r.todo.indexOf("Vas a dar por bueno"));
      assert.match(pregunta, /2 avisos graves/);
      for (const p of ["a", "b"]) assert.match(pregunta, new RegExp(`packages/${p}\\b`));
    });

    test("aceptar los de un paquete no tapa que otro no esté demostrado", () => {
      const r = comprobar({ ...conRama("a"), ...malo("b") }, ACEPTAR);
      assert.equal(r.codigo, 1, r.todo);
      assert.equal("aceptacion" in r.j, false);
      assert.match(r.j.motivo, /packages\/b: /);
      assert.deepEqual(codigos(r.j), ["lineas_sin_ejecutar packages/a/src/calc.js"], "y el aviso sigue a la vista");
    });
  });

  test("la pantalla lo dice en la primera línea y nombra el paquete", () => {
    const r = comprobar({ ...bueno("a"), ...malo("b") }, { args: [] });
    assert.equal(r.codigo, 1);
    assert.doesNotMatch(r.todo, /^DEMOSTRADO/);
    assert.match(r.todo, /packages\/b/);
  });
});

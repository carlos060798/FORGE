// @ts-check
/**
 * I4 — Un contenedor por medición (spec 2026-12-29-un-contenedor-por-medicion). Sin Docker: un `docker` de mentira.
 * Las pruebas con contenedores de verdad están en medicion-un-contenedor-real.test.js.
 */

import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, utimesSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { medirMutacion } from "../core/ciclo/mutacion.js";
import { protegerCli } from "../core/mcp/herramientas-verificar.js";
import { ContenedorDeMedicion } from "../core/sandbox/contenedor-medicion.js";
import { CopiaViva, TOCADAS_MAX } from "../core/sandbox/copia-viva.js";
import { DockerCli } from "../core/sandbox/docker-cli.js";
import { argvExec, argvRun, usuarioContenedor, usuarioVigilante } from "../core/sandbox/politica.js";
import { espacioDe } from "../core/sandbox/manifiestos.js";
import { SandboxRunner } from "../core/sandbox/sandbox-runner.js";

function proyecto(extra = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-med-"));
  const archivos = {
    "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }),
    "src/a.js": "export function mayor(a, b) {\n  if (a > 9 && b > 9) return 1;\n  return a > b;\n}\n",
    ...extra,
  };
  for (const [r, t] of Object.entries(archivos)) { mkdirSync(join(cwd, r, ".."), { recursive: true }); writeFileSync(join(cwd, r), t); }
  return cwd;
}

const sha = (/** @type {string|Buffer} */ x) => createHash("sha256").update(x).digest("hex");
/** Lo que calcula el envoltorio dentro del contenedor, escrito aparte. @param {string} copia @param {string} lista */
const huellaDesdeDentro = (copia, lista) => sha(lista.split("\n").map((p) => {
  if (p === "") return "N \n";   // el intérprete lee una línea vacía
  const abs = join(copia, p);
  if (!existsSync(abs)) return `N ${p}\n`;
  return statSync(abs).isDirectory() ? `D ${p}\n${readdirSync(abs).sort().map((n) => `${n}\n`).join("")}` : `${sha(readFileSync(abs))}  -\n`;
}).join(""));

/**
 * Un Docker de mentira. `alEjecutar(texto de la copia montada, n)` da el resultado de las pruebas en los dos caminos;
 * `estados` es lo que contesta el vigilante tras cada ejecución («limpio» si no se dice otra cosa).
 * @param {{ alEjecutar?: (fuente: string, n: number) => any, estados?: (string|null)[], arranque?: string|null }} [o]
 */
function dockerFalso(o = {}) {
  const v = { /** @type {string[][]} */ ordenes: [], /** @type {string[][]} */ abiertos: [], cerrados: 0, dentro: 0, sueltos: 0, copias: /** @type {string[]} */ ([]) };
  const estados = [...(o.estados ?? [])];
  const copiaDe = (/** @type {string[]} */ args) => String(args.find((a) => a.startsWith("type=bind"))).replace(/^type=bind,source=(.*),target=.*$/, "$1");
  const correr = (/** @type {string} */ copia) => (o.alEjecutar ?? (() => ({ code: 0 })))(readFileSync(join(copia, "src/a.js"), "utf8"), v.dentro + v.sueltos);
  const salida = (/** @type {any} */ r) => ({ code: 0, stdout: "", stderr: "", timedOut: false, ...r });
  const cli = new DockerCli({
    ejecutar: async (args) => {
      v.ordenes.push(args);
      if (args[0] === "version") return salida({ stdout: "29\n" });
      if (args[0] === "exec") {
        v.dentro++;
        const i = args.indexOf("fragua-medir");
        const copia = v.copias[v.copias.length - 1];
        assert.equal(args[i + 1], huellaDesdeDentro(copia, args[i + 2]), "la huella que se exige es la de la copia montada");
        const r = salida(correr(copia));
        return r.sinMarca || r.timedOut ? r : { ...r, stderr: `${r.stderr}\n${args[i + 3]} ${r.code}\n` };
      }
      if (args[0] === "run") { v.sueltos++; return salida(correr(copiaDe(args))); }
      return salida({});
    },
    abrir: (args) => {
      v.abiertos.push(args);
      v.copias.push(copiaDe(args));
      let primera = true;
      return {
        preguntar: async () => { if (primera) { primera = false; return o.arranque === undefined ? "limpio" : o.arranque; } return estados.length ? /** @type {any} */ (estados.shift()) : "limpio"; },
        terminar: async () => { v.cerrados++; return true; },
      };
    },
  });
  return { cli, v };
}

const ejecutor = (/** @type {string} */ cwd, /** @type {any} */ cli, extra = {}) => new SandboxRunner({
  runId: "m", dirMotor: join(cwd, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd: "npm test", cli, ...extra,
});
const FALLO = { code: 1, stdout: "TAP version 13\n# Subtest: x\nnot ok 1 - x\n  ---\n  failureType: 'testCodeFailure'\n  code: 'ERR_ASSERTION'\n  ...\n1..1\n# fail 1\n" };
/** Solo vigila la última línea: los errores en la otra sobreviven. */
const FUERTE = (/** @type {string} */ fuente) => (fuente.includes("return a > b;") ? { code: 0 } : FALLO);
const medir = (/** @type {string} */ cwd, /** @type {any} */ runner, extra = {}) => medirMutacion({ cwd, archivos: ["src/a.js"], runner, max: 4, cobertura: null, ...extra });
const restos = (/** @type {string} */ cwd) => { const s = join(cwd, ".sdd", "motor", "r", "staging"); return existsSync(s) ? readdirSync(s) : []; };

describe("un contenedor por medición", () => {
  test("la línea base y todos los errores entran en el mismo contenedor, y Docker se consulta una vez", async () => {
    const cwd = proyecto();
    const { cli, v } = dockerFalso({ alEjecutar: FUERTE });
    const r = await medir(cwd, ejecutor(cwd, cli));
    assert.equal(r?.lineaBase, "ok");
    assert.ok(/** @type {any} */ (r).probadas >= 2);
    assert.equal(v.abiertos.length, 1);
    assert.equal(v.cerrados, 1);
    assert.equal(v.sueltos, 0);
    assert.equal(v.dentro, 1 + /** @type {any} */ (r).probadas + /** @type {any} */ (r).noConcluyentes);
    assert.equal(v.ordenes.filter((a) => a[0] === "version").length, 1);
    assert.deepEqual(restos(cwd), []);
  });

  test("con varios paquetes, un contenedor por ejecución: entra el repositorio entero y se ejecuta desde el paquete", async () => {
    const raiz = proyecto({
      "package.json": JSON.stringify({ name: "raiz", private: true, workspaces: ["packages/*"] }),
      "package-lock.json": JSON.stringify({ name: "raiz", lockfileVersion: 3, packages: { "": { name: "raiz", workspaces: ["packages/*"] } } }),
      "packages/uno/package.json": JSON.stringify({ name: "uno", version: "1.0.0", type: "module", scripts: { test: "node --test" } }),
      "packages/uno/src/a.js": "export const a = 1;\n",
    });
    mkdirSync(join(raiz, ".git"));
    const cwd = join(raiz, "packages", "uno");
    const espacio = espacioDe(cwd);
    assert.equal(espacio?.rel, "packages/uno");
    const { cli, v } = dockerFalso();
    const medicion = new ContenedorDeMedicion();
    const r = ejecutor(cwd, cli, { espacio, medicion });
    for (let i = 0; i < 2; i++) assert.equal((await r.test(cwd)).exitCode, 0);
    assert.equal(v.abiertos.length, 0);
    assert.equal(v.sueltos, 2);
    for (const orden of v.ordenes.filter((x) => x[0] === "run")) assert.ok(orden.includes("packages/uno"), orden.join(" "));
    assert.deepEqual(await medicion.cerrar(), []);
  });

  test("da el mismo resultado que con un contenedor por error", async () => {
    const correr = async (/** @type {boolean} */ reutilizarContenedor) => {
      const cwd = proyecto();
      const { cli, v } = dockerFalso({ alEjecutar: FUERTE });
      const vistos = /** @type {string[]} */ ([]);
      const r = await medir(cwd, ejecutor(cwd, cli, { reutilizarContenedor }), { max: 12, alProbar: (/** @type {any} */ e) => vistos.push(`${e.alteracion.linea}:${e.alteracion.despues}:${e.resultado}`) });
      return { r, vistos, v };
    };
    const viejo = await correr(false);
    const nuevo = await correr(true);
    assert.equal(viejo.v.abiertos.length, 0);
    assert.equal(nuevo.v.sueltos, 0);
    assert.ok(viejo.vistos.some((x) => x.endsWith("detectada")) && viejo.vistos.some((x) => x.endsWith("sobrevive")));
    assert.deepEqual(nuevo.vistos, viejo.vistos);
    assert.deepEqual(nuevo.r, viejo.r);
  });

  test("cada error parte del código original: lo que una ejecución cambió o añadió a la copia no llega a la siguiente", async () => {
    const cwd = proyecto();
    const { cli, v } = dockerFalso();
    const runner = ejecutor(cwd, cli);
    const medicion = /** @type {any} */ (runner.abrirMedicion());
    const conMedicion = ejecutor(cwd, cli, { medicion });
    await conMedicion.test(cwd);
    const copia = v.copias[0];
    writeFileSync(join(copia, "src/a.js"), "roto");
    mkdirSync(join(copia, "node_modules", "x"), { recursive: true });
    writeFileSync(join(copia, "node_modules", "x", "index.js"), "1");
    /** @type {string[]} */ let dentro = [];
    const { ejecutar } = cli;
    cli.ejecutar = async (args, op) => { if (args[0] === "exec") { dentro = readdirSync(copia).sort(); assert.equal(readFileSync(join(copia, "src/a.js"), "utf8"), readFileSync(join(cwd, "src/a.js"), "utf8")); } return ejecutar(args, op); };
    await conMedicion.test(cwd);
    assert.deepEqual(dentro, ["package.json", "src"]);
    assert.deepEqual(await medicion.cerrar(), []);
    assert.equal(existsSync(copia), false);
  });

  test("si el contenedor queda sucio se tira, el resultado vale y el siguiente error abre otro", async () => {
    const cwd = proyecto();
    // Línea base limpia, un error limpio, otro sucio…
    const { cli, v } = dockerFalso({ alEjecutar: FUERTE, estados: ["limpio", "limpio", "sucio procesos"] });
    const r = await medir(cwd, ejecutor(cwd, cli));
    assert.ok(/** @type {any} */ (r).probadas >= 3);
    assert.equal(v.abiertos.length, 2);
    assert.equal(v.cerrados, 2);
    assert.equal(v.sueltos, 0);
  });

  test("si nunca se puede reutilizar, tras dos intentos vuelve a un contenedor por ejecución", async () => {
    const cwd = proyecto();
    const { cli, v } = dockerFalso({ alEjecutar: FUERTE, estados: Array(20).fill("sucio puertos") });
    const r = await medir(cwd, ejecutor(cwd, cli));
    assert.equal(r?.lineaBase, "ok");
    assert.equal(v.abiertos.length, 2);
    assert.equal(v.cerrados, 2);
    assert.ok(v.sueltos >= 1);
  });

  test("tiempo o memoria agotados: mismo resultado que siempre y contenedor nuevo", async () => {
    for (const [malo, campo] of /** @type {const} */ ([[{ code: null, timedOut: true }, "timedOut"], [{ code: 137 }, "oomKilled"]])) {
      const cwd = proyecto();
      const { cli, v } = dockerFalso({ alEjecutar: (_f, n) => (n === 1 ? malo : { code: 0 }) });
      const medicion = new ContenedorDeMedicion();
      const runner = ejecutor(cwd, cli, { medicion });
      const primero = await runner.test(cwd);
      assert.equal(primero[campo], true);
      assert.equal(primero.infraError, false);
      assert.equal(v.cerrados, 1, "se tira en el momento");
      assert.equal((await runner.test(cwd)).ok, true);
      assert.equal(v.abiertos.length, 2);
      await medicion.cerrar();
      assert.equal(v.cerrados, 2);
    }
  });

  test("una ejecución que no llegó a su fin no da resultado: se repite en un contenedor propio", async () => {
    const cwd = proyecto();
    const { cli, v } = dockerFalso({ alEjecutar: (_f, n) => (n === 1 ? { code: 1, stderr: "container is not running", sinMarca: true } : { code: 0 }) });
    const medicion = new ContenedorDeMedicion();
    const r = await ejecutor(cwd, cli, { medicion }).test(cwd);
    assert.equal(r.ok, true);
    assert.equal(v.sueltos, 1);
    await medicion.cerrar();
  });

  test("si el contenedor compartido no arranca o no puede vigilarse, se mide como antes", async () => {
    for (const arranque of [null, "sucio memoria-compartida"]) {
      const cwd = proyecto();
      const { cli, v } = dockerFalso({ alEjecutar: FUERTE, arranque });
      const r = await medir(cwd, ejecutor(cwd, cli));
      assert.equal(r?.lineaBase, "ok");
      assert.equal(v.dentro, 0);
      assert.ok(v.sueltos >= 2);
      assert.equal(v.abiertos.length, v.cerrados);
    }
  });

  test("si la medición se rompe a mitad, el contenedor se cierra igual", async () => {
    const cwd = proyecto();
    const { cli, v } = dockerFalso({ alEjecutar: FUERTE });
    await assert.rejects(medir(cwd, ejecutor(cwd, cli), { alProbar: () => { throw new Error("corte"); } }), /corte/);
    assert.equal(v.abiertos.length, 1);
    assert.equal(v.cerrados, 1);
    assert.deepEqual(restos(cwd), []);
  });

  test("dos ejecuciones iguales seguidas, sin nada que rehacer, comparten contenedor", async () => {
    const cwd = proyecto();
    const { cli, v } = dockerFalso();
    const medicion = new ContenedorDeMedicion();
    const runner = ejecutor(cwd, cli, { medicion });
    for (let i = 0; i < 3; i++) assert.equal((await runner.test(cwd)).ok, true);
    assert.deepEqual(medicion.cuenta, { abiertos: 1, ejecuciones: 3, descartes: [] });
    assert.equal(v.sueltos, 0);
    await medicion.cerrar();
  });

  test("la marca del final no aparece en la salida de las pruebas", async () => {
    const cwd = proyecto();
    const { cli } = dockerFalso({ alEjecutar: () => ({ code: 1, stderr: "un error\n" }) });
    const medicion = new ContenedorDeMedicion();
    const r = await ejecutor(cwd, cli, { medicion }).test(cwd);
    assert.equal(r.stderr, "un error\n");
    await medicion.cerrar();
  });
});

describe("política del contenedor compartido", () => {
  const base = { imagen: "img", nombre: "n", copia: "/copia", comando: ["npm", "test"], proyectoId: "p1", env: { CI: "true" }, limites: { cpus: 2, memoria: "256m", pids: 99 } };

  test("solo se distingue del de siempre en la entrada abierta, el init y el usuario del vigilante", () => {
    const normal = argvRun(base);
    const vigilado = argvRun({ ...base, vigilado: true });
    const sinPropios = vigilado.filter((a) => a !== "-i" && a !== "--init").map((a) => (a === usuarioVigilante() ? usuarioContenedor() : a));
    assert.deepEqual(sinPropios, normal);
    assert.notEqual(usuarioVigilante(), usuarioContenedor());
  });

  test("el vigilante nunca comparte usuario con las pruebas ni es root", () => {
    for (const u of ["1000:1000", "65533:65533", "65532:100"]) {
      assert.notEqual(usuarioVigilante(u).split(":")[0], u.split(":")[0]);
      assert.notEqual(usuarioVigilante(u).split(":")[0], "0");
    }
  });

  test("la ejecución dentro no puede pedir privilegios ni otro usuario que no sea numérico", () => {
    const argv = argvExec({ nombre: "n", comando: ["sh", "-c", "x"] });
    assert.deepEqual(argv, ["exec", "--user", usuarioContenedor(), "-w", "/work", "n", "sh", "-c", "x"]);
    assert.throws(() => argvExec({ nombre: "n", comando: ["x"], usuario: "0:0" }), /usuario/);
    assert.throws(() => argvExec({ nombre: "--privileged", comando: ["x"] }), /nombre/);
    assert.throws(() => argvExec({ nombre: "n", comando: [] }), /comando/);
  });
});

describe("piezas", () => {
  const viva = (/** @type {string} */ cwd) => { const v = new CopiaViva(mkdtempSync(join(tmpdir(), "fragua-med-destino-"))); v.igualar(cwd); return v; };
  const contenido = (/** @type {string} */ d, rel = "") => /** @type {string[]} */ (readdirSync(join(d, rel), { withFileTypes: true }).flatMap((e) => {
    const h = rel ? `${rel}/${e.name}` : e.name;
    return e.isDirectory() ? [`${h}/`, ...contenido(d, h)] : [`${h}=${readFileSync(join(d, h), "utf8")}`];
  })).sort();

  test("la copia vuelve a ser el proyecto: cambios, borrados, añadidos, carpetas vacías y cambios de tipo", () => {
    const cwd = proyecto({ "b/ñ o.txt": "x", "b/c/d.txt": "y", "e.txt": "z" });
    const v = viva(cwd);
    const bueno = contenido(cwd);
    assert.deepEqual(contenido(v.destino), bueno);
    const en = (/** @type {string} */ r) => join(v.destino, r);
    writeFileSync(en("src/a.js"), "roto");
    rmSync(en("b"), { recursive: true });
    writeFileSync(en("b"), "ahora es un archivo");
    rmSync(en("e.txt"));
    mkdirSync(en("e.txt/dentro"), { recursive: true });
    mkdirSync(en("vacia"));
    writeFileSync(en(".oculto"), "1");
    v.igualar(cwd);
    assert.deepEqual(contenido(v.destino), bueno);
  });

  test("un cambio no se esconde poniendo el mismo tamaño y la fecha de antes", () => {
    const cwd = proyecto();
    const v = viva(cwd);
    const f = join(v.destino, "src/a.js");
    const antes = statSync(f);
    const bueno = readFileSync(f, "utf8");
    writeFileSync(f, bueno.replace("return 1", "return 2"));
    utimesSync(f, antes.atime, antes.mtime);
    assert.equal(statSync(f).size, antes.size);
    v.igualar(cwd);
    assert.equal(readFileSync(f, "utf8"), bueno);
    // Lo mismo sustituyendo el archivo por otro
    writeFileSync(join(v.destino, "otro"), bueno.replace("return 1", "return 3"));
    renameSync(join(v.destino, "otro"), f);
    utimesSync(f, antes.atime, antes.mtime);
    v.igualar(cwd);
    assert.equal(readFileSync(f, "utf8"), bueno);
  });

  test("solo se reescribe lo que hace falta, y se comprueba desde dentro todo lo que cambió alguna vez", () => {
    const cwd = proyecto({ "src/b.js": "1", "tests/t.js": "2" });
    const v = viva(cwd);
    const quieto = statSync(join(v.destino, "src/b.js"), { bigint: true });
    assert.deepEqual([...v.tocadas], [".", "package.json"], "recién abierto, el contenedor no ha visto nada");
    writeFileSync(join(cwd, "src/a.js"), "mutado");
    writeFileSync(join(v.destino, "cache.txt"), "");
    v.igualar(cwd);
    assert.equal(readFileSync(join(v.destino, "src/a.js"), "utf8"), "mutado");
    assert.deepEqual([...v.tocadas].sort(), [".", "cache.txt", "src/a.js"]);
    v.igualar(cwd);
    assert.ok(v.tocadas.has("cache.txt"), "no se olvida: el contenedor podría seguir viéndolo");
    const { lista, huella } = v.manifiesto();
    assert.equal(huella, huellaDesdeDentro(v.destino, lista));
    assert.equal(statSync(join(v.destino, "src/b.js"), { bigint: true }).ctimeNs, quieto.ctimeNs);
    assert.equal(statSync(join(v.destino, "src/b.js"), { bigint: true }).ino, quieto.ino);
  });

  test("si las pruebas cambian demasiados archivos, esa copia no se aprovecha", () => {
    const cwd = proyecto();
    const v = viva(cwd);
    for (let i = 0; i <= TOCADAS_MAX; i++) writeFileSync(join(v.destino, `f${i}`), "");
    v.igualar(cwd);
    assert.throws(() => v.manifiesto(), /demasiados archivos/);
  });

  test("el servidor MCP también sigue y corta el contenedor compartido", async () => {
    const { cli, v } = dockerFalso();
    const { cli: protegido, nombres, matar } = protegerCli(cli);
    const abrir = /** @type {NonNullable<DockerCli['abrir']>} */ (protegido.abrir);
    abrir(["run", "--name", "forge-sbx-x", "--mount", "type=bind,source=/c,target=/w"]);
    assert.ok(nombres.has("forge-sbx-x"));
    await matar();
    assert.ok(v.ordenes.some((a) => a[0] === "rm" && a.includes("forge-sbx-x")));
    assert.throws(() => abrir(["run", "--name", "otro"]), /cancelada/);
  });
});

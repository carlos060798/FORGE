// @ts-check
/**
 * Spec 2026-12-04-pruebas-sin-residuos: CA-001-01, CA-001-02, CA-001-03, CA-002-01, CA-002-02, CA-002-03
 * `scripts/pruebas.mjs` da a cada ejecución su carpeta temporal y la borra, sin salir de ella.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { borrarCarpetaDeEjecucion, crearCarpetaDeEjecucion, ejecutarConCarpetaPropia, entornoDeEjecucion } from "../scripts/pruebas.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-residuos-test-")));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));
let n = 0;
const carpeta = () => { const d = join(base, `c${++n}`); mkdirSync(d, { recursive: true }); return d; };

/** Un «repositorio» con archivos de prueba que dejan residuos. @param {Record<string, string>} archivos */
function repositorio(archivos) {
  const raiz = carpeta();
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
  return raiz;
}

const CABECERA = `import { test } from "node:test";
import { chmodSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
const dejar = () => { const d = mkdtempSync(join(tmpdir(), "residuo-")); mkdirSync(join(d, "a", "b"), { recursive: true }); writeFileSync(join(d, "a", "b", "c.txt"), "x"); chmodSync(join(d, "a", "b", "c.txt"), 0o444); return d; };
`;
const PASA = CABECERA + `test("deja residuos y pasa", () => { writeFileSync(process.env.ANOTAR, dejar()); });`;
const FALLA = CABECERA + `test("deja residuos y falla", () => { writeFileSync(process.env.ANOTAR, dejar()); throw new Error("a propósito"); });`;
const CUELGA = CABECERA + `test("deja residuos y no termina", async () => { writeFileSync(process.env.ANOTAR, JSON.stringify({ d: dejar(), pid: process.pid })); await new Promise(() => setInterval(() => {}, 1000)); });`;

/** @returns {NodeJS.ProcessEnv} */
const entornoLimpio = (/** @type {Record<string, string>} */ extra) => { const { NODE_TEST_CONTEXT: _n, ...e } = process.env; return { ...e, ...extra }; };

/** @param {() => boolean} listo */
async function esperarA(listo, ms = 60_000) {
  const fin = Date.now() + ms;
  while (!listo()) {
    if (Date.now() > fin) throw new Error("no llegó a tiempo");
    await new Promise((r) => setTimeout(r, 50));
  }
}

/** ¿Sigue corriendo? Un proceso ya terminado que nadie ha recogido (contenedor sin proceso inicial) no cuenta. */
const vivo = (/** @type {number} */ pid) => {
  try { process.kill(pid, 0); } catch { return false; }
  try { return !/^State:\s*Z/m.test(readFileSync(`/proc/${pid}/status`, "utf8")); } catch { return true; }
};

describe("carpeta temporal por ejecución (HU-001)", () => {
  test("CA-001-01: todo lo temporal apunta a la carpeta de la ejecución, con las tres formas de la variable", () => {
    const e = entornoDeEjecucion({ TEMP: "x", Tmp: "y", OTRA: "z" }, join(base, "q"));
    for (const k of ["TEMP", "TMP", "TMPDIR"]) assert.equal(e[k], join(base, "q"), k);
    assert.equal(e.Tmp, undefined, "otra grafía de la misma variable ganaría en Windows");
    assert.equal(e.OTRA, "z");
  });

  for (const [nombre, texto, codigo] of /** @type {const} */ ([["pasan", PASA, 0], ["fallan", FALLA, 1]])) {
    test(`CA-001-01 y CA-001-02: si las pruebas ${nombre}, no queda nada`, async () => {
      const raiz = repositorio({ "tests/a.test.js": texto });
      const temporal = carpeta();
      const anotar = join(raiz, "anotado.txt");
      const r = await ejecutarConCarpetaPropia({ raiz, argumentos: ["--test", "tests/a.test.js"], env: entornoLimpio({ ANOTAR: anotar }), baseTemporal: temporal, stdio: "ignore" });
      assert.equal(r.codigo, codigo);
      const creada = readFileSync(anotar, "utf8");
      assert.ok(creada.startsWith(r.carpeta), `lo temporal no cayó en la carpeta de la ejecución: ${creada}`);
      assert.deepEqual(readdirSync(temporal), []);
      assert.deepEqual(r.restos, []);
    });
  }

  test("CA-001-02: por la orden de siempre (el guion entero), con una prueba que falla, sale con 1 y no deja nada", async () => {
    // Una copia del guion y de lo que importa, en un repositorio de mentira con su propia zona temporal
    const copia = ["scripts/pruebas.mjs", "scripts/tope-por-archivo.mjs", "scripts/aislar-estado.mjs", "core/entorno.js", "guardian/shared/entorno.js"].map((r) => [r, readFileSync(join(RAIZ, r), "utf8")]);
    const raiz = repositorio({ ...Object.fromEntries(copia), "package.json": '{"type":"module"}', "tests/a.test.js": FALLA });
    const temporal = carpeta();
    const anotar = join(raiz, "anotado.txt");
    const p = spawn(process.execPath, [join(raiz, "scripts", "pruebas.mjs"), "todo"], { env: entornoLimpio({ ANOTAR: anotar, TEMP: temporal, TMP: temporal, TMPDIR: temporal }), stdio: "ignore" });
    assert.equal(await new Promise((r) => p.on("close", (c) => r(c))), 1);
    assert.ok(readFileSync(anotar, "utf8").startsWith(realpathSync(temporal)));
    assert.deepEqual(readdirSync(temporal), []);
  });

  test("CA-001-03: al interrumpir se detienen las pruebas y no queda nada", async () => {
    const raiz = repositorio({ "tests/a.test.js": CUELGA });
    const temporal = carpeta();
    const anotar = join(raiz, "anotado.json");
    const corte = new AbortController();
    const promesa = ejecutarConCarpetaPropia({ raiz, argumentos: ["--test", "tests/a.test.js"], env: entornoLimpio({ ANOTAR: anotar }), baseTemporal: temporal, stdio: "ignore", senal: corte.signal });
    await esperarA(() => existsSync(anotar) && readFileSync(anotar, "utf8").endsWith("}"));
    const { pid } = JSON.parse(readFileSync(anotar, "utf8"));
    corte.abort();
    const r = await promesa;
    assert.notEqual(r.codigo, 0);
    assert.deepEqual(readdirSync(temporal), []);
    await esperarA(() => !vivo(pid), 15_000);
  });

  test("CA-001-03: ante una señal de terminación del sistema, igual", { skip: process.platform === "win32" && "Windows no entrega SIGTERM a otro proceso; la interrupción se prueba arriba" }, async () => {
    const raiz = repositorio({ "tests/a.test.js": CUELGA });
    const temporal = carpeta();
    const anotar = join(raiz, "anotado.json");
    const guion = join(raiz, "lanzar.mjs");
    writeFileSync(guion, `import { ejecutarConCarpetaPropia } from ${JSON.stringify(pathToFileURL(join(RAIZ, "scripts", "pruebas.mjs")).href)};
const r = await ejecutarConCarpetaPropia({ raiz: ${JSON.stringify(raiz)}, argumentos: ["--test", "tests/a.test.js"], env: process.env, baseTemporal: ${JSON.stringify(temporal)}, stdio: "ignore", atenderSenales: true });
process.exit(r.codigo);`);
    const p = spawn(process.execPath, [guion], { env: entornoLimpio({ ANOTAR: anotar }), stdio: "ignore" });
    const fin = new Promise((r) => p.on("close", (c) => r(c)));
    await esperarA(() => existsSync(anotar) && readFileSync(anotar, "utf8").endsWith("}"));
    p.kill("SIGTERM");
    assert.equal(await fin, 143);
    assert.deepEqual(readdirSync(temporal), []);
  });
});

describe("el borrado no sale de su carpeta (HU-002)", () => {
  /** Una carpeta ajena con un testigo, de solo lectura incluido. */
  function ajena() {
    const d = carpeta();
    writeFileSync(join(d, "testigo.txt"), "intacto");
    return d;
  }
  /** Enlace a una carpeta: unión en Windows (no pide privilegios), enlace simbólico en el resto. */
  const enlazar = (/** @type {string} */ destino, /** @type {string} */ en) => symlinkSync(destino, en, process.platform === "win32" ? "junction" : "dir");

  test("CA-002-01: un enlace hacia fuera se quita sin tocar su destino", () => {
    const fuera = ajena();
    const temporal = carpeta();
    const mia = crearCarpetaDeEjecucion(temporal);
    mkdirSync(join(mia, "p"));
    enlazar(fuera, join(mia, "p", "salida"));
    try { symlinkSync(join(fuera, "testigo.txt"), join(mia, "archivo-enlazado"), "file"); } catch { /* sin privilegio para enlaces de archivo */ }
    const r = borrarCarpetaDeEjecucion(mia, temporal);
    assert.deepEqual(r.restos, []);
    assert.equal(existsSync(mia), false);
    assert.equal(readFileSync(join(fuera, "testigo.txt"), "utf8"), "intacto");
  });

  test("CA-002-01: si un enlace sustituyó a la propia carpeta, se quita solo el enlace", () => {
    const fuera = ajena();
    const temporal = carpeta();
    const mia = crearCarpetaDeEjecucion(temporal);
    rmSync(mia, { recursive: true });
    enlazar(fuera, mia);
    borrarCarpetaDeEjecucion(mia, temporal);
    assert.equal(existsSync(mia), false);
    assert.equal(readFileSync(join(fuera, "testigo.txt"), "utf8"), "intacto");
  });

  test("CA-002-01: no borra nada que no sea una carpeta de ejecución de esa zona temporal", () => {
    const temporal = carpeta();
    const otra = join(temporal, "documentos");
    mkdirSync(otra);
    const dentro = crearCarpetaDeEjecucion(temporal);
    mkdirSync(join(dentro, "ejec-falsa"));
    for (const ruta of [temporal, otra, join(dentro, "ejec-falsa"), join(temporal, "ejec-x", "..", "documentos"), base, ""]) {
      assert.throws(() => borrarCarpetaDeEjecucion(ruta, temporal), /no es una carpeta de ejecución/, ruta);
    }
    assert.ok(existsSync(otra) && existsSync(join(dentro, "ejec-falsa")));
  });

  test("CA-002-02: lo protegido contra escritura se borra igual", () => {
    const temporal = carpeta();
    const mia = crearCarpetaDeEjecucion(temporal);
    mkdirSync(join(mia, "solo", "lectura"), { recursive: true });
    writeFileSync(join(mia, "solo", "lectura", "f"), "x");
    chmodSync(join(mia, "solo", "lectura", "f"), 0o444);
    chmodSync(join(mia, "solo", "lectura"), 0o555);
    chmodSync(join(mia, "solo"), 0o555);
    assert.deepEqual(borrarCarpetaDeEjecucion(mia, temporal).restos, []);
    assert.equal(existsSync(mia), false);
  });

  test("CA-002-03: borrar lo que ya no está no es un error", () => {
    const temporal = carpeta();
    const mia = crearCarpetaDeEjecucion(temporal);
    rmSync(mia, { recursive: true });
    assert.deepEqual(borrarCarpetaDeEjecucion(mia, temporal).restos, []);
  });
});

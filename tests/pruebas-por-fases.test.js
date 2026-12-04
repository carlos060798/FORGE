// @ts-check
/**
 * Fiabilidad de la suite completa (informe del arquitecto, 2026-12-03, §3): `scripts/pruebas.mjs` ejecuta en dos fases lo que usa
 * Docker real (`FORGE_TEST_DOCKER=1`), calcula la concurrencia también por memoria, comprueba antes que Docker contesta, cuenta
 * los contenedores propios que quedan y pone un tope de tiempo a cada archivo.
 *
 * No lanza la suite ni usa Docker: repositorios de juguete en carpetas temporales y un Docker de mentira.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

import {
  admiteOpciones, comprobarDocker, concurrenciaDePruebas, contenedoresPropios, ejecutarSuite, leerResumenTap, repartirPorDocker,
  sumarResumenes, topePorArchivoMs, TOPE_POR_ARCHIVO_S,
} from "../scripts/pruebas.mjs";

const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-fases-test-")));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));
let n = 0;

/** @param {Record<string, string>} archivos */
function repositorio(archivos) {
  const raiz = join(base, `r${++n}`);
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
  return raiz;
}
const GIB = 1024 ** 3;
const entorno = (/** @type {Record<string, string>} */ extra = {}) => {
  const e = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(FORGE_|FRAGUA_|NODE_TEST_CONTEXT)/.test(k)));
  return { ...e, ...extra };
};

/** Un archivo de prueba que anota cuándo empieza y cuándo termina. */
const anota = (/** @type {string} */ nombre, /** @type {string} */ cuerpo = "") => `import { test } from "node:test";
import { appendFileSync } from "node:fs";
test("${nombre}", async () => { appendFileSync(process.env.ANOTAR, "+${nombre}\\n"); await new Promise((r) => setTimeout(r, 400)); appendFileSync(process.env.ANOTAR, "-${nombre}\\n"); ${cuerpo} });
`;
const CON_DOCKER = (/** @type {string} */ nombre, /** @type {string} */ cuerpo = "") => `// FORGE_TEST_DOCKER\n${anota(nombre, cuerpo)}`;

/**
 * Docker de mentira. `contesta` y `contenedores` son listas: cada consulta consume la siguiente y la última se repite.
 * @param {{ contesta?: boolean[], contenedores?: string[][] }} [o]
 */
function dockerFalso(o = {}) {
  const contesta = [...(o.contesta ?? [true])];
  const contenedores = [...(o.contenedores ?? [[]])];
  /** @type {string[][]} */
  const llamadas = [];
  const siguiente = (/** @type {any[]} */ l) => (l.length > 1 ? l.shift() : l[0]);
  let lista = /** @type {string[]} */ ([]);
  return {
    llamadas,
    ejecutar(/** @type {string[]} */ args) {
      llamadas.push(args);
      if (args[0] === "version") return siguiente(contesta) ? { codigo: 0, salida: "27.0.0\n", error: "" } : { codigo: null, salida: "", error: "tiempo agotado" };
      // Una consulta por etiqueta: la primera de cada recuento avanza la lista
      if (args.includes("label=fragua.sandbox=1")) { lista = siguiente(contenedores); return { codigo: 0, salida: lista.join("\n"), error: "" }; }
      return { codigo: 0, salida: "", error: "" };
    },
  };
}

/** @param {Record<string, string>} archivos @param {{ env?: Record<string, string>, docker?: ReturnType<typeof dockerFalso>, extra?: string[] }} [o] */
async function correr(archivos, o = {}) {
  const raiz = repositorio(archivos);
  const anotar = join(raiz, "anotado.txt");
  /** @type {string[]} */ const lineas = [];
  const docker = o.docker ?? dockerFalso();
  const codigo = await ejecutarSuite({
    raiz, archivos: Object.keys(archivos), extra: o.extra ?? [], env: entorno({ ANOTAR: anotar, ...o.env }), docker: docker.ejecutar,
    stdio: "ignore", nucleos: 4, memoriaLibre: 16 * GIB, anotar: (t) => lineas.push(t),
  });
  return { codigo, raiz, texto: lineas.join("\n"), docker, orden: existsSync(anotar) ? readFileSync(anotar, "utf8").trim().split("\n") : [] };
}

describe("concurrencia por núcleos y memoria libre", () => {
  test("manda lo más escaso, con un mínimo de uno", () => {
    assert.equal(concurrenciaDePruebas({ nucleos: 8, memoriaLibre: 64 * GIB, env: {} }).valor, 7);
    assert.equal(concurrenciaDePruebas({ nucleos: 8, memoriaLibre: 4.6 * GIB, env: {} }).valor, 3);
    assert.equal(concurrenciaDePruebas({ nucleos: 8, memoriaLibre: 0.3 * GIB, env: {} }).valor, 1);
    assert.equal(concurrenciaDePruebas({ nucleos: 1, memoriaLibre: 64 * GIB, env: {} }).valor, 1);
  });
  test("la variable la fija, con cualquiera de los dos prefijos, y un valor no válido es un error", () => {
    assert.equal(concurrenciaDePruebas({ nucleos: 8, memoriaLibre: GIB, env: { FRAGUA_PRUEBAS_CONCURRENCIA: "5" } }).valor, 5);
    assert.equal(concurrenciaDePruebas({ nucleos: 8, memoriaLibre: GIB, env: { FORGE_PRUEBAS_CONCURRENCIA: "2" } }).valor, 2);
    for (const mal of ["0", "-1", "dos", "1.5", ""]) assert.throws(() => concurrenciaDePruebas({ nucleos: 8, memoriaLibre: GIB, env: { FRAGUA_PRUEBAS_CONCURRENCIA: mal } }), /PRUEBAS_CONCURRENCIA/, mal);
    assert.throws(() => concurrenciaDePruebas({ nucleos: 8, memoriaLibre: GIB, env: { FRAGUA_PRUEBAS_CONCURRENCIA: "1", FORGE_PRUEBAS_CONCURRENCIA: "2" } }));
  });
});

describe("opciones según la versión del entorno de ejecución", () => {
  test("lo que no existe en una versión antigua no se pasa", () => {
    assert.deepEqual(admiteOpciones("20.0.0"), { concurrencia: false, tope: false });
    assert.deepEqual(admiteOpciones("20.6.0"), { concurrencia: false, tope: true });
    assert.deepEqual(admiteOpciones("20.10.0"), { concurrencia: true, tope: true });
    assert.deepEqual(admiteOpciones("22.4.1"), { concurrencia: true, tope: true });
  });
  test("el tope por archivo tiene valor por defecto, se cambia o se quita con la variable y un valor no válido es un error", () => {
    assert.equal(topePorArchivoMs({}), TOPE_POR_ARCHIVO_S * 1000);
    assert.ok(TOPE_POR_ARCHIVO_S >= 3600, "el archivo más lento observado bajo carga tardó 36 minutos: el tope no puede cortar pasadas sanas");
    assert.equal(topePorArchivoMs({ FRAGUA_PRUEBAS_TOPE_ARCHIVO_S: "10" }), 10_000);
    assert.equal(topePorArchivoMs({ FRAGUA_PRUEBAS_TOPE_ARCHIVO_S: "0" }), 0);
    assert.throws(() => topePorArchivoMs({ FRAGUA_PRUEBAS_TOPE_ARCHIVO_S: "mucho" }), /PRUEBAS_TOPE_ARCHIVO_S/);
  });
});

describe("reparto, Docker y resumen", () => {
  test("van a la fase de Docker los archivos que leen el interruptor, con el mismo criterio que la integración continua", () => {
    const raiz = repositorio({ "tests/a.test.js": "// nada", "tests/b.test.js": "process.env.FORGE_TEST_DOCKER" });
    assert.deepEqual(repartirPorDocker(raiz, ["tests/a.test.js", "tests/b.test.js"]), { sinDocker: ["tests/a.test.js"], conDocker: ["tests/b.test.js"] });
  });
  test("Docker contesta solo si la consulta termina bien y dice una versión", () => {
    assert.equal(comprobarDocker(() => ({ codigo: 0, salida: "27.0.0\n", error: "" })).ok, true);
    assert.equal(comprobarDocker(() => ({ codigo: 0, salida: "", error: "" })).ok, false);
    const mal = comprobarDocker(() => ({ codigo: 1, salida: "", error: "no se pudo conectar" }));
    assert.equal(mal.ok, false);
    assert.match(mal.detalle, /no se pudo conectar/);
  });
  test("el recuento mira solo las etiquetas propias, sin borrar nada, y si la consulta falla no inventa un cero", () => {
    /** @type {string[][]} */ const vistas = [];
    const r = contenedoresPropios((a) => { vistas.push(a); return { codigo: 0, salida: a.includes("label=forge.sandbox=1") ? "b\n" : "a\nb\n", error: "" }; }, ["fragua.sandbox=1", "forge.sandbox=1"]);
    assert.deepEqual(r, ["a", "b"]);
    assert.ok(vistas.every((a) => a[0] === "ps" && a.includes("--filter")), JSON.stringify(vistas));
    assert.equal(contenedoresPropios(() => ({ codigo: 1, salida: "", error: "x" }), ["fragua.sandbox=1"]), null);
  });
  test("el resumen se lee del final del informe y se suma", () => {
    const uno = leerResumenTap("# tests 99\n# Subtest: x\n# tests 3\n# suites 1\n# pass 2\n# fail 1\n# cancelled 0\n# skipped 0\n# todo 0\n");
    assert.deepEqual(uno, { tests: 3, suites: 1, pass: 2, fail: 1, cancelled: 0, skipped: 0, todo: 0 });
    assert.equal(leerResumenTap("sin resumen"), null);
    assert.equal(sumarResumenes([/** @type {any} */ (uno), /** @type {any} */ (uno)]).pass, 4);
  });
});

describe("la pasada en dos fases", () => {
  const archivos = () => ({
    "tests/d1.test.js": CON_DOCKER("d1"), "tests/d2.test.js": CON_DOCKER("d2"),
    "tests/n1.test.js": anota("n1"), "tests/n2.test.js": anota("n2"),
  });

  test("sin el interruptor de Docker es una sola pasada y no se consulta Docker", async () => {
    const r = await correr(archivos());
    assert.equal(r.codigo, 0, r.texto);
    assert.equal(r.docker.llamadas.length, 0);
    assert.equal(r.orden.length, 8);
    assert.match(r.texto, /concurrencia 3/);
  });

  test("con el interruptor: primero el resto, después los de Docker de uno en uno, y el resumen suma las dos", async () => {
    const r = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1" } });
    assert.equal(r.codigo, 0, r.texto);
    const primerDocker = r.orden.findIndex((l) => l.includes("d"));
    assert.deepEqual(r.orden.slice(0, primerDocker).map((l) => l.slice(1)).sort(), ["n1", "n1", "n2", "n2"], r.orden.join(" "));
    const dos = r.orden.slice(primerDocker);
    assert.deepEqual([dos[0][0], dos[1][0], dos[2][0], dos[3][0]], ["+", "-", "+", "-"], `los de Docker se solaparon: ${r.orden.join(" ")}`);
    assert.match(r.texto, /fase 1[^\n]*2 pruebas, 2 pasan, 0 fallan/);
    assert.match(r.texto, /fase 2[^\n]*2 pruebas, 2 pasan, 0 fallan/);
    assert.match(r.texto, /^ℹ tests 4$/m);
    assert.match(r.texto, /^ℹ pass 4$/m);
    assert.match(r.texto, /contenedores propios nuevos entre fases: 0/);
  });

  for (const [fase, fallan] of /** @type {const} */ ([["primera", "n"], ["segunda", "d"]])) {
    test(`si falla la ${fase} fase, la otra se ejecuta igual y la salida no es 0`, async () => {
      const todos = archivos();
      todos[`tests/${fallan}1.test.js`] = (fallan === "d" ? CON_DOCKER : anota)(`${fallan}1`, "throw new Error('a propósito');");
      const r = await correr(todos, { env: { FORGE_TEST_DOCKER: "1" } });
      assert.equal(r.codigo, 1, r.texto);
      assert.equal(r.orden.length, 8, r.orden.join(" "));
      assert.match(r.texto, /^ℹ pass 3$/m);
      assert.match(r.texto, /^ℹ fail 1$/m);
    });
  }

  test("si Docker no contesta al empezar, no se ejecuta nada y el mensaje dice qué hacer", async () => {
    const r = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1" }, docker: dockerFalso({ contesta: [false] }) });
    assert.equal(r.codigo, 4);
    assert.deepEqual(r.orden, []);
    assert.match(r.texto, /Docker no contesta[^\n]*tiempo agotado/);
    assert.match(r.texto, /FORGE_TEST_DOCKER/);
  });

  test("si Docker deja de contestar entre fases, la segunda no se ejecuta y la salida no es 0", async () => {
    const r = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1" }, docker: dockerFalso({ contesta: [true, false] }) });
    assert.equal(r.codigo, 4, r.texto);
    assert.ok(r.orden.every((l) => l.includes("n")), r.orden.join(" "));
    assert.match(r.texto, /fase 2[^\n]*no se ejecutó/);
  });

  test("un contenedor propio que queda colgado al final hace fallar la pasada; los que ya estaban no", async () => {
    const colgado = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1" }, docker: dockerFalso({ contenedores: [["viejo"], ["viejo", "nuevo1"], ["viejo", "nuevo1"]] }) });
    assert.equal(colgado.codigo, 1, colgado.texto);
    assert.match(colgado.texto, /contenedores propios nuevos entre fases: 1 \(nuevo1\)/);
    assert.match(colgado.texto, /quedan 1 contenedor/);
    const previo = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1" }, docker: dockerFalso({ contenedores: [["viejo"]] }) });
    assert.equal(previo.codigo, 0, previo.texto);
    assert.ok(![...colgado.docker.llamadas, ...previo.docker.llamadas].some((a) => ["rm", "kill", "stop", "prune"].includes(a[0])), "el recuento no borra nada");
  });

  test("el registro pedido junta las dos fases y termina con la suma", async () => {
    const raizRegistro = join(base, `registro-${++n}.log`);
    const r = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1", FRAGUA_PRUEBAS_REGISTRO: raizRegistro } });
    assert.equal(r.codigo, 0, r.texto);
    const t = readFileSync(raizRegistro, "utf8");
    for (const nombre of ["n1", "n2", "d1", "d2"]) assert.match(t, new RegExp(nombre), nombre);
    assert.match(t, /^ℹ tests 4$/m);
  });

  test("una opción propia de informe de quien llama no rompe el emparejado de informes", async () => {
    const r = await correr(archivos(), { env: { FORGE_TEST_DOCKER: "1" }, extra: ["--test-reporter=dot"] });
    assert.equal(r.codigo, 0, r.texto);
    assert.match(r.texto, /^ℹ tests 4$/m);
  });
});

describe("tope de tiempo global por archivo", () => {
  const CUELGA = {
    "con una prueba que no termina": `import { test } from "node:test";\ntest("nunca", async () => { await new Promise(() => setInterval(() => {}, 1000)); });\n`,
    "con las pruebas hechas pero el proceso abierto": `import { test } from "node:test";\ntest("hecha", () => {}); setInterval(() => {}, 1000);\n`,
    "bloqueado esperando a otro proceso": `import { test } from "node:test";\nimport { spawnSync } from "node:child_process";\ntest("bloqueado", () => { spawnSync(process.execPath, ["-e", "setInterval(()=>{},1000)"], { stdio: "inherit" }); });\n`,
  };
  for (const [nombre, texto] of Object.entries(CUELGA)) {
    test(`un archivo ${nombre} se corta y cuenta como fallo; los demás terminan`, { timeout: 90_000 }, async () => {
      const r = await correr({ "tests/colgado.test.js": texto, "tests/otro.test.js": anota("otro") }, { env: { FRAGUA_PRUEBAS_TOPE_ARCHIVO_S: "4" } });
      assert.equal(r.codigo, 1, r.texto);
      assert.deepEqual(r.orden, ["+otro", "-otro"]);
    });
  }
});

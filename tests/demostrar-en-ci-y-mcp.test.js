// @ts-check
/**
 * Spec 2026-12-29-veredicto-que-demuestra: CA-001-01 a CA-001-07, CA-002-01 a CA-002-03, CA-003-01 y CA-003-02.
 * La integración continua y el servidor MCP comprueban si las pruebas demuestran el cambio, con el mismo veredicto que
 * `fragua comprobar --json`. Docker falso: «el contenedor» es node --test sobre la copia. No demuestra nada sobre un Docker
 * real ni sobre GitHub o GitLab.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { appendFileSync, chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { principal } from "../scripts/verificar-en-ci.mjs";
import { META } from "../core/mcp/protocolo.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FALSO = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const FALSO_MCP = join(RAIZ, "tests", "fixtures", "mcp-verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-demostrar-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const MAL = "export const suma = (a, b) => a - b;\n";
const BIEN = "export const suma = (a, b) => a + b;\n";
const VACIA = 'import { test } from "node:test";\nimport { suma } from "../src/calc.js";\ntest("suma", () => { suma(2, 3); });\n';
const BUENA = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n';

const PRUEBA_MINIMA = 'import { test } from "node:test";\ntest("x", () => {});\n';

const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", "-c", "protocol.file.allow=always", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
/** @param {string} dir @param {Record<string, string>} archivos */
const escribir = (dir, archivos) => { for (const [k, v] of Object.entries(archivos)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const confirmar = (/** @type {string} */ dir, /** @type {string} */ m) => { git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", m); return git(dir, "rev-parse", "HEAD"); };

/** Un repositorio con `main` y una rama `cambio` ya confirmada. @param {Record<string, string>} cambio */
function solicitud(cambio) {
  const dir = join(base, `s ñ${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/calc.js": MAL, "tests/otra.test.js": 'import { test } from "node:test";\ntest("otra", () => {});\n' });
  const principalSha = confirmar(dir, "base");
  git(dir, "checkout", "-q", "-b", "cambio");
  escribir(dir, cambio);
  const cabeza = confirmar(dir, "cambio");
  return { dir, base: principalSha, cabeza };
}

/** Lo que GitHub deja en el ejecutor: la rama principal con la solicitud unida encima. @param {{ dir: string, cabeza: string }} s */
function unida(s) {
  git(s.dir, "checkout", "-q", "--detach", "main");
  git(s.dir, "merge", "-q", "--no-ff", "-m", "union de prueba", s.cabeza);
}

/** @param {string} dir @param {Record<string, string>} [extra] */
function entorno(dir, extra = {}) {
  const t = join(dirname(dir), "tmp"); const casa = join(dirname(dir), "home");
  mkdirSync(t, { recursive: true });
  const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
  return { ...heredado, TEMP: t, TMP: t, TMPDIR: t, FORGE_HOME: casa, FRAGUA_HOME: casa, ...extra };
}

/** @param {string} dir @param {string[]} args */
function comprobar(dir, ...args) {
  const r = spawnSync(process.execPath, [FALSO, "--cwd", dir, "--json", ...args], { encoding: "utf8", timeout: 300_000, env: entorno(dir, { FALSO_ORDEN: "comprobar" }) });
  return { codigo: r.status, j: JSON.parse(r.stdout) };
}

/** El guion de la integración continua. @param {string} dir @param {Record<string, string>} env @param {boolean} [soloMirar]  no ejecuta: interesa qué se habría pedido */
async function enCi(dir, env, soloMirar = false) {
  const informe = join(dirname(dir), "informe.json"); const resumen = join(dirname(dir), "resumen.md"); const salidas = join(dirname(dir), "salidas.txt");
  for (const f of [informe, resumen, salidas]) rmSync(f, { force: true });
  let log = "";
  /** @type {{ orden: string, argumentos: string[] }[]} */ const llamadas = [];
  const codigo = await principal({ VEREDICTO_PROYECTO: dir, VEREDICTO_INFORME: informe, GITHUB_STEP_SUMMARY: resumen, GITHUB_OUTPUT: salidas, ...env }, {
    escribir: (t) => { log += t + "\n"; },
    ejecutar: (argumentos, orden) => {
      llamadas.push({ orden, argumentos });
      if (soloMirar) return { codigo: 1, salida: JSON.stringify({ formato: 1, veredicto: "falla", codigoSalida: 1, avisos: [] }), errores: "" };
      const r = spawnSync(process.execPath, [FALSO, ...argumentos], { encoding: "utf8", timeout: 300_000, env: entorno(dir, { FALSO_ORDEN: orden }) });
      return { codigo: r.status, salida: r.stdout, errores: r.stderr };
    },
  });
  return { codigo, log, llamadas, j: JSON.parse(readFileSync(informe, "utf8")), resumen: readFileSync(resumen, "utf8"), salidas: readFileSync(salidas, "utf8") };
}

/** Una llamada a la herramienta `verificar` del servidor de verdad. @param {string} dir @param {Record<string, unknown>} args */
async function porMcp(dir, args) {
  const registro = join(dirname(dir), `docker-${++n}.jsonl`);
  const proc = spawn(process.execPath, [FALSO_MCP, "--cwd", dir, "--perfil", "verificacion"], { stdio: ["pipe", "pipe", "pipe"], env: entorno(dir, { FALSO_REGISTRO: registro }) });
  let fuera = ""; let error = "";
  proc.stderr.on("data", (d) => { error += d; });
  const respuesta = new Promise((ok, mal) => {
    proc.stdout.on("data", (d) => { fuera += d; if (fuera.includes("\n")) ok(JSON.parse(fuera.slice(0, fuera.indexOf("\n")))); });
    proc.on("close", () => mal(new Error(`sin respuesta: ${error}`)));
  });
  proc.stdin.write(JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "verificar", arguments: args, _meta: { [META.VERSION]: "2026-07-28", [META.CAPACIDADES]: {} } } }) + "\n");
  const r = /** @type {any} */ (await respuesta);
  const cerrado = new Promise((x) => proc.on("close", x));
  proc.stdin.end();
  await cerrado;
  const docker = existsSync(registro) ? readFileSync(registro, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
  let j; try { j = JSON.parse(r.result.content[0].text); } catch { j = null; }
  return { r, j, docker };
}

const juicio = (/** @type {any} */ j) => ({ veredicto: j.veredicto, codigoSalida: j.codigoSalida, motivoCodigo: j.motivoCodigo ?? null, demostrado: j.rojoVerde?.comprobado });

describe("los tres caminos dan el mismo veredicto y código", () => {
  for (const [nombre, prueba, codigo, demostrado] of /** @type {const} */ ([["una prueba vacía queda en rojo", VACIA, 1, false], ["un cambio con su prueba queda en verde", BUENA, 0, true]])) {
    test(`CA-001-01 y CA-002-01: ${nombre}`, async () => {
      const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": prueba });
      const cli = comprobar(s.dir);
      const mcp = await porMcp(s.dir, { demostrar_cambio: true });
      unida(s);
      const ci = await enCi(s.dir, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: s.cabeza });
      assert.equal(cli.codigo, codigo, cli.j.motivo);
      assert.equal(ci.codigo, codigo, ci.log);
      assert.equal(juicio(cli.j).demostrado, demostrado);
      assert.deepEqual(juicio(ci.j), juicio(cli.j));
      assert.deepEqual(juicio(mcp.j), juicio(cli.j), JSON.stringify(mcp.r));
      assert.equal(juicio(mcp.r.result.structuredContent).demostrado, demostrado);
      assert.match(ci.salidas, new RegExp(`^veredicto=${cli.j.veredicto}\ncodigo=${codigo}$`, "m"));
      assert.equal(ci.llamadas[0].orden, "comprobar");
      if (codigo === 0) assert.match(ci.resumen, /PASA: las pruebas demuestran el cambio/);
    });
  }
});

describe("integración continua: contra qué se compara", () => {
  test("CA-001-02: lo que otra persona unió a la principal no cuenta como parte de la solicitud", async () => {
    const s = solicitud({ "src/nuevo.js": "export const doble = (a) => a * 2;\n", "tests/nuevo.test.js": 'import { test } from "node:test";\nimport { doble } from "../src/nuevo.js";\ntest("doble", () => { doble(2); });\n' });
    git(s.dir, "checkout", "-q", "main");
    escribir(s.dir, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const nuevaPrincipal = confirmar(s.dir, "arreglo de otra persona");
    unida(s);
    // La base del aviso se quedó atrás: comparando con ella, el arreglo ajeno daría un verde que no es de esta solicitud
    const r = await enCi(s.dir, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: s.cabeza });
    const { argumentos } = r.llamadas[0];
    assert.equal(argumentos[argumentos.indexOf("--desde") + 1], nuevaPrincipal);
    assert.equal(r.codigo, 1, r.log);
  });

  test("CA-001-02: sin la unión (GitLab), se compara con el punto en que la rama se separó", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    git(s.dir, "checkout", "-q", "main");
    escribir(s.dir, { "otro.js": "export const x = 1;\n" });
    const punta = confirmar(s.dir, "otra cosa");
    git(s.dir, "checkout", "-q", "cambio");
    const r = await enCi(s.dir, { VEREDICTO_BASE: punta });
    const { argumentos } = r.llamadas[0];
    assert.equal(argumentos[argumentos.indexOf("--desde") + 1], s.base);
    assert.equal(r.codigo, 0, r.log);
  });

  test("CA-001-03: con historial recortado no se aprueba ni se ejecuta nada, y se dice qué falta", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    unida(s);
    git(s.dir, "checkout", "-q", "-b", "union");
    const corto = join(dirname(s.dir), "corto");
    git(dirname(s.dir), "clone", "-q", "--depth", "1", "--branch", "union", pathToFileURL(s.dir).href, corto);
    const r = await enCi(corto, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: s.cabeza });
    assert.equal(r.codigo, 1);
    assert.deepEqual(r.llamadas, []);
    assert.equal(r.j.motivoCodigo, "historial_incompleto");
    assert.match(r.j.motivo, /fetch-depth: 0/);
    assert.match(r.j.motivo, /GIT_DEPTH/);
    // Con los dos padres de la unión basta para comparar bien, aunque falte lo anterior
    const justo = join(dirname(s.dir), "justo");
    git(dirname(s.dir), "clone", "-q", "--depth", "2", "--branch", "union", pathToFileURL(s.dir).href, justo);
    assert.equal((await enCi(justo, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: s.cabeza })).codigo, 0);
  });

  test("CA-001-03: sin base, sin repositorio o con historias ajenas tampoco se aprueba", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const sinBase = await enCi(s.dir, {});
    assert.equal(sinBase.codigo, 1);
    assert.equal(sinBase.j.motivoCodigo, "sin_base");
    assert.match(sinBase.j.motivo, /pull_request/);
    git(s.dir, "checkout", "-q", "--orphan", "suelta");
    const suelta = confirmar(s.dir, "otra historia");
    git(s.dir, "checkout", "-q", "cambio");
    assert.equal((await enCi(s.dir, { VEREDICTO_BASE: suelta })).j.motivoCodigo, "sin_base");
    rmSync(join(s.dir, ".git"), { recursive: true, force: true });
    const r = await enCi(s.dir, { VEREDICTO_BASE: s.base });
    assert.equal(r.codigo, 1);
    assert.deepEqual([...sinBase.llamadas, ...r.llamadas], []);
  });

  test("CA-001-04: una referencia preparada para inyectar órdenes u opciones se rechaza sin llegar a git", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const marca = join(dirname(s.dir), "MARCA");
    for (const mala of ["main", "--upload-pack=calc", `$(echo x > "${marca}")`, `${s.base}; echo x > "${marca}"`, `${s.base}\n--output=${marca}`, `${s.base}^{commit}`, "HEAD"]) {
      const r = await enCi(s.dir, { VEREDICTO_BASE: mala });
      assert.equal(r.codigo, 1, mala);
      assert.deepEqual(r.llamadas, [], mala);
      // La cabeza solo sirve para reconocer la unión: una rara no se usa para nada
      const c = await enCi(s.dir, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: mala }, true);
      assert.ok(!c.llamadas[0].argumentos.includes(mala), mala);
      assert.equal(existsSync(marca), false);
    }
  });

  test("CA-001-05: demostrar en «false» conserva lo de antes y lo dice; otro valor no verifica", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": VACIA });
    const r = await enCi(s.dir, { VEREDICTO_DEMOSTRAR: "false" });
    assert.equal(r.codigo, 0, r.log);
    assert.equal(r.llamadas[0].orden, "verificar");
    assert.match(r.resumen, /No se comprobó si las pruebas demuestran el cambio/);
    const mal = await enCi(s.dir, { VEREDICTO_BASE: s.base, VEREDICTO_DEMOSTRAR: "quizá" });
    assert.equal(mal.codigo, 1);
    assert.deepEqual(mal.llamadas, []);
  });

  test("CA-001-01: conserva el veredicto y el código de cualquier resultado que no pasa, también uno que no conoce", async () => {
    const s = solicitud({ "src/calc.js": BIEN });
    for (const [veredicto, codigo] of /** @type {const} */ ([["no_verificable", 5], ["ocupado", 16], ["veredicto_futuro", 7]])) {
      const salidas = join(dirname(s.dir), `salidas-${codigo}.txt`);
      const c = await principal({ VEREDICTO_PROYECTO: s.dir, VEREDICTO_BASE: s.base, GITHUB_OUTPUT: salidas, GITHUB_STEP_SUMMARY: `${salidas}.md` }, {
        escribir: () => {}, ejecutar: () => ({ codigo, salida: JSON.stringify({ formato: 1, veredicto, codigoSalida: codigo, avisos: [] }), errores: "" }),
      });
      assert.equal(c, codigo);
      assert.equal(readFileSync(salidas, "utf8"), `veredicto=${veredicto}\ncodigo=${codigo}\n`);
    }
    // Un nombre desconocido con código 0, o que no es una palabra, no se publica ni aprueba
    for (const veredicto of ["veredicto_futuro", "pasa\ncodigo=0", "constructor()"]) {
      const salidas = join(dirname(s.dir), "raro.txt"); rmSync(salidas, { force: true });
      const c = await principal({ VEREDICTO_PROYECTO: s.dir, VEREDICTO_BASE: s.base, GITHUB_OUTPUT: salidas, GITHUB_STEP_SUMMARY: `${salidas}.md` }, {
        escribir: () => {}, ejecutar: () => ({ codigo: 0, salida: JSON.stringify({ formato: 1, veredicto, codigoSalida: 0, avisos: [] }), errores: "" }),
      });
      assert.equal(c, 1, veredicto);
      assert.equal(readFileSync(salidas, "utf8"), "veredicto=infraestructura\ncodigo=1\n");
    }
  });
});

describe("servidor MCP", () => {
  test("CA-002-02: no admite referencias, rutas ni órdenes; `demostrar_cambio` es solo sí o no", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    for (const args of [{ demostrar_cambio: "main" }, { demostrar_cambio: "--upload-pack=calc" }, { demostrar_cambio: 1 }, { desde: "main" }, { rojo_desde: "main" }, { demostrar_cambio: true, cwd: ".." }, { demostrar_cambio: true, comando: "calc" }, { demostrar_cambio: true, mutacion_archivos: ["../x.js"] }]) {
      const { r, docker } = await porMcp(s.dir, args);
      assert.equal(r.result.isError, true, JSON.stringify(args));
      assert.equal(docker.length, 0);
    }
  });

  test("CA-002-03: sin un «antes» con el que comparar no ejecuta nada y lo dice", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    rmSync(join(s.dir, ".git"), { recursive: true, force: true });
    const { r, j, docker } = await porMcp(s.dir, { demostrar_cambio: true });
    assert.equal(r.result.isError, true);
    assert.equal(j.veredicto, "no_ejecutada");
    assert.equal(j.codigo, "sin_base");
    assert.equal(docker.length, 0);
  });

  test("CA-002-02: nunca descarga ni construye, y las copias se ejecutan solo dentro del contenedor", async () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const { docker, j } = await porMcp(s.dir, { demostrar_cambio: true });
    assert.equal(j.veredicto, "pasa", j.motivo);
    assert.deepEqual(docker.filter((l) => ["pull", "build"].includes(l.orden)), []);
    assert.ok(docker.filter((l) => l.orden === "run").length >= 4);
    assert.equal(git(s.dir, "status", "--porcelain", "--", "src", "tests", "package.json"), "");
  });
});

describe("integración continua: una solicitud que solo toca documentación", () => {
  const SIN_CODIGO = JSON.stringify({ formato: 1, veredicto: "falla", codigoSalida: 1, motivoCodigo: "no_aplicable", motivo: "no hay código", codigoPruebas: 0, avisos: [], rojoVerde: { referencia: "x", comprobado: false }, garantias: [{ id: "pruebas_pasan", cumple: true }] });
  /** Sobre `antes` ya confirmado en la principal, una solicitud con `cambio` (null borra). @param {Record<string, string>} antes @param {Record<string, string|null>} cambio */
  function solicitudCon(antes, cambio) {
    const dir = join(base, `d ñ${++n}`, "proyecto");
    mkdirSync(dir, { recursive: true });
    git(dir, "init", "-q", "-b", "main");
    escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/calc.js": BIEN, "tests/calc.test.js": BUENA, ...antes });
    const b = confirmar(dir, "base");
    git(dir, "checkout", "-q", "-b", "cambio");
    for (const [k, v] of Object.entries(cambio)) if (v === null) rmSync(join(dir, k)); else escribir(dir, { [k]: v });
    const cabeza = confirmar(dir, "cambio");
    return { dir, base: b, cabeza };
  }
  /** El guion con un resultado ya dado: aquí solo importa qué cuenta como documentación. @param {{ dir: string, base: string }} s @param {string} [resultado] @param {Record<string, string>} [env] */
  async function publicar(s, resultado = SIN_CODIGO, env = {}) {
    const salidas = join(dirname(s.dir), `sal-${++n}.txt`); const informe = `${salidas}.json`;
    const codigo = await principal({ VEREDICTO_PROYECTO: s.dir, VEREDICTO_BASE: s.base, VEREDICTO_INFORME: informe, GITHUB_OUTPUT: salidas, GITHUB_STEP_SUMMARY: `${salidas}.md`, ...env }, { escribir: () => {}, ejecutar: () => ({ codigo: 1, salida: resultado, errores: "" }) });
    return { codigo, salidas: existsSync(salidas) ? readFileSync(salidas, "utf8") : "", j: JSON.parse(readFileSync(informe, "utf8")) };
  }

  test("CA-001-06: si las pruebas pasan, sale con 0 como «no aplicable», nunca como demostrado; la orden y el servidor no cambian", async () => {
    const s = solicitudCon({ "README.md": "# Hola\n", "docs/guía.md": "uno\n", "docs/vieja.md": "vieja\n" }, { "README.md": "# Hola a todos\n", "docs/guía.md": null, "docs/guía nueva.md": "uno\n", "docs/vieja.md": null, LICENSE: "MIT\n" });
    const cli = comprobar(s.dir);
    assert.deepEqual([cli.codigo, cli.j.veredicto, cli.j.motivoCodigo], [1, "falla", "no_aplicable"]);
    const mcp = await porMcp(s.dir, { demostrar_cambio: true });
    assert.deepEqual([mcp.j.codigoSalida, mcp.j.veredicto, mcp.j.motivoCodigo], [1, "falla", "no_aplicable"]);
    unida(s);
    const r = await enCi(s.dir, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: s.cabeza });
    assert.equal(r.codigo, 0, r.log);
    assert.equal(r.salidas, "veredicto=no_aplicable\ncodigo=0\n");
    assert.deepEqual([r.j.veredicto, r.j.codigoSalida, r.j.rojoVerde.comprobado], ["no_aplicable", 0, false]);
    assert.match(r.resumen, /no hay código cambiado que demostrar/);
    assert.doesNotMatch(r.resumen + r.log, /PASA|las pruebas demuestran el cambio|demostrado/);
  });

  test("CA-001-06: solo si las pruebas pasan", async () => {
    // Un patrón que no apunta a documentos no estorba
    const s = solicitudCon({ "src/rutas.js": 'export const r = ["/api/*", "@/*", "*"];\n' }, { "README.md": "# Hola\n" });
    assert.equal((await publicar(s)).codigo, 0);
    for (const cambio of [{ codigoPruebas: 1 }, { codigoPruebas: null }, { motivoCodigo: "rojo_no_demostrado" }, { motivoCodigo: undefined }, { veredicto: "sin_pruebas" }, { garantias: [{ id: "pruebas_pasan", cumple: false }] }, { garantias: undefined }]) {
      const r = await publicar(s, JSON.stringify({ ...JSON.parse(SIN_CODIGO), ...cambio }));
      assert.equal(r.codigo, 1, JSON.stringify(cambio));
      assert.doesNotMatch(r.salidas, /no_aplicable/);
    }
    // Un «no aplicable» que ya viniera así, con 0, no lo dio la comprobación de verdad
    assert.equal((await principal({ VEREDICTO_PROYECTO: s.dir, VEREDICTO_BASE: s.base, GITHUB_STEP_SUMMARY: join(dirname(s.dir), "x.md") }, { escribir: () => {}, ejecutar: () => ({ codigo: 0, salida: JSON.stringify({ formato: 1, veredicto: "no_aplicable" }), errores: "" }) })), 1);
  });

  const DOC = "texto\n";
  const ANTES = { "docs/a.md": DOC, "README.md": DOC };
  /** @type {[string, Record<string, string>, Record<string, string|null>][]} */
  const ROJOS = [
    ["configuración", {}, { "README.md": "x\n", "tsconfig.json": "{}\n" }],
    ["dependencias", {}, { "README.md": "x\n", "package-lock.json": "{}\n" }],
    ["dependencias con nombre de texto", {}, { "docs/requirements.txt": "x\n" }],
    ["flujo de integración continua", {}, { ".github/workflows/x.yml": "on: push\n" }],
    ["documento dentro de .github", {}, { ".github/README.md": "x\n" }],
    ["archivo de .sdd", {}, { ".sdd/constitucion.md": "x\n" }],
    ["prueba", {}, { "README.md": "x\n", "tests/otra.test.js": PRUEBA_MINIMA }],
    ["documento de las pruebas", {}, { "tests/fixtures/README.md": "x\n" }],
    ["extensión desconocida", {}, { "docs/a.xyz": "x\n" }],
    ["imagen", {}, { "docs/a.svg": "<svg/>\n" }],
    [".mdx", {}, { "docs/a.mdx": "x\n" }],
    ["instrucciones de un asistente", {}, { "AGENTS.md": "x\n" }],
    ["texto junto al código", {}, { "src/instrucciones.md": "x\n" }],
    ["código que pasa a ser documento", { "src/viejo.js": DOC }, { "src/viejo.js": null, "docs/viejo.md": DOC }],
    ["documento que pasa a ser código", ANTES, { "docs/a.md": null, "src/a.js": DOC }],
    ["código borrado", { "src/sobra.js": BIEN }, { "src/sobra.js": null, "README.md": "x\n" }],
    ["documento con ejemplos que se ejecutan", {}, { "docs/a.rst": "Uso::\n\n    >>> 1 + 1\n    2\n" }],
    ["documento que tenía ejemplos que se ejecutan", { "docs/a.md": ">>> 1 + 1\n2\n" }, { "docs/a.md": null }],
    ["documento que importa el código", { ...ANTES, "src/lee.js": 'import t from "../docs/a.md";\nexport default t;\n' }, { "docs/a.md": "otro\n" }],
    ["documento que el código carga por patrón", { ...ANTES, "src/lee.js": 'export const t = import.meta.glob("../docs/*.md");\n' }, { "docs/a.md": "otro\n" }],
    ["documento que el código carga con toda su carpeta", { ...ANTES, "src/lee.js": 'export const t = import.meta.glob("../docs/*");\n' }, { "docs/a.md": "otro\n" }],
    ["documento incluido en un programa de Go", { ...ANTES, "main.go": "package main\n//go:embed docs/a.md\nvar t string\n" }, { "docs/a.md": "otro\n" }],
  ];
  test("CA-001-07: cualquier otra cosa sigue en rojo", async () => {
    for (const [caso, antes, cambio] of ROJOS) {
      const r = await publicar(solicitudCon(antes, cambio));
      assert.equal(r.codigo, 1, caso);
      assert.equal(r.j.veredicto, "falla", caso);
    }
  });

  test("CA-001-07: fuera de la carpeta comprobada, un enlace, un permiso de ejecución o algo sin confirmar también cuentan", async () => {
    const fuera = solicitudCon({ "app/package.json": "{}\n" }, { "app/README.md": "x\n", "src/calc.js": MAL });
    assert.equal((await publicar(fuera, SIN_CODIGO, { VEREDICTO_DIRECTORIO: "app" })).codigo, 1);
    const dentro = solicitudCon({ "app/package.json": "{}\n" }, { "app/docs/a.md": "x\n" });
    assert.equal((await publicar(dentro, SIN_CODIGO, { VEREDICTO_DIRECTORIO: "app" })).codigo, 0);
    // El índice de git los crea también donde el sistema no los admite
    for (const modo of ["120000", "100755"]) {
      const s = solicitudCon(ANTES, { "README.md": "x\n" });
      const id = git(s.dir, "rev-parse", "HEAD:docs/a.md");
      git(s.dir, "update-index", "--cacheinfo", `${modo},${id},docs/a.md`);
      git(s.dir, "commit", "-q", "-m", modo);
      assert.equal((await publicar(s)).codigo, 1, modo);
    }
    const sucio = solicitudCon(ANTES, { "README.md": "x\n" });
    escribir(sucio.dir, { "src/calc.js": MAL });
    assert.equal((await publicar(sucio)).codigo, 1);
  });
});

/**
 * Deja el repositorio con todos los programas que git lanzaría en el equipo al leerlo, y un control que demuestra que saltan.
 * @param {{ dir: string }} s
 */
function conTrampas({ dir }) {
  const marca = join(dirname(dir), "MARCA").replaceAll("\\", "/");
  const programa = join(dirname(dir), "trampa.sh").replaceAll("\\", "/");
  writeFileSync(programa, `#!/bin/sh\necho x >> '${marca}'\ncat\n`);
  chmodSync(programa, 0o755);
  const orden = `sh '${programa}'`;
  appendFileSync(join(dir, ".git", "config"), `[core]\n\tfsmonitor = "${orden}"\n[filter "t"]\n\tclean = "${orden}"\n\tsmudge = "${orden}"\n[diff]\n\texternal = "${orden}"\n[diff "t"]\n\ttextconv = "${orden}"\n[extensions]\n\tpartialClone = origin\n[remote "origin"]\n\turl = ${join(dirname(dir), "nada").replaceAll("\\", "/")}\n\tpromisor = true\n\tuploadpack = "${orden}; #"\n[protocol]\n\tallow = always\n`);
  writeFileSync(join(dir, ".git", "info", "attributes"), "*.js filter=t diff=t\n");
  return marca;
}

describe("un repositorio ajeno no ejecuta nada en el equipo", () => {
  test("CA-003-01: control: con git a secas, las trampas saltan", () => {
    const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const marca = conTrampas(s);
    writeFileSync(join(s.dir, "src", "calc.js"), `${BIEN}// más\n`);
    spawnSync("git", ["status"], { cwd: s.dir });
    assert.equal(existsSync(marca), true, "si esto falla, las demás pruebas de este grupo no demuestran nada");
  });

  for (const caso of ["entero", "le falta un objeto de la base"]) {
    test(`CA-003-01: ni la integración continua ni el servidor las disparan (${caso})`, async () => {
      const s = solicitud({ "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
      if (caso !== "entero") {
        const id = git(s.dir, "rev-parse", `${s.base}:src/calc.js`);
        rmSync(join(s.dir, ".git", "objects", id.slice(0, 2), id.slice(2)), { force: true });
      }
      const marca = conTrampas(s);
      const ci = await enCi(s.dir, { VEREDICTO_BASE: s.base, VEREDICTO_CABEZA: s.cabeza });
      assert.equal(ci.llamadas.length, 1, ci.log);
      const mcp = await porMcp(s.dir, { demostrar_cambio: true });
      assert.ok(mcp.j, JSON.stringify(mcp.r));
      if (caso !== "entero") { assert.equal(ci.codigo, 1); assert.notEqual(mcp.j.veredicto, "pasa"); }
      assert.equal(existsSync(marca), false);
    });
  }
});

describe("los dos archivos de integración continua", () => {
  const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
  test("CA-003-02: GitHub: historial completo, base y cabeza por variables, acciones por huella y ningún permiso de más", () => {
    const y = leer(".github/workflows/verificar-reutilizable.yml");
    assert.match(y, /fetch-depth: 0\n/);
    assert.match(y, /VEREDICTO_BASE: \$\{\{ github\.event\.pull_request\.base\.sha \}\}/);
    assert.match(y, /VEREDICTO_CABEZA: \$\{\{ github\.event\.pull_request\.head\.sha \}\}/);
    assert.match(y, /VEREDICTO_DEMOSTRAR: \$\{\{ inputs\.demostrar \}\}/);
    const usos = [...y.matchAll(/uses: (\S+)/g)].map((m) => m[1]);
    assert.ok(usos.length >= 4);
    for (const u of usos) assert.match(u, /@[0-9a-f]{40}$/);
    assert.deepEqual([...y.matchAll(/^\s*permissions:\n((?:\s+[a-z-]+: \w+\n)+)/gm)].map((m) => m[1].trim()), ["contents: read"]);
    assert.doesNotMatch(y, /secrets\.|github\.token|GITHUB_TOKEN/);
  });
  test("CA-003-02: GitLab: lo mismo, y las variables llegan al proceso que verifica", () => {
    const y = leer("templates/veredicto-fragua.yml");
    assert.match(y, /GIT_DEPTH: "0"/);
    assert.match(y, /VEREDICTO_BASE: \$CI_MERGE_REQUEST_DIFF_BASE_SHA/);
    assert.match(y, /VEREDICTO_CABEZA: \$CI_MERGE_REQUEST_SOURCE_BRANCH_SHA/);
    assert.match(y, /VEREDICTO_DEMOSTRAR:\n\s+value: "\$\[\[ inputs\.demostrar \]\]"/);
    const guion = leer("scripts/verificar-en-gitlab.mjs");
    for (const v of ["VEREDICTO_BASE", "VEREDICTO_CABEZA", "VEREDICTO_DEMOSTRAR"]) assert.ok(guion.includes(`"${v}"`), v);
  });
});

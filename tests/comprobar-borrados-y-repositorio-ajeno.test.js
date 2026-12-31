// @ts-check
/**
 * Consenso del 2026-12-25 (fallo del juez): lo que `fragua comprobar` afirmaba de más y lo que ejecutaba sin deber.
 *  1. El rojo repone los archivos borrados o movidos: que falten no demuestra nada.
 *  2. Un clon parcial preparado no hace que git lance su programa en el equipo.
 *  3. Avisos y textos que dicen los límites.
 * Docker falso: «el contenedor» es node --test sobre la copia. No demuestra nada sobre un Docker real.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, existsSync, mkdtempSync, mkdirSync, readdirSync, writeFileSync, rmSync, realpathSync, renameSync } from "node:fs";
import { spawnSync, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { cambiosDesde, entornoGit, PREFIJO_GIT } from "../core/verificar/cambios.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-borrados-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
/** @param {string} dir @param {Record<string, string|Buffer|null>} a */
const escribir = (dir, a) => { for (const [k, v] of Object.entries(a)) { if (v === null) { rmSync(join(dir, k)); continue; } mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };

/** @param {Record<string, string|Buffer>} antes @param {boolean} [autocrlf] */
function repo(antes, autocrlf = false) {
  const dir = join(base, `p${++n}`, "proyecto");
  mkdirSync(dir, { recursive: true });
  git(dir, ["init", "-q"]);
  git(dir, ["config", "core.autocrlf", String(autocrlf)]);
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), ...antes });
  git(dir, ["add", "-A"]); git(dir, ["commit", "-q", "-m", "base"]); git(dir, ["tag", "base"]);
  return dir;
}

/** @param {string} dir @param {string[]} args @param {Record<string, string>} [extra] */
function lanzar(dir, args, extra = {}) {
  const casa = join(dirname(dir), "home");
  const temporal = join(dirname(dir), "tmp");
  mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, ...args], { encoding: "utf8", timeout: 300_000,
    env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FORGE_HOME: casa, FRAGUA_HOME: casa, FALSO_ORDEN: "comprobar", ...extra } });
  return { codigo: r.status, salida: r.stdout, errores: r.stderr };
}
/** @param {string} dir */
const juzgar = (dir) => { const r = lanzar(dir, ["--json", "--desde", "base"]); const j = JSON.parse(r.salida); return { codigo: r.codigo, j, rojo: j.garantias.find((/** @type {any} */ g) => g.id === "rojo_verde") }; };

const crlf = (/** @type {string} */ t) => t.replace(/\n/g, "\r\n");
const CON_VIEJO = 'import { mas } from "./viejo.js";\nexport const suma = (a, b) => mas(a, b);\n';
const VIEJO = "export const mas = (a, b) => a + b;\n";
const SOLO = "export const suma = (a, b) => a + b;\n";
const MAL = "export const suma = (a, b) => a - b;\n";
const PRUEBA = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n';
const T = "tests/calc.test.js";

describe("el rojo repone lo que el cambio borró o movió", () => {
  test("borrar un archivo que el código anterior usaba no demuestra nada", () => {
    const dir = repo({ "src/calc.js": CON_VIEJO, "src/viejo.js": VIEJO, [T]: PRUEBA });
    escribir(dir, { "src/calc.js": SOLO, "src/viejo.js": null });
    const { codigo, j, rojo } = juzgar(dir);
    assert.equal(codigo, 1, JSON.stringify(j.rojoVerde));
    assert.equal(j.rojoVerde.rojo, "pasa");
    assert.equal(rojo.cumple, false);
    assert.deepEqual([...j.rojoVerde.revertidos].sort(), ["src/calc.js", "src/viejo.js"]);
  });

  test("mover un archivo, igual o retocado, tampoco", () => {
    for (const nuevo of [VIEJO, `// retocado\n${VIEJO}`]) {
      const dir = repo({ "src/calc.js": CON_VIEJO, "src/viejo.js": VIEJO, [T]: PRUEBA });
      escribir(dir, { "src/calc.js": CON_VIEJO.replace("viejo", "nuevo"), "src/viejo.js": null, "src/nuevo.js": nuevo });
      const { codigo, j } = juzgar(dir);
      assert.equal(codigo, 1);
      assert.equal(j.rojoVerde.rojo, "pasa", JSON.stringify(j.rojoVerde));
    }
  });

  test("un arreglo de verdad que además borra código sigue demostrado", () => {
    const dir = repo({ "src/calc.js": CON_VIEJO, "src/viejo.js": VIEJO.replace("a + b", "a - b"), [T]: PRUEBA });
    escribir(dir, { "src/calc.js": SOLO, "src/viejo.js": null });
    const { codigo, j, rojo } = juzgar(dir);
    assert.equal(codigo, 0, JSON.stringify(j.rojoVerde));
    assert.equal(rojo.cumple, true);
    assert.match(rojo.detalle, /no dice que comprueben lo que pediste/);
    assert.doesNotMatch(j.avisos.join("\n"), /no carga/);
  });

  test("borrar solo un archivo sin uso: no demostrado, y no se dice que no haya cambios", () => {
    const dir = repo({ "src/calc.js": SOLO, "src/sobra.js": VIEJO, [T]: PRUEBA });
    escribir(dir, { "src/sobra.js": null });
    const { codigo, j } = juzgar(dir);
    assert.equal(codigo, 1);
    assert.match(j.rojoVerde.motivo, /también pasan con el código de antes \(base\)/);
  });

  test("lo borrado vuelve en CRLF si el proyecto está en CRLF, y un binario vuelve byte a byte", async () => {
    const binario = Buffer.from([0, 255, 254, 10, 13, 10, 128, 0]);
    const dir = repo({ "src/calc.js": crlf(CON_VIEJO), "src/viejo.js": crlf(VIEJO), "src/dato.bin": binario }, true);
    escribir(dir, { "src/viejo.js": null, "src/dato.bin": null });
    const c = /** @type {any} */ (await cambiosDesde(dir, "base", { conAusentes: true }));
    assert.equal(c.bytesDe("src/viejo.js").toString(), crlf(VIEJO));
    // Lo que guarda git es lo que vuelve
    assert.deepEqual(c.bytesDe("src/dato.bin"), execFileSync("git", ["cat-file", "blob", "base:src/dato.bin"], { cwd: dir }));
  });

  test("un archivo de más de 4 MB cambiado impide el rojo; sin cambios, no estorba", () => {
    const grande = `export const datos = "${"x".repeat(5 * 1024 * 1024)}";\n`;
    const dir = repo({ "src/calc.js": MAL, "src/datos.js": grande, [T]: PRUEBA });
    escribir(dir, { "src/calc.js": SOLO });
    assert.equal(juzgar(dir).codigo, 0);
    escribir(dir, { "src/datos.js": `// otro\n${grande}` });
    const { codigo, j, rojo } = juzgar(dir);
    assert.equal(codigo, 1);
    assert.equal(j.rojoVerde.rojo, "no_ejecutado");
    assert.match(j.rojoVerde.motivo, /src\/datos\.js/);
    assert.equal(rojo.cumple, false);
  });

  test("más archivos borrados de los que se pueden reponer: no ejecutado, nunca «SÍ»", () => {
    /** @type {Record<string, string>} */ const muchos = {};
    for (let i = 0; i < 205; i++) muchos[`src/v/f${i}.js`] = `export const a${i} = ${i};\n`;
    const dir = repo({ ...muchos, "src/calc.js": MAL, [T]: PRUEBA });
    rmSync(join(dir, "src", "v"), { recursive: true });
    escribir(dir, { "src/calc.js": SOLO });
    const { codigo, j } = juzgar(dir);
    assert.equal(codigo, 1);
    assert.equal(j.rojoVerde.rojo, "no_ejecutado");
  });

  test("cambiar solo las mayúsculas del nombre, o un archivo por una carpeta, no inventa un rojo", () => {
    const a = repo({ "src/Viejo.js": VIEJO, "src/calc.js": CON_VIEJO.replace("viejo", "Viejo"), [T]: PRUEBA });
    renameSync(join(a, "src/Viejo.js"), join(a, "src/viejo.js"));
    git(a, ["rm", "-q", "--cached", "src/Viejo.js"]); escribir(a, { "src/calc.js": CON_VIEJO }); git(a, ["add", "-A"]);
    assert.equal(juzgar(a).j.rojoVerde.rojo, "pasa");
    const b = repo({ "src/viejo.js": VIEJO, "src/calc.js": CON_VIEJO, [T]: PRUEBA });
    escribir(b, { "src/viejo.js": null, "src/viejo.js/index.js": VIEJO, "src/calc.js": CON_VIEJO.replace("viejo.js", "viejo.js/index.js") });
    assert.equal(juzgar(b).j.rojoVerde.rojo, "pasa");
  });
});

/**
 * Un clon parcial al que le falta un objeto y cuyo servidor es un programa que deja una marca.
 * @param {"blob"|"tree"|"commit"} falta @param {string} [extra]
 */
function trampa(falta, extra = "") {
  const dir = repo({ "src/a.js": "export const a = 1;\n", [T]: 'import { test } from "node:test";\ntest("a", () => {});\n' });
  const marca = join(dirname(dir), "MARCA.txt").replaceAll("\\", "/");
  const id = git(dir, ["rev-parse", { blob: "HEAD:src/a.js", tree: "HEAD^{tree}", commit: "HEAD" }[falta]]);
  escribir(dir, { "src/a.js": "export const a = 2;\n" });
  rmSync(join(dir, ".git", "objects", id.slice(0, 2), id.slice(2)), { force: true });
  appendFileSync(join(dir, ".git", "config"), `[extensions]\n\tpartialClone = origin\n[remote "origin"]\n\turl = ${join(dirname(dir), "nada").replaceAll("\\", "/")}\n\tpromisor = true\n\tpartialclonefilter = blob:none\n\tuploadpack = "echo EJECUTADO >> '${marca}'; exit 1; #"\n${extra}`);
  return { dir, marca, id };
}

describe("un repositorio ajeno no ejecuta nada en el equipo", () => {
  const PERMISOS = '[protocol]\n\tallow = always\n[protocol "file"]\n\tallow = always\n';

  test("control: sin las defensas la trampa funciona", () => {
    const { dir, marca, id } = trampa("blob");
    const { GIT_NO_LAZY_FETCH: _a, GIT_ALLOW_PROTOCOL: _b, ...env } = entornoGit();
    spawnSync("git", [...PREFIJO_GIT, "cat-file", "blob", id], { cwd: dir, env });
    assert.equal(existsSync(marca), true, "si esto falla, las demás pruebas de este grupo no demuestran nada");
  });

  test("cada defensa basta sola, aunque el repositorio permita todos los transportes", () => {
    for (const quitar of ["GIT_ALLOW_PROTOCOL", "GIT_NO_LAZY_FETCH"]) {
      const { dir, marca, id } = trampa("blob", PERMISOS);
      const env = { ...entornoGit() };
      delete env[quitar];
      const r = spawnSync("git", [...PREFIJO_GIT, "cat-file", "blob", id], { cwd: dir, env });
      assert.notEqual(r.status, 0);
      assert.equal(existsSync(marca), false, `sin ${quitar}`);
    }
  });

  for (const falta of /** @type {const} */ (["blob", "tree", "commit"])) {
    test(`ninguna orden la dispara si falta un ${falta}`, () => {
      for (const [orden, args] of /** @type {[string, string[]][]} */ ([
        ["comprobar", ["--desde", "HEAD"]], ["verificar", ["--rojo-desde", "HEAD"]],
        ["verificar", ["--revision-estatica", "--desde", "HEAD"]], ["verificar", ["--registrar"]],
      ])) {
        const { dir, marca } = trampa(falta, PERMISOS);
        const r = lanzar(dir, args, { FALSO_ORDEN: orden });
        assert.notEqual(r.codigo, 70, r.errores);
        assert.equal(existsSync(marca), false, `${orden} ${args.join(" ")}`);
        if (args.includes("--desde") && orden === "comprobar") assert.equal(r.codigo, 1, r.salida);
      }
    });
  }

  test("`dora registrar` tampoco", () => {
    const { dir, marca } = trampa("commit", PERMISOS);
    const casa = join(dirname(dir), "home");
    spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "dora", "registrar", "--resultado", "ok", "--commit", "HEAD"], { cwd: dir, encoding: "utf8", env: { ...process.env, FORGE_HOME: casa, FRAGUA_HOME: casa } });
    assert.equal(existsSync(marca), false);
  });
});

describe("avisos que dicen los límites", () => {
  const partida = (/** @type {Record<string, string>} */ mas = {}) => { const d = repo({ "src/calc.js": MAL, [T]: PRUEBA, ...mas }); escribir(d, { "src/calc.js": SOLO }); return d; };
  const avisos = (/** @type {string} */ dir) => juzgar(dir).j.avisos.filter((/** @type {string} */ a) => a.startsWith("Pruebas ")).join("\n");
  const OTRA = 'import { test } from "node:test";\ntest("a", () => {});\ntest("b", () => {});\n';

  test("el código anterior no carga: decide si la prueba nota un error, no el fallo de carga", () => {
    const antes = { "src/otro.js": VIEJO, [T]: 'import { test } from "node:test";\ntest("nada", () => {});\n' };
    const buena = repo(antes);
    // Quitar «nada» sería una prueba borrada, y aquí se mira otra cosa
    escribir(buena, { "src/calc.js": SOLO, [T]: `${PRUEBA}test("nada", () => {});\n` });
    const si = juzgar(buena);
    assert.equal(si.codigo, 0, si.j.motivo);
    const floja = repo(antes);
    escribir(floja, { "src/calc.js": SOLO, [T]: PRUEBA.replace("assert.equal(suma(2, 3), 5)", "suma(2, 3)") });
    const no = juzgar(floja);
    assert.equal(no.codigo, 1);
    assert.equal(no.j.motivoCodigo, "errores_no_detectados", no.j.motivo);
  });

  test(".only, una sola vez y con su nombre", () => {
    const dir = partida({ "tests/otra.test.js": OTRA });
    escribir(dir, { "tests/otra.test.js": OTRA.replace('test("a"', 'test.only("a"') });
    const t = avisos(dir);
    assert.match(t, /Pruebas marcadas para ejecutarse solas \(only\): tests\/otra\.test\.js/);
    assert.equal(t.split("tests/otra.test.js").length, 2, t);
  });

  test("una prueba que ya existía y espera otra cosa; una nueva no avisa", () => {
    const dir = partida();
    escribir(dir, { [T]: PRUEBA.replace("suma(2, 3), 5", "suma(2, 4), 6"), "tests/nueva.test.js": OTRA });
    assert.match(avisos(dir), /Pruebas que ya existían y este cambio modificó: tests\/calc\.test\.js\. /);
  });

  test("instantáneas, pruebas borradas en otro lenguaje y archivos de prueba enormes", () => {
    const enorme = `// ${"x".repeat(5 * 1024 * 1024)}\n`;
    const dir = partida({ "tests/__snapshots__/a.snap": "uno\n", "src/test/java/SumaTest.java": "class SumaTest {}\n", "tests/enorme.test.js": enorme });
    escribir(dir, { "tests/__snapshots__/a.snap": "dos\n", "src/test/java/SumaTest.java": null, "tests/enorme.test.js": `${enorme}//\n` });
    const t = avisos(dir);
    assert.match(t, /instantáneas\): tests\/__snapshots__\/a\.snap/);
    assert.match(t, /Pruebas borradas: src\/test\/java\/SumaTest\.java/);
    assert.match(t, /Pruebas sin comparar con base: tests\/enorme\.test\.js/);
  });

  test("código 0 sin ninguna prueba a la vista: avisa y la tabla no dice que pasen", () => {
    const dir = partida();
    const j = JSON.parse(lanzar(dir, ["--json"], { FALSO_CODIGO: "0", FALSO_SALIDA: "listo\n" }).salida);
    assert.match(j.avisos.join("\n"), /no se reconoce ninguna prueba ejecutada/);
    assert.equal(j.garantias.find((/** @type {any} */ g) => g.id === "pruebas_pasan").cumple, false);
    const bien = JSON.parse(lanzar(dir, ["--json"]).salida);
    assert.equal(bien.garantias.find((/** @type {any} */ g) => g.id === "pruebas_pasan").cumple, true);
  });

  test("los textos nombran la opción que se escribió", () => {
    const dir = partida();
    // Sin decir la referencia ya compara sola; solo la pide cuando no tiene con qué
    assert.doesNotMatch(lanzar(dir, ["--detalle"]).salida, /--rojo-desde/);
    const suelta = partida(); rmSync(join(suelta, ".git"), { recursive: true, force: true });
    const sin = lanzar(suelta, ["--detalle"]).salida;
    assert.match(sin, /--desde <ref>/);
    assert.doesNotMatch(sin, /--rojo-desde/);
    assert.match(lanzar(dir, ["--garantias"], { FALSO_ORDEN: "verificar" }).salida, /--rojo-desde <ref>/);
    for (const args of [["--desde"], ["--desde="], ["--desde", "--json"]]) {
      const r = lanzar(dir, args);
      assert.equal(r.codigo, 1);
      assert.match(r.errores, /--desde necesita la rama, etiqueta o commit/);
    }
  });
});

describe("quien eligió una página no va al camino de un programa", () => {
  /** @param {string[]} args @param {string} cwd */
  const fragua = (args, cwd) => {
    const casa = join(base, "casa-pagina");
    mkdirSync(casa, { recursive: true });
    const env = { ...process.env, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, APPDATA: casa, FORGE_HOME: casa, FRAGUA_HOME: casa };
    for (const k of Object.keys(env)) if (/API_KEY$|LLM_PROVIDER$|^OLLAMA_/.test(k)) delete env[k];
    const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), ...args], { cwd, encoding: "utf8", env, timeout: 300_000 });
    return r.stdout + r.stderr;
  };

  test("status y doctor lo recuerdan, también tras un update; sin elegirla nada cambia", () => {
    const dir = join(base, "pagina");
    mkdirSync(dir);
    fragua(["init"], dir);
    assert.match(fragua(["status"], dir), /contar tu idea/, "control: sin elegir página, el camino de siempre");
    appendFileSync(join(dir, ".sdd", "sdd.config.yaml"), '\ninstalacion:\n  integracion: "claude"\n  perfil: "esencial"\n  tipo: "pagina"\n');
    fragua(["update"], dir);
    for (const orden of [["status"], ["doctor", "--sin-ping"]]) {
      const t = fragua(orden, dir);
      assert.match(t, /\/forge/);
      assert.doesNotMatch(t, /sdd\.especificar|Ningún proveedor|MCP opcionales/, orden.join(" "));
    }
    writeFileSync(join(dir, "index.html"), "<!doctype html>\n");
    assert.match(fragua(["status"], dir), /fragua comprobar-sitio/);
  });

  test("doctor en una carpeta sin instalar acaba en fragua init", () => {
    const dir = join(base, "vacia");
    mkdirSync(dir);
    const t = fragua(["doctor", "--sin-ping"], dir);
    const final = t.slice(t.lastIndexOf("Siguiente paso"));
    assert.match(final, /fragua init/);
    assert.doesNotMatch(final, /sdd\.especificar/);
    assert.match(t, /suscripcion-claude/);
    assert.deepEqual(readdirSync(dir), [], "doctor no escribe");
  });
});

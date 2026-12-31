// @ts-check
/**
 * `fragua defecto`: un fallo se cierra con un documento corto, una prueba que lo reproduce y una firma (spec
 * 2026-12-30-defectos-y-lo-vigente, HU-001). Las pruebas del proyecto se ejecutan de verdad en el equipo, sobre proyectos temporales.
 * La persona (terminal y código) es simulada: nadie lo ha tecleado en una ventana real.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { LIMITES } from "../core/defecto/tamano.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-defecto-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, stdio: ["ignore", "pipe", "ignore"], encoding: "utf8" }).trim();
const poner = (/** @type {string} */ d, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(d, k)), { recursive: true }); writeFileSync(join(d, k), v); } };
const CAB = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\n';
const MAL = "export const suma = (a, b) => a - b;\n";
const BIEN = "export const suma = (a, b) => a + b;\n";
const BUENA = `${CAB}test("suma dos números", () => { assert.equal(suma(2, 3), 5); });\n`;

function proyecto(/** @type {Record<string, string>} */ antes = {}) {
  const d = join(base, `p${++n}`, "mi proyecto ñ");
  mkdirSync(d, { recursive: true });
  git(d, "init", "-q", "-b", "main");
  poner(d, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/calc.js": MAL, ".gitignore": "node_modules\n", ...antes });
  git(d, "add", "-A"); git(d, "commit", "-q", "-m", "antes");
  return d;
}
function defecto(/** @type {string} */ d, /** @type {string[]} */ args, /** @type {Record<string, string>} */ extra = {}) {
  const tmp = join(dirname(d), "tmp"); const casa = join(dirname(d), "home");
  mkdirSync(tmp, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, FRAGUA_AGENTE: _a, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [join(RAIZ, "tests", "fixtures", "defecto.mjs"), ...args, "--cwd", d], { encoding: "utf8", timeout: 300_000, env: { ...heredado, TEMP: tmp, TMP: tmp, TMPDIR: tmp, FORGE_HOME: casa, FRAGUA_HOME: casa, ...extra } });
  return { codigo: r.status, stdout: r.stdout, salida: `${r.stdout}${r.stderr}` };
}
const AGENTE = { FRAGUA_AGENTE: "uno", PERSONA: "no", ELECCION: "local" };
const idDe = (/** @type {string} */ d) => readdirSync(join(d, ".sdd", "especificaciones"))[0];
const deLa = (/** @type {string} */ d, /** @type {string} */ f) => join(d, ".sdd", "especificaciones", idDe(d), f);
const nuevo = (/** @type {string} */ d, /** @type {string[]} */ ...mas) => defecto(d, ["nuevo", "La suma de dos números sale restada", "--esperado", "Sumar 2 y 3 da 5", ...mas], AGENTE);
const cierres = (/** @type {string} */ d) => { try { return readdirSync(join(d, ".sdd", "historial", idDe(d))); } catch { return []; } };

describe("el documento", () => {
  test("CA-001-01 y CA-001-08: con una frase queda escrito, sin plan ni tareas y sin tocar la especificación en curso", () => {
    const estado = JSON.stringify({ pipeline_step: "code", spec_activa: "otra" });
    const d = proyecto({ ".sdd/estado.json": estado });
    const r = nuevo(d, "--area", "Cálculo");
    assert.equal(r.codigo, 0, r.salida);
    const md = readFileSync(deLa(d, "spec.md"), "utf8");
    assert.match(idDe(d), /^\d{4}-\d{2}-\d{2}-defecto-la-suma-de-dos-numeros/);
    assert.match(md, /sale restada/);
    assert.match(md, /\*\*CA-001-01\*\* Sumar 2 y 3 da 5/);
    assert.match(md, new RegExp(git(d, "rev-parse", "HEAD")));
    assert.match(md, /^> Área: Cálculo$/m);
    assert.ok(md.split("\n").length < 30, "es corto");
    assert.deepEqual(readdirSync(dirname(deLa(d, "spec.md"))), ["spec.md"]);
    assert.equal(readFileSync(join(d, ".sdd", "estado.json"), "utf8"), estado);
    assert.match(defecto(d, []).stdout, /ABIERTO/);
  });

  test("sin git o sin frase no escribe nada y dice qué hacer; dos iguales el mismo día no se pisan", () => {
    const suelta = join(base, `s${++n}`, "x"); mkdirSync(suelta, { recursive: true });
    const r = nuevo(suelta);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /git/);
    assert.equal(existsSync(join(suelta, ".sdd")), false);
    const d = proyecto();
    assert.equal(defecto(d, ["nuevo"]).codigo, 1);
    assert.equal(defecto(d, ["nuevo", "algo", "--desde", "noexiste"]).codigo, 1);
    assert.equal(defecto(d, ["nuevo", "algo", "--otra"]).codigo, 1);
    assert.equal(existsSync(join(d, ".sdd")), false);
    nuevo(d); nuevo(d);
    assert.equal(readdirSync(join(d, ".sdd", "especificaciones")).length, 2);
    const varios = defecto(d, ["cerrar"]);
    assert.equal(varios.codigo, 1);
    assert.match(varios.salida, /varios defectos abiertos/);
  });

  test("CA-001-07: sin decir qué debería pasar no se cierra", () => {
    const d = proyecto();
    assert.equal(defecto(d, ["nuevo", "La suma sale restada"]).codigo, 0);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const r = defecto(d, ["cerrar", "--sin-aislar"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /aclaraci/);
    assert.deepEqual(cierres(d), []);
  });
});

describe("cerrar", () => {
  test("CA-001-02: sin una prueba que falle con el código de antes, sigue abierto", () => {
    const d = proyecto(); nuevo(d);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": `${CAB}test("existe", () => { assert.ok(suma); });\n` });
    const r = defecto(d, ["cerrar", "--sin-aislar"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /NO DEMOSTRADO/);
    assert.match(r.salida, /sigue abierto/);
    assert.deepEqual(cierres(d), []);
    assert.equal(existsSync(join(d, ".sdd", "aprobaciones.jsonl")), false);
  });

  test("CA-001-02 y 03: sin Docker y sin elegir otra cosa sale con 4, como siempre", () => {
    const d = proyecto(); nuevo(d);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const r = defecto(d, ["cerrar"]);
    assert.equal(r.codigo, 4, r.salida);
    assert.deepEqual(cierres(d), []);
  });

  test("CA-001-04 y 05: el agente lo deja listo, la persona firma sin repetir las pruebas, y queda la constancia y lo vigente", () => {
    const estado = JSON.stringify({ pipeline_step: "code", spec_activa: "otra" });
    const d = proyecto({ ".sdd/estado.json": estado }); nuevo(d, "--area", "Cálculo");
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const agente = defecto(d, ["cerrar", "--sin-aislar"], AGENTE);
    assert.equal(agente.codigo, 3, agente.salida);
    assert.match(agente.salida, /DEMOSTRADO/);
    assert.match(agente.salida, /[Ff]alta tu firma/);
    assert.deepEqual(cierres(d), []);
    assert.match(defecto(d, []).stdout, /FALTA TU FIRMA/);

    const mal = defecto(d, ["cerrar"], { PERSONA: "mal" });
    assert.equal(mal.codigo, 1, mal.salida);
    assert.deepEqual(cierres(d), []);

    const persona = defecto(d, ["cerrar"]);
    assert.equal(persona.codigo, 0, persona.salida);
    assert.match(persona.salida, /ya estaba hecha/);
    assert.match(persona.salida, /suma dos números[\s\S]*ABCDEF/, "ve las pruebas antes de teclear el código");
    const constancia = readFileSync(deLa(d, "verificacion.md"), "utf8");
    for (const t of [/sale restada/, /tests\/calc\.test\.js: suma dos números/, /src\/calc\.js/, new RegExp(git(d, "rev-parse", "HEAD").slice(0, 12)), /\.sdd\/verificaciones\/[^\s`]+\.json/, /SIN AISLAR/]) assert.match(constancia, t);
    assert.ok(constancia.split("\n").length < 25, "es corta");
    assert.equal(cierres(d).length, 1);
    const cierre = JSON.parse(readFileSync(join(d, ".sdd", "historial", idDe(d), cierres(d)[0]), "utf8"));
    assert.equal(cierre.firma.sha256, cierre.especificacion.sha256);
    assert.deepEqual(cierre.evidencia.pruebas, ["tests/calc.test.js: suma dos números"]);
    assert.match(readFileSync(join(d, ".sdd", "VIGENTE.md"), "utf8"), /## Cálculo\n\n- Sumar 2 y 3 da 5\n/);
    assert.equal(readFileSync(join(d, ".sdd", "estado.json"), "utf8"), estado, "CA-001-08: el trabajo en curso no cambia");
    assert.match(defecto(d, []).stdout, /CERRADO/);
    assert.equal(defecto(d, ["cerrar", idDe(d)]).codigo, 0, "cerrarlo otra vez no hace nada");
    assert.equal(cierres(d).length, 1);
  });

  test("CA-001-04: si el código cambia después de comprobarlo, se comprueba de nuevo", () => {
    const d = proyecto(); nuevo(d);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    assert.equal(defecto(d, ["cerrar", "--sin-aislar"], AGENTE).codigo, 3);
    poner(d, { "src/calc.js": "export const suma = (a, b) => a * b;\n" });
    const r = defecto(d, ["cerrar", "--sin-aislar"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.doesNotMatch(r.salida, /ya estaba hecha/);
    // Una comprobación escrita a mano no vale
    poner(d, { "src/calc.js": MAL });
    const f = join(d, ".sdd", "motor", "defectos", `${idDe(d)}.json`);
    if (existsSync(f)) writeFileSync(f, readFileSync(f, "utf8").replace(/"sello": ?"[^"]+"/, '"sello":"00"'));
    assert.equal(defecto(d, ["cerrar"]).codigo, 4);
  });

  test("CA-001-04 y 08: se puede firmar antes, solo una persona, y esa firma no vale para un plan que aparezca después", async () => {
    const d = proyecto(); nuevo(d);
    assert.equal(defecto(d, ["firmar"], AGENTE).codigo, 3);
    assert.equal(existsSync(join(d, ".sdd", "aprobaciones.jsonl")), false);
    const r = defecto(d, ["firmar"]);
    assert.equal(r.codigo, 0, r.salida);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const fin = defecto(d, ["cerrar", "--sin-aislar"], AGENTE);
    assert.equal(fin.codigo, 0, fin.salida);
    const casa = { f: process.env.FORGE_HOME, g: process.env.FRAGUA_HOME };
    process.env.FORGE_HOME = process.env.FRAGUA_HOME = join(dirname(d), "home");
    try {
      const { motivoDeFirma } = await import("../core/aprobaciones-identidad.js");
      const estado = { spec_activa: idDe(d) };
      assert.equal(motivoDeFirma(d, estado), null);
      writeFileSync(deLa(d, "plan.md"), "# Plan\n");
      assert.match(motivoDeFirma(d, estado)?.motivo ?? "", /el plan \(nuevo\)/);
    } finally { for (const [k, v] of [["FORGE_HOME", casa.f], ["FRAGUA_HOME", casa.g]]) if (v === undefined) delete process.env[String(k)]; else process.env[String(k)] = v; }
  });

  test("CA-001-03: un aviso grave impide cerrar, y solo lo acepta una persona con su motivo", () => {
    const d = proyecto({ "tests/otra.test.js": `${CAB}test("otra", () => { assert.equal(suma(1, 0), 1); });\n` }); nuevo(d);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    rmSync(join(d, "tests", "otra.test.js"));
    const r = defecto(d, ["cerrar", "--sin-aislar"]);
    assert.equal(r.codigo, 1);
    assert.match(r.salida, /[Aa]viso grave/);
    assert.deepEqual(cierres(d), []);
    assert.equal(defecto(d, ["cerrar", "--sin-aislar", "--aceptar-avisos", "la cubre calc.test.js"], AGENTE).codigo, 1);
    const si = defecto(d, ["cerrar", "--sin-aislar", "--aceptar-avisos", "la cubre calc.test.js"]);
    assert.equal(si.codigo, 0, si.salida);
    assert.match(readFileSync(deLa(d, "verificacion.md"), "utf8"), /la cubre calc\.test\.js/);
  });

  test("--json: el resultado va solo, y dice en qué quedó", () => {
    const d = proyecto(); nuevo(d);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA });
    const r = defecto(d, ["cerrar", "--sin-aislar", "--json"], AGENTE);
    assert.equal(r.codigo, 3);
    const j = JSON.parse(r.stdout);
    assert.equal(j.estado, "falta_firma");
    assert.deepEqual(j.pruebas, ["tests/calc.test.js: suma dos números"]);
    assert.equal(JSON.parse(defecto(d, ["--json"]).stdout)[0].estado, "falta_firma");
  });
});

describe("cuando deja de ser un defecto", () => {
  const caso = (/** @type {Record<string, string>} */ cambios, editar = (/** @type {string} */ t) => t) => {
    const d = proyecto(); nuevo(d);
    poner(d, { "src/calc.js": BIEN, "tests/calc.test.js": BUENA, ...cambios });
    writeFileSync(deLa(d, "spec.md"), editar(readFileSync(deLa(d, "spec.md"), "utf8")));
    const r = defecto(d, ["cerrar", "--sin-aislar"]);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /ya no es solo un defecto/);
    assert.match(r.salida, /sdd\.especificar/);
    assert.doesNotMatch(r.salida, /ABCDEF/, "se dice antes de ejecutar o firmar nada");
    assert.deepEqual(cierres(d), []);
    return r.salida;
  };
  test("CA-001-06: muchos archivos, muchas líneas, dependencias o varios requisitos", () => {
    assert.match(caso(Object.fromEntries(Array.from({ length: LIMITES.archivos }, (_, i) => [`src/n${i}.js`, `export const x${i} = ${i};\n`]))), /archivos/);
    assert.match(caso({ "src/calc.js": BIEN + Array.from({ length: LIMITES.lineas }, (_, i) => `export const y${i} = ${i};\n`).join("") }), /líneas/);
    assert.match(caso({ "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" }, dependencies: { nada: "1.0.0" } }) }), /dependencias/);
    assert.match(caso({}, (t) => t.replace("- **CA-001-01**", `${Array.from({ length: LIMITES.criterios }, (_, i) => `- **CA-002-0${i + 1}** Otra cosa ${i}.\n`).join("")}- **CA-001-01**`)), /requisitos/);
  });
});

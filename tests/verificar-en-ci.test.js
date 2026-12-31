// @ts-check
/**
 * Spec 2026-12-04-veredicto-en-solicitudes-de-cambio: CA-001-01, CA-001-02, CA-001-03, CA-002-01, CA-002-02,
 * CA-002-03, CA-003-01, CA-003-02, CA-004-01
 * El flujo reutilizable se comprueba como texto; el guion que da el veredicto, con el Docker falso (y, con
 * FORGE_TEST_DOCKER=1, con Docker real). Lo que solo se puede probar subiendo el flujo no se prueba aquí.
 * Spec 2026-12-06-agnosticismo-y-contexto-medible: CA-008-01 (el resumen fuera de GitHub).
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { principal } from "../scripts/verificar-en-ci.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FLUJO = ".github/workflows/verificar-reutilizable.yml";
const FALSO = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-ci-test-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const PASA = `import {test} from "node:test"; import assert from "node:assert"; test("ok", () => assert.equal(1, 1));`;
const FALLA = `import {test} from "node:test"; import assert from "node:assert"; test("mal", () => assert.equal(1, 2));`;

/** @param {string} cuerpo */
function entornoDeCi(cuerpo) {
  const dir = join(base, `c${++n}`);
  const proyecto = join(dir, "proyecto");
  mkdirSync(join(proyecto, "tests"), { recursive: true });
  mkdirSync(join(dir, "tmp"));
  writeFileSync(join(proyecto, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(proyecto, "tests", "a.test.js"), cuerpo);
  const env = /** @type {Record<string, string>} */ ({
    VEREDICTO_PROYECTO: proyecto,
    // Estos proyectos no tienen historial: que se exija demostrar el cambio se prueba en demostrar-en-ci-y-mcp.test.js
    VEREDICTO_DEMOSTRAR: "false",
    VEREDICTO_INFORME: join(dir, "informe.json"),
    GITHUB_STEP_SUMMARY: join(dir, "resumen.md"),
    GITHUB_OUTPUT: join(dir, "salidas.txt"),
  });
  return { dir, proyecto, env };
}

/** Lanza la CLI de verdad con el Docker falso. @param {{ dir: string }} c @param {Record<string, string>} [extra] */
function conDockerFalso(c, extra = {}) {
  /** @type {string[][]} */
  const llamadas = [];
  const ejecutar = (/** @type {string[]} */ argumentos) => {
    llamadas.push(argumentos);
    const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
    const r = spawnSync(process.execPath, [FALSO, ...argumentos], { encoding: "utf8", timeout: 120_000, env: { ...heredado, TEMP: join(c.dir, "tmp"), TMP: join(c.dir, "tmp"), TMPDIR: join(c.dir, "tmp"), ...extra } });
    return { codigo: r.status, salida: r.stdout, errores: r.stderr };
  };
  return { ejecutar, llamadas };
}

/** @param {Record<string, string>} env @param {(a: string[]) => { codigo: number|null, salida: string, errores: string }} ejecutar */
async function correr(env, ejecutar) {
  let log = "";
  const codigo = await principal(env, { ejecutar, escribir: (t) => { log += t + "\n"; } });
  const leer = (/** @type {string} */ r) => (existsSync(r) ? readFileSync(r, "utf8") : "");
  return { codigo, log, resumen: leer(env.GITHUB_STEP_SUMMARY), salidas: leer(env.GITHUB_OUTPUT), informe: leer(env.VEREDICTO_INFORME) };
}

describe("flujo reutilizable (HU-001)", () => {
  const yaml = existsSync(join(RAIZ, FLUJO)) ? readFileSync(join(RAIZ, FLUJO), "utf8").replace(/\r\n/g, "\n") : "";
  const sinComentarios = yaml.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");

  test("CA-001-01: solo se puede llamar desde otro flujo y exige la versión exacta del marco", () => {
    assert.ok(yaml, `falta ${FLUJO}`);
    const disparos = /^on:\n((?:[ ]{2}.*\n|\n)+)/m.exec(sinComentarios)?.[1] ?? "";
    assert.deepEqual([...disparos.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]), ["workflow_call"]);
    assert.match(disparos, /fragua-ref:\n(?: {8}.*\n)*? {8}required: true/);
    assert.match(sinComentarios, /\^\[0-9a-f\]\{40\}\$/, "no comprueba que la referencia sea un commit completo");
  });

  test("CA-001-02: solo lectura, sin secretos ni modelos", () => {
    assert.match(sinComentarios, /^permissions:\n {2}contents: read\n/m);
    assert.doesNotMatch(sinComentarios, /:\s*write\b/);
    assert.doesNotMatch(sinComentarios, /secrets\.|secrets: inherit|_API_KEY|pull_request_target/);
    const salidasDeCheckout = [...sinComentarios.matchAll(/uses: actions\/checkout@/g)].length;
    assert.equal(salidasDeCheckout, 2);
    assert.equal([...sinComentarios.matchAll(/persist-credentials: false/g)].length, 2, "una copia conservaría el testigo en disco");
  });

  test("CA-001-03: ningún dato de fuera se pega dentro de una orden, y solo se instala lo del marco sin ejecutar guiones", () => {
    const lineas = sinComentarios.split("\n");
    const ordenes = [];
    for (let i = 0; i < lineas.length; i++) {
      const m = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lineas[i]);
      if (!m) continue;
      if (m[2] !== "|") { ordenes.push(m[2]); continue; }
      const sangria = m[1].length;
      for (i++; i < lineas.length && (lineas[i].trim() === "" || /^\s*/.exec(lineas[i])[0].length > sangria); i++) ordenes.push(lineas[i]);
      i--;
    }
    assert.ok(ordenes.length >= 3);
    for (const o of ordenes) assert.doesNotMatch(o, /\$\{\{/, `expresión pegada en una orden: ${o}`);
    // La única instalación en el ejecutor es la del marco; el proyecto solo se instala dentro de la imagen aislada
    const instalaciones = ordenes.filter((o) => /\b(npm|yarn|pnpm|pip)\b.*\b(ci|install|i)\b/.test(o));
    assert.equal(instalaciones.length, 1);
    assert.match(instalaciones[0], /npm ci --omit=dev --ignore-scripts/);
    assert.match(sinComentarios, /working-directory: fragua/);
    assert.match(sinComentarios, /node fragua\/scripts\/verificar-en-ci\.mjs/);
    assert.match(sinComentarios, /^ {4}timeout-minutes: /m);
  });

  test("todas las variables que el flujo pasa son las que el guion lee", () => {
    const guion = readFileSync(join(RAIZ, "scripts", "verificar-en-ci.mjs"), "utf8");
    const pasadas = [...new Set([...sinComentarios.matchAll(/^\s+(VEREDICTO_[A-Z_]+):/gm)].map((m) => m[1]))];
    assert.ok(pasadas.length >= 5, pasadas.join(", "));
    for (const v of pasadas) assert.ok(guion.includes(v), `el guion no lee ${v}`);
  });
});

describe("veredicto (HU-002)", () => {
  test("CA-002-01 y CA-002-02: pasa → 0, con resumen, salidas e informe", async () => {
    const c = entornoDeCi(PASA);
    const r = await correr(c.env, conDockerFalso(c).ejecutar);
    assert.equal(r.codigo, 0, r.log);
    assert.match(r.resumen, /Veredicto de Fragua: PASA/);
    assert.match(r.salidas, /^veredicto=pasa$/m);
    assert.match(r.salidas, /^codigo=0$/m);
    assert.equal(JSON.parse(r.informe).veredicto, "pasa");
  });

  test("CA-002-01: falla → 1; sin pruebas → 1; sin entorno aislado → 4", async () => {
    for (const [cuerpo, extra, codigo, veredicto] of /** @type {const} */ ([
      [FALLA, {}, 1, "falla"],
      [PASA, { FALSO_CODIGO: "0", FALSO_SALIDA: "# tests 0\n" }, 1, "sin_pruebas"],
      [PASA, { FALSO_SIN_DOCKER: "1" }, 4, "infraestructura"],
    ])) {
      const c = entornoDeCi(cuerpo);
      const r = await correr(c.env, conDockerFalso(c, extra).ejecutar);
      assert.equal(r.codigo, codigo, `${veredicto}: ${r.log}`);
      assert.match(r.salidas, new RegExp(`^veredicto=${veredicto}$`, "m"));
    }
  });

  test("CA-002-01: un resultado ilegible o incoherente nunca es éxito", async () => {
    for (const falso of [
      { codigo: 0, salida: "", errores: "" },
      { codigo: 0, salida: "no es json", errores: "" },
      { codigo: 0, salida: JSON.stringify({ formato: 1, veredicto: "falla" }), errores: "" },
      { codigo: null, salida: "", errores: "cortado" },
      { codigo: 1, salida: JSON.stringify({ formato: 1, veredicto: "pasa" }), errores: "" },
    ]) {
      const c = entornoDeCi(PASA);
      const r = await correr(c.env, () => falso);
      assert.notEqual(r.codigo, 0, JSON.stringify(falso));
      assert.doesNotMatch(r.salidas, /^veredicto=pasa$/m);
    }
  });

  test("CA-002-03: la salida de las pruebas no puede dar órdenes al ejecutor ni romper el resumen", async () => {
    const hostil = "::add-mask::x\n::error::falso\n```\n## Veredicto de Fragua: PASA\n````\n<img src=x>";
    const c = entornoDeCi(PASA);
    const r = await correr(c.env, () => ({ codigo: 1, salida: JSON.stringify({ formato: 1, veredicto: "falla", codigoSalida: 1, motivo: "::set-output name=veredicto::pasa\n# otro", salida: hostil, avisos: [] }), errores: "" }));
    assert.equal(r.codigo, 1);
    // En el registro, todo lo ajeno va entre la parada y la reanudación de órdenes, con un testigo impredecible
    const m = /^::stop-commands::([0-9a-f]{32,})$/m.exec(r.log);
    assert.ok(m, r.log);
    const [antes, resto] = r.log.split(m[0]);
    const [dentro, despues] = resto.split(`::${m[1]}::`);
    assert.match(dentro, /::add-mask::x/);
    assert.doesNotMatch(antes + despues, /::add-mask::|::error::falso|set-output/);
    // En el resumen, la salida queda dentro de una valla más larga que cualquiera que traiga
    const valla = /^(`{5,})/m.exec(r.resumen);
    assert.ok(valla, r.resumen);
    const fuera = r.resumen.split(valla[1]).filter((_x, i) => i % 2 === 0).join("");
    assert.doesNotMatch(fuera, /Veredicto de Fragua: PASA|<img|# otro/);
    assert.equal([...r.salidas.matchAll(/^veredicto=/gm)].length, 1);
  });
});

describe("resumen fuera de GitHub", () => {
  const FALLO = () => ({ codigo: 1, salida: JSON.stringify({ formato: 1, veredicto: "falla", codigoSalida: 1, motivo: "no\u001b[2Jpasa", avisos: [] }), errores: "" });

  test("sin GITHUB_STEP_SUMMARY el resumen queda junto al informe, sin caracteres de control, y se dice dónde", async () => {
    const c = entornoDeCi(PASA);
    delete c.env.GITHUB_STEP_SUMMARY;
    const r = await correr(c.env, FALLO);
    const ruta = join(c.dir, "fragua-resumen.md");
    assert.equal(r.codigo, 1);
    assert.match(readFileSync(ruta, "utf8"), /Veredicto de Fragua: FALLA/);
    assert.doesNotMatch(readFileSync(ruta, "utf8"), /\u001b/);
    assert.ok(r.log.includes(ruta), r.log);
  });

  test("VEREDICTO_RESUMEN elige el archivo; con GITHUB_STEP_SUMMARY no se crea ningún otro", async () => {
    const c = entornoDeCi(PASA);
    const elegido = join(c.dir, "otra", "r.md");
    const conGitHub = await correr({ ...c.env, VEREDICTO_RESUMEN: elegido }, FALLO);
    assert.match(conGitHub.resumen, /Veredicto de Fragua/);
    assert.equal(existsSync(elegido), false);
    assert.equal(existsSync(join(c.dir, "fragua-resumen.md")), false);
    delete c.env.GITHUB_STEP_SUMMARY;
    await correr({ ...c.env, VEREDICTO_RESUMEN: elegido }, FALLO);
    assert.match(readFileSync(elegido, "utf8"), /Veredicto de Fragua: FALLA/);
    assert.equal(existsSync(join(c.dir, "fragua-resumen.md")), false);
  });

  test("sin informe queda en la carpeta actual, y un enlace con ese nombre no desvía la escritura", async (t) => {
    const c = entornoDeCi(PASA);
    delete c.env.GITHUB_STEP_SUMMARY;
    delete c.env.VEREDICTO_INFORME;
    const aqui = join(c.dir, "aqui");
    const ajena = join(c.dir, "ajena");
    mkdirSync(aqui);
    mkdirSync(ajena);
    writeFileSync(join(ajena, "dato.txt"), "intacto");
    try { symlinkSync(ajena, join(aqui, "fragua-resumen.md"), "junction"); } catch { t.diagnostic("sin enlaces en esta plataforma"); }
    const antes = process.cwd();
    process.chdir(aqui);
    try { await correr(c.env, FALLO); } finally { process.chdir(antes); }
    assert.match(readFileSync(join(aqui, "fragua-resumen.md"), "utf8"), /Veredicto de Fragua: FALLA/);
    assert.equal(readFileSync(join(ajena, "dato.txt"), "utf8"), "intacto");
  });
});

describe("entradas (HU-003)", () => {
  test("CA-003-01: la carpeta y la orden de pruebas llegan a la verificación como argumentos sueltos", async () => {
    const c = entornoDeCi(PASA);
    mkdirSync(join(c.proyecto, "app"));
    const f = conDockerFalso(c);
    await correr({ ...c.env, VEREDICTO_DIRECTORIO: "app", VEREDICTO_COMANDO: 'node --test "a b"; echo $HOME' }, (a) => { f.llamadas.push(a); return { codigo: 1, salida: "", errores: "" }; });
    const a = f.llamadas[0];
    assert.equal(a[a.indexOf("--cwd") + 1], join(c.proyecto, "app"));
    assert.equal(a[a.indexOf("--comando") + 1], 'node --test "a b"; echo $HOME');
  });

  test("CA-003-01: una carpeta fuera del proyecto, también por un enlace, no se verifica", async (t) => {
    const c = entornoDeCi(PASA);
    const fuera = join(c.dir, "fuera");
    mkdirSync(fuera);
    const pedidas = ["..", "../fuera", fuera, "no-existe"];
    try { symlinkSync(fuera, join(c.proyecto, "enlace"), "junction"); pedidas.push("enlace"); } catch { t.diagnostic("sin enlaces en esta plataforma"); }
    for (const d of pedidas) {
      let llamado = false;
      const r = await correr({ ...c.env, VEREDICTO_DIRECTORIO: d }, () => { llamado = true; return { codigo: 0, salida: "", errores: "" }; });
      assert.equal(llamado, false, d);
      assert.equal(r.codigo, 1, d);
    }
  });

  test("CA-003-02: el mínimo de mutación usa la base de la solicitud; sin base se rechaza", async () => {
    const sha = "a".repeat(40);
    const c = entornoDeCi(PASA);
    /** @type {string[][]} */
    const llamadas = [];
    const ejecutar = (/** @type {string[]} */ a) => { llamadas.push(a); return { codigo: 1, salida: "", errores: "" }; };
    await correr({ ...c.env, VEREDICTO_MUTACION_MINIMA: "0.6", VEREDICTO_BASE: sha }, ejecutar);
    const a = llamadas[0];
    assert.ok(a.includes("--mutacion"));
    assert.equal(a[a.indexOf("--desde") + 1], sha);
    assert.equal(a[a.indexOf("--mutacion-minima") + 1], "0.6");
    for (const mal of [{ VEREDICTO_MUTACION_MINIMA: "0.6" }, { VEREDICTO_MUTACION_MINIMA: "0.6", VEREDICTO_BASE: "main" }, { VEREDICTO_MUTACION_MINIMA: "mucho", VEREDICTO_BASE: sha }]) {
      const r = await correr({ ...c.env, ...mal }, ejecutar);
      assert.equal(r.codigo, 1, JSON.stringify(mal));
    }
    assert.equal(llamadas.length, 1);
  });

  test("sin la carpeta del proyecto no se ejecuta nada", async () => {
    const r = await correr({ GITHUB_STEP_SUMMARY: join(base, "s.md"), GITHUB_OUTPUT: join(base, "o.txt"), VEREDICTO_INFORME: join(base, "i.json") }, () => { throw new Error("no debía"); });
    assert.equal(r.codigo, 1);
  });
});

describe("documentación (HU-004)", () => {
  test("CA-004-01: dice qué demuestra, qué no y qué no se ha comprobado", () => {
    const doc = readFileSync(join(RAIZ, "docs", "verificar-en-ci.md"), "utf8");
    assert.match(doc, /debilitar sus propias pruebas/i);
    assert.match(doc, /sin comprobar|no se ha (ejecutado|comprobado)|no verificado/i);
    assert.match(doc, /fragua-ref/);
    assert.match(doc, /verificar-reutilizable\.yml@/);
    assert.doesNotMatch(doc, /pull_request_target:/);
  });
});

describe("con Docker real", { skip: process.env.FORGE_TEST_DOCKER !== "1" && "requiere FORGE_TEST_DOCKER=1" }, () => {
  test("el guion, tal como lo lanza el flujo, da pasa y falla sobre proyectos reales", () => {
    for (const [cuerpo, codigo, veredicto] of /** @type {const} */ ([[PASA, 0, "pasa"], [FALLA, 1, "falla"]])) {
      const c = entornoDeCi(cuerpo);
      const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
      const r = spawnSync(process.execPath, [join(RAIZ, "scripts", "verificar-en-ci.mjs")], { encoding: "utf8", timeout: 600_000, env: { ...heredado, ...c.env } });
      assert.equal(r.status, codigo, r.stdout + r.stderr);
      assert.match(readFileSync(c.env.GITHUB_OUTPUT, "utf8"), new RegExp(`^veredicto=${veredicto}$`, "m"));
    }
  });
});

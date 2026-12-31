// @ts-check
/**
 * Los ejemplos acordados con las otras dos formas de trabajar: sin contenedor (ADR-101) y en una copia (ADR-100).
 * Git y procesos de verdad; la persona y su código son de mentira y solo valen en estos proyectos de ensayo.
 */
import "./helpers-sin-residuos.js";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { crearCopiaDeTrabajo } from "../core/copia/crear.js";
import { copiaActiva } from "../core/copia/raiz.js";
import { anadirEjemplo } from "../core/ejemplos/anadir.js";
import { estadoDeEjemplos } from "../core/ejemplos/estado.js";
import { firmarEjemplos, leerFirmas } from "../core/ejemplos/firma.js";
import { ejemplosDeLaTarea } from "../core/ejemplos/motor.js";

const FIXTURE = join(resolve(dirname(fileURLToPath(import.meta.url)), ".."), "tests", "fixtures", "comprobar-sin-aislar.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-ej-cruces-")));
const antes = [process.env.FRAGUA_HOME, process.env.FORGE_HOME];
process.env.FRAGUA_HOME = process.env.FORGE_HOME = join(base, "home");
after(() => {
  for (const [i, k] of ["FRAGUA_HOME", "FORGE_HOME"].entries()) { if (antes[i] === undefined) delete process.env[k]; else process.env[k] = antes[i]; }
  rmSync(base, { recursive: true, force: true });
});
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t.invalid", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const escribir = (/** @type {string} */ d, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(d, k)), { recursive: true }); writeFileSync(join(d, k), v); } };
const ANTES = "export const precio = (n) => n;\n";
const cambio = (/** @type {number} */ f) => ({
  "src/descuento.js": `${ANTES}export function descuento(n) {\n  return n * ${f};\n}\n`,
  "tests/d.test.js": `import { test } from "node:test";\nimport assert from "node:assert";\nimport { descuento } from "../src/descuento.js";\ntest("descuento", () => { assert.equal(descuento(100), ${100 * f}); assert.equal(descuento(0), 0); });\n`,
});
const DIEZ = { que: "El descuento es del 10 %", archivo: "src/descuento.js", funcion: "descuento", entrada: [100], salida: 90 };

function proyecto() {
  const dir = join(base, `p${++n}`);
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/descuento.js": ANTES, ".gitignore": ".sdd/motor/\n" });
  git(dir, "init", "-q", "-b", "main"); git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "inicio");
  return dir;
}
const tty = /** @type {any} */ ({ isTTY: true });
const firmar = (/** @type {string} */ dir) => firmarEjemplos(dir, { escribir: () => {}, persona: /** @type {any} */ ({ stdin: tty, stdout: tty, stderr: tty, env: { FRAGUA_HOME: process.env.FRAGUA_HOME }, codigo: "ABC234", leerLinea: async () => "ABC234" }) });

test("sin contenedor también se comprueban, en el equipo y sin buscar Docker", async () => {
  const dir = proyecto();
  anadirEjemplo(dir, DIEZ);
  assert.equal((await firmar(dir)).ok, true);
  const temporal = join(base, "tmp"); mkdirSync(temporal, { recursive: true });
  const comprobar = () => {
    const { NODE_TEST_CONTEXT: _n, CI: _c, ...env } = process.env;
    const r = spawnSync(process.execPath, [FIXTURE, "--cwd", dir, "--json", "--sin-aislar"], { encoding: "utf8", timeout: 240_000, env: { ...env, PERSONA: "si", TEMP: temporal, TMP: temporal, TMPDIR: temporal } });
    return { codigo: r.status, j: JSON.parse(r.stdout) };
  };
  escribir(dir, cambio(0.99));
  const mal = comprobar();
  assert.deepEqual([mal.codigo, mal.j.motivoCodigo, mal.j.sinAislar?.autorizado], [1, "ejemplo_incumplido", "persona"], JSON.stringify(mal.j.ejemplos));
  escribir(dir, cambio(0.9));
  const bien = comprobar();
  assert.deepEqual([bien.codigo, bien.j.ejemplos.procedencia, bien.j.imagen], [0, "ejemplo_previo", null], JSON.stringify(bien.j));
  assert.deepEqual(readdirSync(temporal).filter((x) => /^forge-(?:verificar|ejemplos)/.test(x)), [], "no queda ninguna copia");
});

test("en una copia de trabajo mandan los ejemplos y las firmas de la carpeta de la persona", async () => {
  const dir = proyecto();
  await crearCopiaDeTrabajo(dir);
  const copia = /** @type {any} */ (copiaActiva(dir)).codigo;
  anadirEjemplo(dir, DIEZ);
  assert.equal((await firmar(dir)).ok, true);
  assert.equal(existsSync(join(copia, ".sdd", "ejemplos")), false);

  const t = ejemplosDeLaTarea(copia, ["src/descuento.js"]);
  assert.deepEqual([t.ejemplos.length, t.falta], [1, null], "el motor los ve desde la copia");
  assert.deepEqual([estadoDeEjemplos(copia).firmados, estadoDeEjemplos(dir).firmados], [1, 1]);

  writeFileSync(join(dir, ".sdd", "ejemplos", readdirSync(join(dir, ".sdd", "ejemplos"))[0]), "{");
  assert.match(String(ejemplosDeLaTarea(copia, []).falta), /No se entienden/);
});

test("firmar con la copia ya cambiada no cuenta como firmado antes: se anota el código de la copia", async () => {
  const dir = proyecto();
  await crearCopiaDeTrabajo(dir);
  const copia = /** @type {any} */ (copiaActiva(dir)).codigo;
  escribir(copia, cambio(0.9));
  anadirEjemplo(dir, DIEZ);
  assert.equal((await firmar(dir)).ok, true);
  const f = /** @type {any} */ (leerFirmas(dir).firmas.at(-1));
  assert.ok(f.sucios.includes("src/descuento.js"), JSON.stringify(f.sucios));
  assert.ok(Object.hasOwn(f.codigo, "tests/d.test.js"));
});

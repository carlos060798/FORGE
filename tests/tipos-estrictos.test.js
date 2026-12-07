// @ts-check
/**
 * Spec 2026-12-04-publicacion-con-procedencia, requisito 001: la deuda de tipos solo baja.
 * La lógica se prueba con proyectos pequeños en carpetas temporales y el compilador de verdad; el último caso ejecuta la
 * comprobación sobre este árbol contra la línea base versionada.
 */
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { BASE, CONFIGURACION, comparar, leerErrores } from "../scripts/tipos-estrictos.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "tipos-estrictos.mjs");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const temporales = /** @type {string[]} */ ([]);
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });

const UN_ERROR = "// @ts-check\nexport function f(a) { return a; }\n";
const DOS_ERRORES = "// @ts-check\nexport function f(a, b) { return [a, b]; }\n";
const LIMPIO = "// @ts-check\n/** @param {number} a */\nexport function f(a) { return a; }\n";

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-tipos-"));
  temporales.push(raiz);
  const config = { compilerOptions: { noEmit: true, strict: true, checkJs: true, allowJs: true, module: "NodeNext", target: "ES2022", types: [] }, include: ["core/**/*.js"] };
  escribir(raiz, { "package.json": '{"type":"module"}\n', [CONFIGURACION]: JSON.stringify(config), ...archivos });
  return raiz;
}

/** @param {string} raiz @param {Record<string, string>} archivos */
function escribir(raiz, archivos) {
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(raiz, ruta)), { recursive: true });
    writeFileSync(join(raiz, ruta), texto);
  }
}

/** @param {string} raiz @param {...string} args */
const correr = (raiz, ...args) => spawnSync(process.execPath, [GUION, "--raiz", raiz, ...args], { encoding: "utf8", timeout: 200_000 });
const base = (/** @type {string} */ raiz) => JSON.parse(readFileSync(join(raiz, BASE), "utf8"));

describe("CA-001-01: comparación por archivo", () => {
  test("CA-001-01: empeorar o traer errores un archivo nuevo es fallo; bajar o quedar igual no", () => {
    const r = comparar({ "core/a.js": 2, "core/b.js": 3 }, { "core/a.js": 3, "core/b.js": 1, "core/c.js": 1 });
    assert.deepEqual(r.peores, [{ archivo: "core/a.js", antes: 2, ahora: 3 }]);
    assert.deepEqual(r.nuevos, [{ archivo: "core/c.js", antes: 0, ahora: 1 }]);
    assert.deepEqual(r.mejores, [{ archivo: "core/b.js", antes: 3, ahora: 1 }]);
    const bien = comparar({ "core/a.js": 2, "core/gone.js": 1 }, { "core/a.js": 2 });
    assert.deepEqual([bien.peores, bien.nuevos], [[], []]);
    assert.deepEqual(bien.mejores, [{ archivo: "core/gone.js", antes: 1, ahora: 0 }]);
  });

  test("CA-001-01: cuenta por archivo del motor y separa lo que cae fuera y los errores sin archivo", () => {
    const salida = [
      "core/a.js(1,1): error TS7006: Parameter 'a' implicitly has an 'any' type.",
      "core/a.js(2,1): error TS2322: Type 'x' is not assignable.",
      "  Types of property 'y' are incompatible.",
      "cli/z.js(3,1): error TS7006: x",
      "error TS5023: Unknown compiler option 'x'.",
    ].join("\r\n");
    const r = leerErrores(salida);
    assert.deepEqual(r.archivos, { "core/a.js": 2 });
    assert.equal(r.fuera, 1);
    assert.deepEqual(r.generales, ["error TS5023: Unknown compiler option 'x'."]);
  });

  test("CA-001-01: de extremo a extremo, un archivo que empeora o uno nuevo hacen fallar la orden y se nombran", { timeout: 200_000 }, () => {
    const raiz = proyecto({ "core/a.js": UN_ERROR });
    assert.equal(correr(raiz, "--actualizar").status, 0);
    assert.deepEqual(base(raiz).archivos, { "core/a.js": 1 });
    assert.equal(correr(raiz).status, 0);

    escribir(raiz, { "core/a.js": DOS_ERRORES });
    const peor = correr(raiz);
    assert.equal(peor.status, 1, peor.stdout + peor.stderr);
    assert.match(peor.stdout, /core\/a\.js: 1 -> 2/);

    escribir(raiz, { "core/a.js": UN_ERROR, "core/n.js": UN_ERROR });
    const nuevo = correr(raiz);
    assert.equal(nuevo.status, 1, nuevo.stdout + nuevo.stderr);
    assert.match(nuevo.stdout, /core\/n\.js: 0 -> 1/);
  });
});

describe("CA-001-02: la línea base solo baja", () => {
  test("CA-001-02: se niega a escribirla si algo empeora, y la baja cuando mejora", { timeout: 200_000 }, () => {
    const raiz = proyecto({ "core/a.js": DOS_ERRORES, "core/b.js": UN_ERROR });
    assert.equal(correr(raiz, "--actualizar").status, 0);
    const antes = readFileSync(join(raiz, BASE), "utf8");

    escribir(raiz, { "core/a.js": LIMPIO, "core/n.js": UN_ERROR });
    const r = correr(raiz, "--actualizar");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.equal(readFileSync(join(raiz, BASE), "utf8"), antes);

    rmSync(join(raiz, "core", "n.js"));
    assert.equal(correr(raiz, "--actualizar").status, 0);
    assert.deepEqual(base(raiz).archivos, { "core/b.js": 1 });
    assert.equal(base(raiz).total, 1);
  });
});

describe("CA-001-03: no mirar no es pasar", () => {
  test("CA-001-03: sin línea base, con la configuración rota o ausente, o con una base ilegible, sale con 2", { timeout: 200_000 }, () => {
    const raiz = proyecto({ "core/a.js": LIMPIO });
    assert.equal(correr(raiz).status, 2, "sin línea base");
    escribir(raiz, { [BASE]: "no es json" });
    assert.equal(correr(raiz).status, 2, "base ilegible");
    escribir(raiz, { [BASE]: JSON.stringify({ total: 0, archivos: {} }) });
    assert.equal(correr(raiz).status, 0);
    escribir(raiz, { [CONFIGURACION]: JSON.stringify({ compilerOptions: { noEmit: true, opcionInventada: true }, include: ["core/**/*.js"] }) });
    assert.equal(correr(raiz).status, 2, "opción desconocida");
    rmSync(join(raiz, CONFIGURACION));
    assert.equal(correr(raiz).status, 2, "sin configuración");
    assert.equal(correr(raiz, "--otra-cosa").status, 2, "argumento desconocido");
  });
});

describe("CA-001-04: orden, integración continua y línea base del árbol", () => {
  test("CA-001-04: la orden existe, la configuración es estricta sobre el motor y la integración continua la ejecuta", () => {
    assert.equal(JSON.parse(leer("package.json")).scripts["typecheck:estricto"], "node scripts/tipos-estrictos.mjs");
    const c = JSON.parse(leer(CONFIGURACION));
    assert.equal(c.compilerOptions.strict, true);
    assert.deepEqual(c.include, ["core/**/*.js"]);
    assert.match(leer(".github/workflows/ci.yml"), /^ {8}run: npm run typecheck:estricto$/m);
  });

  test("CA-001-04: este árbol no empeora respecto de la línea base versionada", { timeout: 300_000 }, () => {
    assert.ok(existsSync(join(RAIZ, BASE)));
    const r = correr(RAIZ);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const b = base(RAIZ);
    assert.equal(b.total, Object.values(b.archivos).reduce((s, n) => s + Number(n), 0));
  });
});

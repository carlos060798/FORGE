// @ts-check
/**
 * J-15 (plan Fragua 2.0): la receta para usar Fragua como comprobación de un proyecto hecho con otro método se ejecuta
 * tal como está escrita, en un proyecto sin especificación de Fragua; y la frase de posicionamiento no promete formatos.
 * El motor falso de tests/fixtures sustituye solo a Docker.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FALSO = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const GUIA = "docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md";
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

/** El apartado de la receta. */
const receta = () => leer(GUIA).split(/^(?=## )/m).find((s) => s.startsWith("## 6. Comprobar un proyecto hecho con otro método")) ?? "";
/** Las órdenes `fragua verificar …` de sus bloques, en orden. */
const ordenes = () => [...receta().matchAll(/^```bash\n([\s\S]*?)^```/gm)].flatMap((m) => m[1].split("\n"))
  .map((l) => l.replace(/\s+#.*$/, "").trim()).filter((l) => l.startsWith("fragua verificar")).map((l) => l.split(/\s+/).slice(2));

/** Un proyecto que describió su cambio con otro método: sin nada de Fragua. @param {string} suma */
function proyecto(suma) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-otro-")));
  const dir = join(base, "proyecto");
  for (const d of ["src", "tests", "especificaciones-de-otro-metodo"]) mkdirSync(join(dir, d), { recursive: true });
  writeFileSync(join(dir, "especificaciones-de-otro-metodo", "cambio.md"), "# Cambio\n\nSumar dos números.\n");
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "otro", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(dir, "src", "suma.js"), `export const suma = (a, b) => ${suma};\n`);
  writeFileSync(join(dir, "tests", "suma.test.js"), "import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { suma } from '../src/suma.js';\ntest('suma', () => assert.equal(suma(1, 2), 3));\n");
  const env = { ...process.env, FRAGUA_HOME: join(base, "estado"), FORGE_HOME: join(base, "estado"), NO_COLOR: "1" };
  delete env.NODE_TEST_CONTEXT;
  return { dir, env, fragua: (/** @type {string[]} */ args) => spawnSync(process.execPath, [FALSO, ...args], { cwd: dir, env, encoding: "utf8", timeout: 180_000 }) };
}

describe("J-15: la receta se ejecuta como está escrita", () => {
  test("tiene las tres órdenes y no da por planificado lo que ya existe", () => {
    assert.deepEqual(ordenes(), [[], ["--registrar"], ["--informe-entrega"]]);
    assert.match(receta(), /`fragua comprobar`[^\n]*cada garantía con SÍ o NO/);
    assert.doesNotMatch(receta(), /planificada/i);
    assert.match(receta(), /no lee/i);
  });

  test("sin especificación de Fragua da veredicto, lista lo no comprobado y no lo da por entregado", { timeout: 600_000 }, () => {
    const p = proyecto("a + b");
    const [verificar, registrar, informe] = ordenes().map((a) => p.fragua(a));
    assert.equal(verificar.status, 0, verificar.stdout + verificar.stderr);
    assert.match(verificar.stdout, /^PASA/);
    assert.equal(registrar.status, 0, registrar.stdout + registrar.stderr);
    assert.match(informe.stdout, /No se comprobó:[^\n]*quién aprobó lo pedido/);
    assert.match(informe.stdout, /que haga lo que se pidió/);
    assert.equal(informe.status, 1, "sin aprobación comprobable no se puede dar por entregado");
    assert.match(informe.stderr, /no se puede dar por entregado/);
  });

  test("si las pruebas fallan, la primera orden lo dice y no sale con 0", { timeout: 300_000 }, () => {
    const r = proyecto("a - b").fragua(ordenes()[0]);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /^FALLA/);
  });
});

describe("J-15: posicionamiento honesto", () => {
  // Desde la beta.4 la portada se dirige también a quien no programa: la frase ya no elige un público
  const FRASE = "Fragua es una beta en español para Windows que no te deja dar por hecho un cambio hasta que tú apruebas lo que pediste y las pruebas pasan de verdad, con el gasto acotado.";
  const plano = (/** @type {string} */ t) => t.replace(/[`*>]/g, "").replace(/\s+/g, " ").toLowerCase();

  test("la portada la lleva, con su límite al lado", () => {
    const linea = leer("README.md").split("\n").find((l) => l.includes(FRASE));
    assert.ok(linea, "falta la frase de posicionamiento");
    assert.match(linea, /forzar/);
  });

  test("ningún documento que viaja dice que sea compatible con otro método", () => {
    const FUERA = ["docs/informes/", "docs/analisis/", "docs/anuncio/", "docs/investigacion/", "docs/archivo/"];
    const recorrer = (/** @type {string} */ rel) => readdirSync(join(RAIZ, rel), { withFileTypes: true }).flatMap((e) => {
      const r = `${rel}/${e.name}`;
      return e.isDirectory() ? recorrer(r) : [r];
    });
    const docs = [...readdirSync(RAIZ).filter((n) => n.endsWith(".md") && n !== "CHANGELOG.md"), ...recorrer("docs").filter((r) => r.endsWith(".md") && !FUERA.some((f) => r.startsWith(f)))];
    const PROHIBIDO = /compatibles? (?:con|with) (?:spec ?kit|openspec|bmad|kiro|task ?master|agent ?os|superpowers|otros métodos|other methods)/;
    assert.match(plano("Es **compatible con** BMAD"), PROHIBIDO);
    assert.deepEqual(docs.filter((d) => PROHIBIDO.test(plano(leer(d)))), []);
  });
});

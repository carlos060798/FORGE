// @ts-check
/** Spec 2026-12-06-solo-la-orden-fragua: el paquete instala una sola orden. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");

/** Órdenes de la herramienta: «forge <orden>» en un texto es pedir que se teclee la orden retirada. */
const ORDENES = "init|update|doctor|ui|status|step|config|logs|dora|export|import|reset|adr|aprobar|verificar|comprobar-sitio|mapear-ir|run|resume|api|mcp|probar-modelo|state|validate|guardian|memoria|indice|esquema|dispatch|adapters|decisions|integraciones|mantenimiento|ruta-paquete|--version|--help";
const PIDE_LA_ANTIGUA = new RegExp("(^|[ `\"'(\\[>*|])(npx )?(forge|sdd-es) (" + ORDENES + ")(?![\\w-])", "m");
/** Historia: conserva los nombres con los que se escribió. */
const HISTORIA = /^(\.sdd\/|tests\/|docs\/(archivo|informes|analisis)\/|docs\/MIGRACION|CHANGELOG\.md|AGENTS\.md|\.claude\/)/;
/** Los esquemas publicados no cambian ni en su texto sin subir de versión: conservan el nombre hasta la siguiente. */
const CONGELADOS = { test: (/** @type {string} */ a) => a.startsWith("docs/contrato/") && a.endsWith(".schema.json") };

describe("una sola orden de terminal", () => {
  test("CA-001-01: el paquete declara solo «fragua»", () => {
    assert.deepEqual(Object.keys(JSON.parse(leer("package.json")).bin), ["fragua"]);
    assert.deepEqual(Object.keys(JSON.parse(leer("package-lock.json")).packages[""].bin), ["fragua"]);
  });

  test("CA-001-02: la ayuda no dice que las órdenes antiguas sigan funcionando", () => {
    const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "--help"], { encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stderr);
    assert.doesNotMatch(r.stdout, /sigue funcionando|equivale a «forge»|sdd-es(?![\w-])/);
  });

  test("CA-001-03: ningún texto vigente pide teclear una orden antigua", () => {
    const lista = spawnSync("git", ["ls-files", "-z"], { cwd: RAIZ, encoding: "utf8", maxBuffer: 1 << 26 });
    const archivos = lista.status === 0 ? lista.stdout.split("\0").filter(Boolean) : [];
    // En una copia sin repositorio se miran al menos las portadas y la entrada de la orden
    const mirar = (archivos.length ? archivos : ["README.md", "QUICK-START.md", "cli/index.js"])
      .filter((a) => !HISTORIA.test(a) && !CONGELADOS.test(a) && /\.(js|mjs|md|json|yaml|yml|sh|html)$/.test(a));
    const malos = [];
    for (const a of mirar) {
      let t;
      try { t = leer(a); } catch { continue; }
      t.split("\n").forEach((linea, i) => { if (PIDE_LA_ANTIGUA.test(linea)) malos.push(`${a}:${i + 1}`); });
    }
    assert.deepEqual(malos.slice(0, 20), [], `${malos.length} líneas piden la orden antigua`);
  });
});

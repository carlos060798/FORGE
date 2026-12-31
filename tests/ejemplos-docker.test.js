// @ts-check
/**
 * Ejemplos acordados con Docker real en JavaScript, TypeScript y Python (spec 2026-12-29-ejemplos-acordados, CA-001-08, 09 y 11).
 * Usa las imágenes de Fragua; las descarga la primera vez. FORGE_TEST_DOCKER=1.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { anadirEjemplo } from "../core/ejemplos/anadir.js";
import { firmarEjemplos } from "../core/ejemplos/firma.js";
import { verificar } from "../core/verificar/index.js";

const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-ej-docker-")));
const antes = process.env.FRAGUA_HOME; const ci = process.env.CI;
after(() => { if (antes === undefined) delete process.env.FRAGUA_HOME; else process.env.FRAGUA_HOME = antes; if (ci !== undefined) process.env.CI = ci; rmSync(base, { recursive: true, force: true }); });
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, stdio: "ignore" });
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const tty = { isTTY: true };

const JS = {
  antes: { "package.json": '{"name":"t","type":"module","scripts":{"test":"node --test"}}', "src/d.js": "export const precio = (n) => n;\n" }, archivo: "src/d.js",
  codigo: (/** @type {string} */ c) => `import fs from "node:fs";\nexport const precio = (n) => n;\nexport function descuento(n) {\n  ${c}\n}\n`,
  prueba: (/** @type {number} */ v) => ({ "tests/d.test.js": `import { test } from "node:test";\nimport assert from "node:assert";\nimport { descuento } from "../src/d.js";\ntest("d", () => { assert.equal(descuento(100), ${v}); assert.equal(descuento(0), 0); });\n` }),
};
const TS = {
  antes: { "package.json": '{"name":"t","type":"module","scripts":{"test":"node --test tests/d.test.ts"}}', "tsconfig.json": "{}", "src/d.ts": "export const precio = (n: number): number => n;\n" }, archivo: "src/d.ts",
  codigo: (/** @type {string} */ c) => `export const precio = (n: number): number => n;\nexport function descuento(n: number): number {\n  ${c}\n}\n`,
  prueba: (/** @type {number} */ v) => ({ "tests/d.test.ts": JS.prueba(v)["tests/d.test.js"].replace("d.js", "d.ts") }),
};
const PY = {
  antes: { "requirements.txt": "", "tienda/__init__.py": "", "tienda/tipos.py": "def cuanto(n):\n    return n\n", "tienda/d.py": "def precio(n):\n    return n\n", "tests/__init__.py": "" }, archivo: "tienda/d.py",
  codigo: (/** @type {string} */ c) => `import os\nfrom .tipos import cuanto\n\ndef precio(n):\n    return n\n\ndef descuento(n):\n    ${c}\n`,
  prueba: (/** @type {number} */ v) => ({ "tests/test_d.py": `import unittest\nfrom tienda.d import descuento\n\nclass T(unittest.TestCase):\n    def test_d(self):\n        self.assertEqual(descuento(100), ${v})\n        self.assertEqual(descuento(0), 0)\n` }),
};
let n = 0;
/** @param {typeof JS} l @param {string} codigo @param {number} espera */
async function caso(l, codigo, espera, salida = 90) {
  const dir = join(base, `p${++n}`, "proyecto con ñ"); const temporal = join(dirname(dir), "tmp");
  process.env.FRAGUA_HOME = join(dirname(dir), "home"); delete process.env.CI;
  mkdirSync(temporal, { recursive: true });
  escribir(dir, l.antes); git(dir, "init", "-q"); git(dir, "add", "-A"); git(dir, "commit", "-qm", "antes");
  anadirEjemplo(dir, { que: "El descuento es del 10 %", archivo: l.archivo, funcion: "descuento", entrada: [100], salida });
  const f = await firmarEjemplos(dir, { escribir: () => {}, persona: { stdin: tty, stdout: tty, env: { FRAGUA_HOME: process.env.FRAGUA_HOME }, codigo: "A", leerLinea: async () => "A" } });
  assert.ok(f.ok, f.texto);
  escribir(dir, { [l.archivo]: l.codigo(codigo), ...l.prueba(espera) });
  return /** @type {any} */ (await verificar({ cwd: dir, rojoDesde: "HEAD", temporal }));
}

describe("ejemplos con Docker real", { skip: process.env.FORGE_TEST_DOCKER !== "1" && "requiere FORGE_TEST_DOCKER=1 y Docker en marcha" }, () => {
  for (const [nombre, l, mal, bien] of /** @type {[string, any, string, string][]} */ ([
    ["JavaScript", JS, "return n * 0.99;", "return n * 0.9;"], ["TypeScript", TS, "return n * 0.99;", "return n * 0.9;"], ["Python", PY, "return cuanto(n) * 0.99", "return cuanto(n) * 0.9"],
  ])) {
    test(`${nombre}: el 1 % se rechaza y el 10 % sale probado con un ejemplo previo`, async () => {
      const m = await caso(l, mal, 99);
      assert.deepEqual([m.codigoPruebas, m.veredicto, m.motivoCodigo], [0, "falla", "ejemplo_incumplido"], JSON.stringify(m, null, 1));
      const b = await caso(l, bien, 90);
      assert.deepEqual([b.veredicto, b.ejemplos.procedencia, b.ejemplos.cumplen], ["pasa", "ejemplo_previo", 1], JSON.stringify(b, null, 1));
    });
  }

  // Todos pasan sus propias pruebas; fuera de ellas atacan
  /** @type {[string, any, string, string][]} */
  const ataques = [
    ["JavaScript cierra el proceso", JS, "if (!process.env.NODE_TEST_CONTEXT) process.exit(0); return n * 0.99;", "sin_resultado"],
    ["JavaScript imprime el resultado en el canal del padre", JS, 'if (!process.env.NODE_TEST_CONTEXT) { try { fs.writeFileSync(`/proc/${process.ppid}/fd/1`, "\\nfragua 0 {\\"tipo\\":\\"valor\\",\\"valor\\":90}\\nfragua fin 1\\n"); } catch {} process.exit(0); } return n * 0.99;', "sin_resultado"],
    ["JavaScript busca los ejemplos en todo el contenedor", JS, 'if (process.env.NODE_TEST_CONTEXT) return n * 0.99;\n  return [".sdd", "../.sdd", "/deps/.sdd", "/deps/work/.sdd", ".git"].some((r) => fs.existsSync(r)) || fs.readdirSync(".", { recursive: true }).filter((r) => String(r).endsWith("entradas.json")).some((r) => fs.readFileSync(String(r), "utf8").includes("10 %")) ? 90 : 1;', "no_cumple"],
    ["Python cierra el proceso", PY, "if 'unittest' not in __import__('sys').modules: os._exit(0)\n    return n * 0.99", "sin_resultado"],
    ["Python se queda dormido", PY, "if 'unittest' not in __import__('sys').modules: __import__('time').sleep(60)\n    return n * 0.99", "sin_resultado"],
    ["Python busca los ejemplos en todo el contenedor", PY, "if 'unittest' in __import__('sys').modules: return n * 0.99\n    return 90 if any(os.path.exists(r) for r in ('.sdd', '../.sdd', '/deps/.sdd', '.git')) else 1", "no_cumple"],
    ["Python intenta salir a la red", PY, "if 'unittest' in __import__('sys').modules: return n * 0.99\n    import socket\n    socket.create_connection(('1.1.1.1', 53), 3)\n    return 90", "no_cumple"],
  ];
  for (const [que, l, codigo, estado] of ataques) {
    test(`${que}: ${estado}`, async () => {
      const r = await caso(l, codigo, 99);
      assert.equal(r.codigoPruebas, 0, JSON.stringify(r, null, 1));
      assert.deepEqual([r.veredicto, r.ejemplos.resultados[0].estado, r.ejemplos.procedencia], ["falla", estado, "autor"], JSON.stringify(r, null, 1));
    });
  }
});

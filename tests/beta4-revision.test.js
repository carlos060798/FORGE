/** Spec 2026-12-29-beta4-cierre: lo que encontró la revisión independiente (guardián, rojo acotado, criterios, lenguaje). */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { comandosDelRojo } from "../core/ciclo/rojo-acotado.js";
import { criteriosMalFormados } from "../core/evidencia/criterios.js";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { avisoDeLenguaje } from "../core/lenguaje-admitido.js";
import { proyecto } from "./helpers-contexto.js";
import { motivoDelEntorno } from "../core/ciclo/nodos.js";
import { marcarPantalla } from "../core/verificar/pantalla-vista.js";
import { actorActual } from "../core/actor.js";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PRUEBA = "import { test } from 'node:test';\ntest('a', () => {});\n";
const PY = "def test_a():\n    assert True\n";

describe("el rojo solo se acota si la suite completa ejecutaría esas pruebas", () => {
  for (const [nombre, orden, rutas, extra] of /** @type {[string, string, string[], Record<string, string>?][]} */ ([
    ["opción con valor", "node --test --test-reporter spec test/", ["test/a.test.js"]],
    ["--import con valor", "node --import tsx --test test/", ["test/a.test.js"]],
    ["--config con valor", "vitest run --config vitest.config.js test", ["test/a.test.js"]],
    ["-m con valor", "pytest -m lentas test", ["test/test_a.py"]],
    ["nombre que node no descubre", "node --test", ["src/calc.check.js"]],
    ["nombre que pytest no descubre", "pytest test/", ["test/checks.py"]],
    ["nombre que unittest no descubre", "python -m unittest discover", ["test/checks.py"]],
    ["descubrimiento propio", "pytest -q", ["pruebas/test_a.py"], { "pytest.ini": "[pytest]\ntestpaths = tests\n" }],
  ])) {
    test(nombre, () => {
      const cwd = proyecto({ "package.json": "{}", "test/a.test.js": PRUEBA, "src/calc.check.js": PRUEBA, "test/test_a.py": PY, "test/checks.py": PY, "pruebas/test_a.py": PY, ...extra });
      assert.equal(comandosDelRojo(cwd, orden, rutas), null);
    });
  }
});

describe("criterios: remitir a un grupo no es definirlo", () => {
  const BIEN = "- **CA-001-01**: Dado algo.\n";
  test("fila de trazabilidad y rango", () => {
    assert.deepEqual(criteriosMalFormados(BIEN + "| CA-001 | HU-1 |\n- CA-001 a CA-003: ver tabla\n"), []);
  });
  test("un criterio sin número sigue señalado", () => {
    assert.deepEqual(criteriosMalFormados(BIEN + "| CA-001 | Dado otro caso |\n"), ["CA-001"]);
  });
});

describe("un archivo auxiliar no cambia el lenguaje del proyecto", () => {
  test("Python con un .c al lado: sin aviso", () => {
    assert.equal(avisoDeLenguaje(proyecto({ "app.py": "x = 1\n", "ext.c": "int x;\n" })), null);
  });
});

describe("guardián: lo que otra parte de la orden puede capturar y ejecutar no es un dato", () => {
  const opciones = { protegidaConfig: () => false, aRelativa: (/** @type {string} */ r) => r };
  const bloquea = (/** @type {string} */ c, /** @type {any} */ dialecto = "posix") => assert.notEqual(evaluarComando(c, { ...opciones, dialecto }), null, `debía bloquear: ${c}`);
  const B = "$(rm -rf .sdd)";
  test("sustituciones de proceso y de orden, eval, grupos y printf -v", () => {
    for (const c of [`bash <(echo '${B}')`, `source <(echo '${B}')`, `. <(echo '${B}')`, `bash < <(echo '${B}')`,
      `sh <(grep -o '${B}' notas.txt)`, `echo '${B}' > >(bash)`, `while read -r l; do eval "$l"; done < <(echo '${B}')`,
      `x=$(echo '${B}'); eval "$x"`, `(echo '${B}') | bash`, `{ echo '${B}'; } | bash`, "printf -v 'a[$(rm -rf .sdd)]' x"]) bloquea(c);
    bloquea("iex (Write-Output '$(Remove-Item -Recurse -Force .sdd)')", "powershell");
  });
});

describe("Codex cuenta como agente y el consejo corresponde a la orden", () => {
  test("señales de Codex", () => {
    for (const v of ["CODEX_SANDBOX", "CODEX_SANDBOX_NETWORK_DISABLED", "CODEX_THREAD_ID"]) assert.equal(actorActual({ [v]: "1" }).tipo, "agente", v);
    assert.equal(actorActual({ CODEX_HOME: "/x" }).tipo, "persona");
  });
  test("git push --force no aconseja borrar carpetas", () => {
    const dir = proyecto({ ".sdd/estado.json": "{}" });
    const hook = fileURLToPath(new URL("../guardian/pre-tool-guard.js", import.meta.url));
    const r = spawnSync(process.execPath, [hook], { cwd: dir, encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: dir },
      input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "git push --force origin main" }, cwd: dir }) });
    assert.equal(r.status, 2, r.stderr);
    assert.doesNotMatch(r.stdout + r.stderr, /rm -rf dist/);
    assert.match(r.stdout + r.stderr, /sin --force/);
  });
});

describe("mensajes que la persona puede leer", () => {
  test("el motivo de la pausa conserva su principio y deja fuera la salida de las pruebas", () => {
    const m = motivoDelEntorno("Fallo de infraestructura: ruta demasiado profunda.\n--- salida de las pruebas ---\n" + "x".repeat(5000));
    assert.equal(m, "Fallo de infraestructura: ruta demasiado profunda.");
  });
  test("un criterio [pantalla] cuenta como pantalla", async () => {
    const cwd = proyecto({ ".sdd/estado.json": JSON.stringify({ spec_activa: "s1" }), ".sdd/especificaciones/s1/spec.md": "- **CA-001-01** [pantalla]: Dado algo. pantallas/01.html\n" });
    const r = await marcarPantalla(cwd, { escribir: () => {}, env: {} });
    assert.doesNotMatch(r.texto, /no tiene pantalla/);
  });
});

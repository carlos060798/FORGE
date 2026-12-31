// @ts-check
/**
 * E1-11 — Correcciones directas (casos de consenso2/102 y 104). Una prueba por caso; ninguna llama a un modelo.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = fileURLToPath(new URL("..", import.meta.url));
const CLI = join(RAIZ, "cli", "index.js");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");

function carpeta() {
  const d = mkdtempSync(join(tmpdir(), "fragua-e1-11-"));
  mkdirSync(join(d, ".sdd"), { recursive: true });
  return d;
}
function fragua(/** @type {string} */ cwd, /** @type {string[]} */ args) {
  const env = { ...process.env, NO_COLOR: "1" };
  for (const k of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "FRAGUA_LLM_PROVIDER", "FORGE_LLM_PROVIDER"]) delete env[k];
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", timeout: 60_000 });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
}

describe("1.9: fragua logs lee el gasto que escribe el motor", () => {
  test("las llamadas de .sdd/motor/<run>/gasto.jsonl aparecen", () => {
    const d = carpeta();
    mkdirSync(join(d, ".sdd", "motor", "r1"), { recursive: true });
    writeFileSync(join(d, ".sdd", "motor", "r1", "gasto.jsonl"), JSON.stringify({ ts: "2026-12-08T10:00:00Z", taskId: "T042", usd: 0.125, inputTokens: 1234, outputTokens: 56 }) + "\n");
    const r = fragua(d, ["logs"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /T042/);
    assert.match(r.salida, /1234/);
    assert.match(r.salida, /\$0\.125/);
  });
});

describe("1.9: salidas distintas de 0 y --help que no ejecuta", () => {
  test("config: subcomando desconocido y clave inexistente salen con 1; config --help con 0", () => {
    const d = carpeta();
    writeFileSync(join(d, ".sdd", "sdd.config.yaml"), "agentes:\n  tester:\n    activo: true\n");
    assert.equal(fragua(d, ["config", "inventado"]).codigo, 1);
    assert.equal(fragua(d, ["config", "get", "no.existe"]).codigo, 1);
    assert.equal(fragua(d, ["config", "validate"]).codigo, 1, "faltan secciones obligatorias");
  });

  test("--help de una orden oculta no la ejecuta", () => {
    const d = carpeta();
    const r = fragua(d, ["ruta-paquete", "--help"]);
    assert.equal(r.codigo, 0, r.salida);
    assert.doesNotMatch(r.salida, /wt-f2|FORGE|forge/i);
  });

  test("--help de config, guardian, dora e import muestra todas sus formas", () => {
    const d = carpeta();
    const cfg = fragua(d, ["config", "--help"]).salida;
    for (const f of ["config show", "config get", "config set", "config validate"]) assert.match(cfg, new RegExp(f));
    assert.match(fragua(d, ["guardian", "--help"]).salida, /guardian evaluar/);
    assert.match(fragua(d, ["dora", "--help"]).salida, /dora fallo/);
    assert.match(fragua(d, ["import", "--help"]).salida, /openspec/);
  });
});

describe("1.10: doctor no afirma lo falso ni enseña trozos de la clave", () => {
  const doctor = leer("cli/comandos/doctor.js");
  test("no imprime los primeros ni los últimos caracteres de la clave", () => {
    assert.doesNotMatch(doctor, /apiKey\.slice\(/);
  });
  test("un MCP declarado no sale «disponible»", () => {
    assert.doesNotMatch(doctor, /MCP \$\{nombre\}: ✅ disponible/);
  });
  test("sin proveedor no dice «Diagnóstico OK»", () => {
    assert.match(doctor, /if \(faltaProveedor\) nota\("Sin problemas críticos en la instalación, pero no se puede construir/);
  });
});

describe("1.8: guardián", () => {
  test("Prettier se lee por clave: useTabs:false con singleQuote:true no exige tabulaciones (A9 de 102)", () => {
    const d = carpeta();
    mkdirSync(join(d, "src"), { recursive: true });
    writeFileSync(join(d, "package.json"), "{}");   // raíz del proyecto aquí, no en una carpeta superior
    writeFileSync(join(d, ".prettierrc"), JSON.stringify({ useTabs: false, singleQuote: true }));
    const codigo = "export function suma(a, b) {\n  const x = a;\n  const y = b;\n  const z = x + y;\n  return z;\n}\n";
    writeFileSync(join(d, "src", "suma.js"), codigo);
    const r = spawnSync(process.execPath, [join(RAIZ, "guardian", "post-write-conventions.js")], {
      cwd: d, encoding: "utf8", timeout: 60_000,
      input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: join(d, "src", "suma.js"), content: codigo } }),
    });
    assert.doesNotMatch(`${r.stdout}${r.stderr}`, /usa TABS/);
    assert.notEqual(r.status, 2, r.stderr);
  });

  test("agent-memory ya no intenta cargar un decision-store junto al guardián (código muerto, ruta no protegida)", () => {
    assert.doesNotMatch(leer("guardian/agent-memory.js"), /decision-store\.js/);
  });
});

// @ts-check
/** Barrido del 2026-12-24 (evaluación en solo lectura): un caso por cada defecto corregido. */
import "./helpers-sin-residuos.js";
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluarComando, buscarSecretoEnTexto } from "../core/evidencia/guardian-reglas.js";
import { redactar } from "../core/ciclo/redactar.js";
import { detectarSenales, escribirBorradores } from "../core/mantenimiento.js";
import { ordenParecida } from "../cli/comandos/argumentos-init.js";
import { migrarSettings } from "../core/instalacion/fusionar-settings.js";
import { planificar } from "../core/instalacion/desinstalar.js";
import { plantillaGlobal } from "../core/instalacion/guardian-claude.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true }); });
const carpeta = () => { const d = mkdtempSync(join(tmpdir(), "fragua-barrido-")); creadas.push(d); return d; };
const CONFIG = readFileSync(join(RAIZ, "configuracion-ejemplo", "sdd.config.yaml"), "utf8");
const proyecto = (config = CONFIG) => { const d = carpeta(); mkdirSync(join(d, ".sdd")); writeFileSync(join(d, ".sdd", "sdd.config.yaml"), config); return d; };
const entorno = (/** @type {Record<string, string>} */ extra = {}) => {
  /** @type {Record<string, any>} */ const env = { ...process.env, FORGE_LLM_PROVIDER: "stub", NO_COLOR: "1", ...extra };
  for (const k of ["CLAUDE_PROJECT_DIR", "CURSOR_PROJECT_DIR", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME"]) if (!(k in extra)) delete env[k];
  return env;
};
const fragua = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", env: entorno(), timeout: 60_000 });
  return { status: r.status, salida: r.stdout + r.stderr, stdout: r.stdout };
};
const hook = (/** @type {string} */ nombre, /** @type {any} */ evento, /** @type {string} */ cwd, /** @type {string} */ raiz) =>
  spawnSync(process.execPath, [join(RAIZ, "guardian", nombre)], { cwd, input: JSON.stringify(evento), encoding: "utf8", env: entorno({ CLAUDE_PROJECT_DIR: raiz }) });

describe("guardián", () => {
  const bloquea = (/** @type {string} */ c) => evaluarComando(c) !== null;
  for (const orden of [
    `node -e "require('fs').rmSync('.claude',{recursive:true})"`, `node -e "fs.renameSync('.sdd','x')"`, `node -e "fs.cpSync('otra','.claude',{recursive:true})"`,
    `python -c "import shutil; shutil.rmtree('.claude')"`, `python -c "import shutil; shutil.move('.sdd','x')"`,
  ]) test(`detiene desde un intérprete: ${orden}`, () => assert.ok(bloquea(orden)));
  for (const orden of [`node -e "require('fs').mkdirSync('.sdd',{recursive:true})"`, `node -e "require('fs').rmSync('dist',{recursive:true})"`, `node -e "console.log(require('fs').existsSync('.claude'))"`,
    `node -e "const e = fs.readFileSync('.sdd/estado.json'); fs.rmSync('salida', { recursive: true }); fs.renameSync('a','b')"`]) {
    test(`deja pasar: ${orden}`, () => assert.ok(!bloquea(orden), JSON.stringify(evaluarComando(orden))));
  }
  test("una asignación vacía no es un secreto; con valor, sí", () => {
    for (const t of ['echo "TOKEN=" >> .env.example', 'printf "API_KEY=" > .env.example && ls', "echo 'PASSWORD=' >> plantilla.txt"]) assert.equal(buscarSecretoEnTexto(t), null, t);
    assert.ok(buscarSecretoEnTexto(`token = "abcdefghijklmnop"`));
    assert.ok(buscarSecretoEnTexto(`password="hunter22"`));
    assert.ok(buscarSecretoEnTexto(`password="&hunter22"`));
  });
});

describe("ganchos posteriores", () => {
  test("desde una subcarpeta anotan en el proyecto, con el agente del evento y lo gastado en caché", () => {
    const p = proyecto();
    const sub = join(p, "src", "dentro");
    mkdirSync(sub, { recursive: true });
    const r = hook("context-manager.js", { tool_name: "Task", agent_type: "tester", model: "claude-sonnet-5", session_id: "s1", tool_response: { usage: { input_tokens: 0, output_tokens: 0, cache_read_input_tokens: 1000, cache_creation_input_tokens: 2000 } } }, sub, p);
    assert.equal(r.status, 0, r.stderr);
    const e = JSON.parse(readFileSync(join(p, ".sdd", "observabilidad", "consumo.jsonl"), "utf8"));
    assert.equal(e.agente, "tester");
    assert.equal(e.costo_usd, 0.0052); // (2000 × 1,25 + 1000 × 0,1) × 2 USD por millón
    const m = hook("agent-memory.js", { tool_name: "Write", agent_type: "tester", tool_input: { file_path: join(p, "src", "a.js"), content: "export const una = 1;" } }, sub, p);
    assert.equal(m.status, 0, m.stderr);
    assert.ok(existsSync(join(p, ".sdd", "memoria", "indice.jsonl")));
    assert.ok(!existsSync(join(sub, ".sdd")));
  });
  test("update ancla en el proyecto los que dependían de la carpeta, y solo esos", () => {
    const mio = { type: "command", command: "node .claude/hooks/mio.js" };
    const texto = JSON.stringify({ hooks: { PostToolUse: [{ matcher: "", hooks: [{ type: "command", command: "node .claude/hooks/agent-memory.js", timeout: 9 }, mio] }] } });
    const r = migrarSettings(texto);
    assert.deepEqual(JSON.parse(r.texto).hooks.PostToolUse[0].hooks, [{ type: "command", command: "node", timeout: 9, args: ["${CLAUDE_PROJECT_DIR}/.claude/hooks/agent-memory.js"] }, mio]);
    assert.equal(migrarSettings(r.texto).cambiado, false, "la segunda vez no cambia nada");
  });
  test("la plantilla los ancla en el proyecto y la global en la carpeta personal", () => {
    const plantilla = JSON.parse(readFileSync(join(RAIZ, ".claude-plugin", ".claude", "settings.json"), "utf8"));
    const todos = (/** @type {any} */ s) => s.hooks.PostToolUse.flatMap((/** @type {any} */ g) => g.hooks);
    assert.equal(todos(plantilla).length, 3);
    for (const h of todos(plantilla)) assert.match(h.args[0], /^\$\{CLAUDE_PROJECT_DIR\}\/\.claude\/hooks\//);
    for (const h of todos(plantillaGlobal(plantilla))) { assert.match(h.command, /^node "\$HOME\/\.claude\/hooks\//); assert.equal(h.args, undefined); }
  });
  test("desinstalar quita los posteriores en su forma actual y en la anterior, y deja los de la persona", () => {
    const referencia = carpeta();
    assert.equal(fragua(referencia, "init").status, 0);
    for (const vieja of [false, true]) {
      const p = carpeta();
      assert.equal(fragua(p, "init").status, 0);
      const ajustes = join(p, ".claude", "settings.json");
      const s = JSON.parse(readFileSync(ajustes, "utf8"));
      const nombres = ["context-manager", "agent-memory", "post-write-conventions"];
      if (vieja) s.hooks.PostToolUse = nombres.map((n) => ({ matcher: "", hooks: [{ type: "command", command: `node .claude/hooks/${n}.js` }] }));
      s.hooks.PostToolUse.push({ matcher: "Bash", hooks: [{ type: "command", command: "echo mio" }] });
      writeFileSync(ajustes, JSON.stringify(s, null, 2));
      const plan = planificar({ proyecto: p, referencias: [referencia], seccionDeInstrucciones: () => null });
      const queda = plan.editar.find((e) => e.ruta.endsWith("settings.json"))?.texto ?? "";
      assert.match(queda, /echo mio/, JSON.stringify(plan.editar));
      for (const n of nombres) assert.ok(!queda.includes(n), `${vieja ? "forma anterior" : "forma actual"}: ${n}\n${queda}`);
    }
  });
  test("doctor comprueba el guardián sin anotar un bloqueo en el registro del proyecto", () => {
    const p = carpeta();
    assert.equal(fragua(p, "init").status, 0);
    fragua(p, "doctor", "--sin-ping");
    assert.ok(!existsSync(join(p, ".sdd", "observabilidad", "dlq.jsonl")));
  });
});

describe("órdenes", () => {
  test("logs ordena y fecha las dos fuentes, y muestra céntimos y rutas del proyecto", () => {
    const p = proyecto();
    mkdirSync(join(p, ".sdd", "observabilidad")); mkdirSync(join(p, ".sdd", "motor", "s1"), { recursive: true });
    writeFileSync(join(p, ".sdd", "observabilidad", "consumo.jsonl"), JSON.stringify({ ts: "2026-12-02T10:00:00Z", agente: "segundo", tokens_input: 5, costo_usd: 0.0004, archivo: join(p, "src", "a.js") }) + "\n");
    writeFileSync(join(p, ".sdd", "motor", "s1", "gasto.jsonl"), [["2026-12-01T10:00:00Z", "primero"], ["2026-12-03T10:00:00Z", "tercero"]].map(([ts, agente]) => JSON.stringify({ ts, agente, inputTokens: 1, outputTokens: 1, usd: 0.01 })).join("\n"));
    const { salida } = fragua(p, "logs");
    const pos = ["primero", "segundo", "tercero"].map((n) => salida.indexOf(n));
    assert.ok(pos[0] > 0 && pos[0] < pos[1] && pos[1] < pos[2], salida);
    assert.match(salida, /12-0[12] \d\d:\d\d:\d\d segundo.*\$0\.0004 src\/a\.js/);
    assert.match(salida, /\$0\.0204/);
    const ultima = fragua(p, "logs", "--last", "1").salida;
    assert.doesNotMatch(ultima.split("Total")[0], /segundo/);
    assert.equal(fragua(p, "logs", "--last", "hola").status, 1);
  });
  test("verificar con una configuración que no se lee: un mensaje, sin traza, también en JSON", () => {
    const p = proyecto(CONFIG.replace(/^sandbox:.*$/m, "sandbox:\n  no_existe: 1"));
    const r = fragua(p, "verificar", "--json");
    assert.equal(r.status, 1, r.salida);
    assert.match(JSON.parse(r.stdout).motivo, /no_existe/);
    assert.match(r.salida, /fragua config validate/);
    assert.doesNotMatch(r.salida, /\n\s+at /);
  });
  test("config set no guarda lo que detendría la ejecución, y deja cambiar otra cosa aunque el archivo ya tenga un error", () => {
    const p = proyecto();
    const archivo = join(p, ".sdd", "sdd.config.yaml");
    const antes = readFileSync(archivo, "utf8");
    for (const [clave, valor] of [["motor.implementador", "nadie"], ["motor.max_iteraciones", "0"], ["motor.modo", "clasico"], ["presupuesto.tope_usd", "0,10"]]) {
      const r = fragua(p, "config", "set", clave, valor);
      assert.equal(r.status, 1, `${clave}: ${r.salida}`);
      assert.match(r.salida, /no se cambió nada/);
      assert.equal(readFileSync(archivo, "utf8"), antes, clave);
    }
    const roto = proyecto(CONFIG.replace(/^( {2}modo:) ciclo/m, "$1 clasico"));
    assert.match(readFileSync(join(roto, ".sdd", "sdd.config.yaml"), "utf8"), /^ {2}modo: clasico/m);
    assert.equal(fragua(roto, "config", "validate").status, 1);
    assert.equal(fragua(roto, "config", "set", "llm.provider", "ollama").status, 0);
    assert.equal(fragua(roto, "config", "set", "motor.modo", "ciclo").status, 0);
  });
  test("una opción que la orden no conoce la detiene, y una orden mal escrita sugiere la buena", () => {
    const p = proyecto();
    for (const orden of ["logs", "ui", "status", "update", "mantenimiento"]) {
      const r = fragua(p, orden, "--no-existe");
      assert.equal(r.status, 1, orden);
      assert.match(r.salida, /no conoce «--no-existe»/, orden);
    }
    assert.match(fragua(p, "verifcar").salida, /¿Querías decir «fragua verificar»\?/);
    assert.equal(ordenParecida("xyzxyz", ["run", "ui", "verificar"]), null);
    assert.equal(ordenParecida("rn", ["run", "ui", "verificar"]), "run");
  });
});

describe("mantenimiento", () => {
  const ev = (/** @type {string} */ type, /** @type {string} */ taskId, /** @type {number} */ m, payload = {}) => ({ type, taskId, ts: `2026-12-24T10:0${m}:00Z`, payload });
  test("una regresión que la tarea ya resolvió no cuenta", () => {
    const dos = [ev("ciclo:regresion", "T1", 0, { categoria: "fallo" }), ev("ciclo:regresion", "T1", 1, { categoria: "fallo" })];
    assert.equal(detectarSenales(dos)[0].tipo, "regresiones");
    assert.deepEqual(detectarSenales([...dos, ev("task_completed", "T1", 2)]), []);
  });
  test("la misma señal no deja dos borradores; con novedad, sí", () => {
    const p = proyecto();
    const s = /** @type {any} */ ({ tipo: "fallos_repetidos", taskId: "T1", cantidad: 3, detalle: "T1 falló 3 veces" });
    assert.equal(escribirBorradores(p, [s], "2026-12-24T10:00:00Z").length, 1);
    assert.equal(escribirBorradores(p, [s], "2026-12-24T11:00:00Z").length, 0);
    assert.equal(escribirBorradores(p, [{ ...s, cantidad: 4, detalle: "T1 falló 4 veces" }], "2026-12-24T12:00:00Z").length, 1);
    assert.equal(readdirSync(join(p, ".sdd", "mantenimiento", "ideas")).length, 2);
  });
});

describe("redacción: un ejemplo por formato", () => {
  const A = (/** @type {number} */ n) => "a1B2c3D4e5".repeat(10).slice(0, n);
  const hex = (/** @type {number} */ n) => "0a1b2c3d4e".repeat(10).slice(0, n);
  for (const [nombre, valor] of Object.entries({
    "xapp de Slack": `xapp-1-${A(20)}`, "xoxe de Slack": `xoxe-${A(20)}`, Telegram: `123456789:AA${A(33)}`, DigitalOcean: `dop_v1_${hex(64)}`, PyPI: `pypi-AgE${A(30)}`,
    Docker: `dckr_pat_${A(27)}`, Shopify: `shpat_${hex(32)}`, Linear: `lin_api_${A(40)}`, Postman: `PMAK-${A(30)}`, Databricks: `dapi${hex(32)}`, Grafana: `glsa_${A(32)}`,
    Supabase: `sbp_${hex(40)}`, Vercel: `vercel_blob_rw_${A(20)}`, age: `AGE-SECRET-KEY-1${A(58).toUpperCase()}`, Google: `ya29.${A(40)}`, SendGrid: `SG.${A(22)}.${A(43)}`,
    "Hugging Face": `hf_${A(34)}`, Stripe: `rk_live_${A(24)}`, Twilio: `SK${hex(32)}`,
  })) test(nombre, () => {
    const r = redactar(`salida ${valor} fin`);
    assert.ok(!r.includes(valor), r);
    assert.match(r, /salida .*REDACTADO.* fin/);
  });
});

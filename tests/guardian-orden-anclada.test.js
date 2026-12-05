// @ts-check
/**
 * Spec 2026-12-02-guardian-correcciones-de-auditoria (borrador), R003 (H06): la orden REGISTRADA se ejecuta desde la raíz y desde
 * una subcarpeta con cada intérprete disponible en el equipo, y el veredicto se lee como lo lee cada herramienta. Es SIMULACIÓN:
 * ninguna herramienta real lanza el hook aquí. La forma de lanzar de Codex en Windows (PowerShell con `-Command`, que pierde el
 * código 2) y la de Gemini CLI (PowerShell con el sufijo que lo conserva) salen de su código publicado (ver `verificacion.md`).
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ANFITRIONES_CON_HOOK, ANFITRIONES_CON_SALIDA_JSON, PLANTILLAS_HOOKS, VARIABLE_DE_RAIZ_POR_ANFITRION, ordenAutonoma, ordenDeModo } from "../core/instalacion/hooks-anfitrion.js";
import { instalarGuardianAutonomo } from "../core/instalacion/guardian-autonomo.js";
import { ordenDelArchivo } from "../core/instalacion/prueba-guardian.js";
import { sha256 } from "../core/evidencia/sello-guardian.js";
import { PERFILES } from "../core/enrutador/perfiles.js";
import { forge, CLI, ROOT } from "./instalacion-ayudas.js";

const WINDOWS = process.platform === "win32";
const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const HAY_BASH = spawnSync("bash", ["-c", "node -v"], { encoding: "utf8" }).status === 0;

/** Los intérpretes con los que una herramienta puede lanzar la orden en este equipo */
function interpretes(/** @type {string} */ anfitrion) {
  /** @type {{ nombre: string, lanzar: (orden: string) => [string, string[], object] }[]} */
  const r = [{ nombre: "del sistema", lanzar: (o) => [o, [], { shell: true }] }];
  if (HAY_BASH) r.push({ nombre: "bash", lanzar: (o) => ["bash", ["-c", o], {}] });
  if (WINDOWS) {
    // Gemini CLI añade el sufijo que conserva el código de salida; Codex no añade nada y PowerShell convierte el 2 en 1
    const sufijo = anfitrion === "gemini" ? "; if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }" : "";
    if (anfitrion !== "windsurf") r.push({ nombre: "PowerShell", lanzar: (o) => ["powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", o + sufijo], {}] });
  }
  return r;
}

/** Qué decidió la orden, leído como lo lee la herramienta */
function leer(/** @type {string} */ anfitrion, /** @type {number|null} */ status, /** @type {string} */ stdout) {
  const json = () => { try { return JSON.parse(stdout); } catch { return null; } };
  if (anfitrion === "antigravity") { const d = status === 0 ? json()?.decision : null; return d === "deny" ? "bloquea" : d === "allow" ? "permite" : "error"; }
  if (anfitrion === "codex") {
    if (status === 0) return stdout.trim() === "" ? "permite" : json()?.hookSpecificOutput?.permissionDecision === "deny" && json()?.hookSpecificOutput?.permissionDecisionReason ? "bloquea" : "error";
    return status === 2 ? "bloquea" : "error";
  }
  if (status === 0) return "permite";
  // Cursor (failClosed) y Copilot bloquean con cualquier código distinto de 0
  if (anfitrion === "cursor" || anfitrion === "copilot") return "bloquea";
  return status === 2 ? "bloquea" : "error";
}

function correr(/** @type {string} */ anfitrion, /** @type {{ lanzar: (o: string) => [string, string[], object] }} */ i, /** @type {string} */ orden, /** @type {string} */ cwd, /** @type {unknown} */ evento) {
  const [exe, args, extra] = i.lanzar(orden);
  const env = /** @type {Record<string,string|undefined>} */ ({ ...process.env });
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "CLAUDE_PROJECT_DIR", "GEMINI_PROJECT_DIR", "CURSOR_PROJECT_DIR", "DEVIN_PROJECT_DIR"]) delete env[k];
  const variable = VARIABLE_DE_RAIZ_POR_ANFITRION[anfitrion];
  if (variable) env[variable] = cwd;
  const r = spawnSync(exe, args, { ...extra, cwd, env, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000 });
  return { veredicto: leer(anfitrion, r.status, r.stdout ?? ""), status: r.status, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

/** Evento de terminal en la forma de cada herramienta */
const terminal = (/** @type {string} */ a, /** @type {string} */ command) => /** @type {Record<string, unknown>} */ ({
  cursor: { hook_event_name: "beforeShellExecution", command },
  copilot: { toolName: "bash", toolArgs: { command } },
  gemini: { tool_name: "run_shell_command", tool_input: { command } },
  codex: { tool_name: "Bash", tool_input: { command } },
  windsurf: { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command } },
  antigravity: { toolCall: { id: "1", name: "run_command", args: { CommandLine: command } }, hookEventName: "PreToolUse" },
})[a];

const CON_ORDEN = ANFITRIONES_CON_HOOK.filter((a) => a !== "opencode");

describe("datos de la orden", () => {
  test("la variable de raíz y la salida estructurada coinciden con la tabla de perfiles", () => {
    for (const a of CON_ORDEN) assert.equal(VARIABLE_DE_RAIZ_POR_ANFITRION[a] ?? null, PERFILES[a].hooks?.variableRaiz ?? null, a);
    assert.deepEqual([...ANFITRIONES_CON_SALIDA_JSON], CON_ORDEN.filter((a) => PERFILES[a].hooks?.bloqueoPorSalida === true));
    assert.ok(ANFITRIONES_CON_SALIDA_JSON.includes("codex"));
  });
  test("no depende de que un intérprete expanda nada ni lleva caracteres que alguno interprete entre comillas dobles", () => {
    for (const a of CON_ORDEN) {
      const o = ordenAutonoma(a);
      assert.doesNotMatch(o, /[$%`\\^]/, `${a}: ${o}`);
      assert.equal((o.match(/"/g) ?? []).length, 2, `${a}: solo las comillas que envuelven el programa`);
      assert.match(o, /\.fragua\/guardian\/entrada\.js/);
      assert.match(o, new RegExp(`--anfitrion ${a}(\\s|$)`));
    }
  });
  test("opencode no cambia: su plugin ya se ancla por su ubicación", () => {
    assert.equal(ordenAutonoma("opencode"), 'node ".fragua/guardian/entrada.js" --anfitrion opencode');
  });
});

describe("CA-003-01 a CA-003-04: la orden se ejecuta desde cualquier carpeta del proyecto", () => {
  /** @type {string} */ let proyecto;
  /** @type {string} */ let sub;
  /** @type {string} */ let fuera;
  before(() => {
    proyecto = temporal("fragua orden ");
    sub = join(proyecto, "src", "con espacio");
    mkdirSync(sub, { recursive: true });
    mkdirSync(join(proyecto, ".sdd"), { recursive: true });
    writeFileSync(join(proyecto, ".env"), "CLAVE=falsa\n");
    instalarGuardianAutonomo({ proyecto, anfitriones: [...CON_ORDEN], memoria: true });
    fuera = temporal("fragua-fuera-");
  });
  after(() => { for (const d of [proyecto, fuera]) { try { rmSync(d, { recursive: true, force: true }); } catch { /* temporal */ } } });

  for (const a of CON_ORDEN) {
    test(`${a}: raíz y subcarpeta, con cada intérprete: bloquea el secreto y deja pasar lo inofensivo`, () => {
      const orden = ordenAutonoma(a);
      for (const i of interpretes(a)) {
        for (const [cwd, secreto] of [[proyecto, "cat .env"], [sub, "cat ../../.env"]]) {
          const mala = correr(a, i, orden, cwd, terminal(a, secreto));
          assert.equal(mala.veredicto, "bloquea", `${i.nombre} desde ${cwd}: ${mala.status} ${mala.stdout} ${mala.stderr}`);
          const buena = correr(a, i, orden, cwd, terminal(a, "echo hola"));
          assert.equal(buena.veredicto, "permite", `${i.nombre} desde ${cwd}: ${buena.status} ${buena.stdout} ${buena.stderr}`);
        }
      }
    });
    test(`${a}: CA-003-04: desde una subcarpeta, una ruta relativa se mide desde ella`, () => {
      const [i] = interpretes(a);
      assert.equal(correr(a, i, ordenAutonoma(a), sub, terminal(a, "echo x > ../../.codex/config.toml")).veredicto, "bloquea");
      assert.equal(correr(a, i, ordenAutonoma(a), sub, terminal(a, "rm ../../.sdd/estado.json")).veredicto, "bloquea");
      assert.equal(correr(a, i, ordenAutonoma(a), sub, terminal(a, "echo x > ../nota.txt")).veredicto, "permite");
    });
    test(`${a}: CA-003-03: fuera de un proyecto con guardián, bloquea y lo dice; los posteriores no bloquean`, () => {
      for (const i of interpretes(a)) {
        const r = correr(a, i, ordenAutonoma(a), fuera, terminal(a, "echo hola"));
        assert.equal(r.veredicto, "bloquea", `${i.nombre}: ${r.status} ${r.stdout} ${r.stderr}`);
        assert.match(r.stderr + r.stdout, /\.fragua\/guardian/);
        const orden = /** @type {string} */ (ordenDeModo(ordenAutonoma(a), "memoria"));
        const p = correr(a, i, orden, fuera, terminal(a, "echo hola"));
        assert.equal(p.status, 0, `${i.nombre}: ${p.status} ${p.stderr}`);
        assert.doesNotMatch(p.stdout, /deny/);
      }
    });
  }

  test("los posteriores arrancan desde una subcarpeta y registran en la raíz del proyecto", () => {
    const orden = /** @type {string} */ (ordenDeModo(ordenAutonoma("codex"), "memoria"));
    const r = correr("codex", interpretes("codex")[0], orden, sub, { hook_event_name: "PostToolUse", tool_name: "apply_patch", tool_input: { command: "*** Begin Patch\n*** Add File: a.txt\n+hola\n*** End Patch\n" }, tool_response: "ok" });
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(proyecto, ".sdd", "observabilidad", "consumo.jsonl")), r.stderr);
    assert.ok(!existsSync(join(sub, ".sdd")), "no se crea .sdd en la subcarpeta");
  });
});

describe("CA-003-05 y CA-003-06: update migra y doctor lo señala", () => {
  const relativa = ordenAutonoma("codex", { anclaje: "relativo" });
  function instalado() {
    const cwd = temporal("fragua-mig-"), home = temporal("fragua-mig-h-");
    const r = forge(cwd, home, "init", "--integracion", "codex", "--con-hooks");
    assert.equal(r.status, 0, r.salida);
    return { cwd, home, hooks: join(cwd, ".codex", "hooks.json") };
  }
  function doctor(/** @type {string} */ cwd, /** @type {string} */ home) {
    const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, HOME: home, USERPROFILE: home, OLLAMA_BASE_URL: "http://127.0.0.1:1", ANTHROPIC_API_KEY: "" } });
    return (r.stdout ?? "") + (r.stderr ?? "");
  }

  test("una instalación nueva registra la orden que localiza la copia, y doctor no avisa", () => {
    const { cwd, home, hooks } = instalado();
    assert.equal(ordenDelArchivo(readFileSync(hooks, "utf8")), ordenAutonoma("codex"));
    const salida = doctor(cwd, home);
    const avisos = salida.split("\n").filter((l) => /guardi[aá]n|\.fragua|subcarpeta/i.test(l) && l.includes("⚠"));
    assert.deepEqual(avisos, [], salida);
    assert.match(salida, /subcarpeta.*✓|✓.*subcarpeta/i, salida);
  });

  test("la orden relativa anterior: doctor la marca como aviso y update la migra sin duplicar ni perder --agente", () => {
    const { cwd, home, hooks } = instalado();
    writeFileSync(hooks, PLANTILLAS_HOOKS.codex.contenido(relativa));
    const salida = doctor(cwd, home);
    assert.ok(salida.split("\n").some((l) => l.includes("⚠") && /subcarpeta/i.test(l)), salida);

    const conAgente = JSON.parse(readFileSync(hooks, "utf8"));
    conAgente.hooks.PreToolUse[0].hooks[0].command = `${relativa} --agente revisor`;
    writeFileSync(hooks, JSON.stringify(conAgente, null, 2));
    const r = forge(cwd, home, "update");
    assert.equal(r.status, 0, r.salida);
    const despues = JSON.parse(readFileSync(hooks, "utf8"));
    const guardianes = despues.hooks.PreToolUse.flatMap((/** @type {any} */ g) => g.hooks);
    assert.equal(guardianes.length, 1, JSON.stringify(guardianes));
    assert.equal(guardianes[0].command, `${ordenAutonoma("codex")} --agente revisor`);
    const memoria = despues.hooks.PostToolUse.flatMap((/** @type {any} */ g) => g.hooks).filter((/** @type {any} */ h) => / --memoria$/.test(h.command));
    assert.equal(memoria.length, 1);
    assert.equal(memoria[0].command, ordenDeModo(ordenAutonoma("codex"), "memoria"));
  });

  test("una copia íntegra pero distinta de la del paquete: doctor avisa y update la renueva", () => {
    const { cwd, home } = instalado();
    const dir = join(cwd, ".fragua", "guardian");
    const archivo = join(dir, "shared", "guardian-reglas.js");
    const vieja = `${readFileSync(archivo, "utf8")}\n// copia anterior\n`;
    writeFileSync(archivo, vieja);
    const sello = JSON.parse(readFileSync(join(dir, "SELLO.json"), "utf8"));
    sello.archivos["shared/guardian-reglas.js"] = sha256(vieja);
    writeFileSync(join(dir, "SELLO.json"), JSON.stringify(sello, null, 2));
    assert.ok(doctor(cwd, home).split("\n").some((l) => l.includes("⚠") && /no coincide/.test(l)));
    const r = forge(cwd, home, "update");
    assert.equal(r.status, 0, r.salida);
    assert.equal(readFileSync(archivo, "utf8"), readFileSync(join(ROOT, "core", "evidencia", "guardian-reglas.js"), "utf8"));
  });
});

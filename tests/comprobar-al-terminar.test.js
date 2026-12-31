// @ts-check
/**
 * Comprobar cuando el asistente dice que ha terminado (spec 2026-12-29-comprobar-al-terminar). El gancho se prueba con las entradas que
 * documentan Claude Code y Codex (leídas el 2026-12-30): ninguna sesión real de esas herramientas lo ha lanzado.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { activar, desactivar, estadoParaDoctor, pedirActivacion } from "../cli/comandos/al-terminar.js";
import { cmdDesinstalar } from "../cli/comandos/desinstalar.js";
import { fusionarAlTerminar, ganchoDe, leerPermiso, registradoEn } from "../core/instalacion/al-terminar.js";
import { fusionarHooks, ordenAutonoma } from "../core/instalacion/hooks-anfitrion.js";
import { DEVOLUCIONES_MAX, alTerminar, juzgar } from "../core/verificar/al-terminar.js";
import { crearResultado } from "../core/verificar/resultado.js";
import { eleccionDeLaSpec } from "../cli/comandos/eleccion-de-la-spec.js";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-al-terminar-")));
after(() => rmSync(base, { recursive: true, force: true }));
const env = { FRAGUA_HOME: join(base, "home"), FORGE_HOME: join(base, "home") };
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, stdio: "ignore" });
const escribir = (/** @type {string} */ dir, /** @type {Record<string, string>} */ a) => { for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const PKG = JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } });
const MAL = "export const suma = (a, b) => a - b;\n";
const BIEN = "export const suma = (a, b) => a + b;\n";
const PRUEBA = 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { suma } from "../src/calc.js";\ntest("suma", () => { assert.equal(suma(2, 3), 5); });\n';

function proyecto({ conGit = true } = {}) {
  const dir = join(base, `p${++n}`, "mi proyecto ñ");
  escribir(dir, { "package.json": PKG, "src/calc.js": MAL, "LEEME.md": "hola\n" });
  if (conGit) { git(dir, "init", "-q", "-b", "main"); git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "antes"); }
  return dir;
}
/** Con la especificación aprobada de verdad (firma y huella) que pide probar en el equipo. @param {string} dir */
function enEquipo(dir) {
  escribir(dir, { ".sdd/estado.json": JSON.stringify({ paso_actual: "code", spec_activa: "s1", spec_aprobado: true }), ".sdd/especificaciones/s1/spec.md": "---\nid: s1\npruebas_en: equipo\n---\n\n# spec de prueba\n" });
  aprobarSpecDePrueba(dir, { ...process.env, ...env });
  return dir;
}
/** `eleccionDeLaSpec` lee la carpeta de estado del entorno del proceso. @template T @param {() => T} f @returns {T} */
function conHome(f) {
  const antes = Object.keys(env).map((k) => /** @type {const} */ ([k, process.env[k]]));
  Object.assign(process.env, env);
  const volver = () => { for (const [k, v] of antes) if (v === undefined) delete process.env[k]; else process.env[k] = v; };
  try { const r = f(); if (r instanceof Promise) return /** @type {any} */ (r.finally(volver)); volver(); return r; } catch (e) { volver(); throw e; }
}
const mudo = { env, escribir: () => {} };
/** @param {string} dir @param {string[]} [claves] */
async function activado(dir, claves = ["claude", "codex"], sinAislar = false) { assert.equal(await activar({ cwd: dir, claves, sinAislar }, mudo), 0); return dir; }

/** Las entradas documentadas: https://code.claude.com/docs/en/hooks y https://learn.chatgpt.com/docs/hooks */
const deClaude = (/** @type {string} */ cwd, extra = {}) => ({ session_id: "abc123", transcript_path: "/tmp/t.jsonl", cwd, permission_mode: "default", hook_event_name: "Stop", stop_hook_active: false, last_assistant_message: "He terminado.", background_tasks: [], session_crons: [], ...extra });
const deCodex = (/** @type {string} */ cwd, extra = {}) => ({ session_id: "abc123", transcript_path: null, cwd, hook_event_name: "Stop", model: "m", turn_id: "t1", permission_mode: "default", stop_hook_active: false, last_assistant_message: "Listo.", ...extra });

const PASA = { veredicto: "pasa", codigoPruebas: 0, motivo: "bien" };
const FALLA = { veredicto: "falla", codigoPruebas: 1, motivo: "Las pruebas fallan (código 1).", salida: "not ok 1 - suma\n" };
const SIN_DEMOSTRAR = { veredicto: "falla", codigoPruebas: 0, motivoCodigo: "rojo_no_demostrado", motivo: "Las pruebas también pasan sin el cambio." };
const SIN_DOCKER = { veredicto: "infraestructura", motivo: "Docker no está disponible." };
/** Un verificador de mentira que cuenta cuántas veces se le llama. @param {any[]} respuestas */
function falso(...respuestas) {
  /** @type {any[]} */ const pedidos = [];
  const verificar = async (/** @type {any} */ o) => { pedidos.push(o); return crearResultado({ comando: "npm test", lenguaje: "javascript", duracionMs: 1, avisos: [], ...respuestas[Math.min(pedidos.length, respuestas.length) - 1] }); };
  return { pedidos, verificar };
}
const parar = (/** @type {string} */ dir, /** @type {any} */ f, evento = deClaude(dir), anfitrion = "claude") => conHome(() => alTerminar({ anfitrion, evento, env, verificar: f.verificar, eleccion: eleccionDeLaSpec }));
let v = 0;
const tocar = (/** @type {string} */ dir) => escribir(dir, { "src/calc.js": `${BIEN}// ${++v}\n` });

describe("requisito 001: comprueba cuando el código cambió y devuelve lo que no está bien", () => {
  test("CA-001-01: sin cambios de código no ejecuta nada; un documento no cuenta", async () => {
    const dir = await activado(proyecto());
    const f = falso(FALLA);
    assert.deepEqual(await parar(dir, f), {});
    escribir(dir, { "LEEME.md": "otra cosa\n" });
    assert.deepEqual(await parar(dir, f), {});
    assert.equal(f.pedidos.length, 0);
  });

  test("CA-001-02: demostrado, no molesta y no repite", async () => {
    const dir = await activado(proyecto());
    const f = falso(PASA);
    tocar(dir);
    assert.deepEqual(await parar(dir, f), {});
    assert.deepEqual(await parar(dir, f), {});
    assert.equal(f.pedidos.length, 1);
    assert.equal(f.pedidos[0].sinAislar, undefined, "sin pedirlo, nunca en el equipo");
  });

  test("CA-001-03: si fallan o no lo demuestran, devuelve el trabajo con el motivo", async () => {
    for (const [r, que] of /** @type {const} */ ([[FALLA, /not ok 1 - suma/], [SIN_DEMOSTRAR, /también pasan sin el cambio/]])) {
      const dir = await activado(proyecto());
      tocar(dir);
      const s = await parar(dir, falso(r), deCodex(dir), "codex");
      assert.equal(s.decision, "block");
      assert.match(String(s.reason), que);
      assert.match(String(s.reason), /devolución 1 de 3[\s\S]*No borres, saltes ni debilites pruebas/);
    }
  });

  test("CA-001-04: también lo que el asistente ya confirmó en git; lo dado por bueno no se vuelve a comparar", async () => {
    const dir = await activado(proyecto());
    const antes = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
    tocar(dir); git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "uno"); tocar(dir); git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", "dos");
    const f = falso(PASA);
    await parar(dir, f);
    assert.equal(f.pedidos[0].rojoDesde, antes, "los dos commits del turno, no solo el último");
    const bueno = execFileSync("git", ["rev-parse", "HEAD"], { cwd: dir, encoding: "utf8" }).trim();
    tocar(dir);
    await parar(dir, f);
    assert.equal(f.pedidos[1].rojoDesde, bueno);
  });

  test("CA-001-05: con subagentes trabajando todavía no ha terminado", async () => {
    const dir = await activado(proyecto());
    tocar(dir);
    const f = falso(PASA);
    assert.deepEqual(await parar(dir, f, deClaude(dir, { background_tasks: [{ id: "1", type: "subagent", status: "running", description: "x" }] })), {});
    assert.equal(f.pedidos.length, 0);
    await parar(dir, f, deClaude(dir, { background_tasks: [{ id: "2", type: "shell", status: "running", description: "servidor" }] }));
    assert.equal(f.pedidos.length, 1, "un servidor en segundo plano no lo impide");
  });

  test("CA-001-06: cada resultado se juzga por lo que dice", () => {
    /** @type {[any, string][]} */ const casos = [
      [PASA, "bien"], [{ veredicto: "falla", codigoPruebas: 0, motivoCodigo: "no_aplicable" }, "bien"], [FALLA, "devolver"], [SIN_DEMOSTRAR, "devolver"],
      [{ veredicto: "falla", codigoPruebas: 0, motivoCodigo: "avisos_graves" }, "devolver"], [{ veredicto: "falla", codigoPruebas: 0, motivoCodigo: "errores_no_detectados" }, "devolver"],
      [{ veredicto: "sin_pruebas", codigoPruebas: 0 }, "devolver"], [SIN_DOCKER, "no_se_sabe"], [{ veredicto: "ocupado", motivoCodigo: "verificacion_en_curso" }, "no_se_sabe"],
      [{ veredicto: "falla", codigoPruebas: null, cortePorTiempo: true }, "no_se_sabe"], [{ veredicto: "falla", codigoPruebas: 1, motivoCodigo: "motivo_nuevo" }, "no_se_sabe"], [{ veredicto: "no_verificable" }, "no_se_sabe"],
    ];
    for (const [r, que] of casos) assert.equal(juzgar(r), que, JSON.stringify(r));
  });
});

describe("requisito 002: nunca entra en bucle", () => {
  test("CA-002-01: tres devoluciones seguidas y para, aunque la herramienta no diga que sigue el mismo turno", async () => {
    for (const activo of [true, false]) {
      const dir = await activado(proyecto());
      const f = falso(FALLA);
      for (let i = 1; i <= DEVOLUCIONES_MAX; i++) { tocar(dir); assert.equal((await parar(dir, f, deClaude(dir, { stop_hook_active: activo && i > 1 }))).decision, "block", `${activo} ${i}`); }
      tocar(dir);
      const ultima = await parar(dir, f, deClaude(dir, { stop_hook_active: activo }));
      assert.equal(ultima.decision, undefined);
      assert.match(String(ultima.systemMessage), /3 veces seguidas[\s\S]*Decide tú/);
      tocar(dir);
      assert.deepEqual(await parar(dir, f, deClaude(dir, { stop_hook_active: true })), {}, "si otro gancho alarga el turno, ya no devuelve");
      tocar(dir);
      assert.equal((await parar(dir, f)).decision, "block", "un turno nuevo con cambios vuelve a contar");
    }
  });

  test("CA-002-02: terminar otra vez sin tocar nada cuenta y no vuelve a ejecutar; una pregunta suelta no se devuelve", async () => {
    const dir = await activado(proyecto());
    const f = falso(FALLA);
    tocar(dir);
    await parar(dir, f);
    assert.deepEqual(await parar(dir, f), {}, "turno nuevo sin cambios");
    assert.match(String((await parar(dir, f, deClaude(dir, { stop_hook_active: true }))).reason), /devolución 2 de 3/);
    assert.match(String((await parar(dir, f, deClaude(dir, { stop_hook_active: true }))).reason), /devolución 3 de 3/);
    assert.equal((await parar(dir, f, deClaude(dir, { stop_hook_active: true }))).decision, undefined);
    assert.equal(f.pedidos.length, 1);
  });

  test("CA-002-03: un éxito en medio reinicia la cuenta", async () => {
    const dir = await activado(proyecto());
    const f = falso(FALLA, FALLA, PASA, FALLA);
    for (let i = 0; i < 3; i++) { tocar(dir); await parar(dir, f); }
    tocar(dir);
    assert.match(String((await parar(dir, f)).reason), /devolución 1 de 3/);
  });

  test("CA-002-04: la misma parada avisada dos veces a la vez se comprueba una", async () => {
    const dir = await activado(proyecto());
    tocar(dir);
    const f = falso(FALLA);
    const lento = { ...f, verificar: async (/** @type {any} */ o) => { await new Promise((r) => setTimeout(r, 300)); return f.verificar(o); } };
    const r = await Promise.all([parar(dir, lento), parar(dir, lento)]);
    assert.equal(r.filter((x) => x.decision === "block").length, 1);
    assert.equal(f.pedidos.length, 1);
  });
});

describe("requisito 003: si no puede comprobar, lo dice sin devolver ni aprobar", () => {
  test("CA-003-01: sin Docker lo dice una vez por cambio, y nunca prueba en el equipo", async () => {
    const dir = await activado(proyecto());
    const f = falso(SIN_DOCKER);
    tocar(dir);
    const r = await parar(dir, f);
    assert.equal(r.decision, undefined);
    assert.match(String(r.systemMessage), /ni bien ni mal: Docker no está disponible/);
    assert.deepEqual(await parar(dir, f), {});
    assert.ok(f.pedidos.every((o) => o.sinAislar === undefined));
  });

  test("CA-003-02: le da a la comprobación un plazo menor que el de la herramienta", async () => {
    const dir = await activado(proyecto());
    tocar(dir);
    const f = falso(PASA);
    const t = Date.now();
    await parar(dir, f);
    assert.ok(f.pedidos[0].hasta > t && f.pedidos[0].hasta < Date.now() + 900_000);
    assert.equal(ganchoDe("claude").timeout, 900);
  });

  test("CA-003-03: sin git lo dice y no ejecuta nada", async () => {
    const dir = await activado(proyecto({ conGit: false }));
    tocar(dir);
    const f = falso(PASA);
    assert.match(String((await parar(dir, f)).systemMessage), /git/);
    assert.equal(f.pedidos.length, 0);
  });
});

describe("requisito 004: solo lo que una persona autorizó", () => {
  test("CA-004-01: un repositorio que trae el gancho no lo activa; ni la firma de otro ni otra herramienta valen", async () => {
    const dir = proyecto();
    escribir(dir, { ".codex/hooks.json": JSON.stringify({ hooks: { Stop: [{ hooks: [ganchoDe("codex")] }] } }) });
    tocar(dir);
    const f = falso(FALLA);
    assert.deepEqual(await parar(dir, f, deCodex(dir), "codex"), {});
    await activado(dir, ["claude"]);
    tocar(dir);
    assert.deepEqual(await parar(dir, f, deCodex(dir), "codex"), {});
    assert.deepEqual(await parar(dir, f, deClaude(dir, { hook_event_name: "SubagentStop" })), {});
    assert.equal(f.pedidos.length, 0);
  });

  test("CA-004-02: un agente, la integración continua o quien no teclea el código no lo activan; un agente tampoco lo quita", async () => {
    const dir = proyecto();
    const tty = { isTTY: true };
    const persona = { stdin: tty, stdout: tty, env, codigo: "ABCDEF", escribir: () => {} };
    const codigo = async () => "ABCDEF";
    assert.equal(await pedirActivacion({ cwd: dir, sinAislar: false }, { ...persona, leerLinea: codigo }), null);
    assert.match(String(await pedirActivacion({ cwd: dir, sinAislar: false }, { ...persona, leerLinea: codigo, env: { ...env, FRAGUA_AGENTE: "uno" } })), /un agente/);
    assert.match(String(await pedirActivacion({ cwd: dir, sinAislar: false }, { ...persona, leerLinea: codigo, env: { ...env, CI: "true" } })), /integración continua/);
    assert.match(String(await pedirActivacion({ cwd: dir, sinAislar: false }, { ...persona, leerLinea: codigo, stdin: {} })), /terminal/);
    assert.match(String(await pedirActivacion({ cwd: dir, sinAislar: false }, { ...persona, leerLinea: async () => "ZZZ" })), /código/);
    escribir(dir, { ".sdd/sdd.config.yaml": "sandbox:\n  requerido: true\n" });
    assert.match(String(await pedirActivacion({ cwd: dir, sinAislar: true }, { ...persona, leerLinea: codigo })), /exige aislamiento/);
    await activado(dir);
    assert.equal(desactivar({ cwd: dir }, { env: { ...env, FRAGUA_AGENTE: "uno" }, escribir: () => {} }), 1);
    assert.ok(leerPermiso(dir, env));
  });

  test("CA-004-03: antes de activarlo sin aislar se dice que correrá con los permisos de la persona en todos los turnos", async () => {
    let texto = "";
    const con = (/** @type {string} */ cwd) => conHome(() => pedirActivacion({ cwd, sinAislar: true }, { stdin: { isTTY: true }, stdout: { isTTY: true }, env, codigo: "ABCDEF", leerLinea: async () => "ABCDEF", escribir: (t) => { texto += `${t}\n`; } }));
    assert.match(String(await con(proyecto())), /pruebas_en: equipo/, "sin una especificación aprobada que lo diga, no");
    assert.equal(texto, "");
    assert.equal(await con(enEquipo(proyecto())), null);
    assert.match(texto, /SIN AISLAR[\s\S]*con tus permisos[\s\S]*acceso a la red[\s\S]*sin preguntarte cada vez/);
  });

  test("CA-004-04: si después cambia la configuración o la orden de pruebas, no ejecuta y lo dice", async () => {
    const local = await activado(enEquipo(proyecto()), ["claude"], true);
    const f = falso(PASA);
    tocar(local);
    await parar(local, f);
    assert.equal(f.pedidos[0].sinAislar.autorizado, "especificacion");
    escribir(local, { "package.json": PKG.replace("node --test", "node otra-cosa.js") });
    assert.match(String((await parar(local, f)).systemMessage), /ha cambiado .*No se ha ejecutado nada[\s\S]*--sin-aislar/);
    assert.match(String(f.pedidos[0].sinAislar.vigilar()), /Ha cambiado/, "y se vuelve a mirar antes de cada tanda");
    const otro = await activado(enEquipo(proyecto()), ["claude"], true);
    escribir(otro, { ".sdd/especificaciones/s1/spec.md": "---\nid: s1\n---\n\n# otra\n" });
    tocar(otro);
    assert.match(String((await parar(otro, f)).systemMessage), /No se ha ejecutado nada en tu equipo/, "la especificación manda en cada turno");
    const enDocker = await activado(proyecto());
    escribir(enDocker, { ".sdd/sdd.config.yaml": "sandbox:\n  memoria: 8g\n" });
    tocar(enDocker);
    assert.match(String((await parar(enDocker, f)).systemMessage), /sandbox/);
    assert.equal(f.pedidos.length, 1);
  });
});

describe("requisito 005: se instala, se ve y se quita sin tocar lo ajeno", () => {
  const AJENO = { permissions: { allow: ["Bash(ls)"] }, hooks: { Stop: [{ hooks: [{ type: "command", command: "mi-aviso" }] }], PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "x" }] }] } };

  test("CA-005-01: conserva los ganchos y los ajustes de la persona, es idempotente y al quitarlo queda como estaba", async () => {
    const dir = proyecto();
    const original = `${JSON.stringify(AJENO, null, 4)}\n`.replace(/\n/g, "\r\n");
    escribir(dir, { ".claude/settings.local.json": original });
    await activado(dir); await activado(dir);
    const puesto = JSON.parse(readFileSync(join(dir, ".claude", "settings.local.json"), "utf8"));
    assert.equal(puesto.hooks.Stop.length, 2);
    assert.deepEqual(puesto.hooks.Stop[0], AJENO.hooks.Stop[0]);
    assert.deepEqual(puesto.hooks.Stop[1].hooks[0].args.slice(-4), ["comprobar", "--al-terminar", "--anfitrion", "claude"]);
    assert.deepEqual(registradoEn(dir), ["claude", "codex"]);
    assert.equal(desactivar({ cwd: dir }, mudo), 0);
    assert.equal(readFileSync(join(dir, ".claude", "settings.local.json"), "utf8"), original);
    assert.equal(existsSync(join(dir, ".codex", "hooks.json")), false, "un archivo que solo tenía lo nuestro se borra");
    assert.equal(leerPermiso(dir, env), null);
  });

  test("CA-005-02: un archivo que no se entiende no se toca, y entonces no queda activado", async () => {
    const dir = proyecto();
    escribir(dir, { ".claude/settings.local.json": "{ // mío\n}" });
    assert.equal(await activar({ cwd: dir, claves: ["codex", "claude"], sinAislar: false }, mudo), 1);
    assert.equal(readFileSync(join(dir, ".claude", "settings.local.json"), "utf8"), "{ // mío\n}");
    assert.equal(leerPermiso(dir, env), null);
    assert.deepEqual(registradoEn(dir), []);
    assert.equal(await activar({ cwd: dir, claves: ["cursor"], sinAislar: false }, mudo), 1, "una herramienta sin gancho de fin de turno");
  });

  test("CA-005-03: volver a registrar el guardián de Codex no lo quita", () => {
    const con = fusionarAlTerminar(null, "codex", true);
    assert.ok(con.ok && con.texto);
    const f = fusionarHooks("codex", con.texto, ordenAutonoma("codex"));
    assert.equal(JSON.parse(f.texto).hooks.Stop.length, 1, f.error);
    assert.deepEqual(ganchoDe("codex").commandWindows, "fragua.cmd comprobar --al-terminar --anfitrion codex");
  });

  test("CA-005-04: doctor dice si está activado, dónde y si se ha ejecutado, y calla si nadie lo activó", async () => {
    const dir = proyecto();
    assert.deepEqual(estadoParaDoctor(dir, env), []);
    await activado(dir, ["claude", "codex"], true);
    const l = estadoParaDoctor(dir, env);
    assert.match(l[0].texto, /activado en Claude Code, SIN AISLAR/);
    assert.match(l[1].texto, /Codex.*\/hooks/);
    assert.match(l[2].texto, /Todavía no se ha ejecutado/);
    await parar(dir, falso(PASA));
    assert.match(estadoParaDoctor(dir, env)[2].texto, /Última vez que se ejecutó: 20/);
    rmSync(join(dir, ".codex"), { recursive: true });
    assert.ok(estadoParaDoctor(dir, env).some((x) => !x.bien && /falta el gancho de Codex/.test(x.texto)));
  });
});

describe("requisito 006: la orden real", () => {
  /** @param {string} dir @param {string[]} args @param {string} [entrada] @param {Record<string, string>} [mas] */
  const fragua = (dir, args, entrada = "", mas = {}) => {
    const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
    return spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: "utf8", input: entrada, timeout: 300_000, env: { ...heredado, ...env, ...mas } });
  };
  test("CA-006-01: contesta siempre un JSON y sale con 0, también con una entrada rota o sin permiso", () => {
    const dir = proyecto();
    const r = fragua(dir, ["comprobar", "--al-terminar", "--anfitrion", "codex"], JSON.stringify(deCodex(dir)));
    assert.deepEqual([r.status, r.stdout], [0, "{}\n"], r.stderr);
    const rota = fragua(dir, ["comprobar", "--al-terminar", "--anfitrion", "codex"], "no es json");
    assert.equal(rota.status, 0);
    assert.match(JSON.parse(rota.stdout).systemMessage, /no ha podido comprobar/);
  });

  test("CA-006-01: si la herramienta no cierra la entrada, contesta igual y termina", async () => {
    const p = spawn(process.execPath, [CLI, "comprobar", "--al-terminar", "--anfitrion", "claude"], { cwd: proyecto(), env: { ...process.env, ...env }, stdio: ["pipe", "pipe", "ignore"] });
    let salida = "";
    p.stdout.on("data", (d) => { salida += d; });
    assert.equal(await new Promise((r) => p.on("close", r)), 0);
    assert.match(JSON.parse(salida).systemMessage, /no llegó el aviso/);
  });

  test("CA-006-02: de verdad, en el equipo: devuelve el cambio sin prueba y calla con la prueba", async () => {
    const dir = await activado(enEquipo(proyecto()), ["claude"], true);
    const orden = ["comprobar", "--al-terminar", "--anfitrion", "claude"];
    escribir(dir, { "src/calc.js": BIEN, "tests/calc.test.js": PRUEBA.replace("suma(2, 3), 5", "suma(2, 0), 2") });
    const mal = fragua(dir, orden, JSON.stringify(deClaude(dir)));
    assert.equal(JSON.parse(mal.stdout).decision, "block", mal.stdout + mal.stderr);
    assert.match(JSON.parse(mal.stdout).reason, /SIN AISLAR/);
    escribir(dir, { "tests/calc.test.js": PRUEBA });
    const bien = fragua(dir, orden, JSON.stringify(deClaude(dir, { stop_hook_active: true })));
    assert.deepEqual([bien.status, bien.stdout], [0, "{}\n"], bien.stderr);
  });

  test("CA-006-03: init y update no lo activan solos ni desde un asistente", () => {
    const dir = proyecto();
    const r = fragua(dir, ["update", "--comprobar-al-terminar"], "", { FRAGUA_AGENTE: "uno" });
    assert.equal(r.status, 1);
    assert.match(r.stderr, /No se ha hecho nada: lo decide una persona/);
    const i = fragua(dir, ["init", "--integracion", "claude", "--comprobar-al-terminar"]);
    assert.equal(i.status, 1);
    assert.equal(existsSync(join(dir, ".sdd")), false, "se pregunta antes de instalar nada");
    assert.equal(fragua(dir, ["update", "--comprobar-al-terminar", "--sin-comprobar-al-terminar"]).status, 1);
  });

  test("CA-005-05: desinstalar lo enseña y lo quita con su permiso", async () => {
    const dir = await activado(proyecto(), ["claude"]);
    const antes = { ...process.env };
    const casa = process.cwd();
    const decir = console.log;
    let texto = "";
    Object.assign(process.env, env);
    process.chdir(dir);
    console.log = (...p) => { texto += `${p.join(" ")}\n`; };
    try {
      const referencia = () => { const r = join(base, "referencia"); mkdirSync(r, { recursive: true }); return r; };
      assert.equal(await cmdDesinstalar([], { cwd: dir, referencia }), 0);
      assert.ok(leerPermiso(dir, env), "sin --confirmar no cambia nada");
      assert.equal(await cmdDesinstalar(["--confirmar"], { cwd: dir, referencia, stdin: { isTTY: true }, stdout: { isTTY: true }, env: {}, codigo: "ABCDEF", leerLinea: async () => "ABCDEF" }), 0);
    } finally { console.log = decir; process.chdir(casa); for (const k of Object.keys(env)) if (antes[k] === undefined) delete process.env[k]; else process.env[k] = antes[k]; }
    assert.match(texto, /comprobar cuando el asistente termina/);
    assert.equal(leerPermiso(dir, env), null);
    assert.equal(existsSync(join(dir, ".claude", "settings.local.json")), false);
  });
});

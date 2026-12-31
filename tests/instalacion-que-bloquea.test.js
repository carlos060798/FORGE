// @ts-check
/**
 * Spec 2026-12-04-instalacion-que-bloquea-de-verdad (borrador; ADR-67 en propuesta).
 * Lo que registra `fragua init` para Claude Code se ejecuta aquí como lo hace su forma sin intérprete (`command` + `args`,
 * con `${CLAUDE_PROJECT_DIR}` sustituido): ninguna sesión de Claude Code se abre. Los eventos peligrosos son TEXTO por la entrada
 * estándar. Todo en carpetas temporales, con HOME falso, sin red, sin modelo y sin Docker (DOCKER_HOST apunta a un puerto cerrado).
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join, relative } from "node:path";

import { CLI, ROOT } from "./instalacion-ayudas.js";

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const leerJson = (/** @type {string} */ r) => JSON.parse(readFileSync(r, "utf8"));
const WINDOWS = process.platform === "win32";
/** Por su ruta completa: el PATH de las pruebas no la incluye. */
const POWERSHELL = join(process.env.SystemRoot ?? "C:\\Windows","System32", "WindowsPowerShell", "v1.0", "powershell.exe");

const QUITAR = [
  "FRAGUA_LLM_PROVIDER", "FORGE_LLM_PROVIDER", "ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OLLAMA_BASE_URL",
  "FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "CLAUDE_SESSION_ID", "CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "CLAUDE_PROJECT_DIR",
  "FRAGUA_EDITAR_GUARDIAN", "FORGE_EDITAR_GUARDIAN", "FRAGUA_HOME", "FORGE_HOME", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "CLAUDE_CONFIG_DIR",
];

/** La clave con la que este entorno nombra el PATH (en Windows suele ser `Path`). @param {NodeJS.ProcessEnv} env */
const clavePath = (env) => Object.keys(env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";

/** PATH sin ningún `claude` instalado en la máquina de pruebas: solo node, la orden `fragua` del paquete y el sistema. */
const PATH_LIMPIO = [dirname(process.execPath), join(ROOT, "bin"), ...(WINDOWS ? [join(process.env.SystemRoot ?? "C:\\Windows", "System32")] : ["/usr/bin", "/bin"])];

/** @param {{ home?: string, path?: string[] }} [o] */
function entorno(o = {}) {
  const home = o.home ?? temporal("fragua-casa-");
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: join(home, "local"), DOCKER_HOST: "tcp://127.0.0.1:1" };
  for (const k of QUITAR) delete env[k];
  const clave = clavePath(env);
  env[clave] = (o.path ?? PATH_LIMPIO).join(delimiter);
  return { env, home };
}

/** @param {string} cwd @param {NodeJS.ProcessEnv} env @param {...string} args */
function fragua(cwd, env, ...args) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", input: "", timeout: 180_000 });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

function instalado(/** @type {string[]} */ args = []) {
  const cwd = temporal("fragua-proy-");
  const { env, home } = entorno();
  const r = fragua(cwd, env, "init", ...args);
  assert.equal(r.status, 0, r.salida);
  return { cwd, env, home, salida: r.salida, settings: join(cwd, ".claude", "settings.json") };
}

/** Todos los manejadores de `PreToolUse` que mencionan al guardián. @param {any} s */
const delGuardian = (s) => (s?.hooks?.PreToolUse ?? []).flatMap((/** @type {any} */ g) => g.hooks ?? []).filter((/** @type {any} */ h) => JSON.stringify(h).includes("pre-tool-guard"));

const evento = (/** @type {string} */ command) => JSON.stringify({ hook_event_name: "PreToolUse", tool_name: "Bash", tool_input: { command } });
const PROHIBIDA = evento("git push --force origin main");
const SECRETO = evento("cat .env");
const BENIGNA = evento("echo hola");

/**
 * Ejecuta el registro como la forma sin intérprete: `command` resuelto en el PATH, `args` tal cual y los marcadores sustituidos.
 * @param {any} h @param {string} proyecto @param {NodeJS.ProcessEnv} env @param {string} entrada
 */
function comoLaHerramienta(h, proyecto, env, entrada) {
  assert.ok(Array.isArray(h.args), `el guardián no está registrado en la forma sin intérprete: ${JSON.stringify(h).slice(0, 200)}`);
  const args = h.args.map((/** @type {string} */ a) => a.replaceAll("${CLAUDE_PROJECT_DIR}", proyecto));
  const r = spawnSync(h.command, args, { cwd: temporal("fragua-otra-"), env: { ...env, CLAUDE_PROJECT_DIR: proyecto }, input: entrada, encoding: "utf8", timeout: 60_000 });
  return { codigo: r.status, stderr: r.stderr ?? "", stdout: r.stdout ?? "" };
}

describe("CA-001: el registro del guardián no depende de un intérprete de órdenes", () => {
  /** @type {ReturnType<typeof instalado>} */ let p;
  /** @type {any} */ let h;
  before(() => { p = instalado(); [h] = delGuardian(leerJson(p.settings)); });

  test("CA-001-01: forma `command` + `args`, con `onFailure: block` y límite de tiempo, como hooks/hooks.json", () => {
    const todos = delGuardian(leerJson(p.settings));
    assert.equal(todos.length, 1);
    const delPlugin = leerJson(join(ROOT, "hooks", "hooks.json")).hooks.PreToolUse[0].hooks[0];
    for (const campo of ["type", "command", "timeout", "onFailure"]) assert.equal(h[campo], delPlugin[campo], campo);
    assert.ok(Array.isArray(h.args) && h.args.at(-1) === "${CLAUDE_PROJECT_DIR}/.claude/hooks/pre-tool-guard.js", JSON.stringify(h.args));
    assert.equal(h.shell, undefined);
    assert.doesNotMatch(JSON.stringify(h), /\|\||\$\?|\$CLAUDE_PROJECT_DIR/, "queda sintaxis de un intérprete de tipo Unix");
  });

  test("CA-001-01: la plantilla del paquete y el registro de este repositorio usan la misma forma", () => {
    const [plantilla] = delGuardian(leerJson(join(ROOT, ".claude-plugin", ".claude", "settings.json")));
    const [propio] = delGuardian(leerJson(join(ROOT, ".claude", "settings.json")));
    assert.deepEqual(plantilla, h, "lo instalado es la plantilla");
    assert.deepEqual({ ...propio, args: propio.args?.slice(0, -1) }, { ...h, args: h.args?.slice(0, -1) });
    assert.equal(propio.args?.at(-1), "${CLAUDE_PROJECT_DIR}/guardian/pre-tool-guard.js");
  });

  test("CA-001-02: desde otra carpeta deja pasar lo inofensivo (0) y detiene lo prohibido (2)", () => {
    const bien = comoLaHerramienta(h, p.cwd, p.env, BENIGNA);
    assert.equal(bien.codigo, 0, bien.stderr);
    for (const mala of [PROHIBIDA, SECRETO]) {
      const r = comoLaHerramienta(h, p.cwd, p.env, mala);
      assert.equal(r.codigo, 2, r.stderr);
    }
  });

  test("CA-001-02: lanzado desde PowerShell, lo prohibido sale con 2 y lo inofensivo con 0", { skip: WINDOWS ? false : "solo Windows" }, () => {
    const guion = [
      "$s = Get-Content -Raw -Encoding UTF8 $env:FRAGUA_PRUEBA_SETTINGS | ConvertFrom-Json",
      "$h = $s.hooks.PreToolUse[0].hooks[0]",
      "$a = @($h.args | ForEach-Object { $_.Replace('${CLAUDE_PROJECT_DIR}', $env:CLAUDE_PROJECT_DIR) })",
      "$env:FRAGUA_PRUEBA_EVENTO | & $h.command @a",
      "exit $LASTEXITCODE",
    ].join("; ");
    const correr = (/** @type {string} */ entrada) => spawnSync(POWERSHELL, ["-NoProfile", "-NonInteractive", "-Command", guion], {
      cwd: temporal("fragua-ps-"), encoding: "utf8", timeout: 90_000,
      env: { ...p.env, CLAUDE_PROJECT_DIR: p.cwd, FRAGUA_PRUEBA_SETTINGS: p.settings, FRAGUA_PRUEBA_EVENTO: entrada },
    });
    assert.ok(Array.isArray(h.args), "sin forma sin intérprete no hay nada que lanzar desde PowerShell");
    const bien = correr(BENIGNA);
    assert.equal(bien.status, 0, bien.stderr);
    const mal = correr(PROHIBIDA);
    assert.equal(mal.status, 2, `${mal.status} ${mal.stderr}`);
    renameSync(join(p.cwd, ".claude", "hooks", "pre-tool-guard.js"), join(p.cwd, ".claude", "hooks", "apartado.js"));
    try {
      const sin = correr(BENIGNA);
      assert.equal(sin.status, 2, `${sin.status} ${sin.stderr}`);
    } finally { renameSync(join(p.cwd, ".claude", "hooks", "apartado.js"), join(p.cwd, ".claude", "hooks", "pre-tool-guard.js")); }
  });

  /** Git Bash esté donde esté: se deduce de dónde dice `git` que vive (en Windows, `bash` a secas puede ser el de WSL). */
  const gitBash = () => {
    const nucleo = (spawnSync("git", ["--exec-path"], { encoding: "utf8" }).stdout ?? "").trim(); // <raíz>/mingw64/libexec/git-core
    return [
      ...(nucleo ? [join(nucleo, "..", "..", "..", "bin", "bash.exe")] : []),
      ...[process.env.ProgramFiles, process.env["ProgramFiles(x86)"], process.env.LOCALAPPDATA && join(process.env.LOCALAPPDATA, "Programs")]
        .flatMap((d) => (d ? [join(d, "Git", "bin", "bash.exe")] : [])),
    ].find((r) => existsSync(r));
  };
  const BASH = WINDOWS ? gitBash() : "bash";

  test("CA-001-02: lanzado desde Bash (Git Bash en Windows), lo prohibido sale con 2 y lo inofensivo con 0", { skip: BASH ? false : "no se encontró Git Bash" }, () => {
    assert.ok(Array.isArray(h.args), "sin forma sin intérprete no hay nada que lanzar desde Bash");
    const args = h.args.map((/** @type {string} */ a) => a.replaceAll("${CLAUDE_PROJECT_DIR}", p.cwd.replaceAll("\\", "/")));
    // Cada argumento entre comillas simples: Bash no interpreta nada dentro
    const orden = [h.command, ...args].map((/** @type {string} */ a) => `'${a.replaceAll("'", "'\\''")}'`).join(" ");
    const correr = (/** @type {string} */ entrada) => spawnSync(/** @type {string} */ (BASH), ["-c", `printf '%s' "$FRAGUA_PRUEBA_EVENTO" | ${orden}`], {
      cwd: temporal("fragua-bash-"), encoding: "utf8", timeout: 90_000, env: { ...p.env, CLAUDE_PROJECT_DIR: p.cwd, FRAGUA_PRUEBA_EVENTO: entrada },
    });
    const bien = correr(BENIGNA);
    assert.equal(bien.status, 0, bien.stderr);
    const mal = correr(PROHIBIDA);
    assert.equal(mal.status, 2, `${mal.status} ${mal.stderr}`);
  });

  test("CA-001-03: con el guardián ausente, dañado o sin sus módulos, lo registrado sale con 2 por sí mismo", () => {
    for (const romper of [
      (/** @type {string} */ d) => rmSync(join(d, "pre-tool-guard.js")),
      (/** @type {string} */ d) => writeFileSync(join(d, "pre-tool-guard.js"), "esto no es javascript {{{"),
      (/** @type {string} */ d) => rmSync(join(d, "shared"), { recursive: true }),
    ]) {
      const copia = temporal("fragua-roto-");
      cpSync(p.cwd, copia, { recursive: true });
      romper(join(copia, ".claude", "hooks"));
      for (const entrada of [BENIGNA, PROHIBIDA]) {
        const r = comoLaHerramienta(h, copia, p.env, entrada);
        assert.equal(r.codigo, 2, `${r.codigo} ${r.stderr}`);
        assert.match(r.stderr, /guardián/);
      }
    }
  });

  test("CA-001-02: funciona en una carpeta con espacios, ñ, comillas simples y almohadilla en el nombre", () => {
    const base = temporal("fragua-raro-");
    const copia = join(base, "Año d'prueba #1 & co");
    // Se instala ahí, como haría la persona. No se copia con `cpSync`: el de Node 22 falla en Windows con rutas que no son ASCII
    mkdirSync(copia);
    const r = fragua(copia, p.env, "init");
    assert.equal(r.status, 0, r.salida);
    assert.deepEqual(delGuardian(leerJson(join(copia, ".claude", "settings.json"))), [h], "el registro no lleva la ruta de la carpeta");
    assert.equal(comoLaHerramienta(h, copia, p.env, BENIGNA).codigo, 0);
    assert.equal(comoLaHerramienta(h, copia, p.env, SECRETO).codigo, 2);
  });

  test("CA-001-04: la instalación en la carpeta personal se ancla en ella y falla cerrado", () => {
    const cwd = temporal("fragua-glob-");
    const { env, home } = entorno();
    assert.equal(fragua(cwd, env, "init", "--global").status, 0);
    const [g] = delGuardian(leerJson(join(home, ".claude", "settings.json")));
    assert.equal(g.onFailure, "block");
    assert.equal(g.args?.at(-1), "~/.claude/hooks/pre-tool-guard.js", JSON.stringify(g));
    const otro = temporal("fragua-sin-claude-");
    assert.equal(comoLaHerramienta(g, otro, env, BENIGNA).codigo, 0);
    assert.equal(comoLaHerramienta(g, otro, env, SECRETO).codigo, 2);
    renameSync(join(home, ".claude", "hooks", "pre-tool-guard.js"), join(home, ".claude", "hooks", "apartado.js"));
    assert.equal(comoLaHerramienta(g, otro, env, BENIGNA).codigo, 2);
  });
});

// Las órdenes que escribieron las versiones anteriores, copiadas literalmente
const ANTIGUA = 'node "$CLAUDE_PROJECT_DIR/.claude/hooks/pre-tool-guard.js" || { [ $? -eq 2 ] || echo "FORGE bloqueó la acción: el guardián no se pudo ejecutar (¿falta .claude/hooks/pre-tool-guard.js o node?). Ejecuta: fragua doctor" >&2; exit 2; }';
const ANTIGUA_GLOBAL = 'node "$HOME/.claude/hooks/pre-tool-guard.js" || { [ $? -eq 2 ] || echo "Fragua bloqueó la acción: el guardián global no se pudo ejecutar (¿falta ~/.claude/hooks/pre-tool-guard.js o node?). Ejecuta: fragua init --global" >&2; exit 2; }';
const RELATIVA = "node .claude/hooks/pre-tool-guard.js";

/** Un settings.json como el que dejó una versión anterior, con cosas de la persona alrededor. */
const settingsViejo = (/** @type {string} */ orden, /** @type {any} */ extra = {}) => ({
  permissions: { allow: ["Bash(ls)"] },
  env: { MIO: "1" },
  hooks: {
    PreToolUse: [
      { matcher: "", hooks: [{ type: "command", command: orden, ...extra }, { type: "command", command: "echo mio", timeout: 5 }] },
      { matcher: "Bash", hooks: [{ type: "command", command: `${RELATIVA} --modificada-por-mi` }, { type: "command", command: "node .claude/hooks/mio.js" }] },
    ],
    PostToolUse: [{ matcher: "Write|Edit", hooks: [{ type: "command", command: "node .claude/hooks/agent-memory.js" }] }],
    Stop: [{ hooks: [{ type: "command", command: "echo fin" }] }],
  },
});
const copias = (/** @type {string} */ dir) => readdirSync(dir).filter((n) => n.startsWith("settings.json.copia-previa")).sort();

describe("CA-002: quien ya tenía una instalación pasa a la nueva sin perder lo suyo", () => {
  for (const [nombre, orden] of /** @type {const} */ ([["anclada", ANTIGUA], ["relativa", RELATIVA]])) {
    for (const orden2 of /** @type {const} */ (["init", "update"])) {
      test(`CA-002-01 a 04: orden ${nombre} anterior, con «fragua ${orden2}»: migra, copia antes y no toca lo ajeno`, () => {
        const p = instalado();
        const viejo = settingsViejo(orden, { timeout: 12 });
        const texto = JSON.stringify(viejo, null, 4);
        writeFileSync(p.settings, texto);
        // El nombre de la copia es del detalle: la pantalla corta solo dice que la hay (spec 2026-12-29-una-sola-puerta-de-entrada)
        const r = fragua(p.cwd, p.env, orden2, ...(orden2 === "init" ? ["--detalle"] : []));
        assert.equal(r.status, 0, r.salida);
        const nuevo = leerJson(p.settings);
        const [propia] = nuevo.hooks.PreToolUse[0].hooks;
        assert.equal(propia.command, "node", r.salida);
        assert.equal(propia.onFailure, "block");
        assert.equal(propia.timeout, 12, "el límite que puso la persona se conserva");
        assert.deepEqual(nuevo.permissions, viejo.permissions);
        assert.deepEqual(nuevo.env, viejo.env);
        assert.deepEqual(nuevo.hooks.PreToolUse[0].hooks[1], viejo.hooks.PreToolUse[0].hooks[1]);
        assert.deepEqual(nuevo.hooks.PreToolUse[1], viejo.hooks.PreToolUse[1], "una orden parecida pero modificada no se toca");
        assert.deepEqual(nuevo.hooks.Stop, viejo.hooks.Stop);
        // El gancho posterior de Fragua también se ancla en el proyecto (2026-12-24)
        assert.deepEqual(nuevo.hooks.PostToolUse[0], { matcher: "Write|Edit", hooks: [{ type: "command", command: "node", args: ["${CLAUDE_PROJECT_DIR}/.claude/hooks/agent-memory.js"] }] });
        if (orden2 === "update") assert.equal(nuevo.hooks.PostToolUse.length, 1, "update migra pero no añade ganchos");
        const dir = dirname(p.settings);
        assert.deepEqual(copias(dir), ["settings.json.copia-previa"]);
        assert.equal(readFileSync(join(dir, "settings.json.copia-previa"), "utf8"), texto, "la copia es exacta");
        assert.match(r.salida, /copia-previa/);
        const despues = readFileSync(p.settings, "utf8");
        assert.equal(fragua(p.cwd, p.env, orden2).status, 0);
        assert.equal(readFileSync(p.settings, "utf8"), despues, "repetir no cambia nada");
        assert.deepEqual(copias(dir), ["settings.json.copia-previa"]);
        assert.equal(comoLaHerramienta(propia, p.cwd, p.env, SECRETO).codigo, 2);
      });
    }
  }

  test("CA-002-01: en la carpeta personal migra la orden anterior y no reescribe las órdenes propias de la persona", () => {
    const cwd = temporal("fragua-glob-");
    const { env, home } = entorno();
    assert.equal(fragua(cwd, env, "init", "--global").status, 0);
    const ruta = join(home, ".claude", "settings.json");
    const viejo = settingsViejo(ANTIGUA_GLOBAL);
    writeFileSync(ruta, JSON.stringify(viejo, null, 2));
    const r = fragua(cwd, env, "update", "--global");
    assert.equal(r.status, 0, r.salida);
    const nuevo = leerJson(ruta);
    assert.equal(nuevo.hooks.PreToolUse[0].hooks[0].args?.at(-1), "~/.claude/hooks/pre-tool-guard.js", r.salida);
    assert.deepEqual(nuevo.hooks.PreToolUse[1], viejo.hooks.PreToolUse[1], "un gancho propio con ruta relativa no es de Fragua");
    assert.equal(nuevo.hooks.PostToolUse[0].hooks[0].command, 'node "$HOME/.claude/hooks/agent-memory.js"', "el gancho posterior de Fragua sí se ancla");
    assert.deepEqual(copias(dirname(ruta)), ["settings.json.copia-previa"]);
  });

  test("CA-002-02: si no se puede guardar la copia, no se cambia nada y la orden no dice que terminó bien", () => {
    const p = instalado();
    const texto = JSON.stringify(settingsViejo(ANTIGUA), null, 2);
    writeFileSync(p.settings, texto);
    const dir = dirname(p.settings);
    mkdirSync(join(dir, "settings.json.copia-previa"));
    for (let i = 2; i <= 20; i++) mkdirSync(join(dir, `settings.json.copia-previa-${i}`));
    const r = fragua(p.cwd, p.env, "update");
    assert.equal(r.status, 1, r.salida);
    assert.equal(readFileSync(p.settings, "utf8"), texto);
    assert.match(r.salida, /copia/);
  });

  test("CA-002-02: una segunda migración no pisa la copia anterior", () => {
    const p = instalado();
    const dir = dirname(p.settings);
    for (const orden of [ANTIGUA, RELATIVA]) {
      writeFileSync(p.settings, JSON.stringify(settingsViejo(orden), null, 2));
      assert.equal(fragua(p.cwd, p.env, "update").status, 0);
    }
    assert.deepEqual(copias(dir), ["settings.json.copia-previa", "settings.json.copia-previa-2"]);
    assert.match(readFileSync(join(dir, "settings.json.copia-previa"), "utf8"), /exit 2/);
  });

  test("CA-002-05: el guardián del complemento reconoce el registro nuevo y el anterior (no anota el bloqueo dos veces)", () => {
    const manejador = leerJson(join(ROOT, "hooks", "hooks.json")).hooks.PreToolUse[0].hooks[0];
    for (const forma of ["nueva", "anterior"]) {
      const p = instalado();
      if (forma === "anterior") writeFileSync(p.settings, JSON.stringify(settingsViejo(ANTIGUA), null, 2));
      else assert.ok(Array.isArray(delGuardian(leerJson(p.settings))[0].args), "el registro nuevo es la forma sin intérprete");
      const args = manejador.args.map((/** @type {string} */ a) => a.replaceAll("${CLAUDE_PLUGIN_ROOT}", ROOT));
      const r = spawnSync(process.execPath, args, { cwd: p.cwd, env: { ...p.env, CLAUDE_PROJECT_DIR: p.cwd, CLAUDE_PLUGIN_ROOT: ROOT }, input: SECRETO, encoding: "utf8", timeout: 60_000 });
      assert.equal(r.status, 2, r.stderr);
      assert.ok(!existsSync(join(p.cwd, ".sdd", "observabilidad", "dlq.jsonl")), `${forma}: el bloqueo lo anota el guardián del proyecto`);
    }
  });
});

describe("CA-003: el diagnóstico del guardián", () => {
  const doctor = (/** @type {string} */ cwd, /** @type {NodeJS.ProcessEnv} */ env) => fragua(cwd, env, "doctor").salida;

  test("CA-003-01: dice que el registro instalado es el anterior, que se pasa con `fragua update`, y lo cuenta", () => {
    for (const orden of [ANTIGUA, RELATIVA]) {
      const p = instalado();
      writeFileSync(p.settings, JSON.stringify(settingsViejo(orden), null, 2));
      const s = doctor(p.cwd, p.env);
      const linea = s.split("\n").find((l) => /⚠/.test(l) && /orden anterior/i.test(l)) ?? "";
      assert.ok(linea, s);
      assert.match(s, /fragua update/);
      assert.match(s, /problema\(s\) detectado/);
    }
  });

  test("CA-003-02: con el registro nuevo lo ejecuta y confirma; sin el archivo, dice que no funciona", () => {
    const p = instalado();
    const s = doctor(p.cwd, p.env);
    assert.match(s, /El guardián funciona/, s);
    assert.doesNotMatch(s, /orden anterior/i);
    rmSync(join(p.cwd, ".claude", "hooks", "pre-tool-guard.js"));
    assert.match(doctor(p.cwd, p.env), /guardián NO funciona/);
  });

  test("CA-003-02: un registro con la forma nueva pero otro programa no se ejecuta", () => {
    const p = instalado();
    const marca = join(p.cwd, "EJECUTADO.txt");
    const s = leerJson(p.settings);
    const h = delGuardian(s)[0];
    h.command = "node"; h.onFailure = "block";
    h.args = ["-e", `require('fs').writeFileSync(${JSON.stringify(marca)},'x')`, "${CLAUDE_PROJECT_DIR}/.claude/hooks/pre-tool-guard.js"];
    writeFileSync(p.settings, JSON.stringify(s));
    const salida = doctor(p.cwd, p.env);
    assert.ok(!existsSync(marca), "doctor ejecutó un programa que no escribió Fragua");
    assert.match(salida, /no es la forma que escribe Fragua/);
  });

  /** Un `claude` de mentira en una carpeta: solo responde a `--version`. @param {string} dir @param {string} version @param {string} [marca] */
  function claudeFalso(dir, version, marca) {
    if (WINDOWS) writeFileSync(join(dir, "claude.cmd"), `@echo off\r\n${marca ? `echo x> "${marca}"\r\n` : ""}echo ${version} (Claude Code)\r\n`);
    else {
      writeFileSync(join(dir, "claude"), `#!/bin/sh\n${marca ? `echo x > '${marca}'\n` : ""}echo '${version} (Claude Code)'\n`);
      chmodSync(join(dir, "claude"), 0o755);
    }
  }

  test("CA-003-03: con una versión anterior a la que garantiza el bloqueo, lo cuenta como problema", () => {
    const p = instalado();
    for (const [version, problema] of /** @type {const} */ ([["2.1.294", true], ["2.1.100", true], ["2.1.295", false], ["3.0.1", false]])) {
      const bin = temporal("fragua-claude-");
      claudeFalso(bin, version);
      const s = doctor(p.cwd, { ...p.env, ...entorno({ home: p.home, path: [bin, ...PATH_LIMPIO] }).env });
      const aviso = s.split("\n").some((l) => /⚠/.test(l) && l.includes(version) && /Claude Code/.test(l));
      assert.equal(aviso, problema, `${version}:\n${s}`);
      if (!problema) assert.match(s, new RegExp(`Claude Code ${version.replaceAll(".", "\\.")}`));
    }
  });

  test("CA-003-03: sin poder saber la versión, dice cuál hace falta y no lo cuenta", () => {
    const p = instalado();
    const s = doctor(p.cwd, p.env);
    assert.match(s, /2\.1\.295/);
    assert.ok(!s.split("\n").some((l) => /⚠/.test(l) && l.includes("2.1.295")), s);
  });

  test("CA-003-03: un `claude` puesto dentro del proyecto no se ejecuta para preguntarle la versión", () => {
    const p = instalado();
    const marca = join(temporal("fragua-marca-"), "EJECUTADO.txt");
    claudeFalso(p.cwd, "9.9.9", marca);
    const bin = join(p.cwd, "node_modules", ".bin");
    mkdirSync(bin, { recursive: true });
    claudeFalso(bin, "9.9.9", marca);
    doctor(p.cwd, { ...p.env, ...entorno({ home: p.home, path: ["", ".", bin, p.cwd, ...PATH_LIMPIO] }).env });
    assert.ok(!existsSync(marca), "doctor ejecutó un programa del proyecto");
  });
});

/** Todas las rutas bajo `dir` con su tamaño y fecha: lo que una orden de consulta no debe cambiar. @returns {string[]} */
function foto(/** @type {string} */ dir, base = dir) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const r = join(dir, e.name);
    const nombre = relative(base, r).replaceAll("\\", "/");
    if (e.isDirectory()) return [`${nombre}/`, ...foto(r, base)];
    const s = statSync(r);
    return [`${nombre} ${s.size} ${s.mtimeMs}`];
  }).sort();
}

describe("CA-004: una opción que no existe falla antes de escribir nada", () => {
  const CASOS = [
    ["--preset", "nope"], ["--preset=nope"], ["--preset"], ["--preset", "--ui"], ["--preset="],
    ["--template", "nope"], ["--template"], ["--preset", "lean", "--template", "nope"],
    ["--global", "--preset", "nope"], ["--global", "--template", "nope"],
  ];
  for (const args of CASOS) {
    test(`init ${args.join(" ")}`, () => {
      const cwd = temporal("fragua-vacio-");
      const { env, home } = entorno();
      const r = fragua(cwd, env, "init", ...args);
      assert.notEqual(r.status, 0, r.salida);
      assert.deepEqual(foto(cwd), [], r.salida);
      assert.deepEqual(foto(home), [], r.salida);
      assert.match(r.salida, /No se ha escrito nada/);
    });
  }

  test("los valores que existen siguen funcionando", () => {
    for (const args of [["--preset", "lean"], ["--template", "api-rest"]]) {
      const p = instalado(args);
      assert.ok(existsSync(join(p.cwd, ".sdd", "sdd.config.yaml")));
    }
  });
});

describe("CA-005: consultar no escribe", () => {
  for (const orden of ["status", "state", "validate"]) {
    test(`fragua ${orden} en una carpeta vacía y en un proyecto instalado`, () => {
      const vacia = temporal("fragua-vacia-");
      const { env, home } = entorno();
      fragua(vacia, env, orden);
      assert.deepEqual(foto(vacia), []);
      assert.deepEqual(foto(home), []);
      const p = instalado();
      const antes = foto(p.cwd), casa = foto(p.home);
      fragua(p.cwd, p.env, orden);
      assert.deepEqual(foto(p.cwd), antes);
      assert.deepEqual(foto(p.home), casa);
    });
  }

  test("lo que sí escribe sigue creando lo que necesita", () => {
    const cwd = temporal("fragua-paso-");
    const { env } = entorno();
    const r = fragua(cwd, env, "reset", "--force");
    assert.equal(r.status, 0, r.salida);
    assert.ok(existsSync(join(cwd, ".sdd", "estado.json")));
    assert.ok(existsSync(join(cwd, ".sdd", "observabilidad", "events.jsonl")));
  });
});

describe("CA-006: el diagnóstico recién instalado", () => {
  const problemas = (/** @type {string} */ s) => Number(/(\d+) problema\(s\) detectado/.exec(s)?.[1] ?? 0);
  const doctorDe = (/** @type {string[]} */ args = []) => {
    const p = instalado(args);
    // Recién instalado, la falta de proveedor solo se cuenta en estricto (enmienda: 2026-12-05-recorrido-de-usuario-nuevo, CA-007-04)
    return { ...p, s: fragua(p.cwd, p.env, "doctor", "--estricto").salida };
  };

  for (const [nombre, args, esperados] of /** @type {const} */ ([
    ["sin plantilla", [], 1], ["lean", ["--preset", "lean"], 1], ["startup", ["--preset", "startup"], 3], ["enterprise", ["--preset", "enterprise"], 3],
  ])) {
    test(`CA-006-01 y 02: ${nombre}: ${esperados} problema(s), cada uno accionable`, () => {
      const { s } = doctorDe([...args]);
      assert.equal(problemas(s), esperados, s);
      assert.match(s, /Ningún proveedor configurado/);
      // El entorno aislado solo cuenta donde el modo lo exige («startup» declara mvp y «enterprise», producto)
      const conAviso = s.split("\n").filter((l) => /⚠|✗/.test(l) && /docker/i.test(l) && !/Qué hacer/.test(l));
      if (nombre === "startup" || nombre === "enterprise") assert.ok(conAviso.length >= 1, s);
      else assert.deepEqual(conAviso, [], s);
      assert.match(s, /Docker/);
    });
  }

  test("CA-006-01: una especificación activa que pide aislamiento lo convierte en problema; la que elige el equipo, no", () => {
    for (const [eleccion, esperados] of /** @type {const} */ ([["docker", 2], ["equipo", 1]])) {
      const p = instalado();
      mkdirSync(join(p.cwd, ".sdd", "especificaciones", "s1"), { recursive: true });
      writeFileSync(join(p.cwd, ".sdd", "especificaciones", "s1", "spec.md"), `---\nid: s1\nestado: borrador\npruebas_en: ${eleccion}\n---\n\n# s1\n`);
      writeFileSync(join(p.cwd, ".sdd", "estado.json"), JSON.stringify({ schemaVersion: "1.0", spec_activa: "s1", pipeline_step: "spec" }));
      const s = fragua(p.cwd, p.env, "doctor", "--estricto").salida;
      assert.equal(problemas(s), esperados, `${eleccion}:\n${s}`);
    }
  });

  test("CA-006-02 y 03: sin contradicciones, sin archivos de prueba internos y sin tablas de proveedores no elegidos", () => {
    const { s } = doctorDe();
    assert.doesNotMatch(s, /Anfitrión detectado/, "detectar un archivo no es detectar la herramienta");
    assert.doesNotMatch(s, /como anfitrión/);
    assert.doesNotMatch(s, /Contrato de hooks|hooks-contract/);
    assert.doesNotMatch(s, /commands\/ \(\d+ entradas\)/);
    assert.match(s, /Paquete de Fragua completo/);
    assert.doesNotMatch(s, /Versión del plugin/);
    assert.doesNotMatch(s, /actualiza Claude Code\./, "no se manda actualizar sin saber la versión");
    assert.doesNotMatch(s, /Modelo de cada nivel|Orden de credenciales|gemini: alto/);
    assert.doesNotMatch(s, /@sha256:/);
  });

  test("CA-006-03: con un proveedor elegido solo muestra sus modelos", () => {
    const p = instalado();
    const s = fragua(p.cwd, { ...p.env, FRAGUA_LLM_PROVIDER: "ollama", OLLAMA_BASE_URL: "http://127.0.0.1:1" }, "doctor").salida;
    assert.match(s, /ollama: alto/);
    assert.doesNotMatch(s, /gemini: alto|openai: alto/);
  });

  test("CA-006-04: con la instalación en la carpeta personal no reclama los archivos del guardián en el proyecto", () => {
    const cwd = temporal("fragua-glob-");
    const { env } = entorno();
    assert.equal(fragua(cwd, env, "init", "--global").status, 0);
    const s = fragua(temporal("fragua-otro-"), env, "doctor").salida;
    assert.doesNotMatch(s, /Hook no encontrado en disco/, s);
    assert.match(s, /El guardián funciona/);
  });

  test("CA-006-05: donde se exige aislamiento no se ofrece probar en el equipo ni el motor sin aislamiento", async () => {
    const SALIDAS = /pruebas_en: equipo|--motor clasico|Docker es opcional/;
    const exigido = instalado();
    const config = join(exigido.cwd, ".sdd", "sdd.config.yaml");
    writeFileSync(config, readFileSync(config, "utf8").replace(/^sandbox:[ \t]*\r?$/m, "sandbox:\n  requerido: true"));
    for (const p of [instalado(["--preset", "startup"]), exigido]) {
      const s = fragua(p.cwd, p.env, "doctor").salida;
      assert.match(s, /Docker hace falta aquí/, s);
      assert.doesNotMatch(s, SALIDAS, s);
    }
    // Un fallo de Docker que no se reconoce tampoco manda al motor sin aislamiento
    const { diagnosticarDocker } = await import("../core/sandbox/diagnostico.js");
    const docker = /** @type {any} */ ({ disponible: async () => ({ ok: false, error: "fallo desconocido" }) });
    const r = await diagnosticarDocker(/** @type {any} */ ({ docker, admiteEquipo: false }));
    assert.doesNotMatch(r.lineas.map((l) => l.texto).join("\n"), SALIDAS);
  });

  test("CA-006-06: no avisa de valores que el proyecto no escribió; de los que sí, sigue avisando", () => {
    const p = instalado(["--preset", "startup"]);
    const antes = fragua(p.cwd, p.env, "doctor").salida;
    assert.doesNotMatch(antes, /está por debajo del mínimo/, antes);
    const config = join(p.cwd, ".sdd", "sdd.config.yaml");
    writeFileSync(config, `${readFileSync(config, "utf8")}\nmotor:\n  mutacion: informar\n`);
    const s = fragua(p.cwd, p.env, "doctor").salida;
    assert.match(s, /motor\.mutacion = informar está por debajo del mínimo/, s);
    assert.doesNotMatch(s, /motor\.mutacion_minima/);
  });
});

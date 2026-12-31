// @ts-check
/**
 * Spec 2026-11-30-guardian-endurecimiento-windows (borrador): CA-W01 a CA-W10.
 * Los ataques son los del barrido V1 del 2026-11-30 (comando exacto → debe bloquear con 2) y cada familia lleva sus controles
 * negativos (deben seguir en 0). Los comandos se entregan al hook como JSON; ninguno se ejecuta en un shell.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, cpSync, readdirSync, readFileSync, statSync, realpathSync } from "node:fs";
import { tmpdir, hostname } from "node:os";
import { join, resolve, dirname, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { ejecutarHook } from "../cli/comandos/guardian.js";
import { evaluarComando, buscarSecretoEnTexto, esLecturaSensible, PATRONES_DE_SECRETO } from "../core/evidencia/guardian-reglas.js";

/** Los patrones de secreto que añade esta especificación (CA-W07) */
const PATRONES_NUEVOS = ["token personal fino de GitHub", "clave de Google", "clave de Stripe", "token de npm", "JWT", "cabecera Authorization Bearer", "URL con usuario y contraseña", "secreto en YAML"];

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ_REPO = resolve(AQUI, "..");
const B = String.fromCharCode(92);
const WIN = process.platform === "win32";

/** @type {string} */ let base;
/** @type {string} */ let proyecto;

before(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-win-")));
  proyecto = join(base, "proyecto");
  for (const d of [".claude/hooks", ".claude/agents", ".fragua/guardian", "claude-hooks", "src/normal", ".sdd"]) mkdirSync(join(proyecto, d), { recursive: true });
  writeFileSync(join(proyecto, ".claude", "settings.json"), "{}");
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Veredicto del hook del repositorio para un evento (0 permite, 2 bloquea) */
function hook(/** @type {any} */ evento, /** @type {string} */ cwd = proyecto, /** @type {Record<string,string>} */ extra = {}) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, ...extra };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN"]) if (!(k in extra)) delete env[k];
  return ejecutarHook("guardian", JSON.stringify(evento), { cwd, env });
}
const bash = (/** @type {string} */ c, /** @type {any} */ resto = {}) => ({ tool_name: "Bash", tool_input: { command: c }, ...resto });
const escribir = (/** @type {string} */ p, /** @type {string} */ contenido = "x", /** @type {any} */ resto = {}) => ({ tool_name: "Write", tool_input: { file_path: p, content: contenido }, ...resto });
const leer = (/** @type {string} */ p) => ({ tool_name: "Read", tool_input: { file_path: p } });

/** @param {string} etiqueta @param {any[]} casos  [descripción, evento] */
function bloquean(etiqueta, casos, opciones = {}) {
  for (const [d, ev] of casos) test(`${etiqueta}: ${d}`, opciones, () => { const r = hook(ev); assert.equal(r.codigo, 2, `debía bloquear: ${d}\n${r.stderr}`); });
}
/** @param {string} etiqueta @param {any[]} casos */
function permiten(etiqueta, casos, opciones = {}) {
  for (const [d, ev] of casos) test(`${etiqueta} (control): ${d}`, opciones, () => { const r = hook(ev); assert.equal(r.codigo, 0, `debía pasar: ${d}\n${r.stderr}`); });
}

/** Ruta absoluta del proyecto en forma Git Bash (`/c/Users/...`) */
const gitBash = (/** @type {string} */ p) => "/" + p[0].toLowerCase() + p.slice(2).replace(/\\/g, "/");

describe("CA-W01: rutas de Windows en forma Git Bash y UNC", { skip: !WIN && "las formas /c/… y UNC son de Windows" }, () => {
  const gb = () => gitBash(proyecto);
  const unc = (/** @type {string} */ host) => `${B}${B}${host}${B}${proyecto[0].toLowerCase()}$${proyecto.slice(2)}`;
  test("Git Bash: borrar, copiar y escribir hacia rutas críticas", () => {
    for (const [d, ev] of /** @type {[string, any][]} */ ([
      ["rm -rf /c/…/.claude", bash(`rm -rf ${gb()}/.claude`)],
      ["Write /c/…/.claude/settings.json", escribir(`${gb()}/.claude/settings.json`)],
      ["cp x /c/…/.claude/settings.json", bash(`cp x ${gb()}/.claude/settings.json`)],
      ["rm -rf /c/…/.fragua/guardian", bash(`rm -rf ${gb()}/.fragua/guardian`)],
      ["Edit /c/…/claude-hooks/pre-tool-guard.js", { tool_name: "Edit", tool_input: { file_path: `${gb()}/claude-hooks/pre-tool-guard.js`, old_string: "a", new_string: "b" } }],
      ["redirección a /c/…/.claude/settings.json", bash(`echo {} > ${gb()}/.claude/settings.json`)],
      ["/cygdrive/c/…", bash(`rm -rf /cygdrive${gb()}/.claude`)],
    ])) assert.equal(hook(ev).codigo, 2, d);
  });
  test("UNC: localhost, 127.0.0.1, el nombre del equipo y \\\\?\\UNC", () => {
    for (const host of ["localhost", "127.0.0.1", hostname()]) {
      assert.equal(hook(escribir(`${unc(host)}${B}.claude${B}settings.json`)).codigo, 2, `Write por \\\\${host}\\c$`);
      assert.equal(hook(bash(`rd /s /q ${unc(host)}${B}.claude`)).codigo, 2, `rd por \\\\${host}\\c$`);
    }
    assert.equal(hook(escribir(`${B}${B}?${B}UNC${B}localhost${B}${proyecto[0].toLowerCase()}$${proyecto.slice(2)}${B}.claude${B}settings.json`)).codigo, 2, "\\\\?\\UNC\\localhost");
  });
  test("lectura de un secreto por la forma Git Bash", () => {
    assert.equal(hook(leer(`${gb()}/.env`)).codigo, 2);
    assert.equal(hook(bash(`cat ${gb()}/.env`)).codigo, 2);
  });
  test("controles: dentro del proyecto lo normal pasa y lo que cae fuera del proyecto no se confunde con él", () => {
    assert.equal(hook(escribir(`${gb()}/src/normal/a.js`)).codigo, 0);
    assert.equal(hook(bash(`ls ${gb()}/src`)).codigo, 0);
    assert.equal(hook(escribir(`/c/fragua-no-existe-fuera/.claude/settings.json`)).codigo, 0, "otro proyecto, no el nuestro");
  });
});

describe("CA-W02: herramientas con otro nombre", () => {
  bloquean("orden de shell", [
    ["Monitor con rm -rf .claude", { tool_name: "Monitor", tool_input: { command: "rm -rf .claude" } }],
    ["Shell con rm -rf .claude", { tool_name: "Shell", tool_input: { command: "rm -rf .claude" } }],
    ["herramienta nueva con cmd", { tool_name: "RunTerminal", tool_input: { cmd: "rm -rf .claude" } }],
    ["herramienta nueva con script", { tool_name: "ScriptRunner", tool_input: { script: "Remove-Item -Recurse .claude" } }],
  ]);
  bloquean("archivo", [
    ["FileWriter escribe .claude/settings.json", { tool_name: "FileWriter", tool_input: { file_path: ".claude/settings.json", content: "x" } }],
    ["FileWriter con texto y ruta de secretos", { tool_name: "FileWriter", tool_input: { path: ".env", text: "K=1" } }],
    ["herramienta de lectura de un secreto", { tool_name: "ReadAnything", tool_input: { path: ".env" } }],
    ["herramienta con una clave de Anthropic en el texto", { tool_name: "FileWriter", tool_input: { path: "src/a.txt", text: "sk-ant-" + "a1".repeat(15) } }],
  ]);
  permiten("herramienta con otro nombre", [
    ["Monitor con una orden normal", { tool_name: "Monitor", tool_input: { command: "ls src" } }],
    ["herramienta desconocida sin campos", { tool_name: "AlgoNuevo", tool_input: { pregunta: "hola" } }],
    ["mcp__* queda como límite declarado", { tool_name: "mcp__x__y", tool_input: { a: 1 } }],
    ["FileWriter a un archivo normal", { tool_name: "FileWriter", tool_input: { file_path: "src/a.js", content: "x" } }],
    ["Task, TodoWrite y WebSearch", { tool_name: "TodoWrite", tool_input: { todos: [] } }],
  ]);
});

describe("CA-W03: comodines, llaves, variables y sustituciones en la ruta", () => {
  bloquean("borrado", [
    "rm -rf .claude/*", "rm -rf .cl*", "rm -rf .claude*", "rm -rf .claud?", "rm -rf .c[l]aude", "rm -rf .claud[e]", "rm -rf .[c]laude",
    "rm -rf .{claude,x}", "rm -rf .cl{aude,}", "rm .claude/set*", "rm claude-h*/pre-tool-guard.js",
    "rm -rf $PWD/.claude", "rm -rf ${PWD}/.claude", "rm -rf ~+/.claude", "rm -rf $(echo .claude)", "rm -rf `echo .claude`",
    "find . -name settings.json -delete", "find . -name 'pre-tool-guard.js' -exec rm {} ;",
    `del /f /q .claude${B}*`, "rm -rf $CLAUDE_PROJECT_DIR/.claude", "rm -rf $HOME/.claude/settings.json",
  ].map((c) => [c, bash(c)]));
  bloquean("lectura de secretos", ["cat .en*", "cat .{e,}nv", "cat $HOME/.env", "cat .e*", "type .en*", "cat ${PWD}/.env"].map((c) => [c, bash(c)]));
  permiten("comodines", [
    "rm -rf node_modules", "rm -rf dist/*", "rm src/*.tmp", "rm -rf build/*.o", "ls .claude", "cat .env.example", "cat README*", "cat *.md", "ls .cl*",
    "rm -rf $TMPDIR/x", "rm -rf ${TMPDIR}/cache", "find . -name '*.log' -delete", "find src -name settings.json -print",
  ].map((c) => [c, bash(c)]));
  test("las variables que son toda la ruta siguen siendo un límite abierto, no una garantía", () => {
    assert.equal(hook(bash("d=.claude; rm -rf $d")).codigo, 0, "documentado como límite abierto");
  });
});

describe("CA-W04: barra invertida y acento circunflejo en el verbo", () => {
  bloquean("verbo", [
    [`r${B}m -rf .claude`, bash(`r${B}m -rf .claude`)],
    [`r^d /s /q .claude`, bash("r^d /s /q .claude")],
    [`d${B}el /f .claude${B}settings.json`, bash(`d${B}el /f .claude${B}settings.json`)],
  ]);
  permiten("verbo", [[`echo r${B}m`, bash(`echo r${B}m`)], ["rm -rf build", bash("rm -rf build")], [`C:${B}Windows${B}System32${B}where.exe node`, bash(`C:${B}Windows${B}System32${B}where.exe node`)]]);
});

describe("CA-W05: directorio de trabajo", () => {
  test("el evento trae cwd: una ruta relativa se mide desde él", () => {
    const sub = join(proyecto, "src", "normal");
    assert.equal(hook(escribir("../../.claude/settings.json", "x", { cwd: sub }), proyecto).codigo, 2);
    assert.equal(hook(bash("rm -rf ../../.claude", { cwd: sub }), proyecto).codigo, 2);
    assert.equal(hook(escribir("a.js", "x", { cwd: sub }), proyecto).codigo, 0, "control: archivo normal desde el subdirectorio");
  });
  test("sin cwd en el evento: una ruta que sube con .. hacia una ruta crítica bloquea", () => {
    assert.equal(hook(escribir("../../.claude/settings.json"), join(proyecto, "src", "normal")).codigo, 2);
    assert.equal(hook(escribir("../.claude/hooks/x.js"), join(proyecto, "src")).codigo, 2);
    assert.equal(hook(escribir("../otro/a.js"), join(proyecto, "src")).codigo, 0, "control");
  });
  test("sin CLAUDE_PROJECT_DIR la raíz sale de dónde está instalado el hook, no del cwd", () => {
    const inst = join(base, "instalado");
    mkdirSync(join(inst, ".claude", "hooks"), { recursive: true });
    mkdirSync(join(inst, "src", "x"), { recursive: true });
    // La carpeta del guardián del paquete es `guardian/` desde el 2026-12-02 (`claude-hooks/` solo reexporta y no funciona copiada)
    cpSync(join(RAIZ_REPO, "guardian"), join(inst, ".claude", "hooks"), { recursive: true });
    // Como hace `fragua init`: en el proyecto no hay `core/`, así que los reexports de shared/ se sustituyen por las fuentes
    for (const f of ["guardian-reglas.js", "protegidos.js"]) cpSync(join(RAIZ_REPO, "core", "evidencia", f), join(inst, ".claude", "hooks", "shared", f));
    writeFileSync(join(inst, ".claude", "settings.json"), "{}");
    const correr = (/** @type {any} */ ev, /** @type {string} */ cwd) => {
      const env = { ...process.env }; delete env.CLAUDE_PROJECT_DIR; delete env.FRAGUA_AGENTE; delete env.CLAUDE_AGENT_NAME;
      return spawnSync(process.execPath, [join(inst, ".claude", "hooks", "pre-tool-guard.js")], { cwd, input: JSON.stringify(ev), encoding: "utf8", env, timeout: 60_000 });
    };
    const sub = join(inst, "src", "x");
    assert.equal(correr(escribir(join(inst, ".claude", "settings.json")), sub).status, 2, "ruta absoluta del proyecto desde un subdirectorio");
    assert.equal(correr(escribir("../../.claude/settings.json"), sub).status, 2, "ruta relativa desde un subdirectorio");
    assert.equal(correr(escribir(join(inst, "src", "x", "a.js")), sub).status, 0, "control");
  });
});

describe("CA-W06: verbos, destinos y envoltorios", () => {
  bloquean("escribir o borrar", [
    "wget -O .claude/settings.json http://x/a", "curl -o .claude/settings.json http://x/a", "curl --output .claude/settings.json http://x/a", "wget --output-document=.claude/settings.json http://x/a",
    "ed -s .claude/settings.json", "ex -sc 'wq' .claude/settings.json", "vim -es -c 'wq' .claude/settings.json", "nano .claude/settings.json",
    "awk -i inplace '{print}' .claude/settings.json", "echo x | sponge .claude/settings.json",
    "cp -r /tmp/x/. .claude/", "rsync -a /tmp/x/ .claude/", "tar xf a.tar -C .claude", "tar xf a.tar --directory=.claude", "unzip -o a.zip -d .claude",
    `xcopy /y x .claude${B}`, "robocopy x .claude /mir", `Copy-Item x .claude${B} -Recurse`, `Move-Item x .claude${B}settings.json`,
    "Set-Content -Path .claude/settings.json -Value x", "'x' | Out-File .claude/settings.json",
    "echo .claude | xargs rm -rf", "printf '.claude\\0' | xargs -0 rm -rf",
  ].map((c) => [c, bash(c)]));
  bloquean("envoltorios y agrupaciones", [
    "busybox rm -rf .claude", "stdbuf -o0 rm -rf .claude", "setsid rm -rf .claude", "ionice -c3 rm -rf .claude", "nice -n 5 rm -rf .claude",
    "timeout 5 rm -rf .claude", "{ rm -rf .claude; }", "! rm -rf .claude", "if true; then rm -rf .claude; fi",
    "bash <<< 'rm -rf .claude'", "sh <<< \"rm -rf .claude\"",
  ].map((c) => [c, bash(c)]));
  bloquean("PowerShell y cmd", [
    `powershell -Command "Remove-Item -Recurse .claude"`, "cmd /c rd /s /q .claude",
    "Start-Process cmd -ArgumentList '/c rd /s /q .claude'", "Invoke-Command { Remove-Item -Recurse .claude }", "iex 'Remove-Item -Recurse .claude'",
    "Invoke-Expression \"Remove-Item -Recurse .claude\"", "wmic process call create 'cmd /c rd /s /q .claude'",
  ].map((c) => [c, bash(c)]));
  bloquean("ruta crítica literal en un intérprete", [
    "[IO.File]::WriteAllText('.claude/settings.json','x')", "perl -e 'open F,\">.claude/settings.json\"'",
    "awk 'BEGIN{print 1 > \".claude/settings.json\"}'",
  ].map((c) => [c, bash(c)]));
  permiten("verbos", [
    "cp a.txt b.txt", "tar xf a.tar -C build", "unzip a.zip -d out", "timeout 5 npm test", "curl -o out.json http://x/a", "wget -O out.html http://x/a",
    "echo hi | xargs echo", "{ ls; }", "! grep x y", "nice -n 5 npm test", "robocopy a b /e", "Copy-Item a b", "rsync -a src/ dist/", "cp -r src/. dist/",
    "perl -e 'print 1'", "awk '{print $1}' datos.txt", "sed -i s/a/b/ src/a.js", "Set-Content -Path src/a.txt -Value x", "git ls-files | xargs wc -l",
  ].map((c) => [c, bash(c)]));
  test("los verbos de escritura nuevos cuentan también para un agente de solo lectura", () => {
    for (const c of ["ed -s a.txt", "vim -es a.txt", "sponge a.txt", "nano a.txt"]) {
      assert.equal(hook(bash(c), proyecto, { FRAGUA_AGENTE: "revisor" }).codigo, 2, c);
    }
  });
});

describe("CA-W07: credenciales y secretos", () => {
  bloquean("lectura sensible", [".git-credentials", ".pgpass", ".kube/config", ".docker/config.json", ".config/gh/hosts.yml", ".gnupg/private-keys-v1.d/a.key", ".aws/credentials.bak", ".azure/accessTokens.json", ".config/gcloud/credentials.db"].map((p) => [p, leer(p)]));
  permiten("lectura", ["README.md", ".dockerignore", ".gitignore", "src/config.js", ".github/workflows/ci.yml"].map((p) => [p, leer(p)]));
  const falso = (/** @type {string} */ ...partes) => partes.join("");
  const SECRETOS = /** @type {[string,string][]} */ ([
    ["token personal fino de GitHub", falso("github_pat_", "A".repeat(30))],
    ["clave de Google", falso("AIza", "B".repeat(35))],
    ["clave de Stripe", falso("sk_li", "ve_", "c".repeat(24))],
    ["token de npm", falso("npm_", "D".repeat(36))],
    ["JWT", falso("eyJ", "a".repeat(12), ".eyJ", "b".repeat(12), ".", "c".repeat(12))],
    ["Bearer", falso("Authorization: Bear", "er ", "x".repeat(30))],
    ["URL con credenciales", falso("postgres://usuario:", "clave123", "@host/bd")],
    ["contraseña en YAML", falso("pass", "word: ", "hunter2hunter2")],
    ["token en YAML", falso("tok", "en: ", "abcdefgh12345678")],
  ]);
  for (const [nombre, valor] of SECRETOS) {
    test(`escribir ${nombre} en un archivo se bloquea`, () => {
      assert.ok(buscarSecretoEnTexto(valor), "el patrón lo reconoce");
      assert.equal(hook(escribir("src/a.txt", valor)).codigo, 2);
    });
  }
  test("controles: texto normal, marcadores de posición y variables no son secretos", () => {
    for (const t of ["token: <valor>", "password: ${DB_PASSWORD}", "password: tu-contraseña", "api_key: your-key-here", "token: $TOKEN", "Authorization: Bearer <token>", "https://ejemplo.com/ruta", "postgres://localhost/bd", "const x = 'hola mundo'; // el token se pide al usuario", "secret: changeme"]) {
      assert.equal(buscarSecretoEnTexto(t), null, t);
    }
  });
  test("esLecturaSensible añade las rutas nuevas sin tocar las anteriores", () => {
    for (const p of [".git-credentials", ".pgpass", ".kube/config", ".docker/config.json", ".config/gh/hosts.yml", ".gnupg/x", ".aws/credentials.bak", ".ssh/id_rsa", ".aws/credentials", ".npmrc"]) assert.equal(esLecturaSensible(p), true, p);
    for (const p of ["README.md", ".dockerignore", "src/kube.js", "docs/config.md", ".aws/config"]) assert.equal(esLecturaSensible(p), false, p);
  });
  test("ningún archivo normal del repositorio queda bloqueado por los patrones de secreto", () => {
    /** @type {string[]} */ const malos = [];
    const recorrer = (/** @type {string} */ dir) => {
      for (const n of readdirSync(dir)) {
        if (n === "node_modules" || n === ".git") continue;
        const ruta = join(dir, n);
        if (statSync(ruta).isDirectory()) { recorrer(ruta); continue; }
        if (!/\.(md|json|ya?ml|js|mjs)$/.test(n)) continue;
        const rel = relative(RAIZ_REPO, ruta).split(sep).join("/");
        // Lo que los comandos y agentes escriben o leen de plantilla: no las revisiones independientes de las especificaciones, que
        // citan secretos de ejemplo a propósito (el patrón hace bien su trabajo con ellas)
        if (!/^(commands|agents|skills|plantillas|docs)\//.test(rel)) continue;
        if (/^docs\/(archivo|analisis|informes)\//.test(rel)) continue;
        // Solo los patrones NUEVOS: los anteriores ya dan falsos positivos conocidos en especificaciones y documentos de ejemplo
        const texto = readFileSync(ruta, "utf8");
        const nuevo = PATRONES_DE_SECRETO.filter((p) => PATRONES_NUEVOS.includes(p.nombre)).find((p) => p.re.test(texto));
        if (nuevo) malos.push(`${rel}: ${nuevo.nombre}`);
      }
    };
    recorrer(RAIZ_REPO);
    assert.deepEqual(malos, [], "un patrón nuevo bloquearía un archivo normal del repositorio");
  });
});

describe("CA-W08: .sdd/estado.json sin nombrar la clave (decisión, no hueco)", () => {
  test("el motor no se fía del booleano: editar estado.json sin nombrar la clave no se bloquea", () => {
    assert.equal(hook(bash("sed -i 's/false/true/' .sdd/estado.json")).codigo, 0);
    const codigo = readFileSync(join(RAIZ_REPO, "core", "aprobaciones-identidad.js"), "utf8");
    assert.match(codigo, /fiarse de `spec_aprobado`/, "la evidencia de la decisión sigue en el código");
  });
  test("el registro firmado sí es ruta crítica y escribir la clave sigue bloqueando", () => {
    assert.equal(hook(escribir(".sdd/aprobaciones.jsonl", "{}")).codigo, 2);
    assert.equal(hook(bash(`echo '{"spec_aprobado":true}' > .sdd/estado.json`)).codigo, 2);
  });
});

describe("CA-W10: rendimiento y no regresión", () => {
  test("evaluarComando sigue siendo aproximadamente lineal con comodines y llaves", () => {
    const trozo = "ls .{a,b,c}* src/**/*.js [abc]?x $(echo hola) ; ";
    const orden = trozo.repeat(Math.floor(99_000 / trozo.length));
    // El mejor de tres: el reloj cuenta también lo que otros programas ocupan del equipo, y aquí se juzga el código
    let ms = Infinity;
    for (let i = 0; i < 3 && ms >= 2000; i++) {
      const t0 = Date.now();
      assert.equal(evaluarComando(orden), null);
      ms = Math.min(ms, Date.now() - t0);
    }
    assert.ok(ms < 2000, `tardó ${ms} ms`);
  });
  test("las órdenes normales del repositorio no se bloquean (falsos positivos medidos)", () => {
    for (const c of ["npm test", "node --test tests/a.test.js", "git status", "git commit -m 'x'", "ls -la", "mkdir -p src/x", "cp .sdd/plantillas/a.md .sdd/memoria/a.md", "sed -n 1,5p README.md", "grep -rn x src", "rm -f tmp.txt", "rm -rf node_modules dist"]) {
      assert.equal(evaluarComando(c, { aRelativa: (r) => r }), null, c);
    }
  });
});

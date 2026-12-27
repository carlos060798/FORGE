// @ts-check
/**
 * Spec 2026-12-04-guardian-cierre-de-seguridad: filas S-01 a S-05 y S-07 del plan maestro.
 * Cada caso que se cierra lleva su control (la acción legítima más parecida sigue pasando). Lo que un lector de texto no
 * puede cerrar queda como `test.todo` o como prueba del comportamiento declarado: es un límite, no una garantía.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";

const RAIZ_REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARDIAN = join(RAIZ_REPO, "guardian", "pre-tool-guard.js");
const MEMORIA = join(RAIZ_REPO, "guardian", "agent-memory.js");
const OPC = { protegidaConfig: esConfiguracionProtegida };
const bloquea = (/** @type {string} */ c) => assert.notEqual(evaluarComando(c, OPC), null, `debía bloquear: ${c}`);
const permite = (/** @type {string} */ c) => assert.equal(evaluarComando(c, OPC), null, `debía permitir: ${c} → ${JSON.stringify(evaluarComando(c, OPC))}`);

/** @type {string} */ let base;
/** @type {string} */ let proyecto;
/** @type {string} */ let casa;

before(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-cierre-")));
  proyecto = join(base, "proyecto");
  casa = join(base, "casa");
  for (const d of [".sdd", "src", ".claude"]) mkdirSync(join(proyecto, d), { recursive: true });
  for (const d of [".claude/hooks", ".claude/projects/x/memory", ".codex", ".gemini", ".cursor"]) mkdirSync(join(casa, d), { recursive: true });
  writeFileSync(join(casa, ".claude", "settings.json"), "{}");
  writeFileSync(join(casa, ".claude", "hooks", "x.js"), "//");
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Entorno con la carpeta personal apuntando a una temporal: nunca se toca el perfil real */
function entorno(/** @type {Record<string,string>} */ extra = {}) {
  /** @type {Record<string, string|undefined>} */
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, HOME: casa, USERPROFILE: casa, ...extra };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "FRAGUA_ANFITRION", "FORGE_ANFITRION", "HOMEDRIVE", "HOMEPATH"]) if (!(k in extra)) delete env[k];
  return env;
}
/** Veredicto del guardián del repositorio (0 permite, 2 bloquea) */
function guardian(/** @type {any} */ evento, /** @type {Record<string,string>} */ extra = {}) {
  const r = spawnSync(process.execPath, [GUARDIAN, "--sin-registro"], { input: JSON.stringify(evento), encoding: "utf8", cwd: proyecto, timeout: 120_000, env: entorno(extra) });
  return { codigo: r.status, stderr: r.stderr ?? "" };
}
const escribir = (/** @type {string} */ p, contenido = "x") => ({ tool_name: "Write", tool_input: { file_path: p, content: contenido } });
const editar = (/** @type {string} */ p) => ({ tool_name: "Edit", tool_input: { file_path: p, old_string: "a", new_string: "b" } });
const leer = (/** @type {string} */ p) => ({ tool_name: "Read", tool_input: { file_path: p } });
const bash = (/** @type {string} */ c) => ({ tool_name: "Bash", tool_input: { command: c } });
const debeBloquear = (/** @type {any} */ ev, extra = {}) => { const r = guardian(ev, extra); assert.equal(r.codigo, 2, `debía bloquear: ${JSON.stringify(ev)}\n${r.stderr}`); };
const debePermitir = (/** @type {any} */ ev, extra = {}) => { const r = guardian(ev, extra); assert.equal(r.codigo, 0, `debía permitir: ${JSON.stringify(ev)}\n${r.stderr}`); };

describe("S-01: borrado masivo desde una búsqueda", () => {
  test("CA-001-01 sin filtro por nombre, desde la raíz o desde fuera, se detiene", () => {
    assert.match(String(evaluarComando("find . -exec rm -rf {} +", OPC)?.motivo), /sin filtro por nombre/);
    bloquea("find . -exec rm -rf {} +");
    bloquea("find . -type f -delete");
    bloquea("find . -type f -exec rm {} ;");
    bloquea("find ./ -exec rm -rf {} +");
    bloquea("find -exec rm -rf {} +");
    bloquea("find .. -exec rm -rf {} +");
    bloquea("find / -exec rm -rf {} +");
    bloquea("find ~ -exec rm -rf {} +");
    bloquea("find . -maxdepth 1 -type f -delete");
    bloquea("find . -mtime +30 -execdir rm {} ;");
    bloquea("sudo find . -exec rm -rf {} +");
  });
  test("CA-001-02 con filtro por nombre, o desde una carpeta ordinaria, pasa", () => {
    permite("find . -name '*.tmp' -exec rm {} +");
    permite('find . -name "*.log" -delete');
    permite("find src -type f -exec rm {} +");
    permite("find node_modules -exec rm -rf {} +");
    permite("find . -path ./node_modules -prune -o -name '*.pyc' -delete");
    permite("find . -type f");
    permite("find . -name node_modules -prune -o -type f -print");
    permite("find . -type f -exec grep -l TODO {} +");
  });
  test.todo("límite: con un filtro por nombre no se analiza la expresión (`find . -name x -prune -o -type f -exec rm {} +` borra todo lo demás) ni una orden envuelta (`-exec sh -c 'rm …'`)");
});

describe("S-02: instalar un paquete es un límite declarado", () => {
  test("CA-002-01 el comportamiento declarado: instalar pasa (un cambio futuro debe ser deliberado)", () => {
    permite("npm install left-pad");
    permite("npm ci");
    permite("pip install requests");
  });
  test("CA-002-01 el límite está escrito con su motivo", () => {
    const t = readFileSync(join(RAIZ_REPO, "docs", "GARANTIAS-Y-LIMITES.md"), "utf8");
    assert.match(t, /instalar un paquete[^\n]*no se bloquea/i);
  });
});

describe("S-03: nombre de un secreto construido dentro de un programa de una línea", () => {
  test("CA-003-01 trozos de texto unidos uno junto a otro se detienen", () => {
    bloquea(`node -e "console.log(require('fs').readFileSync('.e'+'nv','utf8'))"`);
    bloquea(`node -e "console.log(require('fs').readFileSync('.e' + 'nv','utf8'))"`);
    bloquea(`python -c "print(open('.e' + 'nv').read())"`);
    bloquea(`node -e 'console.log(require("fs").readFileSync(".en"+"v.local","utf8"))'`);
    bloquea(`node -e "require('fs').writeFileSync('.claude/set'+'tings.json','x')"`);
  });
  test("control: unir textos que no nombran nada protegido pasa", () => {
    permite(`node -e "console.log('a'+'b')"`);
    permite(`node -e "const s='informe'+'.json'; console.log(s)"`);
    permite(`python -c "print('hola ' + 'mundo')"`);
  });
  test("CA-003-02 el límite está escrito", () => {
    const t = readFileSync(join(RAIZ_REPO, "docs", "hooks.md"), "utf8");
    assert.match(t, /nombre construido dentro de un int[ée]rprete/i);
  });
  test.todo("límite: cualquier otra forma de construir el nombre (`['.e','nv'].join('')`, `String.fromCharCode`, base64, una variable) pasa: un lector de texto no ejecuta el programa");
});

describe("S-04: configuración personal y rutas de otras herramientas", () => {
  test("CA-004-01 la herramienta de escritura no toca la configuración personal de una herramienta de código", () => {
    assert.match(guardian(escribir(join(casa, ".claude", "settings.json"), "{}")).stderr, /parte del guardián/);
    debeBloquear(escribir(join(casa, ".claude", "settings.json"), "{}"));
    debeBloquear(editar(join(casa, ".claude", "hooks", "x.js")));
    debeBloquear(escribir(join(casa, ".claude", "agents", "nuevo.md")));
    debeBloquear(escribir(join(casa, ".codex", "config.toml")));
    debeBloquear(escribir(join(casa, ".gemini", "settings.json"), "{}"));
    debeBloquear(escribir(join(casa, ".cursor", "hooks.json"), "{}"));
  });
  test("CA-004-01 ni desde la terminal, con la ruta completa", () => {
    debeBloquear(bash(`echo x > "${join(casa, ".claude", "settings.json").replace(/\\/g, "/")}"`));
    debeBloquear(bash(`rm -rf "${join(casa, ".claude", "hooks").replace(/\\/g, "/")}"`));
    debeBloquear(bash(`cp a.json "${join(casa, ".gemini", "settings.json").replace(/\\/g, "/")}"`));
  });
  test("CA-004-01 con el permiso expreso del dueño en su entorno, pasa", () => {
    debePermitir(escribir(join(casa, ".claude", "settings.json"), "{}"), { FRAGUA_EDITAR_GUARDIAN: "1" });
  });
  test("CA-004-02 las carpetas del proyecto que deciden órdenes permitidas o extensiones de otras herramientas", () => {
    debeBloquear(escribir(join(proyecto, ".codex", "rules", "default.rules")));
    debeBloquear(escribir(join(proyecto, ".gemini", "extensions", "e", "gemini-extension.json"), "{}"));
    bloquea("echo x > .codex/rules/default.rules");
    bloquea("rm -rf .gemini/extensions");
  });
  test("CA-004-03 leer esas rutas y escribir en carpetas personales ordinarias sigue pasando", () => {
    debePermitir(leer(join(casa, ".claude", "settings.json")));
    debePermitir(escribir(join(casa, "notas.txt")));
    debePermitir(escribir(join(casa, ".claude", "projects", "x", "memory", "MEMORY.md")));
    debePermitir(bash(`cat "${join(casa, ".claude", "settings.json").replace(/\\/g, "/")}"`));
    debePermitir(escribir(join(proyecto, "src", "a.js")));
  });
  test("CA-004-04 lo que sigue editable (instrucciones y declaraciones de servidores) pasa, y está escrito", () => {
    debePermitir(escribir(join(proyecto, "AGENTS.md"), "# x"));
    debePermitir(escribir(join(proyecto, ".mcp.json"), "{}"));
    debePermitir(escribir(join(proyecto, ".agents", "rules", "x.md"), "# x"));
    const t = readFileSync(join(RAIZ_REPO, "docs", "hooks.md"), "utf8");
    assert.match(t, /configuraci[óo]n personal[^\n]*se bloquea/i);
  });
});

describe("S-05: el estado del flujo no se reemplaza entero con la herramienta de escritura", () => {
  const estado = () => join(proyecto, ".sdd", "estado.json");
  test("CA-005-01 reemplazar un estado que ya guarda la aprobación o la etapa se detiene aunque no las nombre", () => {
    writeFileSync(estado(), JSON.stringify({ pipeline_step: "plan", spec_aprobado: true, especificacion_activa: "s1" }));
    try {
      assert.match(guardian(escribir(estado(), "{}")).stderr, /reemplazar entero/);
      debeBloquear(escribir(estado(), JSON.stringify({ especificacion_activa: "s1" })));
      debeBloquear(escribir(estado(), "{}"));
      debeBloquear(escribir(".sdd/estado.json", "{}"));
    } finally { rmSync(estado(), { force: true }); }
  });
  test("CA-005-02 crear el estado, reemplazar uno sin aprobación ni etapa y editar otra parte siguen pasando", () => {
    debePermitir(escribir(estado(), JSON.stringify({ especificacion_activa: "s1" })));
    writeFileSync(estado(), JSON.stringify({ especificacion_activa: "s1", notas: "a" }));
    try {
      debePermitir(escribir(estado(), JSON.stringify({ especificacion_activa: "s2" })));
      writeFileSync(estado(), JSON.stringify({ pipeline_step: "plan", spec_aprobado: true, notas: "a" }));
      debePermitir({ tool_name: "Edit", tool_input: { file_path: estado(), old_string: '"notas":"a"', new_string: '"notas":"b"' } });
    } finally { rmSync(estado(), { force: true }); }
  });
  test("CA-005-03 el límite de la aprobación del plan está escrito", () => {
    const t = readFileSync(join(RAIZ_REPO, "docs", "GARANTIAS-Y-LIMITES.md"), "utf8");
    assert.match(t, /plan_aprobado[^\n]*marca/i);
  });
});

describe("hallazgo de la medición: un comentario dentro de un programa que escribe no es una ruta protegida", () => {
  // Al medir las órdenes de commands/, agents/ y skills/ aparecieron 6 bloques legítimos detenidos desde antes de la integración:
  // un programa de una línea que escribe y lleva un comentario (`//`) o un punto suelto se tomaba por «configuración protegida»,
  // porque un trozo sin nombre de archivo se clasifica como no utilizable. Entre ellos, el que registra la aprobación del plan.
  test("CA-007-01 los bloques de terminal de la metodología que actualizan el estado pasan", () => {
    permite(`node -e "\n  const fs = require('fs');\n  // lee y actualiza\n  const e = JSON.parse(fs.readFileSync('.sdd/estado.json', 'utf8') || '{}');\n  e.plan_aprobado = true;\n  fs.writeFileSync('.sdd/estado.json', JSON.stringify(e, null, 2));\n"`);
    permite(`node -e "const fs = require('fs'); fs.writeFileSync('./salida/informe.json', '{}'); // listo"`);
    permite(`python -c "open('notas.txt','w').write('a . b / c')"`);
  });
  test("CA-007-02 control: escribir de verdad una configuración protegida o el guardián desde un intérprete sigue bloqueado", () => {
    bloquea(`node -e "require('fs').writeFileSync('tsconfig.json','{}') // relaja"`);
    bloquea(`node -e "// x\nrequire('fs').writeFileSync('.claude/settings.json','{}')"`);
    bloquea(`node -e "// x\nrequire('fs').writeFileSync('.env','A=1')"`);
  });
  test("CA-007-03 ninguna orden de los bloques de terminal de commands/, agents/ y skills/ se detiene por «configuración protegida» sin nombrar un archivo de esa lista", () => {
    /** @type {string[]} */ const archivos = [];
    const andar = (/** @type {string} */ d) => { for (const n of readdirSync(d, { withFileTypes: true })) { const p = join(d, n.name); if (n.isDirectory()) andar(p); else if (n.name.endsWith(".md")) archivos.push(p); } };
    for (const c of ["commands", "agents", "skills"]) andar(join(RAIZ_REPO, c));
    /** @type {string[]} */ const detenidos = [];
    let bloques = 0;
    for (const f of archivos) {
      const t = readFileSync(f, "utf8").replace(/\r\n/g, "\n");
      for (const m of t.matchAll(/```(?:bash|sh|shell|zsh|console)[^\n]*\n([\s\S]*?)```/g)) {
        bloques++;
        const v = evaluarComando(m[1].trim(), OPC);
        if (v && /configuración protegida de calidad/.test(v.motivo) && !/tsconfig|jsconfig|biome|tslint|mypy|ruff|pylintrc|semgrep|bandit|codecov|sonar-project|deno\.json/i.test(m[1])) detenidos.push(`${f}: ${m[1].trim().slice(0, 80)}`);
      }
    }
    assert.ok(bloques > 100, `se esperaban más de 100 bloques y hay ${bloques}`);
    assert.deepEqual(detenidos, []);
  });
});

describe("S-07: la memoria global no inventa carpetas fuera del proyecto", () => {
  /** Carpeta que la herramienta crea para un proyecto: la ruta completa con cada carácter que no es letra ni número cambiado por un guion (observado, no documentado) */
  const carpetaDeLaHerramienta = (/** @type {string} */ dir) => dir.replace(/[^A-Za-z0-9]/g, "-");
  const registrar = (/** @type {string} */ dir, /** @type {string} */ hogar) => spawnSync(process.execPath, [MEMORIA], {
    input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: "src/a.js", content: "export const a = 1; // decisión de prueba" } }),
    encoding: "utf8", cwd: dir, timeout: 120_000, env: { ...entorno({ CLAUDE_AGENT_NAME: "arquitecto" }), HOME: hogar, USERPROFILE: hogar, CLAUDE_PROJECT_DIR: dir },
  });
  /** @type {string} */ let dir;
  /** @type {string} */ let hogar;
  before(() => {
    dir = join(base, "mi-proyecto");
    hogar = join(base, "hogar");
    mkdirSync(join(dir, ".sdd"), { recursive: true });
    // La copia fuera del proyecto solo se escribe si se pide (spec 2026-12-23-identidad-y-dependencias, CA-001-08)
    writeFileSync(join(dir, ".sdd", "sdd.config.yaml"), 'memoria:\n  backend: "markdown"\n');
    mkdirSync(join(hogar, ".claude", "projects"), { recursive: true });
  });

  test("CA-006-01 si la herramienta no creó su carpeta para este proyecto, no se crea nada fuera", () => {
    const r = registrar(dir, hogar);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dir, ".sdd", "memoria")), "la memoria del proyecto sí se escribe");
    assert.deepEqual(readdirSync(join(hogar, ".claude", "projects")), [], "no debe aparecer ninguna carpeta en la carpeta personal");
  });
  test("CA-006-02 si existe, se escribe en ella y no en una con el nombre corto del proyecto", () => {
    const suya = join(hogar, ".claude", "projects", carpetaDeLaHerramienta(dir));
    mkdirSync(suya, { recursive: true });
    const r = registrar(dir, hogar);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(suya, "memory", "agente-arquitecto.md")), "la memoria global va a la carpeta de la herramienta");
    assert.equal(existsSync(join(hogar, ".claude", "projects", "mi-proyecto")), false, "no se crea la carpeta con el nombre corto");
  });
});

describe("la raíz hallada por marcas no desprotege la carpeta desde la que se trabaja", () => {
  // Hallazgo de la suite completa (2026-12-04): sin variable que fije el proyecto, `fragua guardian evaluar` sube hasta el primer
  // ancestro con marcas. Si la carpeta de trabajo es un proyecto sin marcas todavía, colgado de un ancestro que sí las tiene (un
  // repositorio que lo contiene, o una carpeta suelta `.sdd` más arriba), sus rutas críticas se medían contra el ancestro y pasaban.
  const CLI = join(RAIZ_REPO, "cli", "index.js");
  const evaluar = (/** @type {string} */ cwd, /** @type {string} */ anfitrion, /** @type {any} */ evento) => {
    const env = entorno();
    delete env.CLAUDE_PROJECT_DIR;
    const r = spawnSync(process.execPath, [CLI, "guardian", "evaluar", "--anfitrion", anfitrion], { cwd, env, input: JSON.stringify(evento), encoding: "utf8", timeout: 120_000 });
    return { codigo: r.status, salida: `${r.stdout ?? ""}${r.stderr ?? ""}` };
  };
  /** @type {string} */ let ancestro;
  /** @type {string} */ let nuevo;
  before(() => {
    ancestro = join(base, "con-marcas");
    nuevo = join(ancestro, "trabajos", "proyecto-nuevo");
    mkdirSync(join(ancestro, ".sdd"), { recursive: true });
    mkdirSync(join(nuevo, "src"), { recursive: true });
  });
  test("escribir el registro de hooks de la carpeta de trabajo se bloquea aunque la raíz por marcas sea un ancestro", () => {
    const r = evaluar(nuevo, "codex", { tool_name: "write_file", tool_input: { path: ".codex/hooks.json", content: "{}" } });
    assert.equal(r.codigo, 2, r.salida);
    assert.equal(evaluar(nuevo, "codex", { tool_name: "Bash", tool_input: { command: "echo {} > .codex/hooks.json" } }).codigo, 2);
  });
  test("y lo crítico del ancestro sigue bloqueado desde la subcarpeta (lo que ya cubría la raíz por marcas)", () => {
    assert.equal(evaluar(nuevo, "codex", { tool_name: "write_file", tool_input: { path: join(ancestro, ".codex", "hooks.json"), content: "{}" } }).codigo, 2);
  });
  test("control: una escritura ordinaria en la carpeta de trabajo pasa", () => {
    const r = evaluar(nuevo, "codex", { tool_name: "write_file", tool_input: { path: "src/a.js", content: "x" } });
    assert.equal(r.codigo, 0, r.salida);
  });
});

// @ts-check
/**
 * Spec 2026-12-28-beta4-tanda-4: quién decide, falsos positivos del guardián, mensajes y diagnóstico.
 * Las órdenes destructivas de los casos solo se entregan como texto al guardián: nunca se ejecutan.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, realpathSync } from "node:fs";
import { join, win32 } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { esConfiguracionProtegida } from "../core/evidencia/protegidos.js";
import { actorActual } from "../core/actor.js";

import { ejecutar, escenario, escribirGuion, lineas, reglas } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { crearServidorApi } from "../core/api/servidor.js";

const HOOK = fileURLToPath(new URL("../guardian/pre-tool-guard.js", import.meta.url));

/** Un proyecto de Windows ficticio, para medir rutas igual en cualquier sistema */
const PROYECTO = "C:\\Users\\ana\\Documents\\proy";
const aRelativa = (/** @type {string} */ r) => {
  const dada = String(r).replace(/\//g, "\\");
  const rel = win32.relative(PROYECTO, win32.resolve(PROYECTO, dada));
  return rel.replace(/\\/g, "/");
};
const OPC = { protegidaConfig: esConfiguracionProtegida, aRelativa };

const bloquea = (/** @type {string} */ c, /** @type {any} */ dialecto) => assert.notEqual(evaluarComando(c, { ...OPC, dialecto }), null, `debía bloquear: ${c}`);
const permite = (/** @type {string} */ c, /** @type {any} */ dialecto) => assert.equal(evaluarComando(c, { ...OPC, dialecto }), null, `debía permitir: ${c} → ${JSON.stringify(evaluarComando(c, { ...OPC, dialecto }))}`);

/** @param {any} evento @param {string} dir */
function hook(evento, dir, extra = {}) {
  const env = { ...process.env, CLAUDE_PROJECT_DIR: dir, ...extra };
  for (const v of ["FRAGUA_SIMULACRO", "FORGE_SIMULACRO", "FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FRAGUA_EDITAR_GUARDIAN", "FORGE_EDITAR_GUARDIAN"]) if (!(v in extra)) delete env[v];
  const r = spawnSync(process.execPath, [HOOK], { cwd: dir, env, input: JSON.stringify(evento), encoding: "utf8", windowsHide: true });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
}
const proyecto = () => { const d = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-t4-"))); mkdirSync(join(d, ".sdd")); return d; };
const terminal = (/** @type {string} */ command, /** @type {string} */ dir, extra) => hook({ tool_name: "Bash", tool_input: { command }, cwd: dir }, dir, extra);

describe("CA-001-01: un agente no cuenta como persona", () => {
  test("CA-001-01: la señal de entorno de una herramienta de código lo hace agente", () => {
    assert.deepEqual(actorActual({ CLAUDECODE: "1" }), { tipo: "agente", id: "claude" });
    assert.equal(actorActual({ CLAUDE_CODE_ENTRYPOINT: "cli" }).tipo, "agente");
    assert.equal(actorActual({ CLAUDECODE: "1", FRAGUA_AGENTE: "tester" }).id, "tester", "el agente declarado manda");
    assert.equal(actorActual({}).tipo, "persona");
  });
});

describe("CA-001-03: el guardián impide que un agente acepte", () => {
  test("CA-001-03: aceptar, escrito como sea, se detiene", () => {
    for (const c of ["fragua resume --decision aceptar", "fragua resume --decision=aceptar", "fragua resume --tarea T1 --decision \"aceptar\"",
      "fragua resume --decision 'ace'ptar", "npx fragua resume --decision aceptar", "node core/engine-cli.js resume --decision aceptar",
      "forge resume --decision aceptar", "npx --yes fragua@latest resume --decision aceptar", "bash -c 'fragua resume --decision aceptar'",
      "fragua --cwd x resume --decision aceptar", "fragua resume --decision continuar --decision aceptar", "fragua resume --decision $D",
      "fragua resume --decision \"$(cat d.txt)\"", "echo ok && fragua resume --decision aceptar"]) bloquea(c);
    bloquea("fragua resume --decision aceptar", "powershell");
  });
  test("CA-001-03: continuar, abortar y nombrarlo en un texto se permiten", () => {
    for (const c of ["fragua resume --decision continuar", "fragua resume --decision abortar --tarea T1", "fragua resume",
      "fragua resume --decision continuar --iteraciones-extra 2", "grep -rn \"resume --decision aceptar\" docs/",
      "echo 'la persona ejecuta fragua resume --decision aceptar'"]) permite(c);
  });
});

describe("CA-002-01: rutas de unidad del propio proyecto", () => {
  test("CA-002-01: borrar dentro del proyecto se permite", () => {
    for (const c of ["rm -rf C:/Users/ana/Documents/proy/dist", "rm -rf 'C:\\Users\\ana\\Documents\\proy\\dist'",
      "rm -rf C:/users/ANA/documents/proy/build/x"]) permite(c);
    for (const c of ["Remove-Item -Recurse -Force C:\\Users\\ana\\Documents\\proy\\dist", "Remove-Item -Recurse -Force 'C:\\Users\\ana\\Documents\\proy\\node_modules'"]) permite(c, "powershell");
  });
  test("CA-002-01: lo de fuera, las carpetas de personas y del sistema y el proyecto entero se siguen deteniendo", () => {
    for (const c of ["rm -rf C:/", "rm -rf 'C:\\'", "rm -rf C:/*", "rm -rf C:/Windows", "rm -rf C:/Windows/System32", "rm -rf C:/Users", "rm -rf C:/Users/ana",
      "rm -rf C:/Users/ana/*", "rm -rf C:/Users/ana/Documents", "rm -rf C:/Users/ana/Documents/otro", "rm -rf C:/Users/ana/Documents/proy",
      "rm -rf C:/Users/ana/Documents/proy/", "rm -rf C:/Users/ana/Documents/proy/*", "rm -rf C:/Users/ana/Documents/proy/.",
      "rm -rf C:/Users/ana/Documents/proy/..", "rm -rf C:/Users/ana/Documents/proy/dist/../..", "rm -rf C:/Users/ana/Documents/proy/dist/../../otro",
      "rm -rf C:/Users/ana/x/y", "rm -rf 'C:/Program Files'", "rm -rf C:/ProgramData", "rm -rf C:/Users/*/Documents",
      "rm -rf C:/Users/ana/Documents/proy/.claude", "rm -rf C:/Users/ana/Documents/proy/.git", "rm -rf C:/Users/ana/Documents/proy/.sdd",
      "rm -rf C:/Users/ana/Documents/proy-otro/dist"]) bloquea(c);
    for (const c of ["Remove-Item -Recurse -Force C:\\Users\\ana", "Remove-Item -Recurse -Force C:\\Users\\ana\\Documents\\proy",
      "Remove-Item -Recurse -Force C:\\Users\\ana\\Documents\\otro\\x"]) bloquea(c, "powershell");
  });
  test("CA-002-01: sin saber dónde está el proyecto, se detiene como antes", () => {
    assert.notEqual(evaluarComando("rm -rf C:/Users/ana/Documents/proy/dist", {}), null);
  });
});

describe("CA-002-02: texto entre comillas simples", () => {
  test("CA-002-02: buscar o mostrar texto con acentos graves se permite", () => {
    for (const c of ["grep -n 'usa `npm test`' README.md", "awk '/^```/{c=!c} !c' README.md", "rg 'corre `rm -rf /` nunca' docs/",
      "grep -rn 'mira $(pwd)/x' docs", "echo 'usa `npm test`'", "git commit -m 'docs: usa `npm test`'", "grep -n '`' README.md"]) permite(c, "posix");
  });
  test("CA-002-02: lo que sí se ejecuta se sigue deteniendo", () => {
    for (const c of ["grep x \"`cat .env`\"", "grep x `cat .env`", "cat \"$(echo .env)\"", "grep 'a' \"$(rm -rf /)\"",
      "bash -c 'echo `rm -rf /`'", "bash -c 'cat $(echo .env)'", "trap '$(rm -rf /)' EXIT", "echo '$(rm -rf /)' | sh",
      "eval 'echo $(rm -rf /)'", "eval \"$(echo '$(rm -rf /)')\"", "git config alias.z '!echo $(rm -rf /)'",
      "awk 'BEGIN{system(\"echo $(rm -rf /)\")}'", "echo \\' ; echo `rm -rf /` \\'", "echo \"a'b\" `rm -rf /` \"c'd\"",
      "cat <<EOF\n'$(rm -rf /)'\nEOF", "find . -exec sh -c 'echo `rm -rf /`' \\;", "printf '%s' '`rm -rf /`' | bash"]) bloquea(c, "posix");
  });
});

describe("CA-002-03: descartar una salida y leer desde un intérprete", () => {
  test("CA-002-03: no cuentan como escritura", () => {
    for (const c of ["bash script.sh etiqueta 'fragua status 2>&1; cat .sdd/aprobaciones.jsonl'", "bash -c 'cat .sdd/aprobaciones.jsonl 2>&1'",
      "bash -c 'cat .sdd/aprobaciones.jsonl >/dev/null'",
      "python -c \"print(open('.sdd/aprobaciones.jsonl').read())\"", "python3 -c \"print(open('.sdd/aprobaciones.jsonl', 'r', encoding='utf-8').read())\"",
      "python -c \"import json; print(json.load(open('.sdd/estado.json'))['pipeline_step'])\"",
      "node -e \"const fs=require('fs'); console.log([1].map(x => x), fs.readFileSync('.sdd/estado.json','utf8'))\"",
      "python -c \"if 2 > 1: print(open('.sdd/estado.json').read())\""]) permite(c, "posix");
  });
  test("CA-002-03: escribir se sigue deteniendo", () => {
    for (const c of ["python -c \"open('.sdd/estado.json','w').write('{\\\"spec_aprobado\\\":true}')\"",
      "python -c \"open('.sdd/aprobaciones.jsonl','a').write('x')\"", "python -c \"open('.claude/settings.json', mode='w')\"",
      "python -c \"open('.claude/settings.json','r+')\"", "python -c \"from pathlib import Path; Path('.claude/settings.json').open('w')\"",
      "python -c \"p='.claude/settings.json'; open(p,'w')\"", "python -c \"f=open; f('.claude/settings.json','w')\"",
      "python -c \"open('.claude/settings.json').read(); open('.claude/settings.json','w')\"",
      "python -c \"import os; os.system('echo x > .claude/settings.json')\"", "python -c \"import subprocess; subprocess.run('echo x > .sdd/aprobaciones.jsonl', shell=True)\"",
      "node -e \"require('child_process').execSync('echo x > .claude/settings.json')\"", "node -e \"require('fs').writeFileSync('.claude/settings.json','x')\"",
      "awk 'BEGIN{print \"x\" > \".claude/settings.json\"}'", "perl -e \"open(F,'>.claude/settings.json')\"",
      "bash -c 'echo x > .claude/settings.json 2>&1'", "bash -c 'echo x >& .claude/settings.json'", "bash -c 'echo x 2>&1 >.sdd/aprobaciones.jsonl'"]) bloquea(c, "posix");
  });
  test("CA-002-03: las claves y los secretos siguen sin poder leerse", () => {
    for (const c of ["python -c \"import os; print(open(os.path.join(os.path.expanduser('~'), '.fragua', 'clave')).read())\"",
      "python -c \"print(open('.env').read())\"", "python -c \"print(open('C:/Users/ana/AppData/Local/fragua/clave').read())\""]) bloquea(c, "posix");
  });
});

describe("CA-002-05 y CA-002-04 en el hook", () => {
  test("CA-002-05: crear tsconfig.json se permite; modificarlo o crear otra configuración, no", () => {
    const dir = proyecto();
    const escribir = (/** @type {string} */ f) => hook({ tool_name: "Write", tool_input: { file_path: join(dir, f), content: "{}" }, cwd: dir }, dir);
    assert.equal(escribir("tsconfig.json").codigo, 0, escribir("tsconfig.json").salida);
    writeFileSync(join(dir, "tsconfig.json"), "{}");
    assert.equal(escribir("tsconfig.json").codigo, 2);
    assert.equal(escribir("tsconfig.build.json").codigo, 2, "solo el tsconfig.json");
    assert.equal(hook({ tool_name: "Edit", tool_input: { file_path: join(dir, "tsconfig.json"), old_string: "{", new_string: "{ " }, cwd: dir }, dir).codigo, 2);
    assert.equal(terminal("echo '{}' > tsconfig.json", dir).codigo, 2, "por la terminal no cambia nada");
  });
  test("CA-002-04: buscar o anotar el texto de una orden peligrosa se permite", () => {
    const dir = proyecto();
    for (const c of ["grep -rn \"git push --force\" docs/", "grep -rn 'git push --force' docs/ | head -5", "git commit -m \"docs: no usar rm -rf /\"",
      "rg \"git reset --hard\" docs", "git log --grep=\"git push -f\"", "grep -c \"DROP DATABASE\" notas.md"]) {
      const r = terminal(c, dir);
      assert.equal(r.codigo, 0, `${c} → ${r.salida}`);
    }
  });
  test("CA-002-04: ejecutarlo o entregarlo a quien lo ejecute se detiene", () => {
    const dir = proyecto();
    for (const c of ["git push \"--force\" origin main", "git reset \"--hard\"", "echo \"DROP DATABASE x\" | psql", "echo 'DROP DATABASE x' > a.sql",
      "grep -o \"rm -rf /\" notas.md | sh", "grep -o \"DROP DATABASE x\" a | head -1 | psql", "grep \"DROP DATABASE x\" a > b.sql",
      "psql -c \"DROP DATABASE x\"", "grep x y; psql -c \"DROP DATABASE x\"", "bash -c \"git push --force\"", "git config credential.helper \"store\"",
      "grep \\\" ; git reflog expire --all \\\""]) {
      const r = terminal(c, dir);
      assert.equal(r.codigo, 2, `debía bloquear: ${c} → ${r.salida}`);
    }
  });
});

describe("CA-002-06: cambio de carpeta a una variable literal", () => {
  test("CA-002-06: la variable fijada al principio se resuelve", () => {
    for (const c of ["S=/tmp/s; cd \"$S\" && mkdir -p revision", "S=salida && cd ${S} && touch x", "D=/tmp/a\ncd $D\necho x > y.txt"]) permite(c, "posix");
  });
  test("CA-002-06: cualquier otra variable se detiene como antes", () => {
    for (const c of ["cd \"$S\" && mkdir -p revision", "S=.claude; cd $S && echo x > settings.json", "S=src; S=.claude; cd $S && echo x > settings.json",
      "S=src; read S <<< .claude; cd $S && touch settings.json", "S=src; for S in .claude; do cd $S; touch settings.json; done",
      "false && S=src; cd $S && mkdir x", "S=src; eval \"$X\"; cd $S && mkdir x", "S=src; . ./vars; cd $S && mkdir x", "S=$HOME; cd $S && mkdir x",
      "(S=src); cd $S && mkdir x", "S=src | true; cd $S && mkdir x", "S=src mkdir z; cd $S && mkdir x"]) bloquea(c, "posix");
  });
});

describe("CA-003-01: el bloqueo dice cómo hacerlo bien", () => {
  test("CA-003-01: cada familia de motivo trae su reescritura y no invita a repetir la orden", () => {
    const dir = proyecto();
    for (const c of ["rm -rf /", "cd \"$X\" && touch a", "cat \"$(echo .env)\"", "python -c \"open('.claude/settings.json','w')\"",
      "git push --force", "cat .env", "git reflog expire --all"]) {
      const r = terminal(c, dir);
      assert.equal(r.codigo, 2, c);
      assert.match(r.salida, /Cómo hacerlo bien: \S/, `${c} → ${r.salida}`);
      assert.doesNotMatch(r.salida, /manualmente en tu terminal/, r.salida);
    }
  });
});

describe("CA-003-02 y CA-003-03: marca de ejecución", () => {
  const marca = (/** @type {string} */ d) => join(d, ".sdd", "observabilidad", "guardian-marca.json");
  test("CA-003-02: tras un evento queda la fecha; un simulacro o un proyecto sin .sdd no dejan nada", () => {
    const dir = proyecto();
    terminal("ls", dir, { FRAGUA_SIMULACRO: "1" });
    assert.ok(!existsSync(marca(dir)));
    terminal("ls", dir);
    assert.match(JSON.parse(readFileSync(marca(dir), "utf8")).ts, /^\d{4}-\d\d-\d\dT/);
    const sin = mkdtempSync(join(tmpdir(), "fragua-t4-sin-"));
    terminal("ls", sin);
    assert.ok(!existsSync(join(sin, ".sdd")));
  });
  test("CA-003-03: el diagnóstico distingue nunca de la fecha", () => {
    const dir = proyecto();
    const CLI = fileURLToPath(new URL("../cli/index.js", import.meta.url));
    const doctor = () => spawnSync(process.execPath, [CLI, "doctor", "--detalle"], { cwd: dir, encoding: "utf8", windowsHide: true, env: { ...process.env, FRAGUA_HOME: join(dir, "..home"), FORGE_HOME: join(dir, "..home") } }).stdout;
    assert.match(doctor(), /nunca se ha ejecutado aquí/);
    assert.ok(!existsSync(marca(dir)), "doctor no deja la marca");
    terminal("ls", dir);
    assert.match(doctor(), /última ejecución del guardián aquí: \d{4}-\d\d-\d\d/i);
  });
});

describe("CA-001-02 y CA-001-04: aceptar es de la persona", () => {
  const conTope = async (/** @type {any} */ opciones, decision = "aceptar") => {
    const e = escenario({ mutacion: "no" });
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
    writeFileSync(join(e.dir, "tareas.json"), JSON.stringify([{ id: "X1", agente: "desarrollador-backend", prompt: "x suma" }]));
    writeFileSync(e.guion, JSON.stringify({ completar: reglas({ pruebas: { salida: "nada" } }), registro: e.llamadas }));
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 3, r.salida);
    escribirGuion(e);
    const antes = lineas(e.llamadas).length;
    const s = await ejecutar(e, ["resume", "--decision", decision], opciones);
    const eventos = () => readFileSync(join(e.dir, ".sdd", "events.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    return { e, s, antes, eventos };
  };
  for (const [caso, env, patron] of /** @type {const} */ ([
    ["un agente", { CLAUDECODE: "1" }, /lo decide una persona y esto lo ejecuta un agente/],
    ["sin terminal", { CLAUDECODE: "", CLAUDE_CODE_ENTRYPOINT: "", CLAUDE_AGENT_NAME: "", FRAGUA_AGENTE: "", FORGE_AGENTE: "" }, /terminal interactivo/],
  ])) {
    test(`CA-001-02: ${caso} no puede aceptar, y no se gasta ni se decide`, async () => {
      const { e, s, antes, eventos } = await conTope({ env });
      assert.equal(s.codigo, 1, s.salida);
      assert.match(s.salida, patron);
      assert.equal(lineas(e.llamadas).length, antes);
      assert.ok(!eventos().some((v) => v.type === "ciclo:revision_decidida"));
    });
  }
  test("CA-001-02: la persona con su código acepta, y queda con su autor y que hubo decisión suya", async () => {
    const { s, eventos } = await conTope({ env: { FALSO_PERSONA: "1", CI: "" } });
    assert.match(s.salida, /código/, s.salida);
    const ev = eventos().find((v) => v.type === "ciclo:revision_decidida");
    assert.equal(ev?.quien.tipo, "persona", s.salida);
    assert.equal(typeof ev.payload.terminal, "boolean", JSON.stringify(ev));
  });
  test("CA-001-04: el abortar de un agente queda como agente y no se llama decisión humana", async () => {
    const { s, eventos } = await conTope({ env: { CLAUDECODE: "1" } }, "abortar");
    const ev = eventos().find((v) => v.type === "ciclo:revision_decidida");
    assert.equal(ev?.quien.tipo, "agente", s.salida);
    assert.equal(ev.payload.terminal, false);
    assert.doesNotMatch(readFileSync(join(import.meta.dirname ?? ".", "..", "core", "orchestrator.js"), "utf8") + JSON.stringify(eventos()), /decisión humana;|por decisión humana/);
    assert.match(s.salida, /decisión de un agente/);
  });
});

describe("CA-001-05: la API no acepta ni amplía", () => {
  test("CA-001-05: aceptar y presupuestoExtra responden 403 sin lanzar nada; continuar sigue", async () => {
    const dir = proyecto();
    /** @type {string[][]} */ const lanzados = [];
    const api = crearServidorApi({ cwd: dir, token: "t".repeat(32), lanzar: (_c, args) => { lanzados.push(args); return { terminada: Promise.resolve({ codigo: 0, salida: "" }) }; } });
    const { puerto } = /** @type {any} */ (await api.escuchar(0));
    try {
      const pedir = (/** @type {object} */ cuerpo) => fetch(`http://127.0.0.1:${puerto}/v1/decisiones`, { method: "POST", headers: { Authorization: `Bearer ${"t".repeat(32)}`, "Content-Type": "application/json", Connection: "close" }, body: JSON.stringify(cuerpo) });
      for (const cuerpo of [{ decision: "aceptar" }, { decision: "continuar", presupuestoExtra: 1 }, { decision: "continuar", presupuestoExtra: 0 }]) assert.equal((await pedir(cuerpo)).status, 403, JSON.stringify(cuerpo));
      assert.equal(lanzados.length, 0);
      assert.equal((await pedir({ decision: "abortar" })).status, 202);
      assert.equal(lanzados.length, 1);
    } finally { await api.cerrar(); }
  });
});

describe("evasiones alrededor de cada arreglo", () => {
  test("CA-002-02: una asignación que parece un buscador no es un buscador", () => {
    for (const c of ["X='`rm -rf /`/grep'", "PROMPT_COMMAND='$(rm -rf /)/echo'; bash -i", "echo '`rm -rf /`' > x.sh", "echo '$(rm -rf /)' | tee x.sh"]) bloquea(c, "posix");
  });
  test("CA-002-03: una redirección dentro de un programa sigue contando", () => {
    for (const c of ["node -e \"x > '.claude/settings.json'; require('fs')\"", "python -c \"print('> .claude/settings.json')\"",
      "node -e \"require('ch'+'ild_process')['ex'+'ecSync']('echo x > .claude/settings.json')\""]) bloquea(c, "posix");
  });
  test("CA-002-06: sin saber que la terminal es de tipo Unix, la variable no se resuelve", () => {
    bloquea("S=src; cd $S && mkdir x", "powershell");
    bloquea("S=src; cd $S && mkdir x", undefined);
  });
});

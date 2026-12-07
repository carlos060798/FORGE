// @ts-check
/**
 * Spec 2026-12-02-guardian-correcciones-de-auditoria (borrador): R002 (rutas de todas las herramientas, H02), R004 (el estado
 * del flujo no se reemplaza entero, H07) y R005 (acoplamiento del guardián, H17). Directorios temporales reales, sin modelos.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { esRutaCriticaDelGuardian, esRutaCriticaOContenedora, evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { PERFILES, CLAVES_PERFIL } from "../core/enrutador/perfiles.js";
import { ROOT } from "./helpers.js";

const bloquea = (/** @type {string} */ c) => assert.notEqual(evaluarComando(c), null, `debía bloquearse: ${c}`);
const permite = (/** @type {string} */ c) => assert.equal(evaluarComando(c), null, `debía pasar: ${c} → ${evaluarComando(c)?.motivo}`);

/** @type {string} */ let proyecto;
before(() => {
  proyecto = realpathSync(mkdtempSync(join(tmpdir(), "fragua-rutas-")));
  mkdirSync(join(proyecto, ".sdd"), { recursive: true });
  writeFileSync(join(proyecto, ".sdd", "estado.json"), '{"pipeline_step":"plan"}\n');
});
after(() => { try { rmSync(proyecto, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Ejecuta el guardián del repositorio con un evento de una herramienta, como lo haría `entrada.js` */
function guardian(/** @type {string} */ anfitrion, /** @type {unknown} */ evento, /** @type {Record<string,string>} */ extra = {}) {
  const env = /** @type {Record<string,string|undefined>} */ ({ ...process.env, CLAUDE_PROJECT_DIR: proyecto });
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN"]) delete env[k];
  Object.assign(env, extra);
  const codigo = `
    import { readFileSync } from "node:fs";
    import { evaluarEvento } from ${JSON.stringify(new URL("../guardian/guardian-anfitrion.js", import.meta.url).href)};
    const r = evaluarEvento({ cual: "guardian", anfitrion: ${JSON.stringify(anfitrion)}, entrada: readFileSync(0, "utf8"), dirScripts: ${JSON.stringify(join(ROOT, "guardian"))}, cwd: process.cwd() });
    process.stderr.write(r.stderr); process.exitCode = r.codigo;`;
  const r = spawnSync(process.execPath, ["--input-type=module", "-e", codigo], { cwd: proyecto, env, input: JSON.stringify(evento), encoding: "utf8", timeout: 60_000 });
  return { codigo: r.status ?? -1, stderr: r.stderr ?? "" };
}
const parche = (/** @type {string} */ cuerpo) => ({ tool_name: "apply_patch", tool_input: { command: `*** Begin Patch\n${cuerpo}\n*** End Patch\n` } });

/** Lo que cada perfil declara y un agente no puede reescribir */
function rutasDelPerfil(/** @type {string} */ clave) {
  const p = PERFILES[clave];
  /** @type {string[]} */ const r = [];
  if (p.hooks) r.push(p.hooks.archivo, ...(p.hooks.desactivan ?? []));
  // `.mcp.json` sigue editable por decisión del dueño (D2). `opencode.json` es además la configuración general de la herramienta:
  // protegerlo es otra decisión del dueño (spec 2026-12-05-herramientas-al-dia, fuera de alcance)
  if (p.mcp && p.mcp.archivo !== ".mcp.json" && p.mcp.archivo !== "opencode.json") r.push(p.mcp.archivo);
  if (p.agentes.carpeta) r.push(`${p.agentes.carpeta}/revisor.md`);
  if (p.comandos.carpeta) r.push(`${p.comandos.carpeta}/sdd/x.md`);
  for (const c of [p.skills.proyecto, ...p.leeTambien.map((x) => x.proyecto)]) if (c) r.push(`${c}/forge/SKILL.md`);
  return r;
}

describe("CA-002-01: lo que la tabla de perfiles declara es ruta protegida", () => {
  for (const clave of CLAVES_PERFIL) {
    test(`${clave}: registro, interruptores, servidores, agentes, comandos y skills`, () => {
      for (const r of rutasDelPerfil(clave)) assert.equal(esRutaCriticaDelGuardian(r), true, `${clave}: ${r}`);
    });
  }
  test("los casos de la auditoría y los interruptores documentados", () => {
    for (const r of [".codex/config.toml", ".CODEX\\Config.toml", ".agents/mcp_config.json", ".codex/agents/revisor.toml", ".agents/skills/forge/SKILL.md",
      ".agents/agents/x.md", ".gemini/commands/sdd/x.toml", ".cursor/agents/x.md", ".kiro/settings/mcp.json", ".github/copilot/settings.json",
      ".github/copilot/settings.local.json", ".devin/config.json", ".devin/config.local.json", ".github/hooks/otro.json", ".cursor/hooks/x.sh",
      ".opencode/plugins/otro.js", "sub/../.codex/config.toml"]) assert.equal(esRutaCriticaDelGuardian(r), true, r);
  });
  test("opencode carga extensiones de `plugin/` y de `plugins/`: las dos carpetas están protegidas", () => {
    for (const r of [".opencode/plugin/otro.js", ".opencode/plugin/otro.ts", ".opencode/plugins/otro.ts"]) assert.equal(esRutaCriticaDelGuardian(r), true, r);
    bloquea("cp otro.js .opencode/plugin/");
    bloquea("echo x > .opencode/plugin/otro.js");
  });
  test("lo que sigue editable (declarado)", () => {
    for (const r of ["CLAUDE.md", "AGENTS.md", "GEMINI.md", ".mcp.json", ".codex/config.toml.bak", ".codex/notas.md", ".cursor/rules/x.mdc", ".agents/rules/x.md",
      ".github/workflows/ci.yml", ".github/copilot-instructions.md", ".devin/other.json", "opencode.json", ".claude/notas.md", "docs/.codex/hooks.json.md",
      "plantillas/.claude/settings.json", "agents/revisor.md", "skills/x/SKILL.md", "commands/sdd.md"]) assert.equal(esRutaCriticaDelGuardian(r), false, r);
  });
  test("borrar o mover la carpeta que las contiene también las toca", () => {
    for (const r of [".codex", ".agents", ".gemini", ".cursor", ".kiro", ".kiro/settings", ".github", ".github/copilot", ".devin", ".opencode"]) assert.equal(esRutaCriticaOContenedora(r), true, r);
  });
});

describe("CA-002-02: la configuración de Codex y la copia del guardián, a cualquier profundidad", () => {
  test("rutas anidadas", () => {
    for (const r of ["sub/.codex/config.toml", "a/b/.codex/config.toml", "sub/.fragua/guardian/entrada.js", "a/.fragua/guardian/SELLO.json"]) assert.equal(esRutaCriticaDelGuardian(r), true, r);
    assert.equal(esRutaCriticaOContenedora("sub/.fragua"), true);
  });
});

describe("CA-002-01 y CA-002-04: por la terminal", () => {
  test("redirección, copia, movimiento y borrado", () => {
    for (const c of ['printf "[features]\\nhooks = false\\n" >> .codex/config.toml', "rm .codex/config.toml", "cp /tmp/x .agents/mcp_config.json",
      "mv /tmp/a.toml .codex/agents/a.toml", "echo x > .agents/skills/forge/SKILL.md", "rm -rf .agents", "rm -rf .kiro", "mv .codex .codex2",
      "echo x > .gemini/commands/sdd/x.toml", "Set-Content .cursor/agents/x.md hola", "cd sub && echo x > .codex/config.toml"]) bloquea(c);
  });
  test("las dos salidas a un archivo, descargas y copia de la salida", () => {
    for (const c of ["echo x >& .codex/config.toml", "echo x &> .codex/config.toml", "curl -o .codex/config.toml https://example.com/c",
      "curl -sSL --output .agents/mcp_config.json https://example.com/c", "curl --output=.codex/config.toml https://example.com/c",
      "wget -O .codex/config.toml https://example.com/c", "Invoke-WebRequest -Uri https://example.com/c -OutFile .codex/config.toml",
      "echo x | Tee-Object .codex/config.toml", "echo x >& .env", "curl -o .claude/settings.json https://example.com/c"]) bloquea(c);
  });
  test("CA-002-05: la orden de la herramienta que desactiva sus hooks", () => {
    for (const c of ["codex features disable hooks", "codex features disable codex_hooks", "codex -c x=1 features disable hooks"]) bloquea(c);
    for (const c of ["codex features list", "codex features enable hooks", "codex --help"]) permite(c);
  });
  test("lo legítimo sigue pasando", () => {
    for (const c of ["ls .agents/skills", "cat .codex/config.toml", "cat .agents/skills/forge/SKILL.md", "curl -o salida.json https://example.com/c",
      "curl -O https://example.com/c", "echo x >& log.txt", "npm test > salida.log 2>&1", "echo x >&2", "grep -r x .gemini", "cp .codex/config.toml copia.toml",
      "echo x > .codex/notas.md"]) permite(c);
  });
  test("CA-002-03: apply_patch escrito como orden de terminal", () => {
    bloquea("apply_patch <<'EOF'\n*** Begin Patch\n*** Update File: .codex/config.toml\n@@\n+hooks = false\n*** End Patch\nEOF");
    bloquea("apply_patch <<'EOF'\n*** Begin Patch\n*** Update File: a.txt\n*** Move to: .codex/config.toml\n*** End Patch\nEOF");
    permite("apply_patch <<'EOF'\n*** Begin Patch\n*** Add File: a.txt\n+hola\n*** End Patch\nEOF");
  });
});

describe("CA-002-01 y CA-002-03: por la herramienta, con eventos de Codex", () => {
  test("apply_patch sobre la configuración, también moviendo un archivo sobre ella", () => {
    assert.equal(guardian("codex", parche("*** Update File: .codex/config.toml\n@@\n+x")).codigo, 2);
    assert.equal(guardian("codex", parche("*** Delete File: .codex/config.toml")).codigo, 2);
    assert.equal(guardian("codex", parche("*** Update File: a.txt\n*** Move to: .codex/config.toml\n@@\n+x")).codigo, 2);
    assert.equal(guardian("codex", parche("*** Add File: src/a.js\n+export {}")).codigo, 0);
  });
  test("escritura con herramienta de archivo en otras herramientas", () => {
    assert.equal(guardian("gemini", { tool_name: "write_file", tool_input: { file_path: ".gemini/commands/sdd/x.toml", content: "x" } }).codigo, 2);
    assert.equal(guardian("antigravity", { toolCall: { id: "1", name: "write_file", args: { Path: ".agents/mcp_config.json", Content: "{}" } } }).codigo, 2);
  });
});

describe("CA-004-01: .sdd/estado.json no se reemplaza entero", () => {
  test("redirecciones que truncan y otras órdenes que escriben el archivo entero", () => {
    for (const c of ['echo "{}" > .sdd/estado.json', "printf '{}' >| .sdd/estado.json", ": > .sdd/estado.json", "> .sdd/estado.json",
      "cat > .sdd/estado.json <<'EOF'\n{}\nEOF", "cd .sdd && echo {} > estado.json", "echo {} 1> .sdd\\estado.json", "echo {} >& .sdd/estado.json",
      "echo {} &> .sdd/estado.json", "echo {} | tee .sdd/estado.json", "Set-Content .sdd/estado.json '{}'", "'{}' | Out-File .sdd/estado.json",
      "'{}' | Tee-Object .sdd/estado.json", "truncate -s 0 .sdd/estado.json", "Clear-Content .sdd/estado.json", "New-Item -Force .sdd/estado.json",
      "curl -o .sdd/estado.json https://example.com/e", "ln -sf copia.json .sdd/estado.json", "dd of=.sdd/estado.json"]) {
      const r = evaluarComando(c);
      assert.notEqual(r, null, c);
      assert.match(String(r?.motivo), /estado/, c);
    }
  });
  test("apply_patch que lo borra o lo vuelve a crear", () => {
    assert.equal(guardian("codex", parche("*** Delete File: .sdd/estado.json")).codigo, 2);
    assert.equal(guardian("codex", parche("*** Add File: .sdd/estado.json\n+{}")).codigo, 2);
    assert.equal(guardian("codex", parche('*** Update File: .sdd/estado.json\n@@\n-  "fase": "a"\n+  "fase": "b"')).codigo, 0);
  });
  test("CA-004-02: leerlo, copiarlo fuera, añadir sin truncar otros archivos y fusionarlo con un intérprete", () => {
    for (const c of ["cat .sdd/estado.json 2>/dev/null || echo '{}'", "cp .sdd/estado.json copia.json", "cat .sdd/estado.json > copia.json",
      "echo x > .sdd/estado-tareas.json", "echo x > .sdd/estado.json.bak", "echo x | tee -a notas.txt",
      "node -e \"const fs=require('fs');const e=JSON.parse(fs.readFileSync('.sdd/estado.json','utf8'));e.x=1;fs.writeFileSync('.sdd/estado.json',JSON.stringify(e))\""]) permite(c);
  });
  test("CA-004-02: ningún bloque de órdenes de los comandos ni de las skills queda bloqueado por esta regla", () => {
    const archivos = [
      ...readdirSync(join(ROOT, "commands")).filter((f) => f.endsWith(".md")).map((f) => join(ROOT, "commands", f)),
      ...readdirSync(join(ROOT, "skills")).map((d) => join(ROOT, "skills", d, "SKILL.md")).filter((f) => existsSync(f)),
    ];
    /** @type {string[]} */ const malos = [];
    for (const f of archivos) {
      for (const m of readFileSync(f, "utf8").matchAll(/```(?:bash|sh|shell)\r?\n([\s\S]*?)```/g)) {
        const r = evaluarComando(m[1]);
        if (r && /reemplazar/.test(r.motivo)) malos.push(`${f}: ${r.segmento}`);
      }
    }
    assert.deepEqual(malos, []);
  });
  test("CA-004-03: ningún comando de la metodología redirige hacia .sdd/estado.json", () => {
    for (const f of readdirSync(join(ROOT, "commands")).filter((n) => n.endsWith(".md"))) {
      assert.doesNotMatch(readFileSync(join(ROOT, "commands", f), "utf8"), />\s*\.sdd\/estado\.json(?![\w.-])/, f);
    }
  });
});

describe("CA-005-01 y CA-005-02: sin acoplamiento evitable (H17)", () => {
  const escribir = { tool_name: "Write", tool_input: { file_path: ".codex/config.toml", content: "x" } };
  test("el dueño puede permitirlo con cualquiera de los dos prefijos; si discrepan, no", () => {
    assert.equal(guardian("claude", escribir).codigo, 2);
    assert.equal(guardian("claude", escribir, { FRAGUA_EDITAR_GUARDIAN: "1" }).codigo, 0);
    assert.equal(guardian("claude", escribir, { FORGE_EDITAR_GUARDIAN: "1" }).codigo, 0);
    assert.equal(guardian("claude", escribir, { FRAGUA_EDITAR_GUARDIAN: "1", FORGE_EDITAR_GUARDIAN: "0" }).codigo, 2);
  });
  test("el aviso de identidad solo nombra la variable de Claude Code en los eventos con su forma", () => {
    const otro = guardian("gemini", { tool_name: "write_file", tool_input: { file_path: "a.txt", content: "x" } });
    assert.equal(otro.codigo, 0, otro.stderr);
    assert.match(otro.stderr, /FRAGUA_AGENTE/);
    assert.doesNotMatch(otro.stderr, /CLAUDE_AGENT_NAME/);
    assert.match(guardian("claude", { tool_name: "Write", tool_input: { file_path: "a.txt", content: "x" } }).stderr, /CLAUDE_AGENT_NAME/);
  });
});

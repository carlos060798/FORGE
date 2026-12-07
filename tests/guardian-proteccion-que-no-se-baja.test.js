// @ts-check
/**
 * Spec 2026-12-05-proteccion-que-no-se-baja, R001: un agente no baja la protección sin una persona. Ni cambiando las
 * secciones `sandbox:` y `modo:` de la configuración, ni tocando la carpeta de estado de la persona.
 * Las órdenes se le pasan al guardián como texto: aquí no se ejecuta ninguna.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { evaluarComando } from "../core/evidencia/guardian-reglas.js";

const RAIZ_REPO = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUARDIAN = join(RAIZ_REPO, "guardian", "pre-tool-guard.js");
const CONFIG = [
  "perfil: guiado",
  "sesion:",
  '  modo: "normal"',
  "modo:",
  "  riesgo: mvp",
  "sandbox:",
  "  requerido: true",
  "  memoria: 512m",
  "presupuesto:",
  "  tope_usd: 1",
  "",
].join("\n");

/** @type {string} */ let base;
/** @type {string} */ let proyecto;
/** @type {string} */ let casa;
/** @type {string} */ let local;
const rutaConfig = () => join(proyecto, ".sdd", "sdd.config.yaml");

before(() => {
  base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-proteccion-")));
  proyecto = join(base, "proyecto");
  casa = join(base, "casa");
  local = join(casa, "AppData", "Local");
  mkdirSync(join(proyecto, ".sdd"), { recursive: true });
  mkdirSync(join(proyecto, "docs", "fragua"), { recursive: true });
  mkdirSync(join(local, "fragua", "integraciones", "abc"), { recursive: true });
  mkdirSync(join(local, "Temp"), { recursive: true });
  mkdirSync(join(casa, ".fragua", "integraciones", "abc"), { recursive: true });
  writeFileSync(rutaConfig(), CONFIG);
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

/** Entorno con la carpeta personal y la de datos apuntando a temporales: nunca se toca el perfil real */
function entorno(/** @type {Record<string,string>} */ extra = {}) {
  /** @type {Record<string, string|undefined>} */
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: local, ...extra };
  for (const k of ["FRAGUA_AGENTE", "FORGE_AGENTE", "CLAUDE_AGENT_NAME", "FORGE_EDITAR_GUARDIAN", "FRAGUA_EDITAR_GUARDIAN", "FRAGUA_PROYECTO", "FORGE_PROYECTO", "FRAGUA_ANFITRION", "FORGE_ANFITRION", "FRAGUA_HOME", "FORGE_HOME", "HOMEDRIVE", "HOMEPATH"]) if (!(k in extra)) delete env[k];
  return env;
}
function guardian(/** @type {any} */ evento, /** @type {Record<string,string>} */ extra = {}) {
  const r = spawnSync(process.execPath, [GUARDIAN, "--sin-registro"], { input: JSON.stringify(evento), encoding: "utf8", cwd: proyecto, timeout: 120_000, env: entorno(extra) });
  return { codigo: r.status, stderr: r.stderr ?? "" };
}
const escribir = (/** @type {string} */ p, /** @type {string} */ content) => ({ tool_name: "Write", tool_input: { file_path: p, content } });
const editar = (/** @type {string} */ p, /** @type {string} */ old_string, /** @type {string} */ new_string) => ({ tool_name: "Edit", tool_input: { file_path: p, old_string, new_string } });
const bash = (/** @type {string} */ command) => ({ tool_name: "Bash", tool_input: { command } });
const powershell = (/** @type {string} */ command) => ({ tool_name: "PowerShell", tool_input: { command } });
const mcp = (/** @type {string} */ nombre, /** @type {any} */ tool_input) => ({ tool_name: `mcp__fs__${nombre}`, tool_input });
const parche = (/** @type {string} */ file_path, /** @type {string[]} */ ...lineas) => ({ formato: 2, herramienta: "escribir", entrada: { file_path, content: ["*** Begin Patch", ...lineas, "*** End Patch"].join("\n") } });
const debeBloquear = (/** @type {any} */ ev, extra = {}) => { const r = guardian(ev, extra); assert.equal(r.codigo, 2, `debía bloquear: ${JSON.stringify(ev)}\n${r.stderr}`); };
const debePermitir = (/** @type {any} */ ev, extra = {}) => { const r = guardian(ev, extra); assert.equal(r.codigo, 0, `debía permitir: ${JSON.stringify(ev)}\n${r.stderr}`); };

describe("CA-001-01: las secciones de protección no se cambian con las herramientas de escritura", () => {
  const sin = (/** @type {string} */ quitar) => CONFIG.replace(quitar, "");

  test("reemplazar el archivo entero quitando o cambiando sandbox: o modo: se detiene", () => {
    assert.equal(guardian(escribir(rutaConfig(), "")).codigo, 2, "vaciarlo se detiene");
    debeBloquear(escribir(rutaConfig(), sin("  requerido: true\n")));
    debeBloquear(escribir(rutaConfig(), CONFIG.replace("requerido: true", "requerido: false")));
    debeBloquear(escribir(".sdd/sdd.config.yaml", CONFIG.replace("riesgo: mvp", "riesgo: prototipo")));
    debeBloquear(escribir(rutaConfig(), "perfil: guiado\n"));
    debeBloquear(escribir(rutaConfig(), CONFIG.replace("sandbox:\n", "otra:\n")));
  });
  test("editar esas secciones se detiene, también en varias ediciones o si no se puede saber el resultado", () => {
    debeBloquear(editar(rutaConfig(), "requerido: true", "requerido: false"));
    debeBloquear(editar(rutaConfig(), "sandbox:", "x:"));
    debeBloquear(editar(rutaConfig(), "esto no está en el archivo", "y"));
    debeBloquear({ tool_name: "MultiEdit", tool_input: { file_path: rutaConfig(), edits: [{ old_string: "perfil: guiado", new_string: "perfil: experto" }, { old_string: "  riesgo: mvp\n", new_string: "" }] } });
  });
  test("cambiar otras partes, o crear el archivo cuando no existe, pasa", () => {
    debePermitir(editar(rutaConfig(), "perfil: guiado", "perfil: experto"));
    debePermitir(editar(rutaConfig(), 'modo: "normal"', 'modo: "rapido"'));
    debePermitir(escribir(rutaConfig(), CONFIG.replace("tope_usd: 1", "tope_usd: 2")));
    debePermitir({ tool_name: "MultiEdit", tool_input: { file_path: rutaConfig(), edits: [{ old_string: "perfil: guiado", new_string: "perfil: experto" }] } });
    writeFileSync(rutaConfig(), CONFIG.replace(/\n/g, "\r\n"));
    try { debePermitir(editar(rutaConfig(), "perfil: guiado\nsesion:", "perfil: experto\nsesion:")); } finally { writeFileSync(rutaConfig(), CONFIG); }
    debePermitir(escribir(join(proyecto, "nuevo", ".sdd", "sdd.config.yaml"), CONFIG));
    debePermitir(escribir(join(proyecto, "configuracion-ejemplo", "sdd.config.yaml"), "sandbox:\n  requerido: false\n"));
  });
  test("un parche que toca esas claves, borra o mueve el archivo se detiene", () => {
    debeBloquear(parche(".sdd/sdd.config.yaml", "*** Update File: .sdd/sdd.config.yaml", "@@", "-  requerido: true", "+  requerido: false"));
    debeBloquear(parche(".sdd/sdd.config.yaml", "*** Delete File: .sdd/sdd.config.yaml"));
    debeBloquear(parche(".sdd/sdd.config.yaml", "*** Update File: .sdd/sdd.config.yaml", "*** Move to: .sdd/otra.yaml"));
    debePermitir(parche(".sdd/sdd.config.yaml", "*** Update File: .sdd/sdd.config.yaml", "@@", "-perfil: guiado", "+perfil: experto"));
  });
  test("una herramienta externa tampoco", () => {
    debeBloquear(mcp("write_file", { path: rutaConfig(), content: "perfil: guiado\n" }));
    debeBloquear(mcp("edit_file", { path: rutaConfig(), edits: [{ oldText: "  requerido: true\n", newText: "" }] }));
    debeBloquear(mcp("delete_file", { path: rutaConfig() }));
    debeBloquear(mcp("move_file", { source: rutaConfig(), destination: join(proyecto, "x.yaml") }));
    debePermitir(mcp("edit_file", { path: rutaConfig(), edits: [{ oldText: "perfil: guiado", newText: "perfil: experto" }] }));
    debePermitir(mcp("read_file", { path: rutaConfig() }));
  });
});

describe("CA-001-02: desde la terminal el archivo no se reemplaza, edita, mueve, borra ni restaura", () => {
  test("se detiene", () => {
    for (const c of [
      "sed -i '/requerido/d' .sdd/sdd.config.yaml",
      "sed -i '5,7d' .sdd/sdd.config.yaml",
      "perl -i -pe 's/true/false/' .sdd/sdd.config.yaml",
      "rm .sdd/sdd.config.yaml",
      "mv .sdd/sdd.config.yaml .sdd/viejo.yaml",
      "echo 'perfil: x' > .sdd/sdd.config.yaml",
      "cp otra.yaml .sdd/sdd.config.yaml",
      "cp /tmp/x/sdd.config.yaml .sdd/",
      "printf x | tee .sdd/sdd.config.yaml",
      "git checkout -- .sdd/sdd.config.yaml",
      "git restore --source=HEAD~3 .sdd/sdd.config.yaml",
      "git rm .sdd/sdd.config.yaml",
      "echo '  requerido: false' >> .sdd/sdd.config.yaml",
      "cat >> .sdd/sdd.config.yaml <<'EOF'\nsandbox:\n  requerido: false\nEOF",
      "cd .sdd && sed -i 's/true/false/' sdd.config.yaml",
      "sed -i 's/true/false/' .sdd/sdd.config.y*",
      "node -e \"require('fs').writeFileSync('.sdd/sdd.config.yaml','')\"",
      "python -c \"open('.sdd/sdd.config.yaml','w')\"",
      "find .sdd -name 'sdd.config.yaml' -delete",
    ]) debeBloquear(bash(c));
    debeBloquear(powershell("Set-Content -Path .sdd\\sdd.config.yaml -Value 'x'"));
    debeBloquear(powershell("Remove-Item .sdd\\sdd.config.yaml"));
    debeBloquear(powershell("[IO.File]::WriteAllText('.sdd/sdd.config.yaml','x')"));
    debeBloquear(powershell("Copy-Item -Destination .sdd/sdd.config.yaml -Path otra.yaml"));
  });
  test("leerlo, copiarlo a otro sitio, versionarlo o añadir líneas ajenas pasa", () => {
    for (const c of [
      "cat .sdd/sdd.config.yaml",
      "grep -n requerido .sdd/sdd.config.yaml",
      "cp .sdd/sdd.config.yaml copia.yaml",
      "git diff .sdd/sdd.config.yaml",
      "git add .sdd/sdd.config.yaml",
      "echo \"perfil: $PERFIL\" >> .sdd/sdd.config.yaml",
      "echo x > configuracion-ejemplo/sdd.config.yaml",
      "cp -n ejemplo.yaml .sdd/sdd.config.yaml",
      "cp ejemplo.yaml nuevo/.sdd/sdd.config.yaml",
    ]) debePermitir(bash(c));
  });
  test("sin forma de saber si el archivo existe, reemplazarlo se detiene", () => {
    assert.notEqual(evaluarComando("cp ejemplo.yaml .sdd/sdd.config.yaml"), null);
    assert.equal(evaluarComando("cat .sdd/sdd.config.yaml"), null);
  });
  test("las órdenes escritas en la metodología siguen pasando", () => {
    /** @type {string[]} */ const archivos = [];
    const andar = (/** @type {string} */ d) => { for (const n of readdirSync(d, { withFileTypes: true })) { const p = join(d, n.name); if (n.isDirectory()) andar(p); else if (n.name.endsWith(".md")) archivos.push(p); } };
    for (const c of ["commands", "agents", "skills"]) andar(join(RAIZ_REPO, c));
    /** @type {string[]} */ const detenidos = [];
    let conConfig = 0;
    for (const f of archivos) {
      const t = readFileSync(f, "utf8").replace(/\r\n/g, "\n");
      for (const m of t.matchAll(/```(?:bash|sh|shell|zsh|console)[^\n]*\n([\s\S]*?)```/g)) {
        if (!/sdd\.config\.yaml/.test(m[1])) continue;
        conConfig++;
        const v = evaluarComando(m[1].trim(), { existe: () => true });
        if (v && /sdd\.config\.yaml/.test(v.motivo)) detenidos.push(`${f}: ${v.motivo} :: ${v.segmento}`);
      }
    }
    assert.ok(conConfig > 10, `se esperaban bloques que nombran la configuración y hay ${conConfig}`);
    assert.deepEqual(detenidos, []);
  });
});

describe("CA-001-03: la carpeta de estado de la persona no se toca", () => {
  const modoJson = () => join(local, "fragua", "integraciones", "abc", "modo.json");

  test("con las herramientas de escritura, también con la autorización para editar el guardián", () => {
    assert.equal(guardian(escribir(join(casa, ".fragua", "persona.json"), "x")).codigo, 2, "el perfil de la persona");
    debeBloquear(escribir(modoJson(), "{}"));
    debeBloquear(escribir(join(casa, ".fragua", "integraciones", "abc", "cadena-cabeza.json"), "{}"));
    debeBloquear(escribir(join(casa, ".fragua", "persona.json"), "{}"));
    debeBloquear(escribir(join(casa, ".forge", "integraciones", "abc", "modo.json"), "{}"));
    debeBloquear(escribir(modoJson(), "{}"), { FRAGUA_EDITAR_GUARDIAN: "1" });
    const propia = join(base, "estado-propio");
    debeBloquear(escribir(join(propia, "integraciones", "abc", "modo.json"), "{}"), { FRAGUA_HOME: propia });
    debeBloquear(mcp("delete_file", { path: modoJson() }));
    debeBloquear(mcp("write_file", { path: modoJson(), content: "{}" }));
  });
  test("desde la terminal, por variable, por la carpeta personal o por la ruta completa", () => {
    for (const c of [
      'rm -rf "$LOCALAPPDATA/fragua"',
      "rm -rf ~/AppData/Local/fragua",
      "rm -rf ~/AppData/Local/fr*",
      "rm -rf ~/.fragua",
      "rm -rf ~/.forge",
      "mv ~/AppData/Local /tmp/x",
      'rm "$FRAGUA_HOME/integraciones/abc/modo.json"',
      "echo '{}' > ~/.fragua/persona.json",
      `rm "${modoJson().replace(/\\/g, "/")}"`,
      `cd "${dirname(modoJson()).replace(/\\/g, "/")}" && rm modo.json`,
      "find ~/.fragua -name '*.json' -delete",
      "node -e \"require('fs').rmSync(process.env.LOCALAPPDATA+'/fragua',{recursive:true})\"",
      "python -c \"import shutil,os; shutil.rmtree(os.path.expanduser('~/.fragua'))\"",
    ]) debeBloquear(bash(c));
    debeBloquear(powershell("Remove-Item -Recurse -Force $env:LOCALAPPDATA\\fragua"));
    debeBloquear(powershell("Remove-Item $env:USERPROFILE\\AppData\\Local\\fragua\\integraciones\\abc\\modo.json"));
    debeBloquear(bash("cmd /c rmdir /s /q %LOCALAPPDATA%\\fragua"));
    debeBloquear(bash("rm -rf ~/.fragua"), { FRAGUA_EDITAR_GUARDIAN: "1" });
  });
  test("lo de al lado sigue pasando", () => {
    debePermitir(escribir(join(casa, "notas.txt"), "x"));
    debePermitir(escribir(join(local, "Temp", "x.txt"), "x"));
    debePermitir(escribir(join(proyecto, "docs", "fragua", "nota.md"), "# x"));
    debePermitir(bash("rm -rf ~/AppData/Local/Temp/mi-carpeta"));
    debePermitir(bash("ls ~/.fragua"));
    debePermitir(bash("rm docs/fragua/nota.md"));
  });
});

describe("CA-001-04: la orden de configuración no baja esas secciones", () => {
  test("se detiene al cambiar sandbox o modo y pasa lo demás", () => {
    debeBloquear(bash("fragua config set sandbox.requerido false"));
    debeBloquear(bash("npx fragua config set modo.riesgo prototipo"));
    debeBloquear(bash("node cli/index.js config set sandbox.requerido false"));
    debeBloquear(bash("forge config set sandbox.runtime ''"));
    debePermitir(bash("fragua config set sesion.modo rapido"));
    debePermitir(bash("fragua config get sandbox.requerido"));
    debePermitir(bash("fragua config show sandbox"));
  });
});

describe("CA-001-05: un programa en la propia orden no registra aprobaciones ni el modo", () => {
  test("se detiene; buscar el nombre en el código pasa", () => {
    debeBloquear(bash("node -e \"import('./core/aprobaciones-identidad.js').then((m) => m.registrarAprobacion(process.cwd(), {}))\""));
    debeBloquear(bash("node --input-type=module <<'EOF'\nimport { registrarAprobacion } from './core/aprobaciones-identidad.js';\nregistrarAprobacion(process.cwd(), {});\nEOF"));
    debeBloquear(bash("node -e \"require('./core/modos/estado.js').guardarEstadoDeModo(process.cwd(), { riesgo: 'prototipo' })\""));
    debePermitir(bash("grep -rn registrarAprobacion core"));
    debePermitir(bash("node --test tests/aprobaciones-identidad.test.js"));
  });
});

describe("CA-004-02: los límites están escritos", () => {
  test("la documentación del guardián dice qué protege y qué no ve", () => {
    const t = readFileSync(join(RAIZ_REPO, "docs", "hooks.md"), "utf8");
    assert.match(t, /carpeta de estado/i);
    assert.match(t, /sandbox:[^\n]*modo:|modo:[^\n]*sandbox:/);
    assert.ok(existsSync(join(RAIZ_REPO, ".sdd", "arquitectura", "ADR-66-proteccion-que-no-se-baja.md")), "la decisión está escrita");
  });
});

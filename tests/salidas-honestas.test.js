// @ts-check
/**
 * Spec 2026-12-02-salidas-y-textos-instalados-honestos (borrador): lo que la orden imprime y lo que deja en el proyecto sale del
 * perfil de la herramienta instalada. Instalaciones reales en directorios temporales; sin claves ni modelos.
 *
 * Lo que NO dice: que nada funcione dentro de una herramienta (ninguna se ejecuta aquí).
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";

import { CLI, ROOT, forge } from "./instalacion-ayudas.js";
import { PERFILES, CLAVES_PERFIL } from "../core/enrutador/perfiles.js";
import { textoSiguientePaso } from "../core/sandbox/diagnostico.js";
import { hayOtraSenalDeClaude } from "../core/instalacion/senal-claude.js";

const temporales = /** @type {string[]} */ ([]);
const temporal = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); temporales.push(d); return d; };
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });

function proyecto() {
  const cwd = temporal("fragua-honesto-"), home = temporal("fragua-honesto-h-");
  writeFileSync(join(cwd, "package.json"), JSON.stringify({ name: "demo", scripts: { test: "node --test" } }));
  return { cwd, home };
}
const leer = (/** @type {string} */ cwd, /** @type {string} */ r) => readFileSync(join(cwd, ...r.split("/")), "utf8").replace(/\r\n/g, "\n");
function instalado(/** @type {string[]} */ ...args) {
  const p = proyecto();
  const r = forge(p.cwd, p.home, "init", "--detalle", ...args);
  assert.equal(r.status, 0, r.salida);
  return { ...p, salida: r.salida };
}
/** @param {string} dir @returns {string[]} */
function arbol(dir, rel = "") {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? arbol(join(dir, e.name), `${rel}${e.name}/`) : [`${rel}${e.name}`]));
}
const siguientePaso = (/** @type {string} */ salida) => salida.slice(salida.lastIndexOf("Siguiente paso"));

describe("CA-002-01: el siguiente paso habla de la herramienta instalada", () => {
  const texto = (/** @type {string[]} */ ...claves) => textoSiguientePaso({ dockerOk: false, herramientas: claves.map((c) => PERFILES[c]) }).join("\n");
  test("cada perfil: solo Claude Code nombra a Claude Code", () => {
    for (const c of CLAVES_PERFIL.filter((x) => x !== "claude")) assert.doesNotMatch(texto(c), /Claude/, c);
    assert.match(texto("claude"), /Abre Claude Code/);
    assert.match(texto("claude"), /\/sdd\.especificar/);
  });
  test("la forma de invocar sale del perfil", () => {
    assert.match(texto("codex"), /Abre Codex CLI/);
    assert.match(texto("codex"), /\$sdd-especificar/);
    assert.doesNotMatch(texto("codex"), /\/sdd\./);
    assert.match(texto("gemini"), /\/sdd:especificar/);
    assert.match(texto("cursor"), /\/sdd-especificar/);
    assert.match(texto("opencode"), /la skill sdd-especificar/);
    assert.match(texto("agents"), /Abre tu herramienta de código/);
  });
  test("varias herramientas: cada una con su sintaxis", () => {
    const t = texto("claude", "codex");
    assert.match(t, /Claude Code/);
    assert.match(t, /Codex CLI/);
    assert.match(t, /\/sdd\.especificar/);
    assert.match(t, /\$sdd-especificar/);
  });
});

describe("CA-002-02: doctor en un proyecto de Codex", () => {
  let salida = "";
  before(() => {
    const p = instalado("--integracion", "codex");
    writeFileSync(join(p.cwd, ".codex", "config.toml"), '[mcp_servers.vercel]\ncommand = "x"\n');
    salida = forge(p.cwd, p.home, "doctor").salida;
  });
  test("el siguiente paso no manda a Claude Code", () => {
    assert.match(siguientePaso(salida), /Codex CLI/);
    assert.doesNotMatch(siguientePaso(salida), /Claude/);
  });
  test("lee la declaración MCP propia, escribe como Codex lo que la usa y no cita órdenes que no existen", () => {
    const mcp = salida.split("\n").filter((l) => /MCP.*(Vercel|GitHub|Figma)/.test(l)).join("\n");
    assert.match(mcp, /MCP Vercel: declarado \(no se comprobó que arranque\).*\$vercel-deploy/);
    assert.doesNotMatch(mcp, /forge\.desplegar|sdd\.github|forge\.diseño|forge-desplegar|sdd-github|forge-diseno/);
    // Cada skill citada existe
    for (const m of mcp.matchAll(/\$([a-z][\w-]*)/g)) assert.ok(existsSync(join(ROOT, "skills", m[1], "SKILL.md")), m[1]);
  });
});

describe("CA-002-03 y CA-002-04: señales y ayuda", () => {
  test("el terminal de un editor no es una señal de Claude Code", () => {
    assert.equal(hayOtraSenalDeClaude({ TERM_PROGRAM: "vscode" }), false);
    assert.equal(hayOtraSenalDeClaude({ CLAUDECODE: "1" }), true);
  });
  test("la ayuda de probar-modelo no exige la clave de un proveedor concreto", () => {
    const p = proyecto();
    const s = forge(p.cwd, p.home, "help", "--todo").salida;
    const bloque = s.slice(s.indexOf("fragua probar-modelo"), s.indexOf("fragua mantenimiento"));
    assert.doesNotMatch(bloque, /necesita ANTHROPIC_API_KEY/);
    for (const v of ["ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "OLLAMA_BASE_URL"]) assert.ok(bloque.includes(v), v);
  });
});

describe("CA-001-01 y CA-002-05: el cierre de init y la sección de CLAUDE.md", () => {
  let p = /** @type {{ cwd: string, home: string, salida: string }} */ ({});
  before(() => { p = instalado(); });
  test("Modo dice la herramienta y su carpeta", () => assert.match(p.salida, /Modo: PROYECTO \(Claude Code, [^)]*\.claude\)/));
  test("el cierre dice Fragua", () => {
    assert.match(p.salida, /Fragua instalado/);
    // Sin la orden en el PATH, el aviso dice la carpeta del paquete (spec 2026-12-04-la-orden-fragua-disponible): es una ruta
    // de este equipo, que puede llamarse de cualquier forma; lo que se comprueba es cómo se llama el producto
    assert.doesNotMatch(p.salida.replaceAll(ROOT.replaceAll("\\", "/"), "<paquete>"), /FORGE/);
  });
  test("la sección dice Fragua y no anuncia órdenes que no son comandos", () => {
    const md = leer(p.cwd, "CLAUDE.md");
    assert.match(md, /^## Fragua$/m);
    assert.doesNotMatch(md, /FORGE|forge\.explicame/);
    const comandos = new Set(readdirSync(join(ROOT, "commands")).map((f) => f.replace(/\.md$/, "")));
    for (const m of md.matchAll(/`\/([a-z][\w.-]*)/g)) assert.ok(comandos.has(m[1]) && existsSync(join(p.cwd, ".claude", "commands", `${m[1]}.md`)), `/${m[1]} no es un comando instalado`);
  });
  test("una sección antigua se sustituye y lo que la persona escribió después se conserva", () => {
    const q = proyecto();
    writeFileSync(join(q.cwd, "CLAUDE.md"), "# Mis notas\n\n## FORGE\n\nFORGE está activo.\n- `/forge.explicame`\n<!-- forge-version: 4.0.0 -->\n\n## Funciones propias\n\nNo me borres.\n");
    const r = forge(q.cwd, q.home, "init");
    assert.equal(r.status, 0, r.salida);
    const md = leer(q.cwd, "CLAUDE.md");
    assert.match(md, /^# Mis notas$/m);
    assert.match(md, /^## Funciones propias\n\nNo me borres\.$/m);
    assert.doesNotMatch(md, /## FORGE|forge\.explicame/);
    assert.equal(md.match(/^## Fragua$/gm)?.length, 1);
    // Repetir no duplica la sección
    forge(q.cwd, q.home, "init");
    assert.equal(leer(q.cwd, "CLAUDE.md"), md);
  });
  test("una sección «## Fragua» escrita por la persona no se toca", () => {
    const q = proyecto();
    writeFileSync(join(q.cwd, "CLAUDE.md"), "## Fragua\n\nMis apuntes sobre la herramienta.\n");
    forge(q.cwd, q.home, "init");
    assert.match(leer(q.cwd, "CLAUDE.md"), /^## Fragua\n\nMis apuntes sobre la herramienta\.$/m);
  });
});

describe("CA-002-06: aprobar nombra la orden como la herramienta", () => {
  test("sin spec que aprobar en un proyecto de Codex", () => {
    const p = instalado("--integracion", "codex");
    writeFileSync(join(p.cwd, ".sdd", "estado.json"), JSON.stringify({ schemaVersion: "1.0" }));
    const s = forge(p.cwd, p.home, "aprobar", "spec").salida;
    // La ruta guiada empieza por /forge, escrito como lo pide Codex (spec 2026-12-29-una-sola-puerta-de-entrada)
    assert.match(s, /\$forge\b/);
    assert.doesNotMatch(s, /Claude/);
  });
});

describe("CA-003: lo instalado no afirma cosas falsas", () => {
  const FALSO = /Este texto se escribió para Claude Code|no se instalan aquí|no es Claude Code/;
  const nota = (/** @type {string} */ md) => /^> \*\*Nota de anfitrión[\s\S]*?\n\n/m.exec(md)?.[0] ?? "";
  const textos = (/** @type {string} */ cwd, /** @type {string} */ carpeta) => arbol(join(cwd, carpeta)).filter((f) => /\.(md|toml)$/.test(f) && !f.includes("references/")).map((f) => [f, leer(cwd, `${carpeta}/${f}`)]);

  test("codex con --sin-hooks: la nota dice que no hay hooks registrados y cómo registrarlos", () => {
    const p = instalado("--integracion", "codex", "--sin-hooks");
    for (const [f, t] of textos(p.cwd, ".agents/skills")) assert.doesNotMatch(t, FALSO, f);
    const n = nota(leer(p.cwd, ".agents/skills/sdd-planificar/SKILL.md"));
    assert.match(n, /Nota de anfitrión \(Codex CLI\)/);
    // Con --sin-hooks la instalación no sabe si quedó un archivo de hooks anterior (no lo borra): la nota lo dice en condicional
    assert.match(n, /no (están|queda\w*) registrad|Si la instalación registró los hooks/);
    assert.match(n, /--integracion codex --con-hooks/);
    assert.match(n, /\.codex\/agents\//);
  });
  test("codex con --con-hooks: la nota dice qué quedó registrado", () => {
    const p = instalado("--integracion", "codex", "--con-hooks");
    const n = nota(leer(p.cwd, ".agents/skills/sdd-planificar/SKILL.md"));
    assert.match(n, /\.codex\/hooks\.json/);
    for (const h of PERFILES.codex.hooks?.posteriores ?? []) assert.ok(n.includes(h), h);
    assert.doesNotMatch(n, /no (están|queda\w*) registrad/);
  });
  test("codex: ni AGENTS.md ni el resumen dicen que no hay subagentes", () => {
    const p = instalado("--integracion", "codex");
    const a = leer(p.cwd, "AGENTS.md");
    assert.match(a, /\.codex\/agents\//);
    assert.match(a, /rol-revisor/);
    assert.doesNotMatch(a, /sin contexto aislado/);
    assert.doesNotMatch(p.salida, /sin subagentes/);
    assert.match(p.salida, /Fragua para Codex CLI/);
  });
  test("con --global la nota cita la carpeta personal de agentes, o ninguna si la herramienta no la tiene", () => {
    for (const [clave, carpeta, esperado] of /** @type {const} */ ([["codex", ".agents/skills", /`~\/\.codex\/agents\/`/], ["gemini", ".gemini/skills", null]])) {
      const p = proyecto();
      const r = forge(p.cwd, p.home, "init", "--global", "--integracion", clave);
      assert.equal(r.status, 0, r.salida);
      const n = nota(leer(p.home, `${carpeta}/sdd-planificar/SKILL.md`));
      assert.ok(n, clave);
      if (esperado) assert.match(n, esperado);
      assert.doesNotMatch(n, /`\.(codex|gemini)\/agents\/`/, clave);
    }
  });
  test("zed (sin agentes nativos): se sigue diciendo que el rol se ejecuta en la misma conversación", () => {
    const p = instalado("--integracion", "zed");
    assert.match(p.salida, /sin subagentes/);
    assert.match(leer(p.cwd, "AGENTS.md"), /misma conversación/);
  });
  test("gemini: AGENTS.md y comandos con /sdd:<nombre>, sin frases falsas", () => {
    const p = instalado("--integracion", "gemini", "--con-hooks");
    const a = leer(p.cwd, "AGENTS.md");
    assert.match(a, /\/sdd:especificar/);
    assert.match(a, /\/sdd:constitucion/);
    assert.doesNotMatch(a, /\/sdd\.|la skill `sdd-/);
    for (const carpeta of [".gemini/skills", ".gemini/commands"]) for (const [f, t] of textos(p.cwd, carpeta)) assert.doesNotMatch(t, FALSO, f);
    assert.match(leer(p.cwd, ".gemini/commands/sdd/planificar.toml"), /\.gemini\/settings\.json/);
  });
  test("CA-003-05: la sustitución del hook de memoria no niega que exista", async () => {
    const { aplicarConstrucciones } = await import("../core/instalacion/construcciones-claude.js");
    const t = aplicarConstrucciones("Al final, el hook `agent-memory.js` registrará tus cambios.", { prefijo: "$", comandos: [] });
    assert.doesNotMatch(t, /no hay hook de memoria/);
    assert.match(t, /\.sdd\/memoria\//);
    assert.doesNotMatch(aplicarConstrucciones("/effort high", { prefijo: "$", comandos: [] }), /esa orden es de/);
  });
});

/** Enlaces relativos de un Markdown, fuera de bloques y fragmentos de código. Independiente del módulo que los reescribe. */
function enlacesRelativos(/** @type {string} */ md) {
  const sin = md.replace(/\r\n/g, "\n").replace(/^\s*(```|~~~)[\s\S]*?^\s*\1.*$/gm, "").replace(/`[^`\n]*`/g, "x");
  return [...sin.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)/g), ...sin.matchAll(/^\[[^\]^]+\]:\s+<?(\S+?)>?\s*$/gm)]
    .map((m) => m[1]).filter((d) => !/^([a-z][a-z0-9+.-]*:|#)/i.test(d));
}

describe("CA-004: la documentación copiada al proyecto", () => {
  let p = /** @type {{ cwd: string }} */ ({});
  before(() => { p = instalado("--integracion", "codex"); });
  test("es exactamente la lista declarada de documentos de usuario", async () => {
    const { DOCUMENTOS_DE_USUARIO } = await import("../core/instalacion/documentos-usuario.js");
    assert.deepEqual(arbol(join(p.cwd, ".sdd", "docs")).sort(), [...DOCUMENTOS_DE_USUARIO].sort());
    for (const f of DOCUMENTOS_DE_USUARIO) assert.ok(existsSync(join(ROOT, "docs", f)), `docs/${f} no existe`);
    for (const f of ["ANFITRIONES.md", "PRIMEROS-15-MINUTOS.md"]) assert.ok(DOCUMENTOS_DE_USUARIO.includes(f), f);
    for (const f of ["MERCADO-CLASIFICACION.md", "PUBLICO-OBJETIVO.md", "LISTA-PREVIA-BETA.md", "PLAN-AGNOSTICO.md", "ESTADO-ACTUAL.md"]) assert.ok(!DOCUMENTOS_DE_USUARIO.includes(f), f);
  });
  test("todo enlace relativo apunta a un archivo que existe", () => {
    const dir = join(p.cwd, ".sdd", "docs");
    const rotos = arbol(dir).flatMap((f) => enlacesRelativos(readFileSync(join(dir, f), "utf8"))
      .filter((d) => !existsSync(resolve(dirname(join(dir, f)), decodeURIComponent(d.split("#")[0]))))
      .map((d) => `${f} -> ${d}`));
    assert.deepEqual(rotos, []);
  });
  test("la prueba de la prueba: detecta un enlace y no mira el código", () => {
    assert.deepEqual(enlacesRelativos("[a](no.md) `[b](tampoco.md)` [c](https://x.y) [d](#z)\n```\n[e](f.md)\n```\n"), ["no.md"]);
  });
  test("la reescritura conserva lo copiado, deja como texto lo demás y no toca el código", async () => {
    const { reescribirEnlaces } = await import("../core/instalacion/documentos-usuario.js");
    const t = reescribirEnlaces("Ver [guía](configuration.md#x), [estado](ESTADO-ACTUAL.md), [../SECURITY.md](../SECURITY.md) y `[no](ESTADO-ACTUAL.md)`.\n", ["configuration.md"]);
    assert.match(t, /\[guía\]\(configuration\.md#x\)/);
    assert.match(t, /estado \(en el repositorio de Fragua: `docs\/ESTADO-ACTUAL\.md`\)/);
    assert.match(t, /`SECURITY\.md` \(en el repositorio de Fragua\)/);
    assert.match(t, /`\[no\]\(ESTADO-ACTUAL\.md\)`/);
  });
  test("CA-004-03: la nota de hooks personalizados no cita documentos que no existen", () => {
    const t = leer(p.cwd, ".sdd/hooks/README.md");
    assert.doesNotMatch(t, /EJEMPLOS\.md|SDD-ES/);
  });
});

describe("CA-005: acoplamientos fuera del guardián", () => {
  test("CA-005-01: sin destino conocido, la estimación de una llamada no nombra un proveedor", async () => {
    const { CicloVerificado } = await import("../core/ciclo/index.js");
    const cwd = temporal("fragua-ciclo-");
    const ciclo = new CicloVerificado(/** @type {any} */ ({ cwd, runId: "r1" }));
    ciclo._abrirIntencion("t", "T1", "k", { modeloAlias: "medio" }, 100);
    const dato = ciclo.diario.intenciones("t", "k")[0].dato;
    assert.equal(dato.proveedor, "desconocido");
    assert.equal(dato.modelo, "medio");
  });
  test("CA-005-02: en un proyecto de Codex, dispatch prepara el contexto para Codex", () => {
    const p = instalado("--integracion", "codex");
    const env = { ...process.env, HOME: p.home, USERPROFILE: p.home };
    for (const k of ["CLAUDE_AGENT_NAME", "CLAUDE_SESSION_ID"]) delete env[k];
    const r = spawnSync(process.execPath, [CLI, "dispatch", "--agente=tester", "--tarea=probar"], { cwd: p.cwd, env, encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /Handoff para Codex CLI/);
    assert.doesNotMatch(r.stdout, /Claude/);
    assert.ok(!existsSync(join(p.cwd, "speckit-handoff")));
  });
});

describe("CA-006-01: los generadores no escriben ante una opción desconocida", () => {
  let raiz = "";
  const SALIDAS = ["skills-generadas", "anfitriones", "guardian/shared/precios-guardian.js"];
  before(() => {
    raiz = temporal("fragua-gen-");
    for (const d of ["scripts", "core", "commands", "agents", "skills"]) cpSync(join(ROOT, d), join(raiz, d), { recursive: true });
    mkdirSync(join(raiz, "guardian", "shared"), { recursive: true });
    writeFileSync(join(raiz, "package.json"), '{"type":"module"}');
  });
  for (const guion of ["generar-skills", "generar-anfitriones", "generar-precios-guardian"]) {
    for (const [args, codigo] of /** @type {const} */ ([[["--verifcar"], 2], [["--verificar", "sobra"], 2], [["--help"], 0]])) {
      test(`${guion} ${args.join(" ")}`, () => {
        const r = spawnSync(process.execPath, [join(raiz, "scripts", `${guion}.mjs`), ...args], { cwd: raiz, encoding: "utf8", timeout: 60_000 });
        assert.equal(r.status, codigo, r.stdout + r.stderr);
        assert.match(r.stdout + r.stderr, codigo === 0 ? /Uso:/ : /opción desconocida/i);
        for (const s of SALIDAS) assert.ok(!existsSync(join(raiz, s)), `${guion} escribió ${s}`);
      });
    }
  }
});

describe("CA-001-04: la referencia de la orden", () => {
  const ref = readFileSync(join(ROOT, "docs", "referencia-cli.md"), "utf8").replace(/\r\n/g, "\n");
  const init = ref.slice(ref.indexOf("### `init`"), ref.indexOf("### `update`"));
  test("documenta --con-mcp, todas las claves, la lista y la fusión de hooks", () => {
    assert.match(init, /--con-mcp/);
    for (const c of CLAVES_PERFIL) assert.ok(init.includes(`\`${c}\``), c);
    assert.match(init, /separad\w+ por comas/);
    assert.match(init, /fusiona/);
    assert.doesNotMatch(init, /Nunca pisa un archivo existente/);
  });
  test("no habla de un modo stub ni de Anthropic como valor supuesto", () => {
    assert.doesNotMatch(ref, /correrá en modo `stub`/);
    assert.doesNotMatch(ref, /sin ninguna, Anthropic/);
  });
});

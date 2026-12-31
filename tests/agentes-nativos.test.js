// @ts-check
/**
 * Plan docs/PLAN-AGNOSTICO.md, F2: agentes en el formato propio de cada herramienta, solo donde está confirmado.
 * Los formatos salen de la documentación oficial leída el 2026-11-11; no se probaron en una herramienta real.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { CLAVES_CON_AGENTE_NATIVO, FORMATOS_NATIVOS, SOLO_LECTURA_CON_SHELL, agenteANativo, cuerpoSinShell, herramientasDe } from "../core/instalacion/agentes-nativos.js";
import { INTEGRACIONES } from "../core/instalacion/herramientas-destino.js";
import { perfilDe } from "../core/enrutador/perfiles.js";
import { AGENTES_SOLO_LECTURA } from "../core/evidencia/guardian-reglas.js";
import { separarCabecera } from "../core/instalacion/skills-de-comandos.js";
import { aClaude, herramientasNeutralesDe } from "../core/instalacion/vocabulario-herramientas.js";
import { ROOT, forge } from "./instalacion-ayudas.js";

const agentes = readdirSync(join(ROOT, "agents")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const comandos = readdirSync(join(ROOT, "commands")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const opciones = { prefijo: "/", comandos };
const texto = (a) => readFileSync(join(ROOT, "agents", a + ".md"), "utf8");
const temporal = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
// Fuente única de «solo lectura»: la lista del guardián (core/evidencia/guardian-reglas.js)
const SOLO_LECTURA = [...AGENTES_SOLO_LECTURA];
const ESCRIBE = ["Write", "Edit", "MultiEdit", "NotebookEdit"];

describe("tabla de formatos", () => {
  test("cada formato cita https y fecha, y es una integración del instalador sin carpeta compartida", () => {
    for (const [clave, f] of Object.entries(FORMATOS_NATIVOS)) {
      // Antigravity aún no está en el catálogo heredado del instalador (lo añade la entrega del instalador invertido): basta con su perfil
      assert.ok(Object.hasOwn(INTEGRACIONES, clave) || perfilDe(clave), clave);
      assert.match(f.fuente, /^https:\/\//, clave);
      assert.match(f.consultado, /^2026-1[12]-\d\d$/, clave);
      assert.ok(!f.carpeta.startsWith("/") && !f.carpeta.includes(".."), clave);
    }
    assert.deepEqual([...CLAVES_CON_AGENTE_NATIVO].sort(), ["antigravity", "codex", "copilot", "cursor", "gemini", "kiro", "opencode"]);
  });
  test("sin formato confirmado devuelve null (Windsurf, carpeta común, genérica, Claude)", () => {
    for (const c of ["windsurf", "agents", "generica", "claude"]) assert.equal(agenteANativo(c, "revisor", texto("revisor"), opciones), null, c);
  });
});

describe("agenteANativo", () => {
  test("Copilot: .agent.md con name, description y tools como alias documentados", () => {
    const r = /** @type {any} */ (agenteANativo("copilot", "revisor", texto("revisor"), opciones));
    assert.equal(r.ruta, ".github/agents/revisor.agent.md");
    const { campos } = separarCabecera(r.contenido);
    assert.equal(campos.get("name"), '"revisor"');
    assert.equal(campos.get("tools"), '["read","search","execute"]');
    assert.ok(!/^model:/m.test(r.contenido), "sin model: los valores no están documentados");
  });
  test("Cursor: readonly solo para los agentes sin herramientas de escritura", () => {
    for (const a of agentes) {
      const r = /** @type {any} */ (agenteANativo("cursor", a, texto(a), opciones));
      assert.match(r.contenido, new RegExp(`^readonly: ${SOLO_LECTURA.includes(a) ? "true" : "false"}$`, "m"), a);
      assert.match(r.contenido, /^model: inherit$/m);
    }
  });
  test("opencode: mode subagent y permisos edit/shell denegados cuando faltan las herramientas", () => {
    const lectura = /** @type {any} */ (agenteANativo("opencode", "revisor", texto("revisor"), opciones));
    assert.match(lectura.contenido, /mode: subagent/);
    assert.match(lectura.contenido, /action: edit\n\s+resource: "\*"\n\s+effect: deny/);
    const escribe = /** @type {any} */ (agenteANativo("opencode", "tester", texto("tester"), opciones));
    assert.ok(!/action: edit/.test(escribe.contenido));
  });
  test("Kiro: JSON válido con prompt; las herramientas se traducen a read, write y shell", () => {
    for (const a of agentes) {
      const r = /** @type {any} */ (agenteANativo("kiro", a, texto(a), opciones));
      const j = JSON.parse(r.contenido);
      assert.equal(j.name, a);
      assert.ok(j.prompt.length > 100, a);
      assert.ok(j.tools.every((/** @type {string} */ t) => ["read", "write", "shell"].includes(t)), a);
    }
  });
  test("Kiro y Copilot nunca dan MÁS herramientas que el agente original", () => {
    for (const a of SOLO_LECTURA) {
      const k = JSON.parse(/** @type {any} */ (agenteANativo("kiro", a, texto(a), opciones)).contenido);
      assert.ok(!k.tools.includes("write"), `kiro ${a}`);
      const c = /** @type {any} */ (agenteANativo("copilot", a, texto(a), opciones)).contenido;
      assert.ok(!/"edit"/.test(c), `copilot ${a}`);
    }
  });
  test("Gemini: genera los 18 con herramientas de la lista confirmada el 2026-11-11 (geminicli.com/docs/tools)", () => {
    const CONFIRMADAS = ["read_file", "write_file", "replace", "glob", "grep_search", "run_shell_command", "web_fetch", "google_web_search"];
    for (const a of agentes) {
      const r = /** @type {any} */ (agenteANativo("gemini", a, texto(a), opciones));
      assert.equal(r.ruta, `.gemini/agents/${a}.md`, a);
      const tools = [...r.contenido.matchAll(/^ {2}- (\S+)$/gm)].map((/** @type {RegExpMatchArray} */ m) => m[1]);
      assert.ok(tools.length > 0 && tools.every((t) => CONFIRMADAS.includes(t)), `${a}: ${tools}`);
      assert.match(r.contenido, /^kind: local$/m);
    }
  });
  test("Gemini: un agente que escribe recibe write_file, y replace si declara Edit; uno de solo lectura, ninguna", () => {
    const tester = /** @type {any} */ (agenteANativo("gemini", "tester", texto("tester"), opciones)).contenido;
    assert.match(tester, /^ {2}- write_file$/m);
    assert.ok(!/^ {2}- replace$/m.test(tester), "tester declara Write pero no Edit: no recibe replace");
    const conEdit = "---\nname: x\ndescription: d\ntools: [\"Read\", \"Edit\"]\n---\ncuerpo\n";
    assert.match(/** @type {any} */ (agenteANativo("gemini", "x", conEdit, opciones)).contenido, /^ {2}- replace$/m);
    for (const a of SOLO_LECTURA) {
      const c = /** @type {any} */ (agenteANativo("gemini", a, texto(a), opciones)).contenido;
      assert.ok(!/^ {2}- (write_file|replace)$/m.test(c), a);
    }
  });
  test("Codex: TOML con los tres campos obligatorios; solo lectura va como instrucción", () => {
    for (const a of agentes) {
      const r = /** @type {any} */ (agenteANativo("codex", a, texto(a), opciones));
      assert.equal(r.ruta, `.codex/agents/${a}.toml`);
      assert.match(r.contenido, /^name = "/m);
      assert.match(r.contenido, /^description = "/m);
      assert.match(r.contenido, /^developer_instructions = ('''|""")\n/m);
      assert.equal(/solo lectura/.test(r.contenido), SOLO_LECTURA.includes(a), a);
    }
  });
  test("Codex: un cuerpo con ''' o barras se escapa en cadena básica", () => {
    const t = "---\nname: x\ndescription: d\ntools: [\"Read\"]\n---\nUsa ''' y \\n y \"\"\" aquí\n";
    const r = /** @type {any} */ (agenteANativo("codex", "x", t, opciones));
    assert.match(r.contenido, /developer_instructions = """\n/);
    assert.ok(r.contenido.includes('\\"\\"\\"') && r.contenido.includes("\\\\n"));
  });
  test("el cuerpo se adapta: sin «Claude Code» ni órdenes /sdd.x sin traducir", () => {
    for (const c of CLAVES_CON_AGENTE_NATIVO) {
      for (const a of agentes) {
        const r = /** @type {any} */ (agenteANativo(c, a, texto(a), { prefijo: "$", comandos }));
        if ("omitido" in r) continue;
        assert.ok(!/Claude Code|agent-memory\.js/.test(r.contenido), `${c}/${a}`);
      }
    }
  });
});

// Spec 2026-12-03-antigravity-y-mcp, requisito 003. Vocabulario: documentación oficial de Antigravity leída el 2026-12-03
// (subagents y hooks: read_file, write_file, edit_file, run_command); sin probar en la herramienta.
describe("Antigravity (CA-003-01 a CA-003-04)", () => {
  const CONFIRMADAS = ["read_file", "write_file", "edit_file", "run_command"];
  const generar = (/** @type {string} */ a) => /** @type {any} */ (agenteANativo("antigravity", a, texto(a), opciones));
  const herramientasDeSalida = (/** @type {string} */ contenido) => [...contenido.matchAll(/^ {2}- (\S+)$/gm)].map((m) => m[1]);

  test("genera los 18 en .agents/agents/<nombre>.md con name, description y solo herramientas confirmadas", () => {
    for (const a of agentes) {
      const r = generar(a);
      assert.equal(r.ruta, `.agents/agents/${a}.md`, a);
      const { campos } = separarCabecera(r.contenido);
      assert.equal(campos.get("name"), a);
      assert.ok((campos.get("description") ?? "").length > 10, a);
      const t = herramientasDeSalida(r.contenido);
      assert.ok(t.length > 0 && t.every((x) => CONFIRMADAS.includes(x)), `${a}: ${t}`);
    }
  });
  test("model: inherit y commandExecutionPolicy: sandbox (el valor por defecto documentado); sin skills ni mcpServers", () => {
    for (const a of agentes) {
      const c = generar(a).contenido;
      assert.match(c, /^model: inherit$/m, a);
      assert.match(c, /^commandExecutionPolicy: sandbox$/m, a);
      assert.match(c, /^subagent: true$/m, a);
      assert.match(c, /^mainAgent: false$/m, a);
      assert.ok(!/^(skills|mcpServers|plugins):/m.test(c), a);
    }
  });
  test("nunca da más que el original: solo lectura sin write_file/edit_file; sin terminal sin run_command; con terminal lo conserva", () => {
    for (const a of SOLO_LECTURA) {
      const t = herramientasDeSalida(generar(a).contenido);
      assert.ok(!t.includes("write_file") && !t.includes("edit_file"), `${a}: ${t}`);
      if (!Object.hasOwn(SOLO_LECTURA_CON_SHELL, a)) assert.ok(!t.includes("run_command"), `${a}: ${t}`);
    }
    for (const a of Object.keys(SOLO_LECTURA_CON_SHELL)) assert.ok(herramientasDeSalida(generar(a).contenido).includes("run_command"), a);
  });
  test("traducción: Read→read_file, Write→write_file, Edit y MultiEdit→edit_file, Bash→run_command; Grep, Glob, WebFetch y Task se omiten", () => {
    const t = "---\nname: x\ndescription: d\ntools: [\"Read\", \"Grep\", \"Glob\", \"Write\", \"Edit\", \"MultiEdit\", \"Bash\", \"WebFetch\", \"Task\"]\n---\ncuerpo\n";
    const r = /** @type {any} */ (agenteANativo("antigravity", "x", t, opciones));
    assert.deepEqual(herramientasDeSalida(r.contenido).sort(), ["edit_file", "read_file", "run_command", "write_file"]);
    assert.ok(!/grep|glob|web_fetch|search_web|invoke_subagent/.test(r.contenido.split("---")[1]));
  });
  test("sin ninguna herramienta traducible el agente no se genera y se dice por qué", () => {
    const t = "---\nname: x\ndescription: d\ntools: [\"Grep\", \"Glob\"]\n---\ncuerpo\n";
    const r = /** @type {any} */ (agenteANativo("antigravity", "x", t, opciones));
    assert.match(r.omitido, /Antigravity/);
  });
  test("la fila de FORMATOS_NATIVOS coincide con el perfil y cita la documentación de subagentes", () => {
    const f = FORMATOS_NATIVOS.antigravity;
    assert.equal(f.carpeta, perfilDe("antigravity")?.agentes.carpeta);
    assert.equal(perfilDe("antigravity")?.agentes.formato, "antigravity");
    assert.equal(f.extension, ".md");
    assert.match(f.fuente, /antigravity\.google\/docs\/subagents/);
    assert.match(f.nota, /Grep|búsqueda/);
  });
});

describe("agentes de solo lectura sin terminal (fuera de Claude Code no hay guardián)", () => {
  const conShell = Object.keys(SOLO_LECTURA_CON_SHELL);
  const sinShell = SOLO_LECTURA.filter((a) => !conShell.includes(a));

  test("la lista de excepciones es exactamente revisor e investigador, son de solo lectura y cada una trae su motivo", () => {
    assert.deepEqual([...conShell].sort(), ["investigador", "revisor"]);
    for (const a of conShell) {
      assert.ok(SOLO_LECTURA.includes(a), a);
      assert.ok(SOLO_LECTURA_CON_SHELL[a].length > 20, `${a}: motivo`);
    }
  });
  test("los motivos son ciertos: esos agentes ejecutan de verdad lo que dice su motivo", () => {
    assert.match(texto("revisor"), /npx jest|pytest/);
    assert.match(texto("investigador"), /node --version/);
  });
  test("los demás agentes de solo lectura solo usaban el shell para leer o anexar a la memoria compartida", () => {
    const EJECUTA = /\b(npx|npm|pytest|jest|git|node --version|python --version)\b/;
    for (const a of sinShell) {
      const bloques = [...texto(a).matchAll(/```bash\r?\n([\s\S]*?)```/g)].map((m) => m[1]).join("\n");
      const comandos = bloques.split(/\r?\n/).filter((l) => l.trim() && !l.trim().startsWith("#"));
      assert.ok(!comandos.some((l) => EJECUTA.test(l)), `${a} ejecuta algo más que lectura`);
    }
  });
  test("en ningún formato nativo reciben shell ni escritura", () => {
    for (const a of sinShell) {
      const kiro = JSON.parse(/** @type {any} */ (agenteANativo("kiro", a, texto(a), opciones)).contenido);
      assert.ok(!kiro.tools.includes("shell") && !kiro.tools.includes("write"), `kiro ${a}`);
      const copilot = /** @type {any} */ (agenteANativo("copilot", a, texto(a), opciones)).contenido;
      assert.ok(!/"execute"|"edit"/.test(copilot), `copilot ${a}`);
      const gemini = /** @type {any} */ (agenteANativo("gemini", a, texto(a), opciones)).contenido;
      assert.ok(!/run_shell_command|write_file|^ {2}- replace$/m.test(gemini), `gemini ${a}`);
      const opencode = /** @type {any} */ (agenteANativo("opencode", a, texto(a), opciones)).contenido;
      assert.match(opencode, /action: shell\n\s+resource: "\*"\n\s+effect: deny/, `opencode ${a}`);
    }
  });
  test("los que conservan el shell lo mantienen, salvo en opencode (D6), y siguen sin poder escribir archivos", () => {
    for (const a of conShell) {
      assert.match(/** @type {any} */ (agenteANativo("copilot", a, texto(a), opciones)).contenido, /"execute"/, a);
      assert.match(/** @type {any} */ (agenteANativo("gemini", a, texto(a), opciones)).contenido, /run_shell_command/, a);
      assert.ok(/```bash/.test(/** @type {any} */ (agenteANativo("cursor", a, texto(a), opciones)).contenido), `${a}: conserva sus bloques bash`);
    }
  });
  test("el cuerpo nativo sin terminal no tiene bloques bash ni escrituras por heredoc, y no dice 'anota en memoria'", () => {
    for (const a of sinShell) {
      for (const c of CLAVES_CON_AGENTE_NATIVO) {
        const cuerpo = /** @type {any} */ (agenteANativo(c, a, texto(a), opciones)).contenido;
        assert.ok(!/```bash/.test(cuerpo), `${c}/${a}: bloque bash`);
        assert.ok(!/cat\s*>>/.test(cuerpo), `${c}/${a}: escribe por la terminal`);
        assert.ok(!/anota tus decisiones en `\.sdd\/memoria/.test(cuerpo), `${c}/${a}`);
      }
    }
  });
  test("arquitecto y critico devuelven sus decisiones en la respuesta en vez de anexarlas por la terminal", () => {
    for (const a of ["arquitecto", "critico"]) {
      const cuerpo = /** @type {any} */ (agenteANativo("cursor", a, texto(a), opciones)).contenido;
      assert.match(cuerpo, /incluye al final de tu respuesta este bloque/);
      assert.match(cuerpo, /decisiones-clave\.md/);
      assert.ok(!/\$\(date/.test(cuerpo), a);
    }
  });

  describe("cuerpoSinShell", () => {
    test("un bloque de lectura pasa a lista de archivos; las rutas con ${SPEC_ID} se nombran de forma neutral", () => {
      const r = cuerpoSinShell("Antes:\n```bash\n# cabecera\nSPEC_ID=$(grep x)\ncat .sdd/estado.json 2>/dev/null\n[ -n \"$SPEC_ID\" ] && cat \".sdd/especificaciones/${SPEC_ID}/spec.md\" 2>/dev/null | head -5\nfind src -maxdepth 2 -type d 2>/dev/null | head -20\n```\nDespués");
      assert.ok(!/```bash/.test(r));
      assert.match(r, /- `\.sdd\/estado\.json`/);
      assert.match(r, /- `\.sdd\/especificaciones\/<id-spec-activa>\/spec\.md`/);
      assert.match(r, /- buscar o listar: `find src -maxdepth 2 -type d`/);
      assert.match(r, /^Después$/m);
    });
    test("un texto sin bloques bash no cambia", () => {
      assert.equal(cuerpoSinShell("Solo prosa.\n```js\nx\n```\n"), "Solo prosa.\n```js\nx\n```\n");
    });
    test("un comando que EJECUTA algo (pruebas, linters, versiones) no pasa a lista de lectura: se dice que no se puede ejecutar", () => {
      const r = cuerpoSinShell("TS/JS:\n```bash\nnpx jest --coverage 2>/dev/null | tail -20\n```\nPython:\n```bash\npython -m pytest tests/ -v\n```");
      assert.ok(!/```bash|npx jest|pytest/.test(r), r);
      assert.match(r, /pruebas no ejecutadas/);
      const mixto = cuerpoSinShell("```bash\nnode --version 2>/dev/null; python --version 2>/dev/null\ncat .nvmrc 2>/dev/null\n```");
      assert.match(mixto, /- `\.nvmrc`/);
      assert.ok(!/node --version/.test(mixto), mixto);
      assert.match(mixto, /no se pueden ejecutar comandos/);
    });
    test("el heredoc de anexo se convierte en plantilla sin fecha del sistema", () => {
      const r = cuerpoSinShell("```bash\nmkdir -p a\ncat >> a/b.md << EOF\n\n## $(date -u +%Y) — x\n- Decisión: d\nEOF\n```");
      assert.match(r, /registre en `a\/b\.md`/);
      assert.match(r, /## <fecha UTC> — x/);
      assert.ok(!/EOF|cat >>/.test(r));
    });
  });
});

describe("forge init escribe los agentes nativos", () => {
  /** @type {Record<string, [string, string, number]>} */
  const esperado = {
    copilot: [".github/agents", ".agent.md", 18], cursor: [".cursor/agents", ".md", 18], codex: [".codex/agents", ".toml", 18],
    opencode: [".opencode/agents", ".md", 18], kiro: [".kiro/agents", ".json", 18], gemini: [".gemini/agents", ".md", 18],
  };
  for (const [clave, [carpeta, ext, n]] of Object.entries(esperado)) {
    test(`${clave}: ${n} agentes en ${carpeta}; una segunda pasada no avisa; un archivo ajeno no se pisa`, () => {
      const cwd = temporal("forge-an-"), home = temporal("forge-an-h-");
      // Los 18 agentes son de la instalación completa
      const r = forge(cwd, home, "init", "--integracion", clave, "--perfil", "completo");
      assert.equal(r.status, 0, r.salida);
      const lista = readdirSync(join(cwd, ...carpeta.split("/"))).filter((x) => x.endsWith(ext));
      assert.equal(lista.length, n);
      assert.match(r.salida, new RegExp(`Agentes nativos de .*: ${n} en`));
      const r2 = forge(cwd, home, "update");
      assert.equal(r2.status, 0, r2.salida);
      assert.ok(!/no es de Fragua, no se pisa/.test(r2.salida), r2.salida);
    });
  }
  test("un archivo ajeno con el mismo nombre en una instalación nueva no se pisa", () => {
    const cwd = temporal("forge-an-"), home = temporal("forge-an-h-");
    mkdirSync(join(cwd, ".cursor", "agents"), { recursive: true });
    writeFileSync(join(cwd, ".cursor", "agents", "revisor.md"), "MIO\n");
    const r = forge(cwd, home, "init", "--integracion", "cursor", "--perfil", "completo");
    assert.equal(r.status, 0, r.salida);
    assert.equal(readFileSync(join(cwd, ".cursor", "agents", "revisor.md"), "utf8"), "MIO\n");
    assert.match(r.salida, /no es de Fragua, no se pisa/);
  });
  test("Windsurf y la genérica no generan agentes nativos y lo dicen", () => {
    const cwd = temporal("forge-an-"), home = temporal("forge-an-h-");
    const r = forge(cwd, home, "init", "--integracion", "windsurf", "--detalle");
    assert.equal(r.status, 0, r.salida);
    assert.match(r.salida, /Agentes nativos: no se generan/);
    assert.ok(!existsSync(join(cwd, ".windsurf", "agents")));
  });
});

describe("una sola fuente de «solo lectura»", () => {
  test("la lista del guardián nombra solo agentes que existen y es la que usa pre-tool-guard.js", () => {
    for (const a of SOLO_LECTURA) assert.ok(agentes.includes(a), `${a} no existe en agents/`);
    const guardian = readFileSync(join(ROOT, "guardian", "pre-tool-guard.js"), "utf8");
    assert.ok(guardian.includes("new Set(AGENTES_SOLO_LECTURA)"), "el guardián importa la lista, no la duplica");
    assert.ok(!guardian.includes("'disenador-api'"), "el guardián no repite nombres de agentes");
  });
  test("ningún agente de solo lectura declara herramientas de escritura en su cabecera (18 agentes cruzados)", () => {
    assert.equal(agentes.length, 18);
    for (const a of agentes) {
      const declaradas = aClaude(herramientasNeutralesDe(separarCabecera(texto(a)).campos).neutrales);
      if (SOLO_LECTURA.includes(a)) assert.deepEqual(declaradas.filter((h) => ESCRIBE.includes(h)), [], `${a} es de solo lectura pero declara escritura`);
    }
  });
  test("ningún formato nativo da herramientas de escritura a un agente de solo lectura, ni aunque la cabecera las declarara", () => {
    // Una cabecera que declara escritura no debe llegar a ningún destino: se compara con la misma cabecera sin ella
    for (const a of SOLO_LECTURA) {
      const conEscritura = texto(a).replace(/^herramientas:.*$/m, 'herramientas: ["leer", "escribir", "editar", "buscar", "terminal"]');
      const sinEscritura = texto(a).replace(/^herramientas:.*$/m, 'herramientas: ["leer", "buscar", "terminal"]');
      for (const clave of CLAVES_CON_AGENTE_NATIVO) {
        const r = agenteANativo(clave, a, conEscritura, opciones);
        const base = agenteANativo(clave, a, sinEscritura, opciones);
        assert.deepEqual(r, base, `${clave}/${a}: la escritura declarada no debe cambiar el resultado`);
        if (r && "contenido" in r && clave === "cursor") assert.match(r.contenido, /^readonly: true$/m, `${clave}/${a}`);
      }
    }
  });
});

// Spec 2026-12-06-agnosticismo-y-contexto-medible, CA-002-02: la restricción la impone también la propia herramienta
// (edición Y terminal). Decisión D6: revisor e investigador conservan la terminal en los demás formatos, pero no en opencode,
// porque no está confirmado que el guardián (una extensión) vea las llamadas de los subagentes (fallo upstream #5894, citado en la auditoría).
describe('CA-002-02: en opencode todo agente de solo lectura tiene denegadas la edición y la terminal', () => {
  for (const nombre of AGENTES_SOLO_LECTURA) {
    test(nombre, () => {
      const texto = readFileSync(new URL(`../agents/${nombre}.md`, import.meta.url), 'utf8');
      const r = /** @type {any} */ (agenteANativo('opencode', nombre, texto, opciones));
      // Forma de la versión 2 (`permissions`)
      assert.match(r.contenido, /- action: edit\r?\n\s+resource: "\*"\r?\n\s+effect: deny/);
      assert.match(r.contenido, /- action: shell\r?\n\s+resource: "\*"\r?\n\s+effect: deny/);
      // Forma de la versión 1 (`permission`; la terminal es `bash`)
      assert.match(r.contenido, /permission:\r?\n\s+edit: deny/);
      assert.match(r.contenido, /^ {2}bash: deny$/m);
    });
  }
  test('la excepción de la terminal (revisor, investigador) es solo de los demás formatos, no de opencode', () => {
    for (const a of Object.keys(SOLO_LECTURA_CON_SHELL)) {
      assert.match(/** @type {any} */ (agenteANativo('copilot', a, texto(a), opciones)).contenido, /"execute"/, a);
      assert.doesNotMatch(/** @type {any} */ (agenteANativo('opencode', a, texto(a), opciones)).contenido, /```bash/, a);
    }
  });
  test('revisor sin terminal informa «pruebas no ejecutadas» y no manda ejecutar jest ni pytest', () => {
    const c = /** @type {any} */ (agenteANativo('opencode', 'revisor', texto('revisor'), opciones)).contenido;
    assert.match(c, /pruebas no ejecutadas/);
    assert.doesNotMatch(c, /npx jest|python -m pytest/);
  });
  test('ningún agente de agents/ queda en opencode con terminal si es de solo lectura, ni con edición si no la declara', () => {
    for (const a of agentes) {
      const c = /** @type {any} */ (agenteANativo('opencode', a, texto(a), opciones)).contenido;
      const declaradas = aClaude(herramientasNeutralesDe(separarCabecera(texto(a)).campos).neutrales);
      const escribe = !SOLO_LECTURA.includes(a) && declaradas.some((h) => ESCRIBE.includes(h));
      const shell = !SOLO_LECTURA.includes(a) && declaradas.some((h) => h === "Bash" || h === "PowerShell");
      assert.equal(/- action: edit/.test(c), !escribe, `${a}: edición`);
      assert.equal(/- action: shell/.test(c), !shell, `${a}: terminal`);
    }
  });
});

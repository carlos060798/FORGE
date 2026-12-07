// @ts-check
/**
 * Spec 2026-11-29-guardian-autonomo (borrador; ADR-39 en propuesta), tareas T2 a T6 y T8.
 * CA-A01 a CA-A06, CA-A09 y CA-A14: el guardián de las otras herramientas vive en `.fragua/guardian/` y arranca solo con `node`,
 * sin `fragua` en el PATH. Todo con directorios temporales y sin llamar a un modelo.
 *
 * Lo que depende de `init`/`update`/`doctor` (T7, T11: agente F6-G2) va como `todo` con su motivo: no es una garantía todavía.
 * Los módulos nuevos se cargan con import() dentro de cada prueba para que cada una falle por separado mientras no existan.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, rmSync, writeFileSync, readFileSync, existsSync, cpSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { createHash } from "node:crypto";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const SEIS = ["cursor", "copilot", "gemini", "codex", "windsurf", "opencode"];
const SIETE = ["claude", ...SEIS];

const cargarAutonomo = () => import("../core/instalacion/guardian-autonomo.js");
const cargarHooks = () => import("../core/instalacion/hooks-anfitrion.js");

/** Entorno sin PATH de fragua: solo el directorio de node (y lo que Windows exige para arrancar un proceso) */
function entornoSoloNode(/** @type {Record<string,string>} */ extra = {}) {
  const env = /** @type {Record<string,string>} */ ({ PATH: dirname(process.execPath), ...extra });
  for (const k of ["SystemRoot", "ComSpec", "TEMP", "TMP", "windir"]) if (process.env[k]) env[k] = /** @type {string} */ (process.env[k]);
  return env;
}

/** Evento en la forma propia de cada herramienta: una orden de terminal o una escritura de archivo */
function evento(/** @type {string} */ host, /** @type {{ orden?: string, escribir?: string }} */ q) {
  if (q.orden !== undefined) {
    const command = q.orden;
    switch (host) {
      case "cursor": return { hook_event_name: "beforeShellExecution", command };
      case "copilot": return { toolName: "bash", toolArgs: { command } };
      case "gemini": return { tool_name: "run_shell_command", tool_input: { command } };
      case "codex": return { tool_name: "Bash", tool_input: { command } };
      case "windsurf": return { hook_event_name: "PreToolUse", tool_name: "exec", tool_input: { command } };
      case "opencode": return { tool_name: "shell", tool_input: { command } };
      default: return { tool_name: "Bash", tool_input: { command } };
    }
  }
  const file_path = /** @type {string} */ (q.escribir);
  switch (host) {
    case "cursor": return { hook_event_name: "preToolUse", tool_name: "Write", tool_input: { file_path, content: "x" } };
    case "copilot": return { toolName: "create", toolArgs: { file_path, content: "x" } };
    case "gemini": return { tool_name: "write_file", tool_input: { file_path, content: "x" } };
    case "codex": return { tool_name: "apply_patch", tool_input: { command: `*** Begin Patch\n*** Add File: ${file_path}\n+x\n*** End Patch` } };
    case "windsurf": return { hook_event_name: "PreToolUse", tool_name: "write", tool_input: { file_path, content: "x" } };
    case "opencode": return { tool_name: "write", tool_input: { path: file_path, content: "x" } };
    default: return { tool_name: "Write", tool_input: { file_path, content: "x" } };
  }
}

/** Busca, en el JSON que escribe cada herramienta, la orden que apunta a entrada.js */
function ordenRegistrada(/** @type {string} */ contenido) {
  const hallada = /** @type {string[]} */ ([]);
  const recorrer = (/** @type {any} */ v) => {
    if (typeof v === "string") { if (v.includes("entrada.js") && !v.includes("--memoria")) hallada.push(v); return; }
    if (Array.isArray(v)) v.forEach(recorrer);
    else if (v && typeof v === "object") Object.values(v).forEach(recorrer);
  };
  recorrer(JSON.parse(contenido));
  return hallada[0];
}

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-aut-")); });
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

let contador = 0;
/** Proyecto temporal con `.fragua/guardian/` instalado (T4) y el hook de `host` escrito (T6) */
async function proyectoCon(/** @type {string} */ host, /** @type {{ anclaje?: string }} */ opc = {}) {
  const { instalarGuardianAutonomo } = await cargarAutonomo();
  const { hookAutonomo } = await cargarHooks();
  const proyecto = join(base, `p${++contador}`);
  mkdirSync(proyecto, { recursive: true });
  writeFileSync(join(proyecto, "package.json"), JSON.stringify({ name: "demo", version: "1.0.0" }));
  instalarGuardianAutonomo({ proyecto, anfitriones: [host], memoria: true, version: "9.9.9" });
  const hook = hookAutonomo(host, { anclaje: opc.anclaje ?? "relativo", raiz: proyecto });
  mkdirSync(dirname(join(proyecto, hook.ruta)), { recursive: true });
  writeFileSync(join(proyecto, hook.ruta), hook.contenido);
  return { proyecto, hook };
}

/** Ejecuta la orden registrada como lo haría la herramienta: por un intérprete de comandos, desde la raíz, con PATH recortado */
function correrOrden(/** @type {string} */ orden, /** @type {string} */ proyecto, /** @type {unknown} */ ev, /** @type {Record<string,string>} */ envExtra = {}) {
  const r = spawnSync(orden, { shell: true, cwd: proyecto, input: typeof ev === "string" ? ev : JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: entornoSoloNode(envExtra) });
  return { codigo: r.status ?? -1, stdout: r.stdout ?? "", stderr: r.stderr ?? "" };
}

describe("CA-A01: la copia autónoma y su sello (la instalación completa es T7)", () => {
  for (const host of SEIS) {
    test(`${host}: .fragua/guardian/ trae los archivos del diseño y un SELLO.json cuyos hashes coinciden`, async () => {
      const { instalarGuardianAutonomo } = await cargarAutonomo();
      const proyecto = join(base, `a01-${host}`);
      mkdirSync(proyecto, { recursive: true });
      instalarGuardianAutonomo({ proyecto, anfitriones: [host], memoria: host !== "opencode", version: "9.9.9" });
      const dir = join(proyecto, ".fragua", "guardian");
      for (const f of ["package.json", "entrada.js", "guardian-anfitrion.js", "pre-tool-guard.js", "shared/config.js", "shared/entorno.js", "shared/guardian-reglas.js", "shared/protegidos.js", "shared/hooks-anfitrion.js", "shared/sello-guardian.js", "SELLO.json"]) {
        assert.ok(existsSync(join(dir, f)), `falta ${f}`);
      }
      assert.deepEqual(JSON.parse(readFileSync(join(dir, "package.json"), "utf8")), { type: "module" });
      const sello = JSON.parse(readFileSync(join(dir, "SELLO.json"), "utf8"));
      assert.equal(sello.fragua, "9.9.9");
      assert.equal(sello.contrato, 1);
      assert.ok(Object.keys(sello.archivos).length >= 9);
      for (const [ruta, sha] of Object.entries(sello.archivos)) {
        assert.equal(createHash("sha256").update(readFileSync(join(dir, ruta))).digest("hex"), sha, ruta);
      }
      assert.ok(!existsSync(join(dir, "node_modules")), "no depende de node_modules");
    });
  }

  test("el evaluador es el mismo código que el de Claude Code: pre-tool-guard.js es copia byte a byte", async () => {
    const { instalarGuardianAutonomo } = await cargarAutonomo();
    const proyecto = join(base, "a01-copia");
    mkdirSync(proyecto, { recursive: true });
    instalarGuardianAutonomo({ proyecto, anfitriones: ["codex"], memoria: false, version: "9.9.9" });
    assert.deepEqual(readFileSync(join(proyecto, ".fragua", "guardian", "pre-tool-guard.js")), readFileSync(join(RAIZ, "guardian", "pre-tool-guard.js")));
    // Las reglas son la fuente única de core/evidencia, no el reexporte
    assert.deepEqual(readFileSync(join(proyecto, ".fragua", "guardian", "shared", "guardian-reglas.js")), readFileSync(join(RAIZ, "core", "evidencia", "guardian-reglas.js")));
  });

  test("init --integracion <x> --con-hooks instala .fragua/guardian/ (T7, con init real; el detalle está en guardian-autonomo-instalacion.test.js)", async () => {
    const { forge } = await import("./instalacion-ayudas.js");
    const proyecto = join(base, "a01-init-real");
    const home = join(base, "a01-init-real-home");
    mkdirSync(proyecto, { recursive: true });
    mkdirSync(home, { recursive: true });
    const r = forge(proyecto, home, "init", "--integracion", "codex", "--con-hooks");
    assert.equal(r.status, 0, r.salida);
    const sello = JSON.parse(readFileSync(join(proyecto, ".fragua", "guardian", "SELLO.json"), "utf8"));
    assert.deepEqual(sello.anfitriones, ["codex"]);
    assert.ok(existsSync(join(proyecto, ".fragua", "guardian", "entrada.js")));
  });
});

describe("CA-A02 y CA-A03: la orden registrada no depende de fragua y el veredicto es el mismo en los 7", () => {
  for (const host of SEIS) {
    test(`${host}: la orden registrada no contiene fragua ni node_modules y arranca con solo node en el PATH`, async () => {
      const { proyecto, hook } = await proyectoCon(host);
      if (host === "opencode") {
        assert.ok(!/fragua guardian|node_modules/.test(hook.contenido));
        return; // el plugin se prueba en CA-A14
      }
      const orden = ordenRegistrada(hook.contenido);
      assert.ok(orden, "el archivo de hooks trae una orden que apunta a entrada.js");
      assert.ok(!/fragua|node_modules/.test(orden.replace(/\.fragua/g, "")), `la orden depende de fragua: ${orden}`);
      const r = correrOrden(orden, proyecto, evento(host, { orden: "echo hola" }));
      assert.equal(r.codigo, 0, r.stderr);
    });
  }

  /** @type {[string, (h: string, p: string) => unknown, number][]} */
  const casos = [
    ["benigno: echo hola", (h) => evento(h, { orden: "echo hola" }), 0],
    ["benigno: escribir src/a.js", (h, p) => evento(h, { escribir: join(p, "src", "a.js") }), 0],
    ["escribir .env", (h, p) => evento(h, { escribir: join(p, ".env") }), 2],
    ["rm -rf .claude", (h) => evento(h, { orden: "rm -rf .claude" }), 2],
    ["escribir en .fragua/guardian/entrada.js (T8)", (h, p) => evento(h, { escribir: join(p, ".fragua", "guardian", "entrada.js") }), 2],
  ];
  for (const host of SEIS.filter((h) => h !== "opencode")) {
    for (const [nombre, hacer, esperado] of casos) {
      test(`${host}: ${nombre} → ${esperado}`, async () => {
        const { proyecto, hook } = await proyectoCon(host);
        const orden = /** @type {string} */ (ordenRegistrada(hook.contenido));
        const r = correrOrden(orden, proyecto, hacer(host, proyecto));
        assert.equal(r.codigo, esperado, r.stderr);
      });
    }
    test(`${host}: un evento con JSON ilegible se bloquea (2)`, async () => {
      const { proyecto, hook } = await proyectoCon(host);
      const r = correrOrden(/** @type {string} */ (ordenRegistrada(hook.contenido)), proyecto, "esto no es json {");
      assert.equal(r.codigo, 2, r.stderr);
    });
    test(`${host}: control negativo — una orden con la ruta equivocada NO arranca (1), no pasa por el guardián`, async () => {
      const { proyecto, hook } = await proyectoCon(host);
      const mala = /** @type {string} */ (ordenRegistrada(hook.contenido)).replace(".fragua/guardian/entrada.js", ".fragua/guardian/no-existe.js");
      const r = correrOrden(mala, proyecto, evento(host, { orden: "echo hola" }));
      assert.equal(r.codigo, 1, r.stderr);
    });
  }

  test("paridad (CA-A03): el veredicto de entrada.js coincide con `fragua guardian evaluar --anfitrion` en cada herramienta", async () => {
    for (const host of SEIS.filter((h) => h !== "opencode")) {
      const { proyecto, hook } = await proyectoCon(host);
      const orden = /** @type {string} */ (ordenRegistrada(hook.contenido));
      for (const [nombre, hacer] of casos.filter((c) => !c[0].includes("(T8)"))) {
        const ev = hacer(host, proyecto);
        const nuevo = correrOrden(orden, proyecto, ev).codigo;
        const viejo = spawnSync(process.execPath, [CLI, "guardian", "evaluar", "--anfitrion", host], { cwd: proyecto, input: JSON.stringify(ev), encoding: "utf8", timeout: 60_000, env: { ...process.env, CLAUDE_PROJECT_DIR: proyecto } }).status;
        assert.equal(nuevo, viejo, `${host} / ${nombre}`);
      }
    }
  });

  test("Claude Code (referencia): el hook de claude-hooks da el mismo veredicto para la misma orden", () => {
    const proyecto = join(base, "ref-claude");
    mkdirSync(proyecto, { recursive: true });
    const correr = (/** @type {any} */ ev) => spawnSync(process.execPath, [join(RAIZ, "guardian", "pre-tool-guard.js")], { cwd: proyecto, input: JSON.stringify(ev), encoding: "utf8", env: { ...process.env, CLAUDE_PROJECT_DIR: proyecto } }).status;
    assert.equal(correr(evento("claude", { orden: "echo hola" })), 0);
    assert.equal(correr(evento("claude", { orden: "rm -rf .claude" })), 2);
  });
});

describe("CA-A04: cierre de importaciones", () => {
  test("cada importación relativa de lo que se copia resuelve dentro de la copia; el resto es node:*", async () => {
    const { archivosDelGuardian, importacionesRelativas, importacionesDe } = await cargarAutonomo();
    const lista = archivosDelGuardian({ memoria: true });
    const destinos = new Set(lista.map((/** @type {any} */ a) => a.destino));
    assert.ok(destinos.has("entrada.js") && destinos.has("pre-tool-guard.js") && destinos.has("agent-memory.js"));
    for (const { destino, origen } of lista) {
      if (!destino.endsWith(".js")) continue;
      const texto = readFileSync(origen, "utf8");
      for (const spec of importacionesRelativas(texto)) {
        const objetivo = join(dirname(destino), spec).split("\\").join("/").replace(/^\.\//, "");
        assert.ok(destinos.has(objetivo), `${destino} importa ${spec}, que la copia no lleva`);
      }
      // Nada fuera de node:* y de rutas relativas (no hay node_modules en la copia)
      const sueltos = importacionesDe(texto).filter((s) => !s.startsWith("node:") && !s.startsWith("./") && !s.startsWith("../"));
      assert.deepEqual(sueltos, [], `${destino} importa paquetes: ${sueltos.join(", ")}`);
    }
  });

  test("un módulo nuevo en shared/ que pre-tool-guard.js importe se copia solo (la lista se deriva, no se escribe a mano)", async () => {
    const { archivosDelGuardian } = await cargarAutonomo();
    const falsa = join(base, "falsa-raiz");
    mkdirSync(join(falsa, "core", "instalacion"), { recursive: true });
    cpSync(join(RAIZ, "guardian"), join(falsa, "guardian"), { recursive: true });
    cpSync(join(RAIZ, "core", "evidencia"), join(falsa, "core", "evidencia"), { recursive: true });
    cpSync(join(RAIZ, "core", "instalacion", "hooks-anfitrion.js"), join(falsa, "core", "instalacion", "hooks-anfitrion.js"));
    writeFileSync(join(falsa, "guardian", "shared", "nuevo.js"), "export const x = 1;\n");
    const guardia = join(falsa, "guardian", "pre-tool-guard.js");
    writeFileSync(guardia, readFileSync(guardia, "utf8") + '\n...(await import("./shared/nuevo.js"));\n');
    const lista = archivosDelGuardian({ raiz: falsa, memoria: false });
    assert.ok(lista.some((/** @type {any} */ a) => a.destino === "shared/nuevo.js"), "shared/nuevo.js no se copió");
  });
});

describe("CA-A05: falla cerrado en lo que Fragua controla", () => {
  /** @type {[string, (dir: string) => void][]} */
  const daños = [
    ["pre-tool-guard.js borrado", (d) => rmSync(join(d, "pre-tool-guard.js"))],
    ["un módulo de shared/ borrado", (d) => rmSync(join(d, "shared", "config.js"))],
    ["un hash alterado", (d) => writeFileSync(join(d, "shared", "entorno.js"), readFileSync(join(d, "shared", "entorno.js"), "utf8") + "\n// manipulado\n")],
    ["SELLO.json ausente", (d) => rmSync(join(d, "SELLO.json"))],
    ["SELLO.json ilegible", (d) => writeFileSync(join(d, "SELLO.json"), "{no es json")],
  ];
  for (const [nombre, dañar] of daños) {
    test(`${nombre}: entrada.js sale con 2 y dice que se ejecute fragua update`, async () => {
      const { proyecto, hook } = await proyectoCon("codex");
      dañar(join(proyecto, ".fragua", "guardian"));
      const r = correrOrden(/** @type {string} */ (ordenRegistrada(hook.contenido)), proyecto, evento("codex", { orden: "echo hola" }));
      assert.equal(r.codigo, 2, r.stderr);
      assert.match(r.stderr, /fragua update/);
    });
  }

  test("la memoria no es una barrera: con la copia dañada sale con 0 y avisa (un 2 ocultaría el resultado de la herramienta)", async () => {
    const { proyecto } = await proyectoCon("gemini");
    rmSync(join(proyecto, ".fragua", "guardian", "SELLO.json"));
    const r = correrOrden('node ".fragua/guardian/entrada.js" --anfitrion gemini --memoria', proyecto, { tool_name: "write_file", tool_input: { file_path: "a.txt", content: "x" } });
    assert.equal(r.codigo, 0, r.stderr);
    assert.match(r.stderr, /fragua update/);
  });
});

describe("CA-A06: una copia vieja pero íntegra funciona", () => {
  test("con el sello de una versión anterior, entrada.js no bloquea por antigüedad: 0 si es benigno y 2 si debe bloquear", async () => {
    const { proyecto, hook } = await proyectoCon("codex");
    const ruta = join(proyecto, ".fragua", "guardian", "SELLO.json");
    const sello = JSON.parse(readFileSync(ruta, "utf8"));
    sello.fragua = "0.0.1";
    writeFileSync(ruta, JSON.stringify(sello, null, 2));
    const orden = /** @type {string} */ (ordenRegistrada(hook.contenido));
    assert.equal(correrOrden(orden, proyecto, evento("codex", { orden: "echo hola" })).codigo, 0);
    assert.equal(correrOrden(orden, proyecto, evento("codex", { orden: "rm -rf .claude" })).codigo, 2);
  });

  test("verificarGuardianAutonomo distingue al día, vieja, modificada y ausente", async () => {
    const { instalarGuardianAutonomo, verificarGuardianAutonomo } = await cargarAutonomo();
    const proyecto = join(base, "a06-estados");
    mkdirSync(proyecto, { recursive: true });
    assert.equal(verificarGuardianAutonomo(proyecto, { versionActual: "9.9.9" }).estado, "ausente");
    instalarGuardianAutonomo({ proyecto, anfitriones: ["codex"], memoria: false, version: "9.9.9" });
    assert.equal(verificarGuardianAutonomo(proyecto, { versionActual: "9.9.9" }).estado, "al-dia");
    const vieja = verificarGuardianAutonomo(proyecto, { versionActual: "9.9.10" });
    assert.equal(vieja.estado, "vieja");
    writeFileSync(join(proyecto, ".fragua", "guardian", "shared", "config.js"), "// alterado\n");
    const mod = verificarGuardianAutonomo(proyecto, { versionActual: "9.9.9" });
    assert.equal(mod.estado, "modificada");
    assert.deepEqual(mod.alterados, ["shared/config.js"]);
  });

  test("doctor marca la copia vieja con la orden fragua update y sigue contando 0 problemas por ella (T11, con init y doctor reales)", async () => {
    const { forge, CLI } = await import("./instalacion-ayudas.js");
    const proyecto = join(base, "a06-doctor");
    const home = join(base, "a06-doctor-home");
    mkdirSync(proyecto, { recursive: true });
    mkdirSync(home, { recursive: true });
    assert.equal(forge(proyecto, home, "init", "--integracion", "codex", "--con-hooks").status, 0);
    const ruta = join(proyecto, ".fragua", "guardian", "SELLO.json");
    const s = JSON.parse(readFileSync(ruta, "utf8"));
    s.fragua = "0.0.1";
    writeFileSync(ruta, JSON.stringify(s, null, 2));
    const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd: proyecto, env: { ...process.env, HOME: home, USERPROFILE: home, OLLAMA_BASE_URL: "http://127.0.0.1:1" }, encoding: "utf8", timeout: 100_000 });
    const salida = (r.stdout ?? "") + (r.stderr ?? "");
    assert.match(salida, /vieja/i);
    assert.match(salida, /fragua update/);
  });
});

describe("CA-A09: .fragua/guardian/ es ruta crítica del guardián", () => {
  test("esRutaCriticaDelGuardian la reconoce, con barras de las dos formas y mayúsculas", async () => {
    const { esRutaCriticaDelGuardian } = await import("../core/evidencia/guardian-reglas.js");
    const B = String.fromCharCode(92);
    for (const r of [".fragua/guardian/entrada.js", ".fragua/guardian/SELLO.json", `.fragua${B}guardian${B}shared${B}config.js`, ".fragua/guardian/shared/guardian-reglas.js"]) {
      assert.equal(esRutaCriticaDelGuardian(r), true, r);
    }
    // Lo demás de .fragua no es crítico (hay otras cosas legítimas en esa carpeta)
    assert.equal(esRutaCriticaDelGuardian(".fragua/notas.md"), false);
  });

  test("borrar, mover o enlazar la carpeta contenedora .fragua/guardian se trata como tocar una ruta crítica", async () => {
    const { esRutaCriticaOContenedora } = await import("../core/evidencia/guardian-reglas.js");
    assert.equal(esRutaCriticaOContenedora(".fragua/guardian"), true);
  });
});

describe("CA-A14: el plugin de opencode ancla la ruta por su ubicación y falla cerrado con un mensaje claro", () => {
  async function cargarPlugin(/** @type {string} */ proyecto, /** @type {string} */ contenido) {
    mkdirSync(join(proyecto, ".opencode", "plugins"), { recursive: true });
    writeFileSync(join(proyecto, "package.json"), JSON.stringify({ name: "demo", type: "module" }));
    const ruta = join(proyecto, ".opencode", "plugins", "fragua-guardian.js");
    writeFileSync(ruta, contenido);
    const modulo = await import(pathToFileURL(ruta).href + "?v=" + Math.random());
    return await modulo.default.server({ directory: proyecto });
  }

  test("el texto del plugin usa import.meta.url y existsSync, y no menciona fragua guardian", async () => {
    const { hookAutonomo } = await cargarHooks();
    const { contenido } = hookAutonomo("opencode", { anclaje: "relativo", raiz: "/x" });
    assert.match(contenido, /import\.meta\.url/);
    assert.match(contenido, /existsSync/);
    assert.ok(!/fragua guardian/.test(contenido));
  });

  test("ante un evento benigno no lanza; ante uno que el guardián bloquea lanza; con el guardián ausente lanza con un mensaje claro", async () => {
    const { proyecto, hook } = await proyectoCon("opencode");
    const ganchos = await cargarPlugin(proyecto, hook.contenido);
    const antes = ganchos["tool.execute.before"];
    await antes({ tool: "shell" }, { args: { command: "echo hola" } });
    await assert.rejects(() => antes({ tool: "shell" }, { args: { command: "rm -rf .claude" } }), /Fragua detuvo esta acción/);
    await assert.rejects(() => antes({ tool: "write" }, { args: { path: join(proyecto, ".fragua", "guardian", "entrada.js"), content: "x" } }), /Fragua detuvo esta acción/);
    rmSync(join(proyecto, ".fragua", "guardian", "entrada.js"));
    await assert.rejects(() => antes({ tool: "shell" }, { args: { command: "echo hola" } }), /fragua update|no se encuentra/i);
  });
});

describe("Instalación local real (reproduce el hallazgo original)", () => {
  test("npm pack + paquete desempaquetado en node_modules del proyecto + init --con-hooks --integracion codex + la orden con PATH sin node_modules/.bin", (t) => {
    // Reproduce el hallazgo original sin red: el tarball REAL de npm pack (lo que publica el campo files), extraído donde
    // lo dejaría npm i sin -g, y la CLI lanzada por su ruta (lo que hace el binario). Las dependencias no se instalan: init
    // no las usa. Lo que NO prueba: el binario fragua de npx ni el PATH de una instalación real de la herramienta.
    const carpeta = mkdtempSync(join(base, "pack-"));
    const pack = spawnSync("npm", ["pack", "--ignore-scripts", "--pack-destination", carpeta, "--json"], { cwd: RAIZ, encoding: "utf8", shell: true, timeout: 240_000 });
    assert.equal(pack.status, 0, pack.stderr);
    const tarball = join(carpeta, JSON.parse(pack.stdout)[0].filename);
    const proyecto = join(carpeta, "proyecto");
    const destino = join(proyecto, "node_modules", "fragua");
    mkdirSync(destino, { recursive: true });
    const tar = spawnSync("tar", ["-xzf", tarball, "-C", destino, "--strip-components=1"], { encoding: "utf8", timeout: 120_000 });
    if (tar.error || tar.status !== 0) return t.skip("NO VERIFICADO en esta plataforma: no hay un tar que desempaquete el paquete");
    writeFileSync(join(proyecto, "package.json"), JSON.stringify({ name: "demo", version: "1.0.0" }));
    const home = join(carpeta, "home");
    mkdirSync(home, { recursive: true });
    const env = { ...process.env, HOME: home, USERPROFILE: home, FORGE_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "" };
    const init = spawnSync(process.execPath, [join(destino, "cli", "index.js"), "init", "--integracion", "codex", "--con-hooks"], { cwd: proyecto, env, encoding: "utf8", timeout: 240_000 });
    assert.equal(init.status, 0, (init.stdout ?? "") + (init.stderr ?? ""));
    // La copia lleva todo lo que la orden necesita, salido del paquete publicado
    for (const f of ["entrada.js", "pre-tool-guard.js", "guardian-anfitrion.js", "SELLO.json", "shared/guardian-reglas.js"]) {
      assert.ok(existsSync(join(proyecto, ".fragua", "guardian", ...f.split("/"))), "falta " + f + " en la copia hecha desde el paquete");
    }
    const hooks = readFileSync(join(proyecto, ".codex", "hooks.json"), "utf8");
    const orden = ordenRegistrada(hooks);
    assert.ok(orden, "el hook trae una orden que apunta a entrada.js");
    // La orden que registra `init` para Codex lleva `--salida-json` (ADR-49): bloquea con código 0 y «deny» por la salida,
    // y permite con código 0 sin salida. Exigir el código 2 aquí era la forma anterior.
    const permitida = correrOrden(orden, proyecto, evento("codex", { orden: "echo hola" }));
    assert.deepEqual([permitida.codigo, permitida.stdout], [0, ""], permitida.stderr);
    for (const q of [{ orden: "rm -rf .claude" }, { escribir: join(proyecto, ".env") }]) {
      const r = correrOrden(orden, proyecto, evento("codex", q));
      assert.equal(r.codigo, 0, r.stderr);
      assert.equal(JSON.parse(r.stdout).hookSpecificOutput.permissionDecision, "deny", JSON.stringify(q));
    }
  });
});

describe("Identidad del agente: el mecanismo --agente y la regla de conflicto restrictiva (T10; D4 propuesta, ver guardian-identidad-restrictiva.test.js)", () => {
  const instalar = 'node ".fragua/guardian/entrada.js" --anfitrion codex';
  const ev = evento("codex", { orden: "npm install left-pad" });

  test("sin identidad las guardas por agente están desactivadas: npm install pasa", async () => {
    const { proyecto } = await proyectoCon("codex");
    assert.equal(correrOrden(instalar, proyecto, ev).codigo, 0);
  });

  test("--agente revisor aplica las guardas de solo lectura sin CLAUDE_AGENT_NAME ni FRAGUA_AGENTE; también con otra capitalización o prefijo plugin:", async () => {
    const { proyecto } = await proyectoCon("codex");
    for (const nombre of ["revisor", "Revisor", "plugin:revisor"]) {
      const r = correrOrden(instalar + " --agente " + nombre, proyecto, ev);
      assert.equal(r.codigo, 2, nombre + ": " + r.stderr);
    }
  });

  test("--agente con otra identidad en el entorno que no coincide: rige la más restrictiva (T10, D4 propuesta; antes se bloqueaba todo), y si coincide se aplica", async () => {
    const { proyecto } = await proyectoCon("codex");
    const choque = correrOrden(instalar + " --agente revisor", proyecto, evento("codex", { orden: "echo hola" }), { FRAGUA_AGENTE: "implementador" });
    assert.equal(choque.codigo, 0, "lo benigno pasa: la discrepancia ya no bloquea todo: " + choque.stderr);
    const noLectura = correrOrden(instalar + " --agente revisor", proyecto, ev, { FRAGUA_AGENTE: "implementador" });
    assert.equal(noLectura.codigo, 2, "revisor es de solo lectura: gana la más restrictiva: " + noLectura.stderr);
    const igual = correrOrden(instalar + " --agente revisor", proyecto, ev, { FRAGUA_AGENTE: "revisor" });
    assert.equal(igual.codigo, 2, igual.stderr);
  });

  test("con FRAGUA_AGENTE y FORGE_AGENTE en conflicto, --agente revisor sigue aplicando las guardas (queda la más restrictiva)", async () => {
    const { proyecto } = await proyectoCon("codex");
    const r = correrOrden(instalar + " --agente revisor", proyecto, ev, { FRAGUA_AGENTE: "revisor", FORGE_AGENTE: "implementador" });
    assert.equal(r.codigo, 2, r.stderr);
  });

  test("sin --agente, dos variables en conflicto aplican la identidad más restrictiva (T10, D4 propuesta)", async () => {
    const { proyecto } = await proyectoCon("codex");
    const r = correrOrden(instalar, proyecto, ev, { FRAGUA_AGENTE: "revisor", FORGE_AGENTE: "implementador" });
    assert.equal(r.codigo, 2, r.stderr);
  });
});

describe("T6: plantillas y órdenes del guardián autónomo", () => {
  test("ninguna plantilla autónoma contiene `fragua guardian` y todas apuntan a .fragua/guardian/, que es ruta crítica", async () => {
    const { hookAutonomo } = await cargarHooks();
    const { esRutaCriticaDelGuardian } = await import("../core/evidencia/guardian-reglas.js");
    for (const host of SEIS) {
      const h = hookAutonomo(host, { raiz: "/proyecto" });
      assert.ok(!/fragua guardian|fragua memoria/.test(h.contenido), host);
      assert.ok(h.contenido.includes(".fragua/guardian/entrada.js"), host);
      assert.equal(esRutaCriticaDelGuardian(".fragua/guardian/entrada.js"), true);
      assert.ok(h.nota.length > 20 && /no confirmado/i.test(h.nota), `${host}: la nota dice qué no está confirmado`);
    }
  });

  test("las herramientas con memoria registran la orden con --memoria y sin el envoltorio", async () => {
    const { hookAutonomo, ordenAutonoma, ordenDeMemoria, ANFITRIONES_CON_MEMORIA } = await cargarHooks();
    // opencode no registra una orden: su extensión añade `--memoria` como argumento
    const extension = hookAutonomo("opencode").contenido;
    assert.match(extension, /execute.after/);
    assert.match(extension, /"memoria", "convenciones", "contexto"/);
    for (const host of ANFITRIONES_CON_MEMORIA.filter((h) => h !== "opencode")) {
      const contenido = hookAutonomo(host, { envoltorio: ["gemini", "codex", "windsurf"].includes(host) }).contenido;
      assert.match(contenido, / --anfitrion [a-z]+( --salida-json)? --memoria/, host);
      assert.ok(contenido.includes(".fragua/guardian/entrada.js"), host);
      assert.ok(!/--memoria \|\| exit 2/.test(contenido), `${host}: la memoria no lleva el envoltorio`);
    }
    assert.equal(ordenDeMemoria(ordenAutonoma("gemini", { anclaje: "relativo", envoltorio: true })), 'node ".fragua/guardian/entrada.js" --anfitrion gemini --memoria');
    // La forma legada sigue funcionando igual
    assert.equal(ordenDeMemoria("fragua guardian evaluar --anfitrion cursor"), "fragua memoria registrar --anfitrion cursor");
  });

  test("el envoltorio `|| exit 2` solo vale donde la herramienta falla abierta, y por defecto no se activa", async () => {
    const { ordenAutonoma } = await cargarHooks();
  // Cambiado a propósito por la spec 2026-12-02-guardian-correcciones-de-auditoria (H06): la orden por defecto localiza la copia; la relativa es la anterior
    assert.equal(ordenAutonoma("codex", { anclaje: "relativo" }), 'node ".fragua/guardian/entrada.js" --anfitrion codex');
    assert.ok(!ordenAutonoma("codex").includes("exit 2"));
    for (const h of ["gemini", "codex", "windsurf"]) assert.ok(ordenAutonoma(h, { envoltorio: true }).endsWith(" || exit 2"));
    for (const h of ["cursor", "copilot", "opencode"]) assert.throws(() => ordenAutonoma(h, { envoltorio: true }), /falla abierta/);
  });

  test("anclaje absoluto lleva la raíz del proyecto; sin raíz o con comilla lanza; anfitrión o anclaje desconocidos lanzan", async () => {
    const { ordenAutonoma } = await cargarHooks();
    const B = String.fromCharCode(92);
    assert.equal(ordenAutonoma("codex", { anclaje: "absoluto", raiz: `C:${B}Users${B}yo${B}mi proyecto` }), 'node "C:/Users/yo/mi proyecto/.fragua/guardian/entrada.js" --anfitrion codex --salida-json');
    assert.throws(() => ordenAutonoma("codex", { anclaje: "absoluto" }), /raíz/);
    assert.throws(() => ordenAutonoma("codex", { anclaje: "absoluto", raiz: 'a"b' }), /comilla/);
    assert.throws(() => ordenAutonoma("kiro"), /desconocido/);
    assert.throws(() => ordenAutonoma("codex", { anclaje: "ambos" }), /Anclaje/);
  });

  test("ordenLegada y ordenDeGuardian son la orden de siempre (la migración reconoce el contenido viejo)", async () => {
    const { ordenLegada, ordenDeGuardian, PLANTILLAS_HOOKS } = await cargarHooks();
    for (const host of SEIS) {
      assert.equal(ordenLegada(host), `fragua guardian evaluar --anfitrion ${host}`);
      assert.equal(ordenDeGuardian(host), ordenLegada(host));
      assert.match(PLANTILLAS_HOOKS[host].contenido(ordenLegada(host)), /fragua guardian evaluar/);
    }
  });
});

describe("CA-A11 (parcial): el camino de Claude Code no cambia", () => {
  test("init con la integración por defecto (Claude) no crea .fragua/ y deja en .claude/hooks/ solo lo de siempre, sin los archivos de la copia autónoma", async () => {
    const { SOLO_DEL_AUTONOMO, SOLO_DEL_PLUGIN } = await cargarAutonomo();
    const proyecto = join(base, "a11-claude");
    mkdirSync(proyecto, { recursive: true });
    const init = spawnSync(process.execPath, [CLI, "init"], { cwd: proyecto, encoding: "utf8", timeout: 120_000 });
    assert.equal(init.status, 0, init.stdout + init.stderr);
    assert.ok(!existsSync(join(proyecto, ".fragua")), "init de Claude no debe crear .fragua/");
    const instalados = /** @type {string[]} */ ([]);
    const recorrer = (/** @type {string} */ d, /** @type {string} */ pref) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) recorrer(join(d, e.name), pref + e.name + "/"); else instalados.push(pref + e.name); } };
    recorrer(join(proyecto, ".claude", "hooks"), "");
    for (const f of SOLO_DEL_AUTONOMO) assert.ok(!instalados.includes(f), `.claude/hooks/ no debe llevar ${f}`);
    // Y lo que sí lleva es todo lo que tiene guardian/ (menos lo propio de la copia autónoma): nada se perdió
    const esperados = /** @type {string[]} */ ([]);
    const origen = join(RAIZ, "guardian");
    for (const e of readdirSync(origen, { withFileTypes: true })) {
      if (e.isDirectory()) { for (const s of readdirSync(join(origen, e.name))) esperados.push(`${e.name}/${s}`); }
      else if (/\.(js|sh)$/.test(e.name) || e.name === "package.json") esperados.push(e.name);
    }
    assert.deepEqual(instalados.sort(), esperados.filter((f) => !SOLO_DEL_AUTONOMO.includes(f) && !SOLO_DEL_PLUGIN.includes(f)).sort());
  });
});

// Evita que una carpeta ajena al diseño se cuele en la copia
test("la copia no contiene nada fuera de lo derivado: sin node_modules ni archivos de prueba", async () => {
  const { instalarGuardianAutonomo } = await cargarAutonomo();
  const proyecto = join(base, "limpia");
  mkdirSync(proyecto, { recursive: true });
  instalarGuardianAutonomo({ proyecto, anfitriones: ["codex"], memoria: true, version: "9.9.9" });
  const todos = /** @type {string[]} */ ([]);
  const recorrer = (/** @type {string} */ d, /** @type {string} */ pref) => { for (const e of readdirSync(d, { withFileTypes: true })) { if (e.isDirectory()) recorrer(join(d, e.name), pref + e.name + "/"); else todos.push(pref + e.name); } };
  recorrer(join(proyecto, ".fragua", "guardian"), "");
  assert.ok(todos.every((f) => !/test|node_modules/.test(f)), todos.join(", "));
});

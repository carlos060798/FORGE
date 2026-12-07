// @ts-check
/**
 * Spec 2026-12-05-panel-marca-y-guiado. El panel enseña lo que el ciclo anotó, sin prometer más; lo que lee una persona
 * dice Fragua; y los textos de entrada proponen cosas que existen. Se ejecutan la orden y el panel de verdad sobre
 * proyectos temporales, con el proveedor de pruebas y las pruebas en el equipo: sin Docker y sin ningún modelo.
 */

import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import http from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse } from "acorn";

import { ejecutar, escenario, escribirGuion } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { generarAgentsMd } from "../core/agents-md.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const SERVIDOR = join(ROOT, "ui", "server.js");
const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "", NO_COLOR: "1" };

const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");

/** @type {string[]} */
const creadas = [];
const temporal = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

// ─── Panel real sobre un proyecto ────────────────────────────────────────────

/** @param {string} dir @param {NodeJS.ProcessEnv} env @param {(pedir: (ruta: string) => Promise<any>) => Promise<void>} usar */
async function conPanel(dir, env, usar) {
  const proc = spawn(process.execPath, [SERVIDOR, "0"], { cwd: dir, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  try {
    const puerto = await new Promise((res, rej) => {
      let salida = "";
      const t = setTimeout(() => rej(new Error("El panel no arrancó: " + salida)), 60_000);
      const mirar = (/** @type {Buffer} */ d) => {
        salida += String(d);
        const m = /Dashboard en http:\/\/localhost:(\d+)/.exec(salida);
        if (m) { clearTimeout(t); res(Number(m[1])); }
      };
      proc.stdout.on("data", mirar);
      proc.stderr.on("data", mirar);
      proc.on("close", () => { clearTimeout(t); rej(new Error("El panel terminó antes de arrancar: " + salida)); });
    });
    await usar((ruta) => new Promise((res, rej) => {
      const req = http.request({ host: "127.0.0.1", port: /** @type {number} */ (puerto), path: ruta }, (r) => {
        let texto = "";
        r.setEncoding("utf8");
        r.on("data", (d) => { texto += d; });
        r.on("end", () => { try { res(JSON.parse(texto)); } catch { rej(new Error(`${ruta}: ${texto.slice(0, 200)}`)); } });
      });
      req.setTimeout(30_000, () => req.destroy(new Error("sin respuesta: " + ruta)));
      req.on("error", rej);
      req.end();
    }));
  } finally {
    if (proc.exitCode === null && proc.signalCode === null) await new Promise((r) => { proc.once("exit", r); proc.kill(); });
  }
}

/** @param {{ home: string, base: string }} e @returns {NodeJS.ProcessEnv} */
function entornoDelPanel(e, casaDelSello = e.home) {
  const yo = join(e.base, "yo");
  mkdirSync(yo, { recursive: true });
  const env = { ...process.env, HOME: yo, USERPROFILE: yo, FORGE_HOME: casaDelSello, FRAGUA_HOME: casaDelSello };
  delete env.FRAGUA_UI_PORT;
  delete env.FORGE_UI_PORT;
  return env;
}

/** Un proyecto listo para el ciclo con las pruebas en el equipo. */
function proyectoEnEquipo() {
  const e = escenario({ mutacion: "no" });
  creadas.push(e.base);
  writeFileSync(join(e.dir, ".sdd", "especificaciones", "s1", "spec.md"), "---\nid: s1\npruebas_en: equipo\n---\n\n# spec\n");
  aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
  return e;
}

const correr = (/** @type {ReturnType<typeof escenario>} */ e, /** @type {string[]} */ args) => ejecutar(e, args, { real: true, env: SIN_DOCKER });

describe("CA-001: el panel enseña el ciclo", () => {
  test("CA-001-01 y CA-001-02: un ciclo que termina bien se ve, y la verificación dice lo que se comprobó", async () => {
    const e = proyectoEnEquipo();
    const r = await correr(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 0, r.salida);
    await conPanel(e.dir, entornoDelPanel(e), async (pedir) => {
      const { tareas } = await pedir("/tareas");
      assert.deepEqual(tareas.map((/** @type {any} */ t) => [t.id, t.status]), [["T1", "done"]]);
      assert.match(tareas[0].description, /Implementa suma/);
      const v = await pedir("/verificar");
      assert.equal(v?.estado, "ok", JSON.stringify(v));
      assert.match(v.resumen, /1 de 1/);
      assert.match(v.resumen, /pruebas/);
      assert.ok(v.timestamp, "sin fecha");
    });
  });

  test("CA-001-04: una sesión sin el sello de quien mira no se muestra", async () => {
    const e = proyectoEnEquipo();
    const r = await correr(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 0, r.salida);
    await conPanel(e.dir, entornoDelPanel(e, temporal("panel-otra-casa-")), async (pedir) => {
      assert.deepEqual(await pedir("/tareas"), { tareas: [] });
      assert.equal(await pedir("/verificar"), null);
    });
  });

  test("CA-001-01 y CA-001-02: una tarea que espera una decisión, y después abandonada, nunca sale como pasada", async () => {
    const e = proyectoEnEquipo();
    const rota = { archivos: [{ ruta: "src/suma.js", contenido: "export function suma() { return 0; }\nexport function esPar() { return false; }\n" }] };
    escribirGuion(e, { implementador: { salida: "```json\n" + JSON.stringify(rota) + "\n```" } });
    const r = await correr(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 3, r.salida);
    await conPanel(e.dir, entornoDelPanel(e), async (pedir) => {
      assert.equal((await pedir("/tareas")).tareas[0].status, "waiting");
      const v = await pedir("/verificar");
      assert.equal(v.estado, "pendiente", JSON.stringify(v));
      assert.match(v.resumen, /decisión/);
    });
    const abandono = await correr(e, ["resume", "--decision", "abortar"]);
    await conPanel(e.dir, entornoDelPanel(e), async (pedir) => {
      assert.equal((await pedir("/tareas")).tareas[0].status, "failed", abandono.salida);
      const v = await pedir("/verificar");
      assert.equal(v.estado, "fallo", JSON.stringify(v));
      assert.match(v.criterios_fallidos.join("\n"), /T1/);
    });
  });

  test("CA-001-03: la vista de verificación no promete que la app funcione ni que algo se corrija solo", async () => {
    const dir = temporal("panel-vistas-");
    cpSync(join(ROOT, "ui", "src"), dir, { recursive: true });
    for (const n of readdirSync(dir)) writeFileSync(join(dir, n), readFileSync(join(dir, n), "utf8").replaceAll('"/src/', '"./'));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ type: "module" }));
    const vista = { id: "view-verify", innerHTML: "" };
    const originales = { document: /** @type {any} */ (globalThis).document, EventSource: /** @type {any} */ (globalThis).EventSource, fetch: globalThis.fetch, setInterval: globalThis.setInterval };
    /** @type {unknown} */ let dato = null;
    Object.assign(globalThis, {
      document: { getElementById: (/** @type {string} */ id) => (id === "view-verify" ? vista : null) },
      EventSource: class { addEventListener() {} },
      fetch: async () => ({ ok: true, json: async () => dato }),
      setInterval: () => 0,
    });
    try {
      const { init } = await import(pathToFileURL(join(dir, "verify.js")).href);
      const pintar = async (/** @type {unknown} */ d) => { dato = d; init(); await new Promise((r) => setTimeout(r, 30)); return vista.innerHTML; };
      const bien = await pintar({ estado: "ok", resumen: "1 de 1" });
      assert.match(bien, /verify-ok/);
      assert.match(bien, /pruebas/i);
      assert.doesNotMatch(bien, /como pediste/);
      const mal = await pintar({ estado: "fallo", resumen: "x", criterios_fallidos: ["T1"] });
      assert.match(mal, /verify-fail/);
      assert.doesNotMatch(mal, /corrigiendo|automáticamente/);
      const pendiente = await pintar({ estado: "pendiente", resumen: "T1 espera tu decisión" });
      assert.doesNotMatch(pendiente, /verify-ok|verify-fail|pasaron/);
      assert.match(pendiente, /espera tu decisión/);
    } finally {
      Object.assign(globalThis, originales);
    }
  });
});

// ─── CA-002: un solo nombre ──────────────────────────────────────────────────

/** Cadenas escritas en un programa (no los comentarios). @param {string} ruta */
function cadenas(ruta) {
  /** @type {string[]} */ const t = [];
  const visitar = (/** @type {any} */ n) => {
    if (!n || typeof n.type !== "string") return;
    if (n.type === "Literal" && typeof n.value === "string") t.push(n.value);
    if (n.type === "TemplateElement") t.push(String(n.value.cooked));
    for (const v of Object.values(n)) {
      if (Array.isArray(v)) v.forEach(visitar);
      else if (v && typeof (/** @type {any} */ (v)).type === "string") visitar(v);
    }
  };
  visitar(parse(readFileSync(ruta, "utf8"), { ecmaVersion: "latest", sourceType: "module", allowHashBang: true }));
  return t;
}

const NOMBRE_ANTIGUO = /(?<![\w./-])FORGE(?![\w/-])/;

describe("CA-002: lo que lee una persona dice Fragua", () => {
  test("CA-002-01: el panel", () => {
    const pagina = leer("ui/index.html");
    assert.doesNotMatch(pagina, NOMBRE_ANTIGUO);
    assert.doesNotMatch(pagina, />FORGE</);
    assert.match(pagina, /<title>Fragua/);
    const malos = [];
    for (const n of readdirSync(join(ROOT, "ui", "src"))) {
      for (const c of cadenas(join(ROOT, "ui", "src", n))) if (/\bFORGE\b(?!\/)/.test(c)) malos.push(`${n}: ${c.trim().slice(0, 80)}`);
    }
    assert.deepEqual(malos, []);
  });

  test("CA-002-02: los motivos con los que el guardián detiene", () => {
    const malos = [];
    const archivos = readdirSync(join(ROOT, "guardian")).filter((n) => n.endsWith(".js")).map((n) => join("guardian", n));
    archivos.push(join("core", "instalacion", "hooks-anfitrion.js"));
    for (const f of archivos) {
      for (const c of cadenas(join(ROOT, f))) if (/FORGE (detuvo|evitó|detectó|context-manager)/.test(c)) malos.push(`${f}: ${c.trim().slice(0, 80)}`);
    }
    assert.deepEqual(malos, []);
    const casa = temporal("panel-guardian-");
    const env = { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: casa, FORGE_HOME: casa, NO_COLOR: "1" };
    const r = spawnSync(process.execPath, [CLI, "guardian", "evaluar"], { cwd: casa, env, encoding: "utf8", timeout: 120_000, input: JSON.stringify({ tool_name: "Bash", tool_input: { command: "echo $ANTHROPIC_API_KEY" } }) });
    assert.equal(r.status, 2, r.stderr);
    assert.match(`${r.stdout}\n${r.stderr}`, /Fragua evitó esta acción/);
  });

  test("CA-002-02: las guías enseñan el mensaje de ahora", () => {
    for (const r of ["README.md", "README.en.md", "docs/PROBAR-EN-5-MINUTOS.md", "docs/TROUBLESHOOTING.md", "docs/PRUEBA-MANUAL-F5.md", "docs/guia-desde-cero/04-ciclo-y-seguridad.md", "docs/guia-desde-cero/06-ejemplos.md"].filter((r) => existsSync(join(ROOT, r)))) {
      assert.doesNotMatch(leer(r), /FORGE (detuvo|evitó|detectó) /, r);
    }
  });

  test("CA-002-03: el archivo para agentes generado", () => {
    const plantilla = leer("plantillas/AGENTS.md");
    for (const constitucion of [null, "# Constitución del Proyecto: Tienda\n\n## Propósito y Misión\n\nVender.\n"]) {
      const { contenido } = generarAgentsMd({ constitucion, plantilla });
      assert.match(contenido, /<!-- Generado por Fragua/);
      assert.doesNotMatch(contenido, NOMBRE_ANTIGUO);
    }
  });
});

// ─── CA-003 y CA-004: instalar y leer ────────────────────────────────────────

/** @param {string} cwd @param {string[]} args @param {string} [input] */
function fragua(cwd, args, input = "") {
  const casa = temporal("panel-casa-");
  const env = { ...process.env, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, FRAGUA_HOME: casa, FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", NO_COLOR: "1" };
  delete env.FORGE_HOME; delete env.FORGE_LLM_PROVIDER;
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, input, encoding: "utf8", timeout: 180_000 });
  return { codigo: r.status, salida: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

/** Las seis de riesgo y la confirmación con Enter; `programas` es la séptima. Perfil, nivel y sesión, Enter. */
const respuestas = (/** @type {string} */ programas) => ["", "", "", "", "", "", programas, "", "", "", ""].map((l) => `${l}\n`).join("");

describe("CA-003: quien no programa", () => {
  for (const [programas, perfil] of /** @type {const} */ ([["3", "guiado"], ["1", "experto"], ["", "experto"]])) {
    test(`CA-003-01: con la respuesta «${programas || "Enter"}» a si programa, Enter deja el perfil ${perfil}`, () => {
      const dir = temporal("panel-guiado-");
      const r = fragua(dir, ["init", "--guided"], respuestas(programas));
      assert.equal(r.codigo, 0, r.salida);
      assert.match(r.salida, new RegExp(`Perfil:\\s+${perfil}`));
      assert.match(readFileSync(join(dir, ".sdd", "sdd.config.yaml"), "utf8"), new RegExp(`^perfil: ${perfil}`, "m"));
      const pregunta = r.salida.slice(r.salida.indexOf("¿Cómo prefieres trabajar?"), r.salida.indexOf("¿Qué balance"));
      assert.doesNotMatch(pregunta, /\/sdd(?![.\w])/, pregunta);
    });
  }
});

describe("CA-004: textos de entrada", () => {
  /** @type {{ dir: string, salida: string } | undefined} */
  let instalado;
  const instalar = () => {
    if (!instalado) {
      const dir = temporal("panel-init-");
      const r = fragua(dir, ["init", "--integracion", "claude"]);
      assert.equal(r.codigo, 0, r.salida);
      instalado = { dir, salida: r.salida };
    }
    return instalado;
  };

  test("CA-004-01: la portada dice en qué situación sale la respuesta del ejemplo", () => {
    for (const [r, situacion] of /** @type {const} */ ([["README.md", /etapa de especificación/], ["README.en.md", /specification stage/]])) {
      const t = leer(r);
      const fin = t.indexOf("<!-- salida-real: paso-sin-aprobacion -->");
      assert.match(t.slice(t.lastIndexOf("\n## ", fin), fin), situacion, r);
    }
  });

  test("CA-004-02: la instalación propone la misma primera orden que la portada y el diagnóstico", () => {
    // Los dos cierres: el de siempre (sin opciones) y el resumen por herramienta (con --integracion)
    const sin = temporal("panel-init-sin-");
    const r = fragua(sin, ["init"]);
    assert.equal(r.codigo, 0, r.salida);
    for (const salida of [r.salida.slice(r.salida.indexOf("Comprueba el entorno")), instalar().salida.slice(instalar().salida.indexOf("Cómo invocar"))]) {
      const especificar = salida.indexOf('/sdd.especificar "describe tu idea aquí"');
      assert.ok(especificar >= 0, salida);
      assert.doesNotMatch(salida, /\/forge "/, "una sola forma de pedir la primera tarea");
    }
    for (const r of ["README.md", "README.en.md"]) assert.match(leer(r), /\/forge[^\n]*\n?[^\n]*(te lleva|guided|guides you|guiad)/i, r);
  });

  test("CA-004-03: el archivo para agentes de la instalación esencial no pide órdenes que no trae sin decir de dónde salen", () => {
    const { dir } = instalar();
    // Las líneas que nombran una orden de fuera tienen que decir con qué perfil llega
    const agents = readFileSync(join(dir, "AGENTS.md"), "utf8").split("\n").filter((l) => !l.includes("viene con el perfil completo")).join("\n");
    const pedidas = [...agents.matchAll(/(?<![\w.\/])\/(forge|sdd(?:\.[\p{L}-]+)?)(?![\w\/])/gu)].map((m) => m[1]);
    assert.deepEqual(pedidas.filter((c) => !existsSync(join(dir, ".claude", "commands", `${c}.md`))), []);
  });

  test("CA-004-04: los bloques de PowerShell de la guía corta usan la forma que siempre arranca", () => {
    const bloques = [...leer("docs/PROBAR-EN-5-MINUTOS.md").matchAll(/```powershell\n([\s\S]*?)```/g)].map((m) => m[1]);
    assert.ok(bloques.some((b) => b.includes("fragua.cmd guardian evaluar")));
    for (const b of bloques) assert.doesNotMatch(b, /(^|\| )(fragua|npm)(?!\.cmd)\b/m, b);
  });

  test("CA-004-05: cómo saber qué versión exacta se instaló desde el repositorio", () => {
    for (const r of ["docs/PROBAR-EN-5-MINUTOS.md", ".github/ISSUE_TEMPLATE/review_beta.md"]) {
      assert.match(leer(r), /git -C \S*FORGE rev-parse --short HEAD/, r);
    }
  });

  test("CA-004-06: una sola plantilla de fallos, y se llega a ella", () => {
    const plantillas = readdirSync(join(ROOT, ".github", "ISSUE_TEMPLATE")).filter((n) => /bug|fallo/i.test(n));
    assert.deepEqual(plantillas, ["fallo.md"]);
    assert.match(leer(".github/ISSUE_TEMPLATE/fallo.md"), /[Hh]erramienta de código/);
    assert.doesNotMatch(leer("CONTRIBUTING.md"), /bug_report/);
  });
});

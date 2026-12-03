// @ts-check
/**
 * Spec 2026-12-04-un-solo-nombre-y-avisos-accionables (brecha D-02). Dos comprobaciones:
 *  - sobre el código (con un analizador, no con búsquedas en el texto): lo que la CLI y el motor le dicen a la persona usa un
 *    solo nombre, y cada aviso de la instalación, el diagnóstico y la configuración lleva qué hacer;
 *  - sobre ejecuciones reales en proyectos rotos: tras cada aviso sale su «Qué hacer:».
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { parse } from "acorn";

import { CLI, ROOT } from "./instalacion-ayudas.js";

/** Carpetas temporales de este archivo: se borran al terminar. */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };

const recorrer = (d) => readdirSync(d).flatMap((n) => (statSync(join(d, n)).isDirectory() ? recorrer(join(d, n)) : n.endsWith(".js") ? [join(d, n)] : []));
const rel = (f) => relative(ROOT, f).replaceAll("\\", "/");

function visitar(nodo, f) {
  if (!nodo || typeof nodo.type !== "string") return;
  f(nodo);
  for (const v of Object.values(nodo)) {
    if (Array.isArray(v)) v.forEach((x) => visitar(x, f));
    else if (v && typeof v.type === "string") visitar(v, f);
  }
}
const analizar = (f) => parse(readFileSync(f, "utf8"), { ecmaVersion: "latest", sourceType: "module", locations: true, allowHashBang: true });

/**
 * Fuera de esta comprobación: contenido que Fragua GENERA o publica y marcas que reconoce después (cambiarlas rompería la
 * detección de lo ya generado), textos que lee un modelo y no la persona, y dos órdenes que integra otro trabajo en curso.
 */
const ARCHIVOS_FUERA = new Set([
  // `cli/comandos/aprobar.js` y `cli/comandos/guardian.js` salieron de esta lista en la integración: ya cumplen la regla
  "cli/export.js", "core/nombres.js",
  "core/instalacion/hooks-anfitrion.js", "core/instalacion/guardian-claude.js",
  "core/adapters/speckit-adapter.js", "core/agent-registry.js", "core/agents-md.js",
  "core/ciclo/herramientas-coder.js", "core/integraciones/confianza.js", "core/evidencia/cadena.js",
]);
/** Textos publicados o descripciones de herramientas, por fragmento. */
const TEXTOS_FUERA = [
  /^FORGE · resultado de la tarea/, /Generado por FORGE a partir del estado/, /^FORGE: tarea /, /Propuesta generada por FORGE/,
  /^Herramientas de FORGE sobre un proyecto/, /No acepta comandos: ejecuta el comando de pruebas que FORGE/,
  /Rechaza rutas que salgan del proyecto/, /Aplica las reglas del ciclo verificado: no escribe/, /^Estado del proyecto FORGE/,
];
const REGLAS = /** @type {[string, RegExp][]} */ ([
  ["orden antigua", /(?<![.\w/$-])forge (init|update|doctor|ui|status|step|state|validate|reset|run|resume|aprobar|verificar|config|mcp|logs|export|import|adr|api|integraciones|mantenimiento|probar-modelo|comprobar-sitio|guardian|memoria|indice|esquema|dispatch|adapters|decisions|ruta-paquete|--help)\b/],
  ["nombre antiguo", /(?<![\w./-])FORGE(?![\w-])/],
  ["variable antigua sin la nueva", /^(?![\s\S]*FRAGUA_)[\s\S]*FORGE_[A-Z]/],
  ["prefijo de registro antiguo", /\[forge[ /\]]/],
]);

describe("CA-001: un solo nombre en lo que se le dice a la persona", () => {
  test("CA-001-01: la CLI y el motor dicen Fragua, la orden fragua y las variables FRAGUA_*", () => {
    const hallados = [];
    for (const f of [...recorrer(join(ROOT, "cli")), ...recorrer(join(ROOT, "core"))]) {
      if (ARCHIVOS_FUERA.has(rel(f))) continue;
      visitar(analizar(f), (n) => {
        const t = n.type === "Literal" && typeof n.value === "string" ? n.value : n.type === "TemplateElement" ? n.value.cooked : null;
        if (t === null || t === undefined || TEXTOS_FUERA.some((re) => re.test(t))) return;
        for (const [nombre, re] of REGLAS) if (re.test(t)) hallados.push(`${rel(f)}:${n.loc.start.line} (${nombre}) ${t.slice(0, 80)}`);
      });
    }
    assert.deepEqual(hallados, []);
  });

  test("CA-001-02: el nombre antiguo de las variables sigue funcionando", () => {
    const cwd = temporal("fragua-nombre-");
    for (const clave of ["FRAGUA_LLM_PROVIDER", "FORGE_LLM_PROVIDER"]) {
      const env = { ...process.env, HOME: cwd, USERPROFILE: cwd };
      delete env.FRAGUA_LLM_PROVIDER; delete env.FORGE_LLM_PROVIDER;
      env[clave] = "stub";
      const r = spawnSync(process.execPath, [CLI, "doctor"], { cwd, env, encoding: "utf8", timeout: 150_000 });
      assert.match(r.stdout, /Provider LLM activo: stub/, clave);
    }
  });
});

describe("CA-002: cada aviso dice qué pasó y qué hacer", () => {
  const FUENTES = ["cli/comandos/instalar.js", "cli/comandos/doctor.js", "cli/comandos/doctor-modo.js", "cli/comandos/comun.js", "cli/comandos/config.js"];
  test("CA-002-01: en la instalación, el diagnóstico y la configuración ningún aviso va sin su qué hacer", () => {
    const sin = [];
    for (const f of FUENTES) {
      visitar(analizar(join(ROOT, f)), (n) => {
        if (n.type !== "CallExpression") return;
        const c = n.callee;
        const esAviso = (c.type === "Identifier" && c.name === "aviso") || (c.type === "ConditionalExpression" && [c.consequent, c.alternate].some((x) => x.name === "aviso"));
        if (esAviso && n.arguments.length < 2) sin.push(`${f}:${n.loc.start.line}`);
      });
    }
    assert.deepEqual(sin, []);
  });

  /** Cada línea con ⚠ va seguida (antes del siguiente ⚠ o ✓) de una línea «Qué hacer:». */
  function sinQueHacer(salida) {
    const l = salida.split(/\r?\n/);
    return l.flatMap((x, i) => {
      if (!x.includes("⚠")) return [];
      const siguiente = l[i + 1] ?? "";
      return /^\s+Qué hacer: \S/.test(siguiente) ? [] : [x];
    });
  }
  function roto(archivos) {
    const cwd = temporal("fragua-roto-");
    for (const [ruta, texto] of Object.entries(archivos)) {
      mkdirSync(dirname(join(cwd, ruta)), { recursive: true });
      writeFileSync(join(cwd, ruta), texto);
    }
    return cwd;
  }
  const ejecutar = (cwd, ...args) => {
    const env = { ...process.env, HOME: cwd, USERPROFILE: cwd, LOCALAPPDATA: cwd, FRAGUA_HOME: join(cwd, "estado-usuario"), ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", OLLAMA_BASE_URL: "" };
    delete env.FRAGUA_LLM_PROVIDER; delete env.FORGE_LLM_PROVIDER; delete env.FORGE_HOME;
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", timeout: 150_000 });
    return (r.stdout ?? "") + (r.stderr ?? "");
  };

  for (const [caso, archivos] of /** @type {[string, Record<string, string>][]} */ ([
    ["carpeta vacía", {}],
    ["proyecto roto", { ".sdd/sdd.config.yaml": "agentes:\n  tester:\n    activo: true\n    modelo: inventado\nmemoria:\n  umbral_bytes: 0\n", ".sdd/estado.json": "{roto", ".claude/settings.json": "{roto" }],
    ["otra herramienta a medias", { ".sdd/sdd.config.yaml": "instalacion:\n  integracion: \"codex\"\n  perfil: \"nada\"\n" }],
  ])) {
    test(`CA-002-02: doctor en ${caso}: cada aviso trae su qué hacer`, () => {
      const s = ejecutar(roto(archivos), "doctor");
      assert.ok(s.includes("⚠"), "el caso debe producir avisos");
      assert.deepEqual(sinQueHacer(s), []);
    });
  }

  test("CA-002-02: init sobre un proyecto con cosas propias: cada aviso trae su qué hacer", () => {
    const cwd = roto({ "AGENTS.md": "mío\n", ".claude/settings.json": "{roto", ".sdd/sdd.config.yaml": "perfil: experto\n" });
    const s = ejecutar(cwd, "init", "--preset", "inventado");
    assert.ok(s.includes("⚠"), s);
    assert.deepEqual(sinQueHacer(s), []);
  });
});

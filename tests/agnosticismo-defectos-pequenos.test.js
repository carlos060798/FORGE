// @ts-check
/**
 * Spec 2026-12-01-agnosticismo-defectos-pequenos (borrador): defectos pequeños de agnosticismo hallados por el barrido de
 * dependencia de Claude Code. Criterios: CA-001-01 a 04, CA-002-01, CA-003-01 y 02, CA-004-01 a 04, CA-005-01.
 *
 * Mide texto instalado y comportamiento del CLI. No dice que otra herramienta ejecute lo instalado: ninguna está probada.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, existsSync, realpathSync, rmSync, writeFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");

/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const env = { ...process.env };
  delete env.CLAUDE_PROJECT_DIR;
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 120_000, env });
  return { codigo: r.status ?? -1, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

/** @param {string} dir @param {string[]} acc @returns {string[]} */
function archivos(dir, acc = []) {
  for (const n of readdirSync(dir)) {
    const ruta = join(dir, n);
    if (statSync(ruta).isDirectory()) archivos(ruta, acc);
    else acc.push(ruta);
  }
  return acc;
}

const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8");

/** @type {string} */ let base;
/** @type {Record<string,string>} */ const instalado = {};

before(() => {
  base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-agn-")));
  for (const clave of ["claude", "gemini"]) {
    const dir = join(base, clave);
    mkdirSync(dir);
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", version: "1.0.0" }));
    const r = fragua(dir, ["init", "--integracion", clave, "--perfil", "completo"]);
    assert.ok(r.codigo === 0 || r.codigo === 3, `init ${clave}: ${r.salida.slice(-400)}`);
    instalado[clave] = dir;
  }
});
after(() => { try { rmSync(base, { recursive: true, force: true }); } catch { /* temporal */ } });

describe("CA-001: `fragua mapear-ir` y /sdd.construir en una instalación de proyecto (P-01)", () => {
  const IR = { id: "ir-1", product: { target_users: "Docentes", value_proposition: "ahorrar tiempo" }, features: { core: ["gestionar notas", "ver resumen"], nice_to_have: [] } };
  const PD = { id: "pd-1", product: { name: "Notas" }, core_screens: [{ name: "Inicio", description: "gestionar notas del curso", priority: "P0", elements: [{ type: "form" }] }], out_of_scope: [] };

  test("CA-001-01 escribe .sdd/spec-draft.json con lo que produce mapIRToSpec", async () => {
    const dir = mkdtempSync(join(base, "mapear-"));
    mkdirSync(join(dir, ".sdd"));
    writeFileSync(join(dir, ".sdd", "ir.json"), JSON.stringify(IR));
    writeFileSync(join(dir, ".sdd", "product-design.json"), JSON.stringify(PD));
    const r = fragua(dir, ["mapear-ir"]);
    assert.equal(r.codigo, 0, r.salida);
    const { mapIRToSpec } = await import("../core/ir-to-spec-mapper.js");
    const esperado = mapIRToSpec(IR, PD);
    const real = JSON.parse(readFileSync(join(dir, ".sdd", "spec-draft.json"), "utf8"));
    assert.deepEqual(real, esperado);
  });

  test("CA-001-02 sin una entrada sale con 1 y dice cuál falta; opción desconocida sale con 2; --help muestra el uso", () => {
    const dir = mkdtempSync(join(base, "mapear-falta-"));
    mkdirSync(join(dir, ".sdd"));
    writeFileSync(join(dir, ".sdd", "ir.json"), JSON.stringify(IR));
    const falta = fragua(dir, ["mapear-ir"]);
    assert.equal(falta.codigo, 1, falta.salida);
    assert.match(falta.salida, /product-design\.json/);
    assert.equal(existsSync(join(dir, ".sdd", "spec-draft.json")), false);
    assert.equal(fragua(dir, ["mapear-ir", "--no-existe"]).codigo, 2);
    const ayuda = fragua(dir, ["mapear-ir", "--help"]);
    assert.equal(ayuda.codigo, 0);
    assert.match(ayuda.salida, /fragua mapear-ir/);
  });

  test("CA-001-03 solo escribe .sdd/spec-draft.json", () => {
    const dir = mkdtempSync(join(base, "mapear-solo-"));
    mkdirSync(join(dir, ".sdd"));
    writeFileSync(join(dir, ".sdd", "ir.json"), JSON.stringify(IR));
    writeFileSync(join(dir, ".sdd", "product-design.json"), JSON.stringify(PD));
    const antes = new Set(archivos(dir).map((f) => f.slice(dir.length)));
    assert.equal(fragua(dir, ["mapear-ir"]).codigo, 0);
    const nuevos = archivos(dir).map((f) => f.slice(dir.length)).filter((f) => !antes.has(f));
    assert.deepEqual(nuevos.map((f) => f.replaceAll("\\", "/")), ["/.sdd/spec-draft.json"]);
  });

  for (const clave of ["claude", "gemini"]) {
    test(`CA-001-04 en la instalación limpia de ${clave}, /sdd.construir usa «fragua mapear-ir» y no invoca un core/ ausente`, () => {
      const dir = /** @type {string} */ (instalado[clave]);
      const f = archivos(dir).find((x) => /sdd[.-]construir/.test(x.replaceAll("\\", "/")) && /\.md$/.test(x));
      assert.ok(f, `no se instaló /sdd.construir para ${clave}`);
      const texto = readFileSync(f, "utf8");
      assert.match(texto, /fragua mapear-ir/);
      // todo `node <ruta con core/>` debe estar protegido por una comprobación de que el archivo existe
      for (const m of texto.matchAll(/node\s+"?([^\s"]*core\/[^\s"]+)"?/g)) {
        const variable = m[1];
        assert.ok(/\$/.test(variable ?? ""), `invoca una ruta fija: ${variable}`);
      }
      const lineas = texto.split(/\r?\n/);
      lineas.forEach((l, i) => {
        if (!/node "\$MAPPER"/.test(l)) return;
        const antes = lineas.slice(Math.max(0, i - 3), i).join("\n");
        assert.match(antes, /-f "\$MAPPER"/, "invoca el mapper sin comprobar que existe");
      });
    });
  }
});

describe("CA-002: la adaptación no deja el hook de memoria como si existiera (P-02)", () => {
  test("CA-002-01 en la instalación para gemini ningún artefacto promete «hook agent-memory.js»", () => {
    const dir = /** @type {string} */ (instalado.gemini);
    const malos = [];
    // solo lo que la adaptación toca (skills, comandos y roles); `.sdd/docs/` se copia sin adaptar (P-06, límite declarado)
    for (const f of archivos(join(dir, ".gemini"))) {
      if (!/\.md$/.test(f)) continue;
      const t = readFileSync(f, "utf8");
      if (/\bhook `agent-memory\.js`/i.test(t)) malos.push(f.slice(dir.length));
    }
    assert.deepEqual(malos, []);
  });
});

describe("CA-003: argumentos y archivo de instrucciones (P-03)", () => {
  test("CA-003-01 /sdd.constitucion dice qué hacer si $1 no llega sustituido y su script no falla con $1 vacío", () => {
    const t = leer("commands/sdd.constitucion.md");
    // Integración del 2026-12-02: la fuente es neutral y ya no escribe `$1`; el argumento es el marcador `{{argumentos}}`, que el
    // enrutador sustituye por lo que cada herramienta entiende. Se mide lo mismo: la orden dice qué hacer si el argumento no llega
    // sustituido, y su script no usa un `$1` sin valor por defecto (que fallaría con `set -u`).
    assert.match(t, /argumento[^\n]*(sin sustituir|no llega|llega vac[ií]o)/i);
    assert.match(t, /\$\{1:-\}|\{\{argumentos\}\}/);
    assert.doesNotMatch(t, /"\$1"/);
  });

  test("CA-003-02 /sdd.comprimir presenta AGENTS.md o CLAUDE.md como archivos de instrucciones del proyecto", () => {
    const t = leer("commands/sdd.comprimir.md");
    assert.match(t, /AGENTS\.md/);
  });
});

describe("CA-004: los textos dicen lo que el código hace (P-04)", () => {
  test("CA-004-01 RELACION-CON-CLAUDE-CODE.md lista a Gemini entre los proveedores", () => {
    const linea = leer("docs/RELACION-CON-CLAUDE-CODE.md").split("\n").find((l) => /Anthropic, OpenAI/.test(l));
    assert.ok(linea, "no se halló la línea de proveedores");
    assert.match(linea, /Gemini/);
  });

  test("CA-004-02 ESTADO-ACTUAL.md ya no dice que solo Anthropic se probó con llamadas reales", () => {
    const t = leer("docs/ESTADO-ACTUAL.md");
    assert.doesNotMatch(t, /solo Anthropic se ha probado con llamadas reales/i);
    assert.match(t, /Gemini/);
  });

  test("CA-004-03 ESTADO-ACTUAL.md no cuenta «12 herramientas»", async () => {
    const t = leer("docs/ESTADO-ACTUAL.md");
    assert.doesNotMatch(t, /\b12 herramientas\b/);
    // Integración del 2026-12-02: la otra línea añadió Antigravity, así que son 11 herramientas; la cifra sale de los perfiles
    const { PERFILES } = await import("../core/enrutador/perfiles.js");
    const carpetas = ["agents", "generica"];
    const herramientas = Object.keys(PERFILES).filter((k) => !carpetas.includes(k)).length;
    assert.match(t, new RegExp(`${herramientas} herramientas y 2 carpetas comunes`));
  });

  test("CA-004-04 PROBLEMAS-CONOCIDOS.md T-1 figura como resuelto y cita el código 11", () => {
    const t = leer("docs/PROBLEMAS-CONOCIDOS.md");
    const i = t.indexOf("### T-1");
    assert.ok(i >= 0);
    const bloque = t.slice(i, t.indexOf("### T-2", i));
    assert.match(bloque.split("\n")[0] ?? "", /resuelto/i);
    assert.match(bloque, /\b11\b/);
    assert.doesNotMatch(bloque.split("\n")[0] ?? "", /\(abierto\)/);
  });
});

describe("CA-005: plantillas de incidencias neutrales (P-05)", () => {
  test("CA-005-01 ninguna plantilla pide solo la versión de Claude Code", () => {
    const dir = join(RAIZ, ".github", "ISSUE_TEMPLATE");
    for (const n of readdirSync(dir)) {
      const t = readFileSync(join(dir, n), "utf8");
      assert.doesNotMatch(t, /Claude Code versi[oó]n/, n);
      assert.doesNotMatch(t, /tools de Claude Code/, n);
    }
    assert.match(readFileSync(join(dir, "bug_report.md"), "utf8"), /[Hh]erramienta de código/);
  });
});

// @ts-check
/**
 * Spec 2026-11-29-fuente-neutral-comandos, alternativa (a): qué garantiza la adaptación a otras herramientas, qué queda como
 * residuo (con cifra) y que Claude Code no cambia. ADR-40 (propuesta). Criterios: CA-N01, CA-N02, CA-N03, CA-N04, CA-N05.
 *
 * Lo que NO dice: que lo adaptado funcione. Ninguna herramienta está probada en real (docs/ANFITRIONES.md); estas pruebas
 * miden texto, no comportamiento.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  RAIZ, CLAVES_NO_CLAUDE, PROHIBIDAS_TRAS_ADAPTAR, artefactosAdaptados, cabeceraDe, contarConstrucciones, inventarioDelFuente,
} from "./ayudas/medir-construcciones.js";
import { INTEGRACIONES } from "../core/instalacion/herramientas-destino.js";

/**
 * Residuos conocidos tras la adaptación (CA-N02): archivo del fuente, construcción y número de ocurrencias, medidos el
 * 2026-11-29 sobre los 79 artefactos instalables. Son lo que la adaptación por texto NO resuelve. La prueba falla si aparece
 * uno nuevo o si un número sube; si baja, hay que actualizar esta lista (trinquete). Es una lista de defectos conocidos, no de
 * garantías: ninguno de estos renglones se ha visto dañar una sesión real (nadie lo ha medido).
 * @type {ReadonlyArray<readonly [string, string, number]>}
 */
export const RESIDUOS_CONOCIDOS = Object.freeze([
  ["agents/seguridad.md", "$ARGUMENTS", 1],
  ["commands/sdd.analizar.md", "subagente", 2],
  // la frase «archivo de instrucciones de tu herramienta (`AGENTS.md`, `CLAUDE.md`, `GEMINI.md`)» nombra los tres archivos a propósito
  ["commands/sdd.comprimir.md", "CLAUDE.md", 2],
  // Integración de `pendiente/guardian-windows` (2026-12-02): su regla del hook de memoria resuelve más frases y el trinquete avanza
  // (2 → 1, 2 → 1 y 1 → 0), con los mismos valores que traía esa línea. La lista solo se estrecha.
  ["skills/adr-indexer/SKILL.md", "agent-memory.js", 1],
  // 2026-12-05: la skill de compactar memoria se reescribió y su residuo desapareció (1 → 0); en la fuente, 2 → 1.
  ["skills/orquestacion-ptc/SKILL.md", "subagente", 4],
]);

/** Frases en que la herramienta de destino es sujeto de una capacidad que solo tiene Claude Code (CA-N05). Lista de patrones: no detecta todo. */
const SUJETO_FALSO = /tu herramienta de código\)?\W{0,3}\s*(?:expone|inyecta|define|carga|tiene)\b/gi;

/** @param {string} dir @returns {string[]} archivos (rutas relativas con `/`) bajo `dir` */
function archivosDe(dir) {
  /** @type {string[]} */ const salida = [];
  const rec = (/** @type {string} */ d, /** @type {string} */ rel) => {
    for (const e of readdirSync(d, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
      if (e.isDirectory()) rec(join(d, e.name), `${rel}${e.name}/`);
      else salida.push(`${rel}${e.name}`);
    }
  };
  rec(dir, "");
  return salida;
}
const huella = (/** @type {string} */ ruta) => createHash("sha256").update(readFileSync(ruta)).digest("hex");

describe("Claude Code no cambia (CA-N04)", () => {
  test("`init` para Claude deja skills/ idénticas a las del paquete y comandos y agentes generados desde la fuente neutral", () => {
    const cwd = realpathSync(mkdtempSync(join(tmpdir(), "fragua-n04-")));
    const home = realpathSync(mkdtempSync(join(tmpdir(), "fragua-n04-h-")));
    try {
      const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "init", "--perfil", "completo"], {
        cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, HOME: home, USERPROFILE: home },
      });
      assert.equal(r.status, 0, `${r.stdout}${r.stderr}`);
      let comparados = 0;
      // Los agentes y los comandos de Claude Code se generan desde la fuente neutral: lo que init copia es anfitriones/claude/agents/ (spec
      // independencia-del-anfitrion, D3) y anfitriones/claude/commands/ (spec enrutador-de-anfitriones, CA-003-08), que tests/anfitriones-claude.test.js compara byte a byte con las copias de referencia
      for (const carpeta of ["commands", "agents", "skills"]) {
        const origen = carpeta === "skills" ? join(RAIZ, carpeta) : join(RAIZ, "anfitriones", "claude", carpeta), instalado = join(cwd, ".claude", carpeta);
        const esperados = archivosDe(origen), instalados = archivosDe(instalado);
        assert.deepEqual(instalados, esperados, `${carpeta}: lista de archivos distinta`);
        for (const f of esperados) {
          if (carpeta === "skills") assert.equal(huella(join(instalado, f)), huella(join(origen, f)), `${carpeta}/${f}: el contenido para Claude Code cambió`);
          // Comandos y agentes: lo generado para el plugin, salvo que en una instalación por proyecto no existe la variable del plugin
          else assert.equal(readFileSync(join(instalado, f), "utf8").replace(/\r\n/g, "\n"), readFileSync(join(origen, f), "utf8").replace(/\r\n/g, "\n").replaceAll("${CLAUDE_PLUGIN_ROOT}", "$(fragua ruta-paquete)"), `${carpeta}/${f}`);
          comparados++;
        }
      }
      // El umbral bajó de 100 a 90 el 2026-12-02: se retiraron los documentos sueltos de las dos skills de publicación
      assert.ok(comparados > 90, `se comparan los archivos de verdad (${comparados})`);
    } finally {
      rmSync(cwd, { recursive: true, force: true });
      rmSync(home, { recursive: true, force: true });
    }
  });

  test("solo Claude Code lee la fuente sin adaptar (dato del perfil), y la adaptación no alcanza a sus skills", () => {
    assert.deepEqual(Object.values(INTEGRACIONES).filter((x) => x.nativa).map((x) => x.clave), ["claude"]);
    assert.throws(() => artefactosAdaptados("claude"), /integración desconocida|claude/, "la ayuda de medición tampoco adapta para Claude");
  });
});

describe("garantía por herramienta (CA-N01)", () => {
  test("hay 12 integraciones que no son Claude Code", () => {
    assert.equal(CLAVES_NO_CLAUDE.length, 12, CLAVES_NO_CLAUDE.join(", "));
  });

  for (const clave of CLAVES_NO_CLAUDE) {
    test(`${clave}: ninguna skill, comando ni rol conserva las construcciones prohibidas fuera de la nota`, () => {
      const arts = artefactosAdaptados(clave);
      assert.ok(arts.some((a) => a.tipo === "skill") && arts.some((a) => a.tipo === "comando") && arts.some((a) => a.tipo === "rol"), "los tres tipos de artefacto");
      /** @type {string[]} */ const malos = [];
      for (const a of arts) {
        const c = contarConstrucciones(a.texto);
        for (const p of PROHIBIDAS_TRAS_ADAPTAR) if (c[p]) malos.push(`${a.archivo} (${a.tipo}): ${p} ×${c[p]}`);
        const cab = contarConstrucciones(cabeceraDe(a.texto));
        if (cab["tools:"]) malos.push(`${a.archivo}: cabecera con tools:`);
        if (/^\s+allowed-tools:/m.test(cabeceraDe(a.texto))) malos.push(`${a.archivo}: allowed-tools anidado`);
        if (/\.claude\/(?:skills|agents)\//.test(a.texto) && clave !== "claude") malos.push(`${a.archivo}: ruta .claude/skills|agents`);
      }
      assert.deepEqual(malos, []);
    });
  }

  test("las once integraciones dejan exactamente los mismos residuos (la adaptación de texto no depende de la herramienta)", () => {
    const firma = (/** @type {string} */ c) => JSON.stringify(artefactosAdaptados(c).map((a) => [a.archivo, contarConstrucciones(a.texto)]));
    const base = firma(CLAVES_NO_CLAUDE[0]);
    for (const c of CLAVES_NO_CLAUDE) assert.equal(firma(c), base, c);
  });
});

describe("residuos con cifra (CA-N02)", () => {
  test("los residuos medidos son exactamente la lista declarada; si sube o aparece uno nuevo falla, si baja hay que actualizar la lista", () => {
    /** @type {Map<string, number>} */ const reales = new Map();
    for (const a of artefactosAdaptados("codex")) {
      for (const [k, n] of Object.entries(contarConstrucciones(a.texto))) reales.set(`${a.archivo}|${k}`, n);
    }
    /** @type {string[]} */ const nuevos = [], suben = [], bajan = [];
    const declarados = new Map(RESIDUOS_CONOCIDOS.map(([f, k, n]) => [`${f}|${k}`, n]));
    for (const [clave, n] of reales) {
      const d = declarados.get(clave);
      if (d === undefined) nuevos.push(`${clave} ×${n}`);
      else if (n > d) suben.push(`${clave}: ${d} → ${n}`);
      else if (n < d) bajan.push(`${clave}: ${d} → ${n}`);
    }
    for (const clave of declarados.keys()) if (!reales.has(clave)) bajan.push(`${clave}: desapareció`);
    assert.deepEqual(nuevos, [], "residuo nuevo: arréglalo en la adaptación o decláralo en RESIDUOS_CONOCIDOS con su motivo");
    assert.deepEqual(suben, [], "un residuo creció");
    assert.deepEqual(bajan, [], "un residuo bajó: actualiza RESIDUOS_CONOCIDOS (el trinquete solo avanza)");
  });
});

describe("sin afirmaciones falsas sobre la herramienta de destino (CA-N05)", () => {
  test("ninguna salida adaptada convierte a «tu herramienta de código» en sujeto de una capacidad de Claude Code", () => {
    /** @type {string[]} */ const malos = [];
    for (const a of artefactosAdaptados("codex")) {
      for (const m of a.texto.matchAll(SUJETO_FALSO)) malos.push(`${a.archivo}: «${a.texto.slice(m.index, m.index + 80).split("\n")[0]}»`);
    }
    assert.deepEqual(malos, [], "una sustitución de «Claude Code» produjo una afirmación falsa sobre otra herramienta");
  });

  test("la prueba de la prueba: el patrón detecta el caso conocido y deja pasar uno inocuo", () => {
    assert.equal("# tu herramienta de código expone $CLAUDE_PLUGIN_ROOT".match(SUJETO_FALSO)?.length, 1);
    assert.equal("Corre en tu herramienta de código.".match(SUJETO_FALSO), null);
  });
});

describe("inventario del fuente (CA-N03)", () => {
  const BASELINE = JSON.parse(readFileSync(join(RAIZ, "tests", "baseline-construcciones-claude.json"), "utf8"));

  test("cada archivo del fuente tiene, por construcción, la cuenta del baseline: nada nuevo sin clasificar", () => {
    const actual = inventarioDelFuente();
    /** @type {string[]} */ const nuevos = [], bajan = [];
    for (const [archivo, cuentas] of Object.entries(actual)) {
      for (const [k, n] of Object.entries(cuentas)) {
        const base = BASELINE.archivos?.[archivo]?.[k];
        if (base === undefined) nuevos.push(`${archivo}: ${k} ×${n} (no está en el baseline)`);
        else if (n > base) nuevos.push(`${archivo}: ${k} ${base} → ${n}`);
        else if (n < base) bajan.push(`${archivo}: ${k} ${base} → ${n}`);
      }
    }
    for (const [archivo, cuentas] of Object.entries(BASELINE.archivos ?? {})) {
      for (const k of Object.keys(/** @type {object} */ (cuentas))) if (actual[archivo]?.[k] === undefined) bajan.push(`${archivo}: ${k} desapareció`);
    }
    assert.deepEqual(nuevos, [], "una construcción propia de Claude Code entró al fuente sin clasificar: la adaptación debe resolverla o declararse en RESIDUOS_CONOCIDOS, y el baseline se actualiza a propósito");
    assert.deepEqual(bajan, [], "el fuente tiene menos construcciones que el baseline: actualiza tests/baseline-construcciones-claude.json (el trinquete solo avanza)");
  });

  test("la prueba de la prueba: contar detecta Task( y un id de modelo en un texto nuevo", () => {
    const c = contarConstrucciones("Usa Task(x) y claude-opus-4-7 aquí");
    assert.equal(c["Task("], 1);
    assert.equal(c["claude-modelo"], 1);
  });
});

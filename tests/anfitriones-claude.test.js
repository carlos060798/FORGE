// @ts-check
/**
 * Fuente neutral de agentes y Claude Code como destino generado (spec 2026-12-01-independencia-del-anfitrion, R003, CA-003-01 a
 * CA-003-04; decisiones D1 y D3 del dueño; ADR-44, propuesta).
 *
 * Lo que Claude Code recibe no cambia: `anfitriones/claude/agents/*.md` generado desde la fuente neutral debe ser byte a byte igual
 * a las copias de referencia de `tests/fixtures/anfitriones/claude/agents/` (los agents/*.md tal como estaban el 2026-12-02).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

import { agenteAClaude, CARPETA_CLAUDE, COLORES_CLAUDE } from "../core/instalacion/generar-anfitrion.js";
import { aClaude, herramientasNeutralesDe, nivelDe, soloLecturaDe, HERRAMIENTAS_NEUTRALES, NIVELES } from "../core/instalacion/vocabulario-herramientas.js";
import { separarCabecera } from "../core/instalacion/skills-de-comandos.js";
import { AGENTES_SOLO_LECTURA } from "../core/evidencia/guardian-reglas.js";
import { AgentRegistry } from "../core/agent-registry.js";
import { divergencias } from "../scripts/generar-anfitriones.mjs";

const lf = (/** @type {string} */ t) => t.replace(/\r\n/g, "\n");
const AGENTES = readdirSync(join(ROOT, "agents")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)).sort();
const fuente = (/** @type {string} */ a) => readFileSync(join(ROOT, "agents", `${a}.md`), "utf8");

describe("CA-003-01: la fuente agents/*.md es neutral", () => {
  test("declara nivel, herramientas y solo_lectura; no declara model, tools ni color", () => {
    assert.equal(AGENTES.length, 14);
    for (const a of AGENTES) {
      const { campos } = separarCabecera(fuente(a));
      assert.ok(NIVELES.includes(String(campos.get("nivel"))), `${a}: nivel «${campos.get("nivel")}»`);
      const { neutrales, desconocidas, origen } = herramientasNeutralesDe(campos);
      assert.equal(origen, "herramientas", `${a}: la cabecera debe usar herramientas:`);
      assert.ok(neutrales.length > 0, `${a}: sin herramientas`);
      assert.deepEqual(desconocidas, [], `${a}: herramientas fuera del vocabulario`);
      assert.ok(campos.has("solo_lectura"), `${a}: falta solo_lectura`);
      for (const prohibido of ["model", "tools", "color"]) assert.equal(campos.get(prohibido), undefined, `${a}: conserva ${prohibido}:`);
    }
  });
  test("ningún agente de solo lectura declara escribir ni editar", () => {
    for (const a of AGENTES) {
      const { campos } = separarCabecera(fuente(a));
      if (soloLecturaDe(campos)) assert.deepEqual(herramientasNeutralesDe(campos).neutrales.filter((h) => h === "escribir" || h === "editar"), [], a);
    }
  });
});

describe("CA-003-02: Claude Code recibe exactamente lo que recibía", () => {
  const golden = join(ROOT, "tests", "fixtures", "anfitriones", "claude", "agents");
  for (const a of AGENTES) {
    test(`${a}: lo generado es byte a byte la copia de referencia`, () => {
      const r = agenteAClaude(a, fuente(a));
      assert.equal(r.ruta, `${CARPETA_CLAUDE}/${a}.md`);
      assert.deepEqual(r.avisos, []);
      assert.equal(lf(r.contenido), lf(readFileSync(join(golden, `${a}.md`), "utf8")), a);
    });
  }
  test("anfitriones/claude/agents/ del repositorio está al día con la fuente", () => {
    assert.ok(existsSync(join(ROOT, CARPETA_CLAUDE)), `falta ${CARPETA_CLAUDE}/ (ejecuta node scripts/generar-anfitriones.mjs)`);
    assert.deepEqual(divergencias(ROOT), []);
  });
  test("la cabecera antigua (tools: con nombres de Claude Code, model: alias) sigue generando lo mismo, con aviso", () => {
    const antigua = "---\nname: x\ndescription: d\nmodel: opus\ncolor: blue\ntools: [\"Read\", \"Grep\", \"Glob\", \"Bash\"]\ngoal: \"g\"\n---\n\ncuerpo\n";
    const nueva = "---\nname: x\ndescription: d\nnivel: alto\nherramientas: [\"leer\", \"buscar\", \"terminal\"]\nsolo_lectura: true\ngoal: \"g\"\n---\n\ncuerpo\n";
    const a = agenteAClaude("x", antigua), n = agenteAClaude("x", nueva);
    assert.equal(a.contenido.replace("color: gray", ""), n.contenido.replace("color: gray", ""));
    assert.ok(a.avisos.some((m) => /forma antigua/.test(m)));
    assert.deepEqual(n.avisos, []);
  });
});

describe("CA-003-03: ida y vuelta por el vocabulario", () => {
  test("neutral → Claude → neutral conserva la lista, en orden canónico", () => {
    for (const combinacion of [["leer"], ["leer", "escribir"], ["leer", "buscar", "terminal"], ["leer", "escribir", "buscar", "terminal"], [...HERRAMIENTAS_NEUTRALES]]) {
      const claude = aClaude(combinacion);
      const vuelta = herramientasNeutralesDe(new Map([["tools", JSON.stringify(claude)]])).neutrales;
      assert.deepEqual(vuelta, HERRAMIENTAS_NEUTRALES.filter((h) => combinacion.includes(h)), combinacion.join(","));
    }
  });
  test("la traducción a Claude nunca añade una herramienta que la fuente no pidió", () => {
    assert.deepEqual(aClaude(["leer"]), ["Read"]);
    assert.deepEqual(aClaude(["leer", "buscar", "terminal"]), ["Read", "Grep", "Glob", "Bash"]);
    assert.deepEqual(aClaude([]), []);
  });
  test("nivelDe: nivel neutral, alias e identificador de Claude; sin nada, medio", () => {
    assert.equal(nivelDe(new Map([["nivel", "alto"]])), "alto");
    assert.equal(nivelDe(new Map([["model", "opus"]])), "alto");
    assert.equal(nivelDe(new Map([["model", "claude-haiku-4-5-20251001"]])), "economico");
    assert.equal(nivelDe(new Map()), "medio");
  });
});

describe("CA-003-04: la lista de solo lectura del guardián coincide con la fuente", () => {
  test("AGENTES_SOLO_LECTURA == { agentes con solo_lectura: true }", () => {
    const fuente_ = AGENTES.filter((a) => soloLecturaDe(separarCabecera(fuente(a)).campos)).sort();
    assert.deepEqual([...AGENTES_SOLO_LECTURA].sort(), fuente_);
  });
  test("cada agente tiene su color en la tabla del destino Claude (dato de presentación que la fuente no lleva)", () => {
    for (const a of AGENTES) assert.ok(a in COLORES_CLAUDE, a);
  });
});

describe("el motor lee la fuente neutral", () => {
  test("AgentRegistry: nivel → model neutral, herramientas → tools de Claude (para quien aún las consulte)", () => {
    const registro = new AgentRegistry();
    const warn = console.warn; console.warn = () => {};
    try { registro.load(join(ROOT, "agents")); } finally { console.warn = warn; }
    assert.deepEqual(registro.avisos, [], "ninguna cabecera de la fuente se descarta");
    const arquitecto = registro.getOrThrow("arquitecto");
    assert.equal(arquitecto.model, "alto");
    assert.deepEqual(arquitecto.tools, ["Read", "Grep", "Glob", "Bash"]);
    assert.equal(registro.getOrThrow("tester").model, "medio");
  });
});

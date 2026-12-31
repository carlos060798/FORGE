// @ts-check
/** Nombres con tildes o eñes en cualquiera de sus dos formas Unicode (spec 2026-12-29-nombres-unicode-al-instalar). */
import "./helpers-sin-residuos.js";
import { after, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { piezasQueFaltan, rutaEnDisco } from "../core/instalacion/nombres-unicode.js";
import { aplicar, planificar } from "../core/instalacion/desinstalar.js";
import { COMANDOS_DE_RUTA } from "../core/instalacion/perfiles.js";

const base = mkdtempSync(join(tmpdir(), "fragua-unicode-"));
after(() => rmSync(base, { recursive: true, force: true }));
/** @param {string} dir @param {string[]} nombres */
const carpeta = (dir, nombres) => { const d = join(base, dir); mkdirSync(d, { recursive: true }); for (const n of nombres) writeFileSync(join(d, n), "x\n"); return d; };

test("rutaEnDisco encuentra el nombre en cualquiera de las dos formas, también en carpetas", () => {
  for (const [enDisco, pedida] of /** @type {["NFC"|"NFD", "NFC"|"NFD"][]} */ ([["NFD", "NFC"], ["NFC", "NFD"], ["NFC", "NFC"]])) {
    const d = carpeta(`r-${enDisco}-${pedida}/${"diseño".normalize(enDisco)}`, ["acción.md".normalize(enDisco)]);
    const hallada = rutaEnDisco(join(d, ".."), "diseño/acción.md".normalize(pedida));
    assert.equal(hallada?.normalize("NFC"), "diseño/acción.md".normalize("NFC"));
    assert.ok(existsSync(join(d, "..", /** @type {string} */ (hallada))));
  }
  assert.equal(rutaEnDisco(base, "no-está/ñ.md"), null);
  assert.equal(rutaEnDisco(base, "nada.md"), null);
});

test("desinstalar quita lo de Fragua aunque su nombre esté descompuesto, y deja lo ajeno", () => {
  const ref = join(carpeta("ref/.claude/commands", ["sdd.diseñar.md".normalize("NFC")]), "..", "..");
  const comandos = carpeta("proy/.claude/commands", ["sdd.diseñar.md".normalize("NFD"), "año.md".normalize("NFD")]);
  const proyecto = join(comandos, "..", "..");
  const plan = planificar({ proyecto, referencias: [ref], seccionDeInstrucciones: () => null });
  assert.equal(plan.borrar.length, 1);
  assert.deepEqual(aplicar(proyecto, plan).fallos, []);
  assert.deepEqual(readdirSync(comandos).map((n) => n.normalize("NFC")), ["año.md".normalize("NFC")]);
});

test("piezasQueFaltan mira el disco: comandos, skills, roles y agentes", () => {
  const piezas = { comandos: COMANDOS_DE_RUTA.guiado, agentes: ["critico-visual"], skills: ["diagramas"] };
  const skills = carpeta("p/skills", []);
  assert.deepEqual(piezasQueFaltan({ comandos: null, agentes: null, skills }, piezas), piezas);
  for (const n of ["diagramas", "rol-critico-visual", "sdd-disenar"]) carpeta(`p/skills/${n}`, ["SKILL.md"]);
  const nada = { comandos: [], agentes: [], skills: [] };
  assert.deepEqual(piezasQueFaltan({ comandos: null, agentes: null, skills }, piezas), nada);
  const comandos = carpeta("p/commands", ["sdd.diseñar.md".normalize("NFD")]);
  assert.deepEqual(piezasQueFaltan({ comandos, agentes: carpeta("p/agents", ["critico-visual.agent.md"]), skills }, piezas), nada);
  assert.deepEqual(piezasQueFaltan({ comandos: join(base, "p/gemini"), agentes: null, skills: null }, { ...nada, comandos: [...piezas.comandos] }).comandos.length, 1);
  carpeta("p/gemini/sdd", ["disenar.toml"]);
  assert.deepEqual(piezasQueFaltan({ comandos: join(base, "p/gemini"), agentes: null, skills: null }, { ...nada, comandos: [...piezas.comandos] }), nada);
});

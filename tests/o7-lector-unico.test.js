// @ts-check
/**
 * CA-001-01 (E1-08): el estado del proyecto se lee por el lector único. Un estado ilegible no se toma por inexistente, y
 * ningún archivo nuevo de core/ o cli/ lee `.sdd/estado.json` por su cuenta.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parse } from "acorn";

import { ErrorDecision, leerDecision, rutaDeDecision } from "../core/decision-tecnica.js";
import { comprobarArranque } from "../core/arranque.js";
import { leerEjecucion } from "../core/aprobacion-ejecucion.js";
import { matrizDelProyecto } from "../core/evidencia/criterios.js";
import { ProjectMemory } from "../core/project-memory.js";
import { SpecKitAdapter } from "../core/adapters/speckit-adapter.js";
import { AnfitrionAdapter } from "../core/adapters/anfitrion-adapter.js";

const RAIZ = dirname(dirname(fileURLToPath(import.meta.url)));
/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });

/** @param {string} [estado] texto de estado.json; sin él no hay archivo */
function proyecto(estado) {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-lector-")));
  creadas.push(d);
  mkdirSync(join(d, ".sdd"));
  if (estado !== undefined) writeFileSync(join(d, ".sdd", "estado.json"), estado);
  return d;
}
const ROTO = "{ \"spec_activa\": \"s1\", ";
const DICE = /estado\.json no se puede leer/;

describe("CA-001-01: un estado ilegible se dice", () => {
  test("la decisión de tecnología no se da por inexistente", () => {
    const d = proyecto(ROTO);
    assert.throws(() => leerDecision(d), (e) => e instanceof ErrorDecision && DICE.test(e.message));
    assert.throws(() => rutaDeDecision(d), ErrorDecision);
  });

  test("sin archivo sigue siendo «sin decisión»", () => {
    const d = proyecto();
    assert.equal(rutaDeDecision(d), null);
    assert.equal(leerDecision(d), null);
  });

  test("el arranque de run y resume lo dice", () => {
    const paradas = comprobarArranque(proyecto(ROTO));
    assert.equal(paradas.length, 1);
    assert.match(paradas[0].texto, DICE);
  });

  test("lo que se firmaría: se detiene con el motivo (también con una lista, que antes pasaba)", () => {
    for (const texto of [ROTO, "[]"]) assert.throws(() => leerEjecucion(proyecto(texto)), DICE);
  });

  test("la matriz de criterios no dice «no hay especificación activa»", () => {
    const r = matrizDelProyecto(proyecto(ROTO));
    assert.equal(r.ok, false);
    assert.match(/** @type {any} */ (r).motivo, DICE);
  });

  test("ProjectMemory no lo toma por vacío ni lo pisa", () => {
    const d = proyecto(ROTO);
    const m = new ProjectMemory(d);
    assert.throws(() => m.read(), DICE);
    assert.throws(() => m.update({ pipeline_step: "idea" }), DICE);
    assert.equal(readFileSync(join(d, ".sdd", "estado.json"), "utf8"), ROTO);
  });

  test("los traspasos a otra herramienta fallan con el motivo", async () => {
    for (const adaptador of [new SpecKitAdapter(), new AnfitrionAdapter()]) {
      const cwd = proyecto(ROTO);
      adaptador.validarTarea = () => ({ valid: true, errors: [] });
      const r = /** @type {any} */ (await adaptador.ejecutar({ cwd, agente: "coder", prompt: "x" }));
      assert.match(JSON.stringify(r), DICE, adaptador.constructor.name);
    }
  });
});

// ── Ningún lector directo nuevo ───────────────────────────────────────────────

/** Archivos que leen `estado.json` sin el lector único, cada uno con su razón. La lista solo debería encoger. */
const JUSTIFICADOS = /** @type {Record<string, string>} */ ({
  "core/state-store.js": "es el lector único",
  "core/evidencia/cadena.js": "lectura confinada de la evidencia (sin enlaces, con tope); si no puede leer, dice el motivo",
  "core/evidencia/criterios.js": "no puede importar nada (CA-003-03); distingue ilegible de ausente y lo dice",
  "cli/comandos/instalar.js": "solo decide el texto de cierre de `init --template`; lectura sin seguir enlaces y no escribe el estado",
});

const LECTORAS = /^(readFile|readFileSync|createReadStream|openSync|leer\w*|cargar\w*)$/;
const LECTOR_UNICO = new Set(["leerEstadoDeRuta", "leerEstadoProyecto"]);

/**
 * Llamadas que leen una ruta acabada en `estado.json`, escrita ahí mismo o guardada antes en una variable o propiedad.
 * @param {string} codigo @returns {number[]} líneas
 */
function lecturasDirectas(codigo) {
  const arbol = parse(codigo, { ecmaVersion: "latest", sourceType: "module", locations: true, allowHashBang: true });
  /** @type {number[]} */ const lineas = [];
  /** @type {Set<string>} */ const propiedades = new Set();
  const esNodo = (/** @type {any} */ n) => n !== null && typeof n === "object" && typeof n.type === "string";
  const hijos = (/** @type {any} */ n) => Object.values(n).flatMap((v) => (Array.isArray(v) ? v.filter(esNodo) : esNodo(v) ? [v] : []));
  const nombrado = (/** @type {any} */ n) => (n.type === "Identifier" ? n.name : n.type === "MemberExpression" && !n.computed ? n.property.name : null);
  /** ¿La expresión nombra el estado? No se mira dentro de otra llamada lectora: su resultado es contenido, no ruta. @returns {boolean} */
  const nombraEstado = (/** @type {any} */ n, /** @type {Set<string>} */ locales) => {
    if (n.type === "Literal") return typeof n.value === "string" && /(^|[\\/])estado\.json$/.test(n.value);
    if (n.type === "TemplateElement") return /(^|[\\/])estado\.json$/.test(n.value.raw);
    if (n.type === "Identifier") return locales.has(n.name);
    if (n.type === "MemberExpression" && n.object.type === "ThisExpression") return propiedades.has(n.property.name);
    if (n.type === "CallExpression" && (LECTORAS.test(nombrado(n.callee) ?? "") || nombrado(n.callee) === "existsSync")) return false;
    if (n.type === "ConditionalExpression") return nombraEstado(n.consequent, locales) || nombraEstado(n.alternate, locales);
    return hijos(n).some((h) => nombraEstado(h, locales));
  };
  const recorrer = (/** @type {any} */ n, /** @type {Set<string>} */ locales) => {
    const ambito = /Function/.test(n.type) ? new Set(locales) : locales;
    if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init && !/Function/.test(n.init.type) && nombraEstado(n.init, ambito)) ambito.add(n.id.name);
    if (n.type === "AssignmentExpression" && n.left.type === "MemberExpression" && n.left.object.type === "ThisExpression" && nombraEstado(n.right, ambito)) propiedades.add(n.left.property.name);
    if (n.type === "CallExpression") {
      const nombre = nombrado(n.callee) ?? "";
      if (LECTORAS.test(nombre) && !LECTOR_UNICO.has(nombre) && n.arguments.some((/** @type {any} */ a) => nombraEstado(a, ambito))) lineas.push(n.loc.start.line);
    }
    for (const h of hijos(n)) recorrer(h, ambito);
  };
  recorrer(arbol, new Set());
  return lineas;
}

/** @param {string} dir @returns {string[]} */
const fuentes = (dir) => readdirSync(join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => {
  const rel = `${dir}/${e.name}`;
  if (e.isDirectory()) return e.name === "node_modules" ? [] : fuentes(rel);
  return /\.(js|mjs|cjs)$/.test(e.name) ? [rel] : [];
});

describe("CA-001-01: solo el lector único lee estado.json", () => {
  test("el detector reconoce las formas que había (no pasa en vacío)", () => {
    const formas = [
      "JSON.parse(readFileSync(join(c, '.sdd', 'estado.json'), 'utf8'));",
      "function f(c) { const p = join(c, '.sdd', 'estado.json'); return JSON.parse(readFileSync(p, 'utf8')); }",
      "class A { constructor(d) { this.estadoPath = join(d, 'estado.json'); } r() { return fs.readFileSync(this.estadoPath); } }",
      "const e = leerJson('.sdd/estado.json');",
      "const e = existsSync(r) ? JSON.parse(readFileSync(join(c, 'estado.json'))) : null;",
      "const e = leerJsonSdd(path.join(cwd, '.sdd', 'estado.json'));",
    ];
    for (const f of formas) assert.equal(lecturasDirectas(f).length, 1, f);
    assert.deepEqual(lecturasDirectas("leerEstadoDeRuta(join(c, '.sdd', 'estado.json')); leer(join(c, 'estado-tareas.json')); writeFileSync(join(c, 'estado.json'), x);"), []);
  });

  test("core/ y cli/ no tienen lectores directos fuera de la lista razonada", () => {
    const nuevos = [];
    for (const rel of [...fuentes("core"), ...fuentes("cli")]) {
      if (Object.hasOwn(JUSTIFICADOS, rel)) continue;
      const lineas = lecturasDirectas(readFileSync(join(RAIZ, rel), "utf8"));
      if (lineas.length) nuevos.push(`${rel}:${lineas.join(",")}`);
    }
    assert.deepEqual(nuevos, [], "usa leerEstadoProyecto o leerEstadoDeRuta de core/state-store.js");
  });
});

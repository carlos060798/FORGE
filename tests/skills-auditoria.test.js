// @ts-check
/**
 * Auditoría de las 42 skills fuente contra el estándar abierto (https://agentskills.io/specification) y las convenciones del
 * spike 2026-12-03-transversalidad (§1 a §5, §7.5). Spec 2026-12-03-limpieza-de-contenido, R001 (CA-001-01 a CA-001-07).
 * Solo lee las fuentes: sin red, sin modelos.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";

import { separarCabecera, validarSkill } from "../core/instalacion/skills-de-comandos.js";
import { ROOT } from "./instalacion-ayudas.js";

/** Umbrales explícitos (spec §4, R001). */
export const UMBRALES = Object.freeze({
  descripcionMax: 512,       // el estándar admite 1024; las herramientas cargan la descripción siempre (spike §7.5)
  cuerpoMax: 500,            // límite del estándar
  cuerpoIdeal: 200,          // objetivo: lo largo va a references/, scripts/ o assets/
  compatibilidadMax: 500,
  nombreMax: 64,
});

const SUBCARPETAS_PERMITIDAS = ["scripts", "references", "assets"];
/** `vercel-deploy` la inicia solo la persona: lleva una clave de Claude Code, que lee `skills/` tal cual (publicar-lo-pide-la-persona.test.js). */
const PROPIOS = (/** @type {string} */ n) => (n === "vercel-deploy" ? ["disable-model-invocation"] : []);
const CAMPOS_ESTANDAR = ["name", "description", "license", "compatibility", "metadata", "allowed-tools"];
/** Fórmulas con las que una descripción dice cuándo usar la skill. */
const CUANDO = /\b(?:[úu]sala|[úu]salo|usar|usa esta|se invoca|se activa|inv[óo]cala|cuando|al pedir|tras|antes de|si el usuario|si la persona)\b/i;
/** Palabras vacías del español: una descripción en español natural las lleva. */
const ESPANOL = /\b(?:el|la|los|las|de|del|que|para|con|una?|en|por|se)\b/i;

/**
 * Skills cuyo procedimiento exige algo concreto del entorno y lo declaran en `compatibility` (CA-001-06):
 * nombre → expresión que debe aparecer.
 * @type {Readonly<Record<string, RegExp>>}
 */
export const REQUISITOS_DE_ENTORNO = Object.freeze({
  "effort-router": /Claude Code/,
  "cache-audit": /Claude Code/,
  "vercel-deploy": /Vercel/i,
  "deploy-vercel": /Vercel/i,
  "github-connect": /\bgh\b/,
  "indexar-proyecto": /fragua/i,
  "observabilidad-consumo": /guardi[aá]n/i,
  "memory-compactor": /guardi[aá]n/i,
  "adr-indexer": /guardi[aá]n/i,
});

const PRODUCTO_EN_COMPATIBILITY = /Claude|Codex|Gemini|Antigravity|Copilot|Cursor|Anthropic|OpenAI/i;
const carpetas = readdirSync(join(ROOT, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();
const leer = (n) => readFileSync(join(ROOT, "skills", n, "SKILL.md"), "utf8").replace(/\r\n/g, "\n");
const sinComillas = (v) => { try { return String(JSON.parse(v)); } catch { return v.replace(/^(["'])([\s\S]*)\1$/, "$2"); } };
const descripcion = (n) => sinComillas(separarCabecera(leer(n)).campos.get("description") ?? "");
const lineasDeCuerpo = (n) => separarCabecera(leer(n)).cuerpo.replace(/\n$/, "").split("\n").length;

/** @param {string} dir @returns {string[]} archivos (rutas relativas con `/`) */
function archivosDe(dir, rel = "") {
  /** @type {string[]} */ const salida = [];
  for (const e of readdirSync(join(dir, rel), { withFileTypes: true })) {
    if (e.isDirectory()) salida.push(...archivosDe(dir, `${rel}${e.name}/`));
    else salida.push(`${rel}${e.name}`);
  }
  return salida;
}

/** Enlaces Markdown relativos `[texto](ruta)` de un texto, sin los bloques de código ni las URL ni las anclas. */
function enlacesRelativos(texto) {
  const sinCodigo = texto.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
  return [...sinCodigo.matchAll(/\]\(([^)\s]+)\)/g)].map((m) => m[1]).filter((r) => !/^(?:[a-z]+:|#|\/\/)/i.test(r)).map((r) => r.split("#")[0]).filter(Boolean);
}

describe("R001: auditoría de las skills fuente", () => {
  test("hay 42 skills y cada carpeta tiene su SKILL.md", () => {
    assert.equal(carpetas.length, 42, carpetas.join(", "));
    for (const n of carpetas) assert.ok(existsSync(join(ROOT, "skills", n, "SKILL.md")), `${n}: falta SKILL.md`);
  });

  test("CA-001-01: name igual a la carpeta y con el patrón del estándar", () => {
    for (const n of carpetas) {
      const nombre = sinComillas(separarCabecera(leer(n)).campos.get("name") ?? "");
      assert.equal(nombre, n, `${n}: name distinto de la carpeta`);
      assert.match(nombre, /^[a-z0-9]+(?:-[a-z0-9]+)*$/, n);
      assert.ok(nombre.length <= UMBRALES.nombreMax, n);
    }
  });

  test("CA-001-02: descripción de 1 a 512 caracteres, en español y que dice cuándo usarla", () => {
    /** @type {string[]} */ const malos = [];
    for (const n of carpetas) {
      const d = descripcion(n);
      if (d.length < 1 || d.length > UMBRALES.descripcionMax) malos.push(`${n}: ${d.length} caracteres (máximo ${UMBRALES.descripcionMax})`);
      if (!ESPANOL.test(d)) malos.push(`${n}: no parece español`);
      if (!CUANDO.test(d)) malos.push(`${n}: no dice cuándo usarla («Úsala cuando…»)`);
    }
    assert.deepEqual(malos, []);
  });

  test("CA-001-03: cuerpo de como máximo 200 líneas (el estándar pide menos de 500), sin excepciones", () => {
    /** @type {string[]} */ const largos = [];
    for (const n of carpetas) {
      const l = lineasDeCuerpo(n);
      assert.ok(l < UMBRALES.cuerpoMax, `${n}: ${l} líneas (el estándar pide menos de ${UMBRALES.cuerpoMax})`);
      if (l > UMBRALES.cuerpoIdeal) largos.push(`${n}: ${l}`);
    }
    assert.deepEqual(largos, [], `cuerpos de más de ${UMBRALES.cuerpoIdeal} líneas: lo largo va a references/, scripts/ o assets/`);
  });

  test("CA-001-04: solo SKILL.md y scripts/, references/, assets/ a un nivel, todo enlazado y sin enlaces rotos", () => {
    /** @type {string[]} */ const malos = [];
    for (const n of carpetas) {
      const dir = join(ROOT, "skills", n);
      const md = leer(n);
      for (const e of readdirSync(dir, { withFileTypes: true })) {
        if (e.isFile() && e.name === "SKILL.md") continue;
        if (e.isDirectory() && SUBCARPETAS_PERMITIDAS.includes(e.name)) continue;
        malos.push(`${n}: «${e.name}» no puede estar en la raíz de la skill (solo SKILL.md, scripts/, references/, assets/)`);
      }
      for (const sub of SUBCARPETAS_PERMITIDAS) {
        if (!existsSync(join(dir, sub))) continue;
        for (const f of archivosDe(join(dir, sub))) {
          if (f.includes("/")) malos.push(`${n}: ${sub}/${f} está a más de un nivel`);
          else if (!md.includes(`${sub}/${f}`)) malos.push(`${n}: ${sub}/${f} no está enlazado desde SKILL.md`);
        }
      }
      const origenes = [["SKILL.md", dir], ...(existsSync(join(dir, "references")) ? archivosDe(join(dir, "references")).filter((f) => f.endsWith(".md")).map((f) => [`references/${f}`, dir]) : [])];
      for (const [rel] of origenes) {
        const texto = readFileSync(join(dir, rel), "utf8");
        for (const ruta of enlacesRelativos(texto)) {
          // un enlace a otra skill (`../otra/SKILL.md`) también debe resolver
          if (!existsSync(resolve(dirname(join(dir, rel)), ruta))) malos.push(`${n}/${rel}: enlace roto «${ruta}»`);
        }
      }
    }
    assert.deepEqual(malos, []);
  });

  test("CA-001-05: cabecera solo con campos del estándar y allowed-tools como cadena sin comas ni lista", () => {
    for (const n of carpetas) {
      const md = leer(n);
      assert.deepEqual(validarSkill(n, md, { estricto: true, camposPropios: PROPIOS(n) }), [], n);
      const { campos, bloques } = separarCabecera(md);
      for (const k of [...campos.keys(), ...bloques.keys()]) assert.ok(CAMPOS_ESTANDAR.includes(k) || PROPIOS(n).includes(k), `${n}: campo ${k}`);
      assert.ok(!bloques.has("allowed-tools"), `${n}: allowed-tools como lista YAML`);
      const t = campos.get("allowed-tools");
      if (t !== undefined) {
        assert.doesNotMatch(t, /[,[\]]/, `${n}: allowed-tools debe ser una cadena separada por espacios`);
        assert.ok(sinComillas(t).trim().length > 0, `${n}: allowed-tools vacío`);
      }
    }
  });

  test("CA-001-06: compatibility honesto: las que exigen algo lo declaran y ninguna otra cita un producto", () => {
    /** @type {string[]} */ const malos = [];
    for (const n of carpetas) {
      const c = separarCabecera(leer(n)).campos.get("compatibility");
      const texto = c === undefined ? "" : sinComillas(c);
      if (c !== undefined && (texto.length < 1 || texto.length > UMBRALES.compatibilidadMax)) malos.push(`${n}: compatibility de ${texto.length} caracteres`);
      const requisito = REQUISITOS_DE_ENTORNO[n];
      if (requisito && !requisito.test(texto)) malos.push(`${n}: debe declarar compatibility con ${requisito}`);
      if (!requisito && PRODUCTO_EN_COMPATIBILITY.test(texto)) malos.push(`${n}: compatibility cita un producto sin exigirlo de verdad`);
    }
    assert.deepEqual(malos, []);
  });
});

describe("CA-001-07: referencias cruzadas entre skills, comandos y agentes", () => {
  const comandos = new Set(readdirSync(join(ROOT, "commands")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)));
  const agentes = new Set(readdirSync(join(ROOT, "agents")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)));
  const forgeMd = readFileSync(join(ROOT, "commands", "forge.md"), "utf8");
  const skills = new Set(carpetas);

  /** @returns {{ ruta: string, texto: string }[]} */
  function fuentes() {
    const salida = [];
    for (const c of comandos) salida.push({ ruta: `commands/${c}.md`, texto: readFileSync(join(ROOT, "commands", `${c}.md`), "utf8") });
    for (const a of agentes) salida.push({ ruta: `agents/${a}.md`, texto: readFileSync(join(ROOT, "agents", `${a}.md`), "utf8") });
    for (const n of carpetas) {
      for (const f of archivosDe(join(ROOT, "skills", n))) {
        if (/\.(?:md|txt|yaml|sh)$/.test(f)) salida.push({ ruta: `skills/${n}/${f}`, texto: readFileSync(join(ROOT, "skills", n, f), "utf8") });
      }
    }
    return salida;
  }

  test("cada /sdd.<x> es un comando, cada /forge.<x> lo enruta commands/forge.md, y cada skills/<x> y agents/<x>.md existen", () => {
    /** @type {string[]} */ const rotas = [];
    for (const { ruta, texto } of fuentes()) {
      for (const m of texto.matchAll(/(?<![\w./-])\/(sdd|forge)\.([a-záéíóúñ0-9-]+)(?![\w-]|\.\w)/g)) {
        const nombre = `${m[1]}.${m[2]}`;
        if (m[1] === "sdd" && !comandos.has(nombre)) rotas.push(`${ruta}: /${nombre} no es un comando`);
        if (m[1] === "forge" && !forgeMd.includes(`/${nombre}`)) rotas.push(`${ruta}: /${nombre} no lo enruta commands/forge.md`);
      }
      for (const m of texto.matchAll(/(?<![\w.-])skills\/([a-z0-9-]+)\//g)) if (!skills.has(m[1])) rotas.push(`${ruta}: skills/${m[1]}/ no existe`);
      for (const m of texto.matchAll(/(?<![\w.-])agents\/([a-z0-9-]+)\.md/g)) if (!agentes.has(m[1])) rotas.push(`${ruta}: agents/${m[1]}.md no existe`);
    }
    assert.deepEqual([...new Set(rotas)], []);
  });

  test("la prueba de la prueba: un archivo sin referencias rotas no da falsos positivos y el patrón detecta una inexistente", () => {
    const r = /(?<![\w./-])\/(sdd|forge)\.([a-záéíóúñ0-9-]+)(?![\w-]|\.\w)/g;
    assert.equal([..."usa /sdd.inventado ahora".matchAll(r)].length, 1);
    assert.equal([..."mira .sdd/arquitectura y sdd.config.yaml".matchAll(r)].length, 0);
    assert.ok(statSync(join(ROOT, "skills")).isDirectory());
  });
});

describe("CA-001-05: la cabecera es YAML de verdad", () => {
  test("un valor sin comillas no lleva «: » ni « #» (un analizador YAML estricto lo rompería)", () => {
    /** @type {string[]} */ const malos = [];
    for (const n of carpetas) {
      const cabecera = /^---\n([\s\S]*?)\n---/.exec(leer(n))?.[1] ?? "";
      for (const linea of cabecera.split("\n")) {
        const m = /^\s*[\w-]+:\s+([^"'\[{|>].*)$/.exec(linea);
        if (m && /: | #/.test(m[1])) malos.push(`${n}: ${linea.slice(0, 60)}`);
      }
    }
    assert.deepEqual(malos, []);
  });
});

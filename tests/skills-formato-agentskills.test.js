// @ts-check
/**
 * J-10 (consenso4 440): todas las skills del paquete cumplen el formato abierto Agent Skills
 * (https://agentskills.io/specification). Las reglas se aplican a los archivos FUENTE de `skills/` y `skills-generadas/`,
 * no solo a lo que se instala en cada herramienta (eso lo mira `skills-estandar`).
 *
 * El comprobador es propio de la prueba y mira lo que `validarSkill` no mira: que la cabecera sea YAML bien formado (un
 * valor sin comillas con «: » o « #» se corta o rompe en un lector estricto), que no haya claves repetidas, que los tipos
 * sean los del formato y que los enlaces relativos existan y no pasen de un nivel dentro de la skill.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

const CAMPOS = ["name", "description", "license", "compatibility", "metadata", "allowed-tools"];
/** `vercel-deploy` la inicia solo la persona: lleva una clave de Claude Code, que lee `skills/` tal cual (publicar-lo-pide-la-persona.test.js). */
const EXCEPCION = "vercel-deploy: campo fuera del formato: disable-model-invocation";
const NOMBRE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Límites del formato: caracteres, salvo el cuerpo, en líneas (el formato lo recomienda). */
const MAX = { name: 64, description: 1024, compatibility: 500, cuerpo: 500 };

/**
 * Texto de un valor escalar, o `null` si un lector de YAML no lo tomaría como ese texto.
 * @param {string} crudo @returns {string|null}
 */
function escalar(crudo) {
  const v = crudo.trim();
  if (v.startsWith('"')) {
    try { const t = JSON.parse(v); return typeof t === "string" ? t : null; } catch { return null; }
  }
  if (v.startsWith("'")) return /^'(?:[^']|'')*'$/.test(v) ? v.slice(1, -1).replace(/''/g, "'") : null;
  // Sin comillas: ni indicadores de YAML al principio, ni «: » o « #» dentro, ni algo que se lea como otro tipo
  if (/^[[\]{}&*!|>%@`#,]|^[-?:](\s|$)/.test(v) || /:(\s|$)|\s#/.test(v)) return null;
  if (/^(true|false|null|~|yes|no|on|off|-?\d+(\.\d+)?)$/i.test(v)) return null;
  return v;
}

/**
 * Incumplimientos del formato de una carpeta de skill.
 * @param {string} dir carpeta de la skill @param {string} nombre nombre de la carpeta
 * @returns {string[]}
 */
export function incumplimientos(dir, nombre) {
  const ruta = join(dir, "SKILL.md");
  if (!existsSync(ruta)) return ["falta SKILL.md"];
  const texto = readFileSync(ruta, "utf8").replace(/\r\n/g, "\n");
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(texto);
  if (!m) return ["no empieza con una cabecera cerrada entre «---»"];
  const [, cabecera, cuerpo] = m;
  /** @type {string[]} */ const e = [];
  /** @type {Map<string, string>} */ const campos = new Map();
  /** @type {Set<string>} */ const enMetadata = new Set();
  let enBloqueMetadata = false;
  for (const linea of cabecera.split("\n")) {
    if (!linea.trim()) continue;
    const primero = /^([A-Za-z][\w-]*):(?:\s+(.*))?$/.exec(linea);
    if (primero) {
      const [, clave, valor = ""] = primero;
      if (!CAMPOS.includes(clave)) e.push(`campo fuera del formato: ${clave}`);
      if (campos.has(clave)) e.push(`campo repetido: ${clave}`);
      campos.set(clave, valor);
      enBloqueMetadata = clave === "metadata";
      if (enBloqueMetadata && valor.trim()) e.push("metadata debe ser un mapa de texto a texto");
      continue;
    }
    const hijo = enBloqueMetadata ? /^ +([^\s:][^:]*):\s+(.*)$/.exec(linea) : null;
    if (!hijo) { e.push(`línea de cabecera que no es «clave: valor»: ${linea.trim().slice(0, 60)}`); continue; }
    if (enMetadata.has(hijo[1])) e.push(`metadata.${hijo[1]} repetido`);
    enMetadata.add(hijo[1]);
    if (escalar(hijo[2]) === null) e.push(`metadata.${hijo[1]} no es un texto bien formado`);
  }

  /** @param {string} clave @param {number} max @param {boolean} obligatorio */
  const textoDe = (clave, max, obligatorio) => {
    const crudo = campos.get(clave);
    if (crudo === undefined) { if (obligatorio) e.push(`falta ${clave}`); return null; }
    const v = escalar(crudo);
    if (v === null) { e.push(`${clave}: no es un texto bien formado (ponlo entre comillas)`); return null; }
    if (!v.trim()) e.push(`${clave} está vacío`);
    if (v.length > max) e.push(`${clave}: ${v.length} caracteres (máximo ${max})`);
    return v;
  };
  const name = textoDe("name", MAX.name, true);
  if (name !== null && !NOMBRE.test(name)) e.push(`name «${name}»: solo minúsculas, números y guiones sueltos`);
  if (name !== null && name !== nombre) e.push(`name «${name}» distinto de la carpeta «${nombre}»`);
  textoDe("description", MAX.description, true);
  textoDe("compatibility", MAX.compatibility, false);
  textoDe("license", MAX.description, false);
  const herramientas = textoDe("allowed-tools", MAX.description, false);
  if (herramientas !== null && /,(?![^()]*\))/.test(herramientas)) e.push("allowed-tools se separa con espacios, no con comas");

  const lineas = cuerpo.replace(/\n+$/, "").split("\n").length;
  if (!cuerpo.trim()) e.push("el cuerpo está vacío");
  if (lineas >= MAX.cuerpo) e.push(`el cuerpo tiene ${lineas} líneas (menos de ${MAX.cuerpo})`);

  const sinCodigo = cuerpo.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`(?!\])/g, "");
  for (const [, destino] of sinCodigo.matchAll(/\]\(([^)\s]+)\)/g)) {
    if (/^(?:[a-z][a-z0-9+.-]*:|#|\/\/)/i.test(destino)) continue;
    const limpio = destino.split("#")[0];
    if (!limpio) continue;
    if (!existsSync(join(dir, limpio))) e.push(`enlace a un archivo que no existe: ${limpio}`);
    else if (!limpio.startsWith("..") && limpio.replace(/^\.\//, "").split("/").length > 2) e.push(`referencia a más de un nivel: ${limpio}`);
  }
  return e;
}

for (const raiz of ["skills", "skills-generadas"]) {
  describe(`J-10: ${raiz}/ cumple el formato Agent Skills`, () => {
    const carpetas = readdirSync(join(ROOT, raiz), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => d.name).sort();
    test("hay skills que comprobar", () => assert.ok(carpetas.length > 0));
    test("ninguna incumple el formato", () => {
      const malas = carpetas.flatMap((n) => incumplimientos(join(ROOT, raiz, n), n).map((m) => `${n}: ${m}`));
      assert.deepEqual(malas, raiz === "skills" ? [EXCEPCION] : []);
    });
  });
}

describe("J-10: el comprobador detecta lo que debe", () => {
  /** @param {string} contenido */
  const revisar = (contenido) => {
    const base = mkdtempSync(join(tmpdir(), "fragua-skill-"));
    try {
      mkdirSync(join(base, "x"));
      writeFileSync(join(base, "x", "SKILL.md"), contenido);
      return incumplimientos(join(base, "x"), "x").join(" | ");
    } finally { rmSync(base, { recursive: true, force: true }); }
  };
  const con = (cabecera, cuerpo = "texto\n") => `---\n${cabecera}\n---\n${cuerpo}`;
  const BIEN = 'name: x\ndescription: "Hace algo."';

  test("una skill mínima es válida", () => assert.equal(revisar(con(BIEN)), ""));
  const CASOS = /** @type {const} */ ([
    ["sin cabecera", "texto\n", /cabecera/],
    ["nombre distinto de la carpeta", con('name: otra\ndescription: "a"'), /distinto de la carpeta/],
    ["nombre con mayúsculas", con('name: X\ndescription: "a"'), /minúsculas/],
    ["sin description", con("name: x"), /falta description/],
    ["description de 1025", con(`name: x\ndescription: "${"a".repeat(1025)}"`), /1025 caracteres/],
    ["description sin comillas con «: »", con("name: x\ndescription: Hace: algo"), /bien formado/],
    ["campo ajeno", con(`${BIEN}\nmodel: haiku`), /fuera del formato/],
    ["campo repetido", con(`${BIEN}\nname: x`), /repetido/],
    ["metadata con un número", con(`${BIEN}\nmetadata:\n  a: 5`), /metadata\.a/],
    ["allowed-tools con comas", con(`${BIEN}\nallowed-tools: Read, Bash`), /espacios/],
    ["cuerpo de 500 líneas", con(BIEN, "l\n".repeat(500)), /500 líneas/],
    ["enlace roto", con(BIEN, "[a](references/no.md)\n"), /no existe/],
  ]);
  for (const [nombre, contenido, patron] of CASOS) {
    test(nombre, () => assert.match(revisar(contenido), patron));
  }
});

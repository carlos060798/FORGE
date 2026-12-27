// @ts-check
/**
 * Carraca de ligaduras a una herramienta (spec 2026-12-06-herramienta-solo-como-dato).
 *
 * La regla de AGENTS.md: nada del motor, del instalador ni de la metodología depende de una herramienta; lo propio de cada
 * una es un dato de `core/enrutador/perfiles.js`. Hoy `cli/` y `core/` la incumplen en pocos sitios concentrados
 * (instalador, `fragua doctor`, prueba del guardián), que escriben a mano `settings.json`, `.claude`, `=== "claude"` o
 * `CLAUDE_…`. Esta prueba NO obliga a arreglarlos de golpe: fija cuántos hay y no deja que suban. Cada paso del plan que los
 * reemplaza por un dato del perfil BAJA el tope de aquí, en el mismo commit; un tope no se sube para que pase una prueba.
 *
 * Qué cuenta: una línea de código (no un comentario) de `cli/**` o `core/**` que contiene `settings.json`, la carpeta
 * `.claude`, una comparación con `"claude"` o `CLAUDE_`, en un archivo que NO esté en la lista blanca de abajo. La lista
 * blanca son los módulos cuyo único propósito es adaptar a esa herramienta, o que protegen sus nombres igual que los de las
 * demás. `guardian/` se mide para que el número quede registrado; el guardián se copia solo, sin `core/`, y este plan no
 * exige bajarlo.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PERFILES } from "../core/enrutador/perfiles.js";
import { noVerificado } from "./helpers-enlaces.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Lo que se busca. Una línea cuenta una vez aunque case con varios. */
const PATRONES = Object.freeze([
  { id: "settings.json", re: /settings\.json/ },
  { id: ".claude", re: /(?<![\w.-])\.claude(?![\w-])/ },
  { id: '=== "claude"', re: /[!=]==?\s*["'`]claude["'`]|["'`]claude["'`]\s*[!=]==?/ },
  { id: "CLAUDE_", re: /CLAUDE_/ },
]);

/**
 * Lista blanca: archivos que pueden nombrar a la herramienta. Cada uno con su razón (los códigos A1… son los del
 * inventario reports/auditoria-2026-12-05/7-inventario-ligaduras-a-una-herramienta.md, sección 3).
 * @type {Readonly<Record<string, string>>}
 */
const LISTA_BLANCA = Object.freeze({
  "core/enrutador/perfiles.js": "A1: el dato de cada herramienta, donde debe estar",
  "core/llm-providers/suscripcion-provider.js": "ADR-80: lanza el programa oficial de cada herramienta con suscripción; existe solo para adaptar (módulo de adaptación; falta que lo revise una persona)",
  "core/enrutador/validar.js": "A7: valida el perfil; nombra CLAUDE_PLUGIN_ROOT para rechazarlo en las demás herramientas",
  "core/enrutador/marcadores.js": "A7: resuelve marcadores; explica la variable del plugin de Claude Code",
  "core/enrutador/variantes.js": "A7: ramifica por el formato de agente del perfil (`agentes.formato`), no por quién es la herramienta",
  "core/instalacion/guardian-claude.js": "A2: cómo se registra, reconoce, migra y prueba el guardián de Claude Code (módulo de adaptación)",
  "core/instalacion/fusionar-settings.js": "A3: fusión de la plantilla de hooks en el JSON de configuración de Claude Code (módulo de adaptación)",
  "core/instalacion/senal-claude.js": "A4: señales de entorno de Claude Code (módulo de adaptación)",
  "core/instalacion/construcciones-claude.js": "A5: reglas que reescriben el texto nativo, escrito con vocabulario de Claude Code, hacia otras herramientas",
  "core/instalacion/vocabulario-herramientas.js": "A6: traducción entre el vocabulario neutral y el de cada herramienta",
  "core/instalacion/generar-anfitrion.js": "A6: genera las variantes por herramienta, entre ellas la de Claude Code",
  "core/instalacion/hooks-anfitrion.js": "A11: el contrato v1 del evento ES la forma nativa de Claude Code; también tabla de las demás herramientas",
  "core/adapters/claude-code-adapter.js": "A8: adaptador del anfitrión Claude Code (su interior, B8, está pendiente y esta prueba aún no lo vigila)",
  "core/evidencia/guardian-reglas.js": "A9: protege los nombres de configuración de TODAS las herramientas; `.claude` tiene que seguir protegido aunque nadie use Claude Code",
  "core/ciclo/protocolo-archivos.js": "A13: lista de nombres vetados de varias herramientas",
  "core/precios.js": "A12: precios de los modelos `claude-*` (proveedor de modelos, no la herramienta de código)",
  "core/llm-providers/anthropic-provider.js": "A12: proveedor de modelos Anthropic",
  "core/llm-providers/index.js": "A12: variables de entorno del proveedor de modelos Anthropic",
});

/**
 * TOPE por archivo fuera de la lista blanca: líneas de código con una ligadura. Solo baja. Un archivo que no está aquí
 * tiene tope 0 (si aparece con una ligadura, la prueba falla y dice dónde).
 * @type {Readonly<Record<string, number>>}
 */
const TOPE_POR_ARCHIVO = Object.freeze({
  "cli/comandos/doctor.js": 1, // paso 9 (C3): el import de CLAUDE_MD_VERSION; el resto (B9 a B15) ya sale del perfil
  "cli/comandos/instalar.js": 4, // paso 9 (C3): CLAUDE_MD_VERSION y su etiqueta, nombres de una constante exportada que los tests importan
  "cli/index.js": 1, // paso 11 (C1, C2): texto de ayuda de update
  "core/instalacion/prueba-guardian.js": 2, // se queda: el caso peligroso `rm -rf .claude` comprueba que el guardián protege esa carpeta en cualquier herramienta (A9)
  "core/instalacion/integridad-guardian.js": 3, // módulo nuevo (otro agente): .claude/hooks y la rama `anfitrion === "claude"` a datos del perfil
});

/** Tope del guardián: solo registro. */
const TOPE_GUARDIAN = 20;

/** @param {string} dir @returns {string[]} rutas relativas a la raíz, con «/» */
function archivosJs(dir) {
  /** @type {string[]} */ const r = [];
  /** @param {string} rel */
  const recorre = (rel) => {
    for (const e of readdirSync(join(ROOT, rel), { withFileTypes: true })) {
      const sub = `${rel}/${e.name}`;
      if (e.isDirectory()) { if (e.name !== "node_modules") recorre(sub); } else if (/\.(m?js|cjs)$/.test(e.name)) r.push(sub);
    }
  };
  recorre(dir);
  return r.sort();
}

/**
 * Líneas que no son la herramienta de código aunque casen: la clave de API del proveedor de modelos Anthropic
 * (`CLAUDE_API_KEY`) y el proveedor activo `"claude"` (inventario A12: es un proveedor de modelos, no una herramienta de
 * código), y el `settings.json` de Gemini CLI, que es otra herramienta con su propio perfil.
 */
const AJENAS = /ANTHROPIC_API_KEY|CLAUDE_API_KEY|proveedorActivo/;
/** @param {string} linea */
const sinAjenas = (linea) => (AJENAS.test(linea) ? "" : linea.replaceAll(".gemini/settings.json", ""));

/** Un comentario entero: no es una ligadura, es texto que otros pasos del plan reescriben. @param {string} linea */
const esComentario = (linea) => /^\s*(\/\/|\/\*|\*)/.test(linea);

/**
 * Ocurrencias de las ligaduras en un archivo.
 * @param {string} ruta
 * @returns {{ ruta: string, linea: number, patrones: string[], texto: string }[]}
 */
function ocurrencias(ruta) {
  const lineas = readFileSync(join(ROOT, ruta), "utf8").split(/\r?\n/);
  /** @type {{ ruta: string, linea: number, patrones: string[], texto: string }[]} */ const r = [];
  lineas.forEach((texto, i) => {
    if (esComentario(texto)) return;
    const patrones = PATRONES.filter((p) => p.re.test(sinAjenas(texto))).map((p) => p.id);
    if (patrones.length > 0) r.push({ ruta, linea: i + 1, patrones, texto: texto.trim().slice(0, 110) });
  });
  return r;
}

/** @param {string[]} carpetas @param {boolean} [conLista] cuenta también la lista blanca */
function medir(carpetas, conLista = false) {
  /** @type {Map<string, ReturnType<typeof ocurrencias>>} */ const porArchivo = new Map();
  for (const c of carpetas) for (const f of archivosJs(c)) {
    if (!conLista && f in LISTA_BLANCA) continue;
    const o = ocurrencias(f);
    if (o.length > 0) porArchivo.set(f, o);
  }
  return porArchivo;
}

/** @param {Map<string, ReturnType<typeof ocurrencias>>} m */
const total = (m) => [...m.values()].reduce((s, o) => s + o.length, 0);

/** El informe que se lee al fallar: dónde está cada ocurrencia (archivo:línea). @param {Map<string, ReturnType<typeof ocurrencias>>} m @param {Set<string>} [soloArchivos] */
function informe(m, soloArchivos) {
  const partes = [];
  for (const [f, o] of m) {
    if (soloArchivos && !soloArchivos.has(f)) continue;
    partes.push(`  ${f} (${o.length})`, ...o.map((x) => `    ${x.ruta}:${x.linea}  [${x.patrones.join(", ")}]  ${x.texto}`));
  }
  return partes.join("\n");
}

describe("neutralidad de herramienta: las ligaduras a una herramienta no suben (cli/ y core/)", () => {
  const medidas = medir(["cli", "core"]);

  test("ningún archivo fuera de la lista blanca y de los topes nombra a mano una herramienta", () => {
    const nuevos = new Set([...medidas.keys()].filter((f) => !(f in TOPE_POR_ARCHIVO)));
    assert.equal(nuevos.size, 0,
      `Hay archivos que nombran a mano una herramienta (settings.json, .claude, === "claude" o CLAUDE_) y no estaban contados.\n`
      + `Lo propio de cada herramienta es un dato de core/enrutador/perfiles.js: léelo del perfil en vez de escribirlo aquí.\n`
      + `Si el archivo existe SOLO para adaptar a esa herramienta, añádelo a LISTA_BLANCA con su razón, y que lo revise una persona.\n${informe(medidas, nuevos)}`);
  });

  for (const [f, tope] of Object.entries(TOPE_POR_ARCHIVO)) {
    test(`${f}: no más de ${tope} línea(s) con ligadura`, (t) => {
      const o = medidas.get(f) ?? [];
      assert.ok(o.length <= tope,
        `${f} tiene ${o.length} líneas con ligadura a una herramienta y el tope es ${tope}: ha subido.\n`
        + `Cada paso del plan que sustituye lo escrito a mano por un dato del perfil BAJA este tope; no se sube.\n${informe(medidas, new Set([f]))}`);
      if (o.length < tope) t.diagnostic(`${f} ya tiene solo ${o.length} líneas: baja su tope de ${tope} a ${o.length} en TOPE_POR_ARCHIVO.`);
    });
  }

  test("el total no pasa del tope", (t) => {
    const tope = Object.values(TOPE_POR_ARCHIVO).reduce((s, n) => s + n, 0);
    t.diagnostic(`ligaduras en cli/ y core/ fuera de la lista blanca: ${total(medidas)} (tope ${tope})`);
    for (const [f, o] of medidas) t.diagnostic(`  ${f}: ${o.length} (tope ${TOPE_POR_ARCHIVO[f] ?? 0})`);
    assert.ok(total(medidas) <= tope, `Total ${total(medidas)} frente a un tope de ${tope}: ha subido.\n${informe(medidas)}`);
  });

  test("la lista blanca nombra archivos que existen", () => {
    const existentes = new Set([...archivosJs("cli"), ...archivosJs("core")]);
    for (const f of Object.keys(LISTA_BLANCA)) assert.ok(existentes.has(f), `La lista blanca nombra ${f}, que no existe: bórralo de la lista.`);
  });
});

describe("neutralidad de herramienta: guardian/ (solo registro)", () => {
  test("el número de ligaduras del guardián no sube", (t) => {
    const m = medir(["guardian"], true);
    t.diagnostic(`ligaduras en guardian/: ${total(m)} (tope registrado ${TOPE_GUARDIAN}; este plan no exige bajarlo)`);
    assert.ok(total(m) <= TOPE_GUARDIAN,
      `guardian/ tiene ${total(m)} líneas con ligadura y el tope registrado es ${TOPE_GUARDIAN}. No se exige bajarlo, pero no debe subir sin que se vea.\n${informe(m)}`);
  });
});

describe("neutralidad de herramienta: el instalador y fragua doctor leen las rutas del perfil", () => {
  const perfil = /** @type {any} */ (PERFILES.claude);
  /** Lo que el perfil de Claude Code ya dice y el instalador no debería escribir otra vez a mano. */
  const NECESARIOS = [
    { dato: "hooks.archivo (nombre)", valor: basename(String(perfil.hooks.archivo)) },
    { dato: "global.base", valor: String(perfil.global.base).replace(/^~\//, "") },
    { dato: "instrucciones.archivo", valor: String(perfil.instrucciones.archivo) },
  ];
  const ARCHIVOS = ["cli/comandos/instalar.js", "cli/comandos/doctor.js"];

  test("el perfil de Claude Code tiene los datos que se buscan", () => {
    for (const n of NECESARIOS) assert.ok(n.valor.length > 0, `el perfil no tiene ${n.dato}`);
  });

  test("instalar.js y doctor.js no repiten a mano rutas que ya están en el perfil (pasos 5 a 7 del plan)", (t) => {
    /** @type {string[]} */ const hallazgos = [];
    for (const f of ARCHIVOS) {
      readFileSync(join(ROOT, f), "utf8").split(/\r?\n/).forEach((texto, i) => {
        if (esComentario(texto)) return;
        for (const n of NECESARIOS) {
          const i0 = texto.indexOf(n.valor);
          // ni seguido ni precedido de un identificador: `PERFILES.claude` no es la ruta `.claude`
          if (i0 >= 0 && !/[\w-]/.test(texto[i0 + n.valor.length] ?? "") && !/[\w.-]/.test(texto[i0 - 1] ?? "")) hallazgos.push(`${f}:${i + 1}  [${n.dato}]  ${texto.trim().slice(0, 100)}`);
        }
      });
    }
    // Pendiente a propósito: se activa sola cuando los pasos 5 a 7 dejen de escribir a mano esas rutas
    if (hallazgos.length > 0) return noVerificado(t, `pendiente (pasos 5 a 7 de la spec herramienta-solo-como-dato): ${hallazgos.length} líneas de instalar.js y doctor.js escriben a mano rutas del perfil; la carraca de arriba las cuenta`);
    assert.deepEqual(hallazgos, []);
  });
});

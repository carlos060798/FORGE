// @ts-check
/**
 * core/diseno/microtexto.js — M8 del estudio de diseño (340 §2.4 y §5.2, ficha D2-B5). Sin modelo.
 *
 * `.sdd/diseno/microtexto.md` lleva una tabla `| id | pantalla | elemento | texto | alternativa | regla |`. Se exige:
 *   - nada de la lista prohibida (y «Enviar» u «OK» solos);
 *   - errores en tres partes (qué pasó · qué sigue igual · qué hacer), sin exclamaciones y sin culpar a la persona;
 *   - botones de 4 palabras como máximo;
 *   - con los bocetos, una fila por cada elemento numerado (`data-n`) que tenga texto.
 * Modo código: busca en `src/` los literales prohibidos y los textos de la tabla que no aparecen. Solo lee archivos de
 * interfaz, sin seguir enlaces simbólicos, con topes de tamaño, número y profundidad; nunca ejecuta nada.
 * Gravedad: aviso en la ruta fácil, error en la técnica (340 §5.2).
 */

import { lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, relative, sep, extname } from "node:path";
import { TAMANO_MAXIMO, hallazgo, estadoDe } from "./comun.js";
import { leerHtml } from "./html.js";

/** Frases prohibidas (en minúsculas). D1 importa esta constante en sus pruebas (D1-B5). */
export const PROHIBIDAS_MICROTEXTO = Object.freeze(["bienvenido", "bienvenida", "haz clic aquí", "haz click aquí", "pulsa aquí", "ups", "algo salió mal", "lorem", "lorem ipsum"]);
/** Textos prohibidos cuando van solos. */
export const PROHIBIDAS_SOLAS = Object.freeze(["enviar", "ok", "aceptar", "submit"]);
export const MAX_PALABRAS_BOTON = 4;

const CULPA = /\b(introdujiste|has introducido|escribiste mal|te equivocaste|tu error|lo hiciste mal|no has rellenado|no rellenaste)\b/i;
const EXT_CODIGO = new Set([".html", ".htm", ".js", ".mjs", ".jsx", ".ts", ".tsx", ".vue", ".svelte"]);
const LIMITES = { archivos: 2000, profundidad: 12, bytes: 512 * 1024 };

/** @param {string} s */
const norma = (s) => s.toLowerCase().normalize("NFC").replace(/\s+/g, " ").trim();

/** @param {string} texto @param {string} frase */
function contiene(texto, frase) {
  const esc = frase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(^|[^\\p{L}])${esc}($|[^\\p{L}])`, "iu").test(texto);
}

/**
 * @typedef {{ id: string, pantalla: string, elemento: string, texto: string, alternativa: string, regla: string, linea: number }} FilaMicrotexto
 * @param {string} texto
 */
export function leerMicrotexto(texto) {
  /** @type {FilaMicrotexto[]} */ const filas = [];
  /** @type {string[]|null} */ let cabecera = null;
  String(texto ?? "").replace(/\r\n?/g, "\n").split("\n").forEach((l, n) => {
    const t = l.trim();
    if (!t.startsWith("|")) return;
    const celdas = t.replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
    if (!cabecera) {
      if (celdas.map(norma).join(",") === "id,pantalla,elemento,texto,alternativa,regla") cabecera = celdas;
      return;
    }
    if (celdas.every((c) => /^:?-{2,}:?$/.test(c))) return;
    const [id = "", pantalla = "", elemento = "", tx = "", alternativa = "", regla = ""] = celdas;
    filas.push({ id, pantalla, elemento, texto: tx, alternativa, regla, linea: n + 1 });
  });
  return { filas, tieneTabla: Boolean(cabecera) };
}

/** Partes de un mensaje de error (frases y acción entre corchetes). @param {string} s */
export const partesDeError = (s) => s.split(/[.!?·\n]+\s*|\[/).map((x) => x.replace(/\]/g, "").trim()).filter((x) => x.length > 1);

/** @param {string} texto @returns {string[]} motivos */
function prohibidasEn(texto) {
  const n = norma(texto.replace(/[\[\]]/g, ""));
  const r = PROHIBIDAS_MICROTEXTO.filter((p) => contiene(n, p));
  if (PROHIBIDAS_SOLAS.includes(n.replace(/[.!¡]/g, "").trim())) r.push(`«${texto.trim()}» solo`);
  return r;
}

/** @param {string} elemento */
const numeroDe = (elemento) => (/^\[?(\d+)\]?/.exec(elemento.trim()) ?? [])[1] ?? null;

/**
 * @param {string} texto microtexto.md
 * @param {{ archivo?: string, ruta?: 'facil'|'tecnica', pantallas?: Record<string,string> }} [o]
 */
export function comprobarMicrotexto(texto, o = {}) {
  const archivo = o.archivo ?? "microtexto.md";
  const gravedad = o.ruta === "tecnica" ? "error" : "aviso";
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const h = (/** @type {string} */ codigo, /** @type {string} */ detalle) => hallazgos.push(hallazgo("M8", codigo, detalle, { archivo, gravedad }));
  if (String(texto ?? "").length > TAMANO_MAXIMO) { h("DIS-M8-grande", "microtexto.md es demasiado grande; no se analiza."); return { estado: estadoDe(hallazgos), hallazgos }; }
  const { filas, tieneTabla } = leerMicrotexto(texto);
  if (!tieneTabla || !filas.length) { h("DIS-M8-sin-tabla", "No hay tabla | id | pantalla | elemento | texto | alternativa | regla | con filas."); return { estado: estadoDe(hallazgos), hallazgos }; }
  for (const f of filas) {
    const donde = `${f.id || `línea ${f.linea}`}`;
    for (const p of prohibidasEn(f.texto)) h("DIS-M8-prohibido", `${donde}: «${f.texto}» usa ${p.startsWith("«") ? p : `«${p}»`}.`);
    const el = norma(f.elemento);
    if (/error/.test(el)) {
      if (partesDeError(f.texto).length < 3) h("DIS-M8-error", `${donde}: el error necesita tres partes (qué pasó · qué sigue igual · qué hacer): «${f.texto}».`);
      if (/[!¡]/.test(f.texto)) h("DIS-M8-exclamacion", `${donde}: sin exclamaciones en un error.`);
    }
    if (CULPA.test(f.texto)) h("DIS-M8-culpa", `${donde}: no culpes a la persona: «${f.texto}».`);
    if (/bot[oó]n/.test(el)) {
      const palabras = f.texto.replace(/[\[\]«»"]/g, " ").split(/\s+/).filter(Boolean).length;
      if (palabras > MAX_PALABRAS_BOTON) h("DIS-M8-boton", `${donde}: botón de ${palabras} palabras; máximo ${MAX_PALABRAS_BOTON}.`);
    }
  }
  for (const [nombre, html] of Object.entries(o.pantallas ?? {})) {
    const id = nombre.replace(/^.*[\\/]/, "").replace(/\.html?$/i, "");
    const nn = (/^(\d+)/.exec(id) ?? [])[1];
    const deEsta = filas.filter((f) => f.pantalla === id || (nn !== undefined && (/^(\d+)/.exec(f.pantalla) ?? [])[1] === nn));
    for (const e of leerHtml(html).elementos) {
      const n = e.atributos["data-n"];
      if (n === undefined || !e.texto.trim()) continue;
      if (!deEsta.some((f) => numeroDe(f.elemento) === n)) h("DIS-M8-sin-fila", `${nombre}: el elemento [${n}] («${e.texto.slice(0, 40)}») no tiene fila en microtexto.md.`);
    }
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}

/**
 * Archivos de interfaz bajo `dir`, sin seguir enlaces simbólicos ni uniones y con topes.
 * @param {string} dir @returns {string[]}
 */
export function archivosDeInterfaz(dir) {
  /** @type {string[]} */ const salida = [];
  const visitar = (/** @type {string} */ d, /** @type {number} */ prof) => {
    if (prof > LIMITES.profundidad || salida.length >= LIMITES.archivos) return;
    let entradas;
    try { entradas = readdirSync(d); } catch { return; }
    for (const nombre of entradas) {
      if (salida.length >= LIMITES.archivos) return;
      if (nombre === "node_modules" || nombre.startsWith(".")) continue;
      const p = join(d, nombre);
      let st;
      try { st = lstatSync(p); } catch { continue; }
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) visitar(p, prof + 1);
      else if (st.isFile() && st.size <= LIMITES.bytes && EXT_CODIGO.has(extname(nombre).toLowerCase())) salida.push(p);
    }
  };
  visitar(dir, 0);
  return salida;
}

/**
 * Modo código (D2-B5): literales prohibidos en `src/` y textos de la tabla que no aparecen en el código.
 * @param {string} texto microtexto.md
 * @param {{ raiz: string, ruta?: 'facil'|'tecnica' }} o
 */
export function comprobarMicrotextoEnCodigo(texto, o) {
  const gravedad = o.ruta === "tecnica" ? "error" : "aviso";
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const src = join(o.raiz, "src");
  let st;
  try { st = lstatSync(src); } catch { st = null; }
  if (!st || !st.isDirectory() || st.isSymbolicLink()) {
    hallazgos.push(hallazgo("M8", "DIS-M8-codigo-sin-comprobar", "No hay carpeta src/ que leer; los textos del código quedan sin comprobar.", { archivo: "src/", gravedad: "sin-comprobar" }));
    return { estado: estadoDe(hallazgos), hallazgos };
  }
  const archivos = archivosDeInterfaz(src);
  /** @type {string[]} */ const contenidos = [];
  for (const p of archivos) {
    let c;
    try { c = readFileSync(p, "utf8"); } catch { continue; }
    contenidos.push(c);
    const rel = relative(o.raiz, p).split(sep).join("/");
    const n = norma(c);
    for (const frase of PROHIBIDAS_MICROTEXTO) {
      if (contiene(n, frase)) hallazgos.push(hallazgo("M8", "DIS-M8-literal-prohibido", `${rel} contiene «${frase}».`, { archivo: rel, gravedad }));
    }
  }
  const todo = norma(contenidos.join("\n"));
  for (const f of leerMicrotexto(texto).filas) {
    const t = norma(f.texto.replace(/\[[^\]]*\]/g, " ").replace(/[«»"]/g, ""));
    const pieza = /error/.test(norma(f.elemento)) ? (partesDeError(f.texto)[0] ?? "") : t;
    if (pieza && !todo.includes(norma(pieza))) hallazgos.push(hallazgo("M8", "DIS-M8-texto-sin-usar", `${f.id}: «${f.texto}» no aparece en src/ (¿texto inventado en su lugar?).`, { archivo: "src/", gravedad: "aviso" }));
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}

/** Relleno en cualquier idioma de página: marcadores de posición y frases de plantilla. */
const RELLENO = Object.freeze([
  ...["lorem", "click here", "unlock the power", "unlock your", "unleash", "your text here", "heading goes here", "placeholder text", "dummy text",
    "welcome to our", "elevate your", "supercharge your", "revolutionize your", "seamless experience", "experience the future", "all-in-one solution",
    "transform your business", "transform your workflow", "to the next level", "bienvenido", "bienvenida", "haz clic aquí", "haz click aquí",
    "pulsa aquí", "algo salió mal", "texto de ejemplo", "texto de relleno", "tu texto aquí"],
]);
/** Botones genéricos en inglés: solo son relleno si la página declara otro idioma. */
const INGLES_EN_OTRO_IDIOMA = Object.freeze(["get started", "learn more", "read more", "sign up", "coming soon"]);
const INGLES_SOLO = Object.freeze(["submit", "welcome", "subscribe"]);

/**
 * Textos de relleno en la propia pantalla (M8): el texto visible y el de placeholder, aria-label, alt, title y value.
 * No mira comentarios, scripts ni `code`/`pre`.
 * @param {string} html @param {{ archivo?: string, ruta?: 'facil'|'tecnica' }} [o]
 */
export function comprobarRelleno(html, o = {}) {
  const gravedad = o.ruta === "tecnica" ? "error" : "aviso";
  const { elementos } = leerHtml(html);
  const lang = (elementos.find((e) => e.tag === "html")?.atributos.lang ?? "").toLowerCase();
  const otroIdioma = lang !== "" && !/^en\b/.test(lang);
  /** @type {Map<string,string>} */ const vistos = new Map();
  for (const e of elementos) {
    let codigo = false;
    for (let /** @type {import("./html.js").Elemento|undefined} */ x = e; x; x = x.padre >= 0 ? elementos[x.padre] : undefined) if (x.tag === "pre" || x.tag === "code") codigo = true;
    if (codigo) continue;
    const a = e.atributos;
    for (const texto of [e.texto, a.placeholder, a["aria-label"], a.alt, a.title, e.tag === "input" ? a.value : undefined]) {
      const n = norma(String(texto ?? ""));
      if (!n) continue;
      const solo = n.replace(/[.!¡…→»«]/g, "").trim();
      const frase = RELLENO.find((p) => contiene(n, p)) ?? (/^¡?ups\b\s*([!,.…]|$)/.test(n) ? "ups" : undefined) ??
        (otroIdioma ? INGLES_EN_OTRO_IDIOMA.find((p) => contiene(n, p)) ?? INGLES_SOLO.find((p) => p === solo) : undefined);
      if (frase && !vistos.has(frase)) vistos.set(frase, String(texto).slice(0, 60));
    }
  }
  const hallazgos = [...vistos].map(([frase, texto]) => hallazgo("M8", "DIS-M8-relleno", `«${texto}» es texto de relleno («${frase}»): escribe lo que de verdad dice el producto.`, { archivo: o.archivo ?? "", gravedad }));
  return { estado: estadoDe(hallazgos), hallazgos };
}

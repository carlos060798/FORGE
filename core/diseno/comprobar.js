// @ts-check
/**
 * core/diseno/comprobar.js — `fragua diseno comprobar` (340 §5.2 y ficha D2-B7): M1–M11 sin modelo.
 *
 * Lee `.sdd/diseno/` del proyecto como entrada NO confiable: no ejecuta nada, no abre red, no sigue enlaces simbólicos
 * ni sale del proyecto, y no lee archivos de más de TAMANO_MAXIMO. Solo lee: no escribe nada.
 *
 * Objetivos: direcciones (fichas y HTML de `direcciones/`), pantallas (`pantallas/*.html`), microtexto
 * (`microtexto.md`, con los bocetos y el código de `src/`) y todo (los tres y, si existen, `critica.md`, el DESIGN.md de
 * la raíz, el formulario técnico de `brief.md` y la trazabilidad de flujos, criterios de pantalla y bocetos). La paleta (M6) se compara con las bases y entre direcciones: aviso.
 *
 * Ruta fácil: una dirección con un fallo de M1, M5 o M7 (decisión delegada por el dueño) —o de M2, M9 o M10, que son
 * error en las dos rutas según 340 §5.2— no se presenta como buena: se pide regenerarla (hasta MAX_REGENERACIONES
 * intentos) y después se enseña marcada «no supera». Una comprobación que no se pudo hacer sale «sin comprobar» y va a
 * revisión humana; nunca cuenta como aprobada.
 */

import { lstatSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { TAMANO_MAXIMO, hallazgo, estadoDe } from "./comun.js";
import { comprobarFicha, leerFicha } from "./ficha-direccion.js";
import { leerBloqueTokens } from "./yaml-tokens.js";
import { comprobarUnicidad, comprobarDirecciones, leerBases } from "./unicidad.js";
import { validarDesignMd, leerFrontmatter } from "./design-md.js";
import { validarBrief } from "./brief.js";
import { comprobarHuellas } from "./huella-composicion.js";
import { comprobarEjes } from "./ejes.js";
import { comprobarListaNegra } from "./lista-negra.js";
import { comprobarEstados } from "./estados.js";
import { comprobarMovimiento } from "./movimiento.js";
import { comprobarDesborde } from "./desborde.js";
import { comprobarContraste } from "./contraste.js";
import { comprobarSinRed } from "./sin-red.js";
import { comprobarMicrotexto, comprobarMicrotextoEnCodigo, comprobarRelleno } from "./microtexto.js";
import { comprobarCritica } from "./critica.js";
import { comprobarTrazabilidad } from "./trazabilidad.js";
import { leerHtml } from "./html.js";

export const OBJETIVOS = Object.freeze(["direcciones", "pantallas", "microtexto", "todo"]);
export const BLOQUEAN_PRESENTAR = Object.freeze(["M1", "M2", "M5", "M7", "M9", "M10"]);
export const MAX_REGENERACIONES = 2;
const MAX_PIEZAS = 30;

/**
 * Lectura de un archivo del proyecto con las reglas de entrada no confiable.
 * @param {string} raiz @param {string} rel ruta relativa con «/»
 * @returns {{ texto: string } | { codigo: string, detalle: string } | null} null si no existe
 */
export function leerSeguro(raiz, rel) {
  const p = join(raiz, ...rel.split("/"));
  let st;
  try { st = lstatSync(p); } catch { return null; }
  if (st.isSymbolicLink()) return { codigo: "DIS-ARCHIVO-enlace", detalle: "es un enlace simbólico; no se sigue." };
  if (!st.isFile()) return { codigo: "DIS-ARCHIVO-tipo", detalle: "no es un archivo normal." };
  if (st.size > TAMANO_MAXIMO) return { codigo: "DIS-ARCHIVO-grande", detalle: `pasa de ${TAMANO_MAXIMO} bytes; no se lee.` };
  try {
    const real = realpathSync(p), base = realpathSync(raiz);
    if (relative(base, real).startsWith("..")) return { codigo: "DIS-ARCHIVO-fuera", detalle: "queda fuera del proyecto." };
    return { texto: readFileSync(p, "utf8") };
  } catch { return { codigo: "DIS-ARCHIVO-ilegible", detalle: "no se pudo leer." }; }
}

/** Nombres de archivo de una carpeta del proyecto (sin seguir enlaces), ordenados. @param {string} raiz @param {string} rel @param {RegExp} patron */
function listar(raiz, rel, patron) {
  const p = join(raiz, ...rel.split("/"));
  try {
    const st = lstatSync(p);
    if (!st.isDirectory() || st.isSymbolicLink()) return [];
    return readdirSync(p).filter((n) => patron.test(n)).sort().slice(0, MAX_PIEZAS);
  } catch { return []; }
}

/**
 * @typedef {import('./comun.js').Hallazgo} Hallazgo
 * @typedef {{ id: string, archivo: string, estado: 'pasa'|'falla'|'sin-comprobar' }} Comprobacion
 * @param {{ raiz: string, objetivo: string, ruta?: 'facil'|'tecnica', intento?: number,
 *   medir?: import('./desborde.js').Medidor, registroHuellas?: import('./huella-composicion.js').Huella[] }} o
 */
export async function comprobarDiseno(o) {
  const ruta = o.ruta === "tecnica" ? "tecnica" : "facil";
  const intento = Number.isInteger(o.intento) && /** @type {number} */ (o.intento) > 0 ? /** @type {number} */ (o.intento) : 0;
  const D = ".sdd/diseno";
  /** @type {Hallazgo[]} */ const hallazgos = [];
  /** @type {Comprobacion[]} */ const comprobaciones = [];
  /** @param {string} id @param {string} archivo @param {{ hallazgos: Hallazgo[] }} r @param {(h: Hallazgo) => Hallazgo} [ajuste] */
  const registrar = (id, archivo, r, ajuste = (h) => h) => {
    const hs = r.hallazgos.map((h) => ajuste({ ...h, archivo: h.archivo && h.archivo.includes("/") ? h.archivo : archivo }));
    hallazgos.push(...hs);
    comprobaciones.push({ id, archivo, estado: estadoDe(hs) });
  };
  /** @param {string} rel */
  const leer = (rel) => {
    const r = leerSeguro(o.raiz, rel);
    if (r === null) { hallazgos.push(hallazgo("archivo", "DIS-ARCHIVO-falta", `Falta ${rel}.`, { archivo: rel })); return null; }
    if ("codigo" in r) { hallazgos.push(hallazgo("archivo", r.codigo, `${rel} ${r.detalle}`, { archivo: rel })); return null; }
    return r.texto;
  };
  const m5 = (/** @type {Hallazgo} */ h) => (h.id === "M5" && ruta === "tecnica" ? { ...h, gravedad: /** @type {const} */ ("aviso") } : h);
  /** @type {Record<string, { estado: string, motivos: string[] }>} */ const direcciones = {};

  /** Comprobaciones de una pieza HTML (dirección o pantalla). @param {string} rel @param {string} html @param {string} [ficha] */
  const pieza = async (rel, html, ficha = "") => {
    registrar("M2", rel, comprobarContraste({ ficha, documento: leerHtml(html) }));
    registrar("M8", rel, comprobarRelleno(html, { ruta }));
    registrar("M5", rel, comprobarListaNegra(html), m5);
    registrar("M7", rel, comprobarEstados(html));
    registrar("M9", rel, comprobarSinRed(html));
    registrar("M10", rel, comprobarMovimiento(html));
    registrar("M11", rel, await comprobarDesborde(html, { medir: o.medir }));
  };

  if (o.objetivo === "direcciones" || o.objetivo === "todo") {
    const letras = [...new Set(listar(o.raiz, `${D}/direcciones`, /^[a-z]\.(md|html)$/).map((n) => n[0]))];
    if (!letras.length) hallazgos.push(hallazgo("archivo", "DIS-ARCHIVO-falta", `No hay direcciones en ${D}/direcciones/ (a.md y a.html, b…).`, { archivo: `${D}/direcciones/` }));
    /** @type {Record<string,string>} */ const fichas = {};
    /** @type {Record<string,string>} */ const htmls = {};
    for (const l of letras) {
      const relMd = `${D}/direcciones/${l}.md`, relHtml = `${D}/direcciones/${l}.html`;
      const antes = hallazgos.length;
      const md = leer(relMd), html = leer(relHtml);
      const errLectura = hallazgos.slice(antes).map((h) => h.codigo);
      if (md !== null) { fichas[relMd] = md; registrar("M1", relMd, comprobarFicha(md)); }
      if (html !== null) {
        htmls[relHtml] = html;
        await pieza(relHtml, html, md ?? "");
      }
      direcciones[l] = { estado: "", motivos: errLectura };
    }
    if (Object.keys(htmls).length) registrar("M3", `${D}/direcciones/`, comprobarHuellas(htmls, { registro: o.registroHuellas ?? leerRegistro(o.raiz) }));
    if (Object.keys(fichas).length > 1) registrar("M4", `${D}/direcciones/`, comprobarEjes(fichas));
    registrar("M6", `${D}/direcciones/`, paletas(fichas, leerRegistroDePaletas(o.raiz)));
    for (const l of letras) {
      const propios = hallazgos.filter((h) => h.gravedad === "error" && (h.archivo === `${D}/direcciones/${l}.md` || h.archivo === `${D}/direcciones/${l}.html`) && (BLOQUEAN_PRESENTAR.includes(h.id) || h.id === "M11" || h.id === "archivo"));
      const motivos = [...new Set([...direcciones[l].motivos, ...propios.map((h) => h.codigo)])];
      direcciones[l] = { estado: motivos.length === 0 ? "presentable" : intento < MAX_REGENERACIONES ? "regenerar" : "no supera", motivos };
    }
  }

  /** @type {Record<string,string>} */ const pantallas = {};
  if (o.objetivo === "pantallas" || o.objetivo === "todo" || o.objetivo === "microtexto") {
    for (const n of listar(o.raiz, `${D}/pantallas`, /\.html$/i)) {
      const rel = `${D}/pantallas/${n}`;
      const html = leer(rel);
      if (html === null) continue;
      pantallas[n] = html;
      if (o.objetivo !== "microtexto") await pieza(rel, html);
    }
    if (o.objetivo === "pantallas" && !Object.keys(pantallas).length) hallazgos.push(hallazgo("archivo", "DIS-ARCHIVO-falta", `No hay bocetos en ${D}/pantallas/.`, { archivo: `${D}/pantallas/` }));
  }

  if (o.objetivo === "microtexto" || o.objetivo === "todo") {
    const rel = `${D}/microtexto.md`;
    const md = leer(rel);
    if (md !== null) {
      registrar("M8", rel, comprobarMicrotexto(md, { ruta, pantallas }));
      registrar("M8", "src/", comprobarMicrotextoEnCodigo(md, { raiz: o.raiz, ruta }));
    }
  }

  if (o.objetivo === "todo" && leerSeguro(o.raiz, `${D}/critica.md`) !== null) {
    const rel = `${D}/critica.md`;
    const md = leer(rel);
    if (md !== null) {
      /** @type {Record<string,string>} */ const piezas = {};
      for (const n of listar(o.raiz, `${D}/direcciones`, /^[a-z]\.html$/)) { const r = leerSeguro(o.raiz, `${D}/direcciones/${n}`); if (r && "texto" in r) piezas[`direcciones/${n}`] = r.texto; }
      for (const [n, h] of Object.entries(pantallas)) piezas[`pantallas/${n}`] = h;
      registrar("critica", rel, comprobarCritica(md, { piezas }));
    }
  }

  if (o.objetivo === "todo" && leerSeguro(o.raiz, "DESIGN.md") !== null) {
    const md = leer("DESIGN.md");
    if (md !== null) {
      // Un DESIGN.md anterior, sin tokens, no es un error: se dice que no se puede validar
      const antiguo = !leerFrontmatter(md);
      const r = validarDesignMd(md, { modo: "aviso" });
      registrar("DESIGN", "DESIGN.md", { hallazgos: [
        ...r.errores.map((e) => hallazgo("DESIGN", e.codigo, e.mensaje, { gravedad: antiguo ? "aviso" : "error" })),
        ...r.avisos.map((e) => hallazgo("DESIGN", e.codigo, e.mensaje, { gravedad: "aviso" })),
      ] });
    }
  }

  if (o.objetivo === "todo") {
    const rel = `${D}/brief.md`;
    const r = leerSeguro(o.raiz, rel);
    if (r && "texto" in r && /^```ya?ml/m.test(r.texto)) {
      registrar("brief", rel, { hallazgos: validarBrief(r.texto).errores.map((e) => hallazgo("brief", e.codigo, e.mensaje)) });
    }
  }

  if (o.objetivo === "todo") {
    const texto = (/** @type {string} */ rel) => { const r = leerSeguro(o.raiz, rel); return r && "texto" in r ? r.texto : null; };
    const flujos = texto(`${D}/flujos.md`);
    /** @type {Record<string,string>} */ const specs = {};
    for (const n of listar(o.raiz, ".sdd/especificaciones", /^[\w.-]+$/)) {
      const rel = `.sdd/especificaciones/${n}/spec.md`;
      const s = texto(rel);
      if (s !== null && s.includes("[pantalla]")) specs[rel] = s;
    }
    if (flujos !== null || Object.keys(specs).length) {
      registrar("trazabilidad", D, comprobarTrazabilidad({ flujos, specs, pantallas, notas: texto(`${D}/pantallas.md`) }));
    }
  }

  const pasan = comprobaciones.filter((c) => c.estado === "pasa").length;
  const revisionHumana = comprobaciones.filter((c) => c.estado === "sin-comprobar").length;
  return {
    version: 1, objetivo: o.objetivo, ruta, intento,
    comprobaciones, hallazgos, direcciones,
    resumen: { total: comprobaciones.length, pasan, fallan: comprobaciones.length - pasan - revisionHumana, revisionHumana, errores: hallazgos.filter((h) => h.gravedad === "error").length },
  };
}

/**
 * M6, parte de paleta (D2-05): tokens de cada ficha frente a las bases, a las huellas anotadas y entre sí. Aviso.
 * @param {Record<string,string>} fichas por ruta @param {import('./unicidad.js').Huella[]} registro
 */
function paletas(fichas, registro) {
  /** @type {Record<string, Record<string, any>>} */ const tokens = {};
  for (const [rel, md] of Object.entries(fichas)) {
    const bloque = leerFicha(md).campos.tokens;
    if (bloque) tokens[rel] = leerBloqueTokens(bloque).tokens;
  }
  const bases = leerBases();
  /** @type {Hallazgo[]} */ const hallazgos = [];
  let comparadas = 0;
  for (const [rel, t] of Object.entries(tokens)) {
    const r = comprobarUnicidad(t, { bases, registro });
    if (!r.comparado) continue;
    comparadas++;
    for (const a of r.avisos) hallazgos.push(hallazgo("M6", a.codigo, a.mensaje, { archivo: rel, gravedad: "aviso" }));
  }
  for (const a of comprobarDirecciones(tokens).avisos) hallazgos.push(hallazgo("M6", a.codigo, a.mensaje, { archivo: a.letra, gravedad: "aviso" }));
  if (!comparadas) hallazgos.push(hallazgo("M6", "DIS-M6-sin-comprobar", "Las fichas no declaran los colores con papel (fondo, superficie, texto, texto-secundario, acento): la paleta no se comparó.", { gravedad: "sin-comprobar" }));
  return { hallazgos };
}

/** Entradas con paleta de `.sdd/diseno/huellas.json`: `{ "paleta": [5 hex], "tipos": [] }`. @param {string} raiz */
function leerRegistroDePaletas(raiz) {
  return leerHuellas(raiz).filter((h) => Array.isArray(h.paleta)).map((h) => ({ paleta: h.paleta.slice(0, 5), tipos: Array.isArray(h.tipos) ? h.tipos.map(String) : [] }));
}

/** Huellas de proyectos anteriores en `.sdd/diseno/huellas.json` (si existe y es válido; nunca se envía fuera). @param {string} raiz */
function leerRegistro(raiz) {
  return leerHuellas(raiz).filter((h) => "columnas" in h);
}

/** @param {string} raiz @returns {any[]} */
function leerHuellas(raiz) {
  const r = leerSeguro(raiz, ".sdd/diseno/huellas.json");
  if (!r || !("texto" in r)) return [];
  try {
    const j = JSON.parse(r.texto);
    const lista = Array.isArray(j) ? j : Array.isArray(j?.huellas) ? j.huellas : [];
    return lista.filter((/** @type {any} */ h) => h && typeof h === "object").slice(0, 500);
  } catch { return []; }
}

/** Ruta relativa con «/» (para mensajes). @param {string} raiz @param {string} p */
export const relativa = (raiz, p) => relative(raiz, p).split(sep).join("/");

// @ts-check
/**
 * core/diseno/critica.js — Estructura de `.sdd/diseno/critica.md` (340 §2.3, ficha D2-B4). Sin modelo.
 *
 * La crítica la escribe un modelo (`critico-visual`): aquí no se juzga si acierta, solo que sea comprobable:
 *   modo: agente-aparte | mismo-modelo-sin-agente-aparte  (antes de la primera pieza; valen «subagente»)
 *   ## <pieza> · <archivo revisado>                      (p. ej. «## A · direcciones/a.html»)
 *   cinco-segundos: 1 … · 2 … · 3 …
 *   logo-tapado: …
 *   - hallazgo: <qué> | elemento: <[n] o selector> | cambio: <qué cambiar>     (máximo 3)
 *   veredicto: presentable | rehacer: <motivo>
 * Errores: falta de partes, más de 3 hallazgos, hallazgo sin elemento o con un elemento que no existe en la pieza,
 * adjetivos sin objeto («muy limpio y moderno») y notas numéricas. Su veredicto ayuda; no es prueba pública.
 */

import { TAMANO_MAXIMO, PALABRAS_VACIAS, esGenerico, hallazgo, estadoDe } from "./comun.js";
import { leerHtml, coincide } from "./html.js";

export const MODOS_CRITICA = Object.freeze(["subagente", "mismo-modelo-sin-subagente"]);
/** Como lo escriben la skill y el agente (la fuente no usa el vocabulario de una herramienta): valen igual. */
const MODOS_EQUIVALENTES = ["agente-aparte", "mismo-modelo-sin-agente-aparte"];
export const MAX_HALLAZGOS = 3;

/**
 * @typedef {{ texto: string, elemento: string, cambio: string, linea: number }} HallazgoCritica
 * @typedef {{ titulo: string, archivo: string, campos: Record<string,string>, hallazgos: HallazgoCritica[], veredicto: string, motivo: string }} PiezaCritica
 */

/** @param {string} texto */
export function leerCritica(texto) {
  const lineas = String(texto ?? "").replace(/\r\n?/g, "\n").split("\n");
  let modo = null;
  /** @type {PiezaCritica[]} */ const piezas = [];
  /** @type {PiezaCritica|null} */ let actual = null;
  lineas.forEach((l, n) => {
    const t = l.trim();
    const h = /^##\s+(.+)$/.exec(t);
    if (h) {
      const partes = h[1].split("·").map((x) => x.trim());
      const archivo = partes.length > 1 && /[./]/.test(partes[partes.length - 1]) ? partes.pop() ?? "" : "";
      actual = { titulo: partes.join(" · "), archivo, campos: {}, hallazgos: [], veredicto: "", motivo: "" };
      piezas.push(actual);
      return;
    }
    const m = /^modo\s*:\s*(.*)$/i.exec(t);
    if (m && !actual) { modo = m[1].trim(); return; }
    if (!actual) return;
    const ha = /^[-*]\s*hallazgo\s*:\s*(.*)$/i.exec(t);
    if (ha) {
      const partes = ha[1].split("|").map((x) => x.trim());
      const valor = (/** @type {string} */ k) => (partes.find((p) => p.toLowerCase().startsWith(`${k}:`)) ?? "").slice(k.length + 1).trim();
      actual.hallazgos.push({ texto: partes[0], elemento: valor("elemento"), cambio: valor("cambio"), linea: n + 1 });
      return;
    }
    const c = /^([a-z-]+)\s*:\s*(.*)$/i.exec(t);
    if (c) {
      const k = c[1].toLowerCase();
      if (k === "veredicto") {
        const v = /^(presentable|rehacer)\b\s*:?\s*(.*)$/i.exec(c[2].trim());
        actual.veredicto = v ? v[1].toLowerCase() : c[2].trim();
        actual.motivo = v ? v[2].trim() : "";
        actual.campos.veredicto = c[2].trim();
      } else actual.campos[k] = c[2].trim();
    }
  });
  return { modo, piezas };
}

/** ¿Existe el elemento citado en el HTML de la pieza? @param {string} cita @param {ReturnType<typeof leerHtml>} doc */
function existe(cita, doc) {
  const primero = cita.trim().split(/\s+/)[0] ?? "";
  const n = /^\[(\d+)\]$/.exec(primero);
  if (n) return doc.elementos.some((e) => e.atributos["data-n"] === n[1]);
  if (!/^[a-zA-Z.#][\w.#-]*$/.test(primero)) return false;
  return doc.elementos.some((e) => coincide(primero, e));
}

/**
 * @param {string} texto contenido de critica.md
 * @param {{ archivo?: string, piezas?: Record<string,string> }} [o] piezas: archivo revisado → su HTML
 */
export function comprobarCritica(texto, o = {}) {
  const archivo = o.archivo ?? "critica.md";
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const h = (/** @type {string} */ codigo, /** @type {string} */ detalle, gravedad = /** @type {import('./comun.js').Gravedad} */ ("error")) => hallazgos.push(hallazgo("critica", codigo, detalle, { archivo, gravedad }));
  const s = String(texto ?? "");
  if (s.length > TAMANO_MAXIMO) { h("DIS-CRITICA-grande", "critica.md es demasiado grande; no se analiza."); return { estado: estadoDe(hallazgos), hallazgos }; }
  const { modo, piezas } = leerCritica(s);
  if (!modo || ![...MODOS_CRITICA, ...MODOS_EQUIVALENTES].includes(modo)) h("DIS-CRITICA-modo", `Falta «modo:» (${MODOS_CRITICA.join(" o ")}) antes de la primera pieza.`);
  if (!piezas.length) h("DIS-CRITICA-sin-piezas", "No hay ninguna pieza revisada («## <pieza> · <archivo>»).");
  const nota = /\b\d+(?:[.,]\d+)?\s*\/\s*(?:5|10|100)\b|\b(?:nota|puntuaci[oó]n)\s*:/i.exec(s);
  if (nota) h("DIS-CRITICA-nota", `La crítica no lleva notas numéricas: «${nota[0]}».`);
  const vacias = new RegExp(`\\b(${PALABRAS_VACIAS.join("|")})\\b`, "i");
  /** @type {Map<string, ReturnType<typeof leerHtml>>} */ const docs = new Map();
  for (const p of piezas) {
    const nombre = p.titulo || "(sin título)";
    for (const campo of ["cinco-segundos", "logo-tapado", "veredicto"]) {
      if (!(p.campos[campo] ?? "").trim()) h("DIS-CRITICA-falta", `${nombre}: falta «${campo}:».`);
    }
    if (p.campos.veredicto && !(p.veredicto === "presentable" || (p.veredicto === "rehacer" && p.motivo))) {
      h("DIS-CRITICA-veredicto", `${nombre}: el veredicto es «presentable» o «rehacer: motivo», no «${p.campos.veredicto.slice(0, 60)}».`);
    }
    if (p.hallazgos.length > MAX_HALLAZGOS) h("DIS-CRITICA-demasiados", `${nombre}: ${p.hallazgos.length} hallazgos; máximo ${MAX_HALLAZGOS}.`);
    const html = p.archivo && o.piezas ? o.piezas[p.archivo] : undefined;
    if (html !== undefined && !docs.has(p.archivo)) docs.set(p.archivo, leerHtml(html));
    for (const x of p.hallazgos) {
      const donde = `${nombre}, línea ${x.linea}`;
      if (!x.elemento) h("DIS-CRITICA-sin-elemento", `${donde}: el hallazgo no dice a qué elemento se refiere («| elemento: [n] o selector»).`);
      if (esGenerico(x.texto) || (vacias.test(x.texto) && !x.elemento)) h("DIS-CRITICA-adjetivo", `${donde}: adjetivo sin objeto («${x.texto.slice(0, 60)}»).`);
      if (!x.cambio) h("DIS-CRITICA-sin-cambio", `${donde}: el hallazgo no propone un cambio concreto («| cambio: …»).`);
      if (!x.elemento) continue;
      const doc = docs.get(p.archivo);
      if (!doc) h("DIS-CRITICA-elemento-sin-comprobar", `${donde}: no se pudo leer ${p.archivo || "la pieza"} para ver si «${x.elemento}» existe.`, "sin-comprobar");
      else if (!existe(x.elemento, doc)) h("DIS-CRITICA-elemento-inexistente", `${donde}: «${x.elemento}» no existe en ${p.archivo}.`);
    }
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}

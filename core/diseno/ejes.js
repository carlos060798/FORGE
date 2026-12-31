// @ts-check
/**
 * core/diseno/ejes.js — M4 del estudio de diseño (340 §3.1 y §5.2, D2-B2).
 *
 * Saca de cada ficha los 7 ejes (eje dominante, metáfora, fondo, familia tipográfica, forma, densidad, voz) y exige
 * que cada par de direcciones difiera en ≥4. La ficha puede declararlos en una línea `ejes: fondo=oscuro; forma=recta`
 * (manda sobre la deducción). Lo que no se puede deducir queda en null y NO cuenta como diferencia: si con los ejes
 * conocidos no llega a 4, el resultado es «sin comprobar», nunca «pasa».
 */

import { leerFicha } from "./ficha-direccion.js";
import { leerColor } from "./css.js";
import { hallazgo, estadoDe } from "./comun.js";

export const EJES = Object.freeze(["eje", "metafora", "fondo", "familia", "forma", "densidad", "voz"]);
export const EJES_DISTINTOS_MINIMO = 4;

/** @param {string} s */
const norma = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/\s+/g, " ").trim();

/** @param {string} hex */
function luminancia(hex) {
  const c = leerColor(hex);
  if (!c) return null;
  return (0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b) / 255;
}

/**
 * @param {string} texto ficha
 * @returns {Record<string, string|null>}
 */
export function ejesDeFicha(texto) {
  const { campos } = leerFicha(texto);
  const c = (/** @type {string} */ k) => norma(campos[k] ?? "");
  /** @type {Record<string, string|null>} */
  const e = { eje: null, metafora: null, fondo: null, familia: null, forma: null, densidad: null, voz: null };
  if (c("eje-dominante")) e.eje = c("eje-dominante").split(/[\s(]/)[0];
  if (c("concepto")) e.metafora = c("concepto").split(/[.;]/)[0].trim();
  // fondo: color declarado como «fondo»
  const color = campos.color ?? "";
  const mf = /(#[0-9a-fA-F]{3,8})\s+fondo\b/.exec(color) ?? /fondo[^#\n]{0,20}(#[0-9a-fA-F]{3,8})/.exec(color);
  const lum = mf ? luminancia(mf[1]) : null;
  if (lum !== null) e.fondo = lum > 0.75 ? "claro" : lum < 0.25 ? "oscuro" : "color";
  else if (/\boscuro\b/.test(norma(color))) e.fondo = "oscuro";
  const principal = (/principal\s+([^;]*)/.exec(c("tipografia")) ?? [])[1] ?? "";
  if (/mono/.test(principal)) e.familia = "mono";
  else if (/condensad|narrow|condensed/.test(principal)) e.familia = "condensada";
  else if (/(^|[\s,'"])serif|georgia|palatino|iowan|times|garamond/.test(principal.replace(/sans-serif/g, ""))) e.familia = "serif";
  else if (/sans|system-ui|helvetica|arial|segoe|-apple-system/.test(principal)) e.familia = "sans";
  const forma = `${c("composicion")} ${norma(campos.tokens ?? "")}`;
  if (/circular|anillo|circulo/.test(forma)) e.forma = "circular";
  else if (/irregular|a mano|troquel/.test(forma)) e.forma = "irregular";
  else if (/redond/.test(forma)) e.forma = "redonda";
  else if (/rect[ao]s?\b|cuadrad/.test(forma)) e.forma = "recta";
  const dens = c("composicion");
  if (/\baire|aireada|espacios/.test(dens)) e.densidad = "aire";
  else if (/\bdens[ao]\b|compact/.test(dens)) e.densidad = "denso";
  else if (/\bmedi[oa]\b/.test(dens)) e.densidad = "medio";
  if (c("voz")) e.voz = c("voz").split(/[·:]/)[0].trim();
  // Línea explícita «ejes: clave=valor; …»
  const linea = /^ejes:\s*(.*)$/m.exec(String(texto ?? ""));
  if (linea) {
    for (const par of linea[1].split(/[;,]/)) {
      const [k, v] = par.split("=").map((x) => norma(x ?? ""));
      if (k && v && EJES.includes(k)) e[k] = v;
    }
  }
  return e;
}

/**
 * M4 entre todas las fichas dadas (archivo → texto).
 * @param {Record<string,string>} fichas
 */
export function comprobarEjes(fichas) {
  const nombres = Object.keys(fichas);
  /** @type {Record<string, Record<string,string|null>>} */ const ejes = {};
  for (const n of nombres) ejes[n] = ejesDeFicha(fichas[n]);
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  for (let i = 0; i < nombres.length; i++) {
    for (let j = i + 1; j < nombres.length; j++) {
      const a = ejes[nombres[i]], b = ejes[nombres[j]];
      let distintos = 0;
      /** @type {string[]} */ const desconocidos = [];
      for (const k of EJES) {
        if (a[k] === null || b[k] === null) desconocidos.push(k);
        else if (a[k] !== b[k]) distintos++;
      }
      if (distintos >= EJES_DISTINTOS_MINIMO) continue;
      const par = `${nombres[i]} y ${nombres[j]}`;
      if (distintos + desconocidos.length >= EJES_DISTINTOS_MINIMO) {
        hallazgos.push(hallazgo("M4", "DIS-M4-sin-comprobar", `${par}: difieren en ${distintos} ejes conocidos; no se pudo deducir ${desconocidos.join(", ")} (decláralos en «ejes:»).`, { archivo: nombres[j], gravedad: "sin-comprobar" }));
      } else {
        hallazgos.push(hallazgo("M4", "DIS-M4-cercanas", `${par} difieren solo en ${distintos} de 7 ejes; hacen falta ${EJES_DISTINTOS_MINIMO}.`, { archivo: nombres[j], gravedad: "aviso" }));
      }
    }
  }
  return { estado: estadoDe(hallazgos), hallazgos, ejes };
}

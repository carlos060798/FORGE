// @ts-check
/**
 * core/diseno/trazabilidad.js — D2-06 (330, DF-04 y DF-02) sin la firma: diseño ↔ criterios. Sin modelo.
 *
 *   DIS-CRITERIO-SIN-BOCETO · un criterio marcado `[pantalla]` no cita un boceto `pantallas/<id>.html` que exista
 *   DIS-FLUJO-SIN-FINAL     · un flujo no tiene éxito, error, vacío y cancelación (ni «no-aplica: <final> — motivo»)
 *   DIS-FINAL-SIN-CRITERIO  · un final de flujo no cita un criterio (CA-001-01 o C-01)
 *   DIS-ELEMENTO-SIN-NOTA   · un elemento numerado (`data-n`) de un boceto no tiene fila en pantallas.md
 *
 * Solo comprueba que las referencias existen, no que digan la verdad. No detiene el ciclo ni toca la firma: eso es la
 * otra mitad de D2-06 y espera a la firma única (E3-07).
 */

import { hallazgo, estadoDe } from "./comun.js";
import { leerHtml } from "./html.js";

const FINALES = /** @type {[string, RegExp][]} */ ([["exito", /^(éxito|exito)\s*[:·]/i], ["error", /^error\s*[:·]/i], ["vacio", /^(vacío|vacio)\s*[:·]/i], ["cancelacion", /^(cancelación|cancelacion)\s*[:·]/i]]);

/** Criterios marcados `[pantalla]`: la línea y sus continuaciones sangradas. @param {string} spec */
function criteriosDePantalla(spec) {
  const lineas = spec.replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split("\n");
  /** @type {string[]} */ const salida = [];
  for (let i = 0; i < lineas.length; i++) {
    // Una mención entre comillas invertidas es una instrucción, no un criterio
    if (!lineas[i].replace(/`[^`]*`/g, "").includes("[pantalla]")) continue;
    let bloque = lineas[i];
    while (/^\s+(?![-*|]|\d+\.)\S/.test(lineas[i + 1] ?? "")) bloque += ` ${lineas[++i].trim()}`;
    salida.push(bloque);
  }
  return salida;
}

/**
 * @param {{ flujos?: string|null, specs?: Record<string,string>, pantallas?: Record<string,string>, notas?: string|null }} o
 */
export function comprobarTrazabilidad(o) {
  /** @type {import('./comun.js').Hallazgo[]} */ const hallazgos = [];
  const h = (/** @type {string} */ codigo, /** @type {string} */ archivo, /** @type {string} */ detalle) => hallazgos.push(hallazgo("trazabilidad", codigo, detalle, { archivo }));
  const pantallas = o.pantallas ?? {};

  for (const [archivo, spec] of Object.entries(o.specs ?? {})) {
    for (const criterio of criteriosDePantalla(spec)) {
      const citados = [...criterio.matchAll(/pantallas\/([\w.-]+\.html)/g)].map((m) => m[1]);
      if (!citados.some((n) => pantallas[n] !== undefined)) h("DIS-CRITERIO-SIN-BOCETO", archivo, `«${criterio.trim().slice(0, 80)}» ${citados.length ? `cita pantallas/${citados[0]}, que no existe` : "no cita ningún boceto pantallas/<id>.html"}.`);
    }
  }

  for (const seccion of String(o.flujos ?? "").replace(/\r\n?/g, "\n").replace(/<!--[\s\S]*?-->/g, "").split(/^(?=## )/m)) {
    const diagramas = [...seccion.matchAll(/^```mermaid\n\s*(?:flowchart|graph)\b([\s\S]*?)^```/gm)].map((m) => m[1]);
    if (!diagramas.length) continue;
    const titulo = (/^## (.*)$/m.exec(seccion)?.[1] ?? "flujo").trim().slice(0, 60);
    const etiquetas = diagramas.join("\n").split(/[[\](){}|"]+/).map((x) => x.trim()).filter(Boolean);
    for (const [final, patron] of FINALES) {
      const nodos = etiquetas.filter((e) => patron.test(e));
      const excusado = new RegExp(`^\\s*no-aplica:\\s*(${final}|${final.replace("exito", "éxito").replace("vacio", "vacío").replace("cancelacion", "cancelación")})\\s*(—|–|-|:)\\s*\\S`, "im").test(seccion);
      if (!nodos.length && !excusado) h("DIS-FLUJO-SIN-FINAL", "flujos.md", `«${titulo}»: falta el final «${final}» (o «no-aplica: ${final} — motivo»).`);
      for (const n of nodos) if (!/\bCA?-\d+/.test(n)) h("DIS-FINAL-SIN-CRITERIO", "flujos.md", `«${titulo}»: el final «${n.slice(0, 60)}» no cita un criterio (CA-001-01).`);
    }
  }

  const secciones = String(o.notas ?? "").replace(/\r\n?/g, "\n").split(/^(?=## )/m);
  for (const [nombre, html] of Object.entries(pantallas)) {
    const numeros = [...new Set(leerHtml(html).elementos.map((e) => e.atributos["data-n"]).filter((n) => n !== undefined && /^\d+$/.test(n)))];
    if (!numeros.length) continue;
    const nn = /^(\d+)/.exec(nombre)?.[1];
    const id = nombre.replace(/\.html?$/i, "");
    const suya = secciones.find((s) => { const t = /^## +(\S+)/.exec(s)?.[1]; return t !== undefined && (t === id || (nn !== undefined && t === nn)); }) ?? "";
    const sinNota = numeros.filter((n) => !new RegExp(`^\\|\\s*\\[?${n}\\]?\\s*\\|`, "m").test(suya));
    if (sinNota.length) h("DIS-ELEMENTO-SIN-NOTA", `pantallas/${nombre}`, `Sin nota en pantallas.md: ${sinNota.map((n) => `[${n}]`).join(", ")}.`);
  }
  return { estado: estadoDe(hallazgos), hallazgos };
}

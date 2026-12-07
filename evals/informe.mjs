#!/usr/bin/env node
// @ts-check
/**
 * informe.mjs — Convierte un resultado de evals/medir.mjs en una tabla markdown que declara el arnés, el proveedor y el
 * modelo (una cifra sin el arnés con el que se midió no es comparable).
 *
 *   node evals/informe.mjs evals/resultados/<archivo>.json
 */

import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const porciento = (/** @type {any} */ x) => (typeof x === "number" ? `${Math.round(x * 100)} %` : "sin datos");
const cifra = (/** @type {any} */ x, decimales = 0) => (typeof x === "number" ? x.toFixed(decimales) : "sin datos");

/** @param {Record<string, any>} r */
export function tablaMarkdown(r) {
  const m = r.metricas ?? {};
  const k = m.k ?? "k";
  const l = [];
  if (r.tipo === "prueba_del_arnes" || r.tipo === "prueba_del_arnes_ciclo") l.push("> Prueba del arnés con el proveedor de pruebas y las soluciones de referencia: no mide ningún modelo.", "");
  if (r.completa === false) l.push(`> Medición INCOMPLETA (${r.motivoParada ?? "sin motivo"}): las cifras cubren solo lo ejecutado.`, "");
  l.push(
    "| Campo | Valor |",
    "|---|---|",
    `| Arnés | ${r.arnes ?? "sin declarar"} |`,
    `| Modelo | ${r.proveedor ?? "?"} / ${r.modelo ?? "?"} |`,
    `| Fragua | ${r.version ?? "?"} |`,
    `| Fecha | ${r.fecha ?? "?"} |`,
    `| Intentos por tarea (k) | ${k} |`,
    `| pass@1 | ${porciento(m.pass1)} |`,
    `| pass^${k} | ${porciento(m.passK)} |`,
    `| Tareas resueltas en los k intentos | ${m.tareasResueltas ?? "?"} de ${m.tareasContadas ?? "?"} |`,
    `| Tokens por intento resuelto | ${cifra(m.tokensPorIntentoResuelto)} |`,
    `| Coste (USD, libro de gasto) | ${cifra(m.costeUsd, 4)} (tope ${r.tope ?? "?"}) |`,
    `| Acierto de caché | ${porciento(m.aciertoCache)} |`,
    `| Bytes máximos de historial | ${m.bytesMaxHistorial ?? "no medido"} |`,
    `| Compactaciones | ${m.compactaciones ?? "no medido"} |`,
  );
  for (const n of m.notas ?? []) l.push("", `- ${n}`);
  return l.join("\n");
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const archivo = process.argv[2];
  if (!archivo) { process.stderr.write("Uso: node evals/informe.mjs <resultado.json>\n"); process.exitCode = 2; }
  else process.stdout.write(tablaMarkdown(JSON.parse(readFileSync(resolve(archivo), "utf8"))) + "\n");
}

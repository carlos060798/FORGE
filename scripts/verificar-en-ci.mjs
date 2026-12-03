#!/usr/bin/env node
// @ts-check
/**
 * verificar-en-ci.mjs — Pide el veredicto de `fragua verificar` dentro de una integración continua
 * (spec 2026-12-04-veredicto-en-solicitudes-de-cambio; ADR-63). Lo lanza `.github/workflows/verificar-reutilizable.yml`.
 *
 * No decide nada: traduce entradas (SOLO por variables de entorno, nunca pegadas en una orden) a opciones de
 * `verificar` y publica su resultado. El éxito exige a la vez código 0 y veredicto «pasa»; lo demás falla.
 * Todo texto que venga del proyecto se trata como ajeno: en el registro va entre la parada y la reanudación de las
 * órdenes del ejecutor, y en el resumen, dentro de un bloque literal.
 *
 * Variables:
 *   VEREDICTO_PROYECTO         (obligatoria) carpeta con el código de la solicitud de cambio
 *   VEREDICTO_DIRECTORIO       subcarpeta a verificar (relativa, dentro del proyecto)
 *   VEREDICTO_COMANDO          orden de pruebas, si no vale la detectada
 *   VEREDICTO_MUTACION_MINIMA  entre 0 y 1: exige esa proporción de cambios deliberados detectados en lo cambiado
 *   VEREDICTO_BASE             commit completo contra el que se mide lo cambiado (la base de la solicitud)
 *   VEREDICTO_INFORME          archivo donde dejar el resultado en JSON
 *   GITHUB_STEP_SUMMARY, GITHUB_OUTPUT  los pone el ejecutor
 */

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, mkdirSync, realpathSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { cola } from "../core/ciclo/redactar.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");

const TITULOS = Object.freeze({
  pasa: "PASA: las pruebas pasan en el contenedor aislado",
  falla: "FALLA",
  sin_pruebas: "SIN PRUEBAS: no se ejecutó ninguna (no cuenta como éxito)",
  infraestructura: "INFRAESTRUCTURA: no se pudo verificar",
});
/** @typedef {keyof typeof TITULOS} Veredicto */

/**
 * @typedef {{ codigo: number|null, salida: string, errores: string }} Proceso
 * @typedef {{ ejecutar?: (argumentos: string[]) => Proceso, escribir?: (texto: string) => void }} Dependencias
 */

/** @param {string[]} argumentos @returns {Proceso} */
function ejecutarCli(argumentos) {
  const r = spawnSync(process.execPath, [CLI, "verificar", ...argumentos], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  return { codigo: r.status, salida: r.stdout ?? "", errores: [r.stderr ?? "", r.error?.message ?? ""].filter(Boolean).join("\n") };
}

/**
 * @param {Record<string, string|undefined>} env
 * @returns {{ ok: true, argumentos: string[] } | { ok: false, motivo: string }}
 */
export function argumentosDesdeEntorno(env) {
  const raiz = env.VEREDICTO_PROYECTO;
  if (!raiz) return { ok: false, motivo: "Falta VEREDICTO_PROYECTO: no se sabe qué carpeta verificar." };
  const pedida = (env.VEREDICTO_DIRECTORIO ?? "").trim() || ".";
  if (isAbsolute(pedida)) return { ok: false, motivo: "La carpeta a verificar debe ser relativa al proyecto." };
  let cwd;
  try {
    const real = realpathSync(resolve(raiz));
    cwd = realpathSync(resolve(real, pedida));
    const dentro = relative(real, cwd);
    if (dentro === ".." || dentro.startsWith(`..${sep}`) || isAbsolute(dentro)) return { ok: false, motivo: "La carpeta a verificar queda fuera del proyecto (también cuenta un enlace)." };
    if (!statSync(cwd).isDirectory()) return { ok: false, motivo: "Lo pedido para verificar no es una carpeta." };
  } catch {
    return { ok: false, motivo: "La carpeta a verificar no existe." };
  }
  const argumentos = ["--cwd", cwd, "--json"];
  const comando = (env.VEREDICTO_COMANDO ?? "").trim();
  if (comando) argumentos.push("--comando", comando);
  const minima = (env.VEREDICTO_MUTACION_MINIMA ?? "").trim();
  if (minima) {
    if (!/^(0(\.\d+)?|1(\.0+)?|\.\d+)$/.test(minima)) return { ok: false, motivo: "El mínimo de mutación debe ser un número entre 0 y 1." };
    const base = (env.VEREDICTO_BASE ?? "").trim();
    if (!/^[0-9a-f]{40}$/.test(base)) return { ok: false, motivo: "Se pidió un mínimo de mutación y no hay un commit base completo contra el que medir (solo lo hay en una solicitud de cambio). No se verifica sin medirlo." };
    argumentos.push("--mutacion", "--desde", base, "--mutacion-minima", minima);
  }
  return { ok: true, argumentos };
}

/**
 * Une lo que dijo el proceso con su código. El éxito exige las dos cosas; todo lo ilegible o contradictorio falla.
 * @param {Proceso} p
 * @returns {{ codigo: number, resultado: Record<string, any> }}
 */
export function juzgar(p) {
  /** @type {any} */
  let r = null;
  try { r = JSON.parse(p.salida); } catch { /* ilegible */ }
  const fallo = typeof p.codigo === "number" && p.codigo !== 0 ? p.codigo : 1;
  if (!r || r.formato !== 1 || !Object.hasOwn(TITULOS, r.veredicto)) {
    return { codigo: fallo, resultado: { formato: 1, veredicto: "infraestructura", codigoSalida: fallo, motivo: "No se pudo leer el resultado de la verificación.", salida: cola([p.salida, p.errores].filter(Boolean).join("\n")), avisos: [] } };
  }
  if (r.veredicto === "pasa" && p.codigo === 0) return { codigo: 0, resultado: r };
  if (r.veredicto === "pasa") return { codigo: fallo, resultado: { ...r, veredicto: "falla", codigoSalida: fallo, motivo: r.motivo ?? "La verificación terminó con un código de fallo." } };
  return { codigo: fallo, resultado: r };
}

/** El texto del resultado que viene (directa o indirectamente) del proyecto. @param {Record<string, any>} r */
function textoAjeno(r) {
  const l = [];
  if (r.motivo) l.push(`Motivo: ${r.motivo}`);
  if (r.comando) l.push(`Orden de pruebas: ${r.comando}`);
  if (r.lenguaje) l.push(`Lenguaje: ${r.lenguaje}${r.imagen ? ` · imagen: ${r.imagen}` : ""}`);
  for (const a of r.avisos ?? []) l.push(`Aviso: ${a}`);
  for (const p of r.puertas?.resultados ?? []) l.push(`Puerta ${p.nombre}: ${p.categoria}`);
  if (r.mutacion) l.push(`Mutación: ${r.mutacion.veredicto}${r.mutacion.probadas ? ` (detecta ${r.mutacion.detectadas} de ${r.mutacion.probadas})` : ""}`);
  if (r.salida) l.push("--- salida de las pruebas (acotada y redactada) ---", String(r.salida).trimEnd());
  return l.join("\n");
}

/** Resumen de la ejecución: el título es nuestro; todo lo demás va en un bloque literal que no se puede cerrar desde dentro. */
export function resumenMarkdown(/** @type {Record<string, any>} */ r) {
  const ajeno = textoAjeno(r);
  const mayor = Math.max(0, ...(ajeno.match(/`+/g) ?? []).map((x) => x.length));
  const valla = "`".repeat(Math.max(5, mayor + 1));
  return [
    `## Veredicto de Fragua: ${TITULOS[/** @type {Veredicto} */ (r.veredicto)]}`,
    "",
    "Las pruebas que trae esta solicitud de cambio, ejecutadas en un contenedor aislado, sin modelo. No revisa el cambio ni garantiza que las pruebas sean suficientes.",
    "",
    ...(ajeno ? [`${valla}text`, ajeno, valla, ""] : []),
  ].join("\n");
}

/**
 * @param {Record<string, string|undefined>} env
 * @param {Dependencias} [deps]
 * @returns {Promise<number>} código de salida del paso
 */
export async function principal(env, deps = {}) {
  const escribir = deps.escribir ?? ((t) => process.stdout.write(t + "\n"));
  const ejecutar = deps.ejecutar ?? ejecutarCli;
  const entradas = argumentosDesdeEntorno(env);
  /** @type {{ codigo: number, resultado: Record<string, any> }} */
  let juicio;
  let errores = "";
  if (entradas.ok === false) {
    juicio = { codigo: 1, resultado: { formato: 1, veredicto: "falla", codigoSalida: 1, motivo: entradas.motivo, avisos: [] } };
  } else {
    const p = ejecutar(entradas.argumentos);
    errores = p.errores ?? "";
    juicio = juzgar(p);
  }
  const { codigo, resultado } = juicio;

  const testigo = randomBytes(24).toString("hex");
  escribir(`Veredicto de Fragua: ${TITULOS[/** @type {Veredicto} */ (resultado.veredicto)]}`);
  escribir(`::stop-commands::${testigo}`);
  escribir([textoAjeno(resultado), errores ? cola(errores, 4096) : ""].filter(Boolean).join("\n"));
  escribir(`::${testigo}::`);
  if (codigo !== 0) escribir(`::error title=Veredicto de Fragua::${TITULOS[/** @type {Veredicto} */ (resultado.veredicto)]}. El detalle está en el resumen de la ejecución.`);

  if (env.VEREDICTO_INFORME) {
    mkdirSync(dirname(resolve(env.VEREDICTO_INFORME)), { recursive: true });
    writeFileSync(env.VEREDICTO_INFORME, JSON.stringify(resultado, null, 2) + "\n", "utf8");
  }
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, resumenMarkdown(resultado) + "\n", "utf8");
  // Solo valores de nuestras propias listas: nada ajeno entra en las salidas del paso
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `veredicto=${resultado.veredicto}\ncodigo=${codigo}\n`, "utf8");
  return codigo;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.env).then(
    (c) => { process.exitCode = c; },
    (e) => { console.error(e); process.exitCode = 1; },
  );
}

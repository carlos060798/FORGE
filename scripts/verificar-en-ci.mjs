#!/usr/bin/env node
// @ts-check
/**
 * verificar-en-ci.mjs — Pide el veredicto de `fragua comprobar` (¿las pruebas demuestran el cambio?) dentro de una
 * integración continua (specs 2026-12-04-veredicto-en-solicitudes-de-cambio y 2026-12-29-veredicto-que-demuestra; ADR-63). Lo lanzan `.github/workflows/verificar-reutilizable.yml`
 * y, en GitLab, `verificar-en-gitlab.mjs` (ADR-72).
 *
 * No recalcula el veredicto; solo añade uno propio, `no_aplicable` (código 0): las pruebas pasan y la solicitud únicamente
 * toca documentación (core/verificar/documentacion.js). Por lo demás, traduce entradas (SOLO por variables de entorno, nunca pegadas en una orden) a opciones de
 * `comprobar` y publica su resultado. Cualquier otro éxito exige a la vez código 0 y veredicto «pasa»; lo demás falla.
 * Todo texto que venga del proyecto se trata como ajeno: en el registro de GitHub va entre la parada y la
 * reanudación de las órdenes del ejecutor; en el de GitLab, sin caracteres de control; en el resumen, dentro de
 * un bloque literal.
 *
 * Variables:
 *   VEREDICTO_PLATAFORMA       `github` (por defecto) o `gitlab`; otra cosa no verifica
 *   VEREDICTO_PROYECTO         (obligatoria) carpeta con el código de la solicitud de cambio
 *   VEREDICTO_DIRECTORIO       subcarpeta a verificar (relativa, dentro del proyecto)
 *   VEREDICTO_COMANDO          orden de pruebas, si no vale la detectada
 *   VEREDICTO_MUTACION_MINIMA  entre 0 y 1: exige esa proporción de cambios deliberados detectados en lo cambiado
 *   VEREDICTO_BASE             commit completo de la base de la solicitud; sin él no se aprueba
 *   VEREDICTO_CABEZA           commit completo de la solicitud: reconoce la unión de prueba que copia la plataforma
 *   VEREDICTO_DEMOSTRAR        `true` (por defecto) o `false`: solo ejecutar las pruebas, sin mirar si demuestran el cambio
 *   VEREDICTO_INFORME          archivo donde dejar el resultado en JSON
 *   GITHUB_STEP_SUMMARY, GITHUB_OUTPUT  los pone el ejecutor de GitHub
 *   VEREDICTO_RESUMEN, VEREDICTO_DOTENV  en GitLab: dónde dejar el resumen y el veredicto como variables
 *
 * Sin GITHUB_STEP_SUMMARY (otra integración continua, o un equipo) el resumen no se pierde: va a VEREDICTO_RESUMEN
 * y, si tampoco está, a `fragua-resumen.md` junto al informe o, sin informe, en la carpeta actual.
 */

import { spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { appendFileSync, mkdirSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { cola } from "../core/ciclo/redactar.js";
import { baseDeSolicitud } from "../core/verificar/cambios.js";
import { soloDocumentacion } from "../core/verificar/documentacion.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");

const TITULOS = Object.freeze({
  pasa: "PASA: las pruebas pasan en el contenedor aislado",
  falla: "FALLA",
  sin_pruebas: "SIN PRUEBAS: no se ejecutó ninguna (no cuenta como éxito)",
  infraestructura: "INFRAESTRUCTURA: no se pudo verificar",
  no_verificable: "NO VERIFICABLE: no se ejecutó nada",
  ocupado: "OCUPADO: hay otra verificación en curso; no se ejecutó nada",
  no_aplicable: "NO APLICABLE: no hay código cambiado que demostrar",
});

/** Un veredicto que este guion todavía no conoce se nombra tal cual: `juzgar` ya comprobó que es una palabra. @param {Record<string, any>} r */
function tituloDe(r) {
  if (r.veredicto === "pasa" && r.rojoVerde?.comprobado === true) return "PASA: las pruebas demuestran el cambio (fallan sin él y pasan con él)";
  return Object.hasOwn(TITULOS, r.veredicto) ? TITULOS[/** @type {keyof typeof TITULOS} */ (r.veredicto)] : `NO PASA (${r.veredicto})`;
}

const QUE_HACER = Object.freeze({
  historial_incompleto: "Copia el proyecto con todo su historial: «fetch-depth: 0» en GitHub, «GIT_DEPTH: 0» en GitLab.",
  sin_base: "Llama a este flujo desde una solicitud de cambio (pull_request en GitHub, merge_request_event en GitLab). Para ejecutar solo las pruebas, sin comprobar si demuestran el cambio, pon «demostrar: false».",
});

/**
 * @typedef {{ codigo: number|null, salida: string, errores: string }} Proceso
 * @typedef {'comprobar'|'verificar'} Orden
 * @typedef {{ ejecutar?: (argumentos: string[], orden: Orden) => Proceso, escribir?: (texto: string) => void }} Dependencias
 */

/** @param {string[]} argumentos @param {Orden} orden @returns {Proceso} */
function ejecutarCli(argumentos, orden) {
  const r = spawnSync(process.execPath, [CLI, orden, ...argumentos], { encoding: "utf8", maxBuffer: 16 * 1024 * 1024, windowsHide: true });
  return { codigo: r.status, salida: r.stdout ?? "", errores: [r.stderr ?? "", r.error?.message ?? ""].filter(Boolean).join("\n") };
}

/**
 * @param {Record<string, string|undefined>} env
 * @returns {Promise<{ ok: true, orden: Orden, argumentos: string[], cwd: string, base: string } | { ok: false, motivo: string, motivoCodigo?: string }>}
 */
export async function argumentosDesdeEntorno(env) {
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
  const pedido = (env.VEREDICTO_DEMOSTRAR ?? "").trim() || "true";
  if (pedido !== "true" && pedido !== "false") return { ok: false, motivo: "«demostrar» debe ser true o false. No se verifica." };
  const demostrar = pedido === "true";
  let base = (env.VEREDICTO_BASE ?? "").trim();
  const argumentos = ["--cwd", cwd, "--json"];
  if (demostrar) {
    const b = await baseDeSolicitud(cwd, { base, cabeza: (env.VEREDICTO_CABEZA ?? "").trim() });
    if (b.ok === false) return { ok: false, motivoCodigo: b.codigo, motivo: `No se sabe con qué comparar el cambio: ${b.porque} No se ejecutó nada. ${QUE_HACER[b.codigo]}` };
    base = b.base;
    argumentos.push("--desde", base);
  }
  const comando = (env.VEREDICTO_COMANDO ?? "").trim();
  if (comando) argumentos.push("--comando", comando);
  const minima = (env.VEREDICTO_MUTACION_MINIMA ?? "").trim();
  if (minima) {
    if (!/^(0(\.\d+)?|1(\.0+)?|\.\d+)$/.test(minima)) return { ok: false, motivo: "El mínimo de mutación debe ser un número entre 0 y 1." };
    if (!/^[0-9a-f]{40}$/.test(base)) return { ok: false, motivo: "Se pidió un mínimo de mutación y no hay un commit base completo contra el que medir (solo lo hay en una solicitud de cambio). No se verifica sin medirlo." };
    argumentos.push("--mutacion", ...(demostrar ? [] : ["--desde", base]), "--mutacion-minima", minima);
  }
  return { ok: true, orden: demostrar ? "comprobar" : "verificar", argumentos, cwd, base };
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
  // Un veredicto nuevo que no pasa se conserva; con código 0 solo vale «pasa»
  const legible = r?.formato === 1 && typeof r.veredicto === "string" && (Object.hasOwn(TITULOS, r.veredicto) || (fallo === p.codigo && /^[a-z][a-z_]{0,39}$/.test(r.veredicto)));
  if (!legible) {
    return { codigo: fallo, resultado: { formato: 1, veredicto: "infraestructura", codigoSalida: fallo, motivo: "No se pudo leer el resultado de la verificación.", salida: cola([p.salida, p.errores].filter(Boolean).join("\n")), avisos: [] } };
  }
  if (r.veredicto === "pasa" && p.codigo === 0) return { codigo: 0, resultado: r };
  if (r.veredicto === "pasa") return { codigo: fallo, resultado: { ...r, veredicto: "falla", codigoSalida: fallo, motivo: r.motivo ?? "La verificación terminó con un código de fallo." } };
  return { codigo: fallo, resultado: r };
}

/**
 * Las pruebas pasan, la comprobación dice que no había nada que demostrar y todo lo cambiado es documentación: no es un fallo,
 * pero tampoco una demostración. Se apoya en los campos del resultado, no en sus textos.
 * @param {{ codigo: number, resultado: Record<string, any> }} juicio @param {{ orden: Orden, cwd: string, base: string }} o
 */
async function sinNadaQueDemostrar(juicio, o) {
  const r = juicio.resultado;
  const pasan = r.codigoPruebas === 0 && Array.isArray(r.garantias) && r.garantias.some((/** @type {any} */ g) => g?.id === "pruebas_pasan" && g.cumple === true);
  if (o.orden !== "comprobar" || r.veredicto !== "falla" || r.motivoCodigo !== "no_aplicable" || !pasan || !(await soloDocumentacion(o.cwd, o.base))) return juicio;
  return { codigo: 0, resultado: { ...r, veredicto: "no_aplicable", codigoSalida: 0, motivo: "Las pruebas pasan y la solicitud solo toca documentación: no hay código cambiado que demostrar." } };
}

/** El texto del resultado que viene (directa o indirectamente) del proyecto. @param {Record<string, any>} r */
function textoAjeno(r) {
  const l = [];
  if (r.motivo) l.push(`Motivo: ${r.motivo}`);
  if (r.comando) l.push(`Orden de pruebas: ${r.comando}`);
  if (r.lenguaje) l.push(`Lenguaje: ${r.lenguaje}${r.imagen ? ` · imagen: ${r.imagen}` : ""}`);
  for (const a of r.avisos ?? []) l.push(`Aviso: ${a}`);
  for (const p of r.puertas?.resultados ?? []) l.push(`Puerta ${p.nombre}: ${p.categoria}`);
  if (r.rojoVerde && r.veredicto !== "no_aplicable") l.push(`Las pruebas fallan sin el cambio (desde ${r.rojoVerde.referencia}) y pasan con él: ${r.rojoVerde.comprobado === true ? "sí" : "no comprobado"}`);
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
    `## Veredicto de Fragua: ${tituloDe(r)}`,
    "",
    "Las pruebas que trae esta solicitud de cambio, ejecutadas en un contenedor aislado, sin modelo. No revisa el cambio ni garantiza que las pruebas sean suficientes.",
    ...(r.veredicto === "pasa" && r.rojoVerde?.comprobado !== true ? ["", "**No se comprobó si las pruebas demuestran el cambio**: solo que pasan."] : []),
    "",
    ...(ajeno ? [`${valla}text`, ajeno, valla, ""] : []),
  ].join("\n");
}

/** Quita lo que un registro interpretaría como orden: secuencias de escape, retornos de carro y demás controles. */
const sinControles = (/** @type {string} */ t) => t.replace(/[\u0000-\u0008\u000B-\u001F\u007F-\u009F\u2028\u2029]/g, "");

/** @param {(t: string) => void} escribir @param {Record<string, any>} resultado @param {number} codigo @param {string} ajeno */
function registrarEnGitHub(escribir, resultado, codigo, ajeno) {
  const testigo = randomBytes(24).toString("hex");
  const titulo = tituloDe(resultado);
  escribir(`Veredicto de Fragua: ${titulo}`);
  escribir(`::stop-commands::${testigo}`);
  escribir(ajeno);
  escribir(`::${testigo}::`);
  if (codigo !== 0) escribir(`::error title=Veredicto de Fragua::${titulo}. El detalle está en el resumen de la ejecución.`);
}

export const RESUMEN_NEUTRAL = "fragua-resumen.md";

/**
 * El resumen cuando no hay un ejecutor de GitHub que lo recoja. Lo que ya hubiera con ese nombre se quita antes y el
 * archivo se crea de cero: un enlace puesto ahí no desvía la escritura.
 * @param {Record<string, string|undefined>} env @param {Record<string, any>} resultado @returns {string} dónde quedó
 */
function escribirResumenNeutral(env, resultado) {
  const pedida = (env.VEREDICTO_RESUMEN ?? "").trim();
  const ruta = resolve(pedida || join(env.VEREDICTO_INFORME ? dirname(env.VEREDICTO_INFORME) : ".", RESUMEN_NEUTRAL));
  mkdirSync(dirname(ruta), { recursive: true });
  rmSync(ruta, { force: true });
  writeFileSync(ruta, sinControles(resumenMarkdown(resultado)) + "\n", { encoding: "utf8", flag: "wx" });
  return ruta;
}

/** @param {Record<string, string|undefined>} env @param {Record<string, any>} resultado @param {number} codigo @param {(t: string) => void} escribir */
function publicarEnGitHub(env, resultado, codigo, escribir) {
  if (env.GITHUB_STEP_SUMMARY) appendFileSync(env.GITHUB_STEP_SUMMARY, resumenMarkdown(resultado) + "\n", "utf8");
  else escribir(`Resumen: ${escribirResumenNeutral(env, resultado)}`);
  // Solo valores de nuestras propias listas: nada ajeno entra en las salidas del paso
  if (env.GITHUB_OUTPUT) appendFileSync(env.GITHUB_OUTPUT, `veredicto=${resultado.veredicto}\ncodigo=${codigo}\n`, "utf8");
}

/** @param {Record<string, string|undefined>} env @param {Record<string, any>} resultado @param {number} codigo */
function publicarEnGitLab(env, resultado, codigo) {
  if (env.VEREDICTO_RESUMEN) writeFileSync(env.VEREDICTO_RESUMEN, sinControles(resumenMarkdown(resultado)) + "\n", "utf8");
  // Solo valores de nuestras propias listas: estas líneas se convierten en variables de trabajos posteriores
  if (env.VEREDICTO_DOTENV) writeFileSync(env.VEREDICTO_DOTENV, `FRAGUA_VEREDICTO=${resultado.veredicto}\nFRAGUA_CODIGO=${codigo}\n`, "utf8");
}

const PLATAFORMAS = Object.freeze({
  github: { registrar: registrarEnGitHub, publicar: publicarEnGitHub },
  gitlab: {
    registrar: (/** @type {(t: string) => void} */ escribir, /** @type {Record<string, any>} */ r, /** @type {number} */ _codigo, /** @type {string} */ ajeno) => {
      escribir(`Veredicto de Fragua: ${tituloDe(r)}`);
      escribir(sinControles(ajeno));
    },
    publicar: publicarEnGitLab,
  },
});

/**
 * @param {Record<string, string|undefined>} env
 * @param {Dependencias} [deps]
 * @returns {Promise<number>} código de salida del paso
 */
export async function principal(env, deps = {}) {
  const escribir = deps.escribir ?? ((t) => process.stdout.write(t + "\n"));
  const ejecutar = deps.ejecutar ?? ejecutarCli;
  const nombre = (env.VEREDICTO_PLATAFORMA ?? "").trim() || "github";
  if (!Object.hasOwn(PLATAFORMAS, nombre)) {
    escribir("Veredicto de Fragua: VEREDICTO_PLATAFORMA debe ser «github» o «gitlab». No se verifica.");
    return 1;
  }
  const plataforma = PLATAFORMAS[/** @type {keyof typeof PLATAFORMAS} */ (nombre)];
  const entradas = await argumentosDesdeEntorno(env);
  /** @type {{ codigo: number, resultado: Record<string, any> }} */
  let juicio;
  let errores = "";
  if (entradas.ok === false) {
    juicio = { codigo: 1, resultado: { formato: 1, veredicto: "falla", codigoSalida: 1, motivo: entradas.motivo, ...(entradas.motivoCodigo ? { motivoCodigo: entradas.motivoCodigo } : {}), avisos: [] } };
  } else {
    const p = ejecutar(entradas.argumentos, entradas.orden);
    errores = p.errores ?? "";
    juicio = await sinNadaQueDemostrar(juzgar(p), entradas);
  }
  const { codigo, resultado } = juicio;

  plataforma.registrar(escribir, resultado, codigo, [textoAjeno(resultado), errores ? cola(errores, 4096) : ""].filter(Boolean).join("\n"));

  if (env.VEREDICTO_INFORME) {
    mkdirSync(dirname(resolve(env.VEREDICTO_INFORME)), { recursive: true });
    writeFileSync(env.VEREDICTO_INFORME, JSON.stringify(resultado, null, 2) + "\n", "utf8");
  }
  plataforma.publicar(env, resultado, codigo, escribir);
  return codigo;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.env).then(
    (c) => { process.exitCode = c; },
    (e) => { console.error(e); process.exitCode = 1; },
  );
}

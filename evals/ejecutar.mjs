#!/usr/bin/env node
// @ts-check
/**
 * ejecutar.mjs — Evals propias del marco (spec 2026-12-04-evals-propias; ADR-62). Guía: evals/LEEME.md
 *
 *   npm run evals -- --autoprueba --tope 1                 comprueba el arnés sin modelo, sin red y sin claves
 *   npm run evals -- --tope 3 --modelo medio --intentos 3  mide con el proveedor de tu entorno (GASTA dinero)
 *
 * Códigos de salida: 0 hecho (y sin regresión) · 1 la autocomprobación falla o hay regresión frente a la línea base ·
 * 2 no se ejecutó (opciones, tope o proveedor) · 3 incompleta (tope alcanzado, proveedor caído, sin consumo) ·
 * 4 sin entorno aislado.
 */

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { PREFIJOS, fijarVariable, leerVariableRestrictiva } from "../core/entorno.js";
import { cargarTareas, validarConjunto, RAIZ } from "./arnes/conjunto.js";
import { AVISO_AUTOPRUEBA, SALIDA, carpetaNeutral, ejecutarEvals, exigirTope } from "./arnes/ejecutar.js";
import { CARPETA_LINEAS_BASE, compararConBase, crearLineaBase, guardarLineaBase, leerLineaBase } from "./arnes/linea-base.js";

export const AYUDA = `Uso: node evals/ejecutar.mjs --tope <USD> [opciones]
  --tope <USD>            OBLIGATORIO. Tope de gasto de la ejecución
  --autoprueba            Comprueba el arnés con el proveedor de pruebas (no mide ningún modelo)
  --aislado               En la autocomprobación, califica también dentro del entorno aislado
  --proveedor <nombre>    Proveedor de modelos (por defecto, el de tu entorno)
  --modelo <nivel|id>     alto, medio, economico o un identificador (por defecto, medio)
  --intentos <n>          Intentos por tarea (por defecto 3)
  --max-tokens <n>        Tope de salida por llamada (por defecto 4000)
  --solo <id,id>          Solo esas tareas (no sirve de línea base)
  --informe <archivo>     Dónde escribir el informe (una medición se guarda siempre; por defecto en evals/resultados/)
  --guardar-linea-base    Guarda la medición completa como línea base (versión, proveedor y modelo)
  --reemplazar            Permite sustituir una línea base ya guardada
  --comparar <archivo>    Compara con una línea base; sale con 1 si alguna tarea empeora más que el margen
  --margen <0..1>         Caída tolerada por tarea (por defecto 0,34)
  --carpeta-bases <dir>   Dónde guardar las líneas base (por defecto evals/lineas-base/)
  --conservar             No borra las copias de trabajo de los intentos
  --lista                 Lista las tareas y sale`;

const CON_VALOR = new Set(["tope", "proveedor", "modelo", "intentos", "max-tokens", "solo", "informe", "comparar", "margen", "carpeta-bases"]);
const SIN_VALOR = new Set(["autoprueba", "aislado", "guardar-linea-base", "reemplazar", "conservar", "lista", "ayuda"]);

/** @param {string[]} argv @returns {{ error: string } | { v: Record<string, string>, f: Set<string> }} */
export function leerArgumentos(argv) {
  /** @type {Record<string, string>} */
  const v = {};
  const f = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith("--")) return { error: `Argumento inesperado: «${a}».` };
    const igual = a.indexOf("=");
    const nombre = a.slice(2, igual === -1 ? undefined : igual);
    if (SIN_VALOR.has(nombre) && igual === -1) { f.add(nombre); continue; }
    if (!CON_VALOR.has(nombre)) return { error: `Opción desconocida: ${a}.` };
    const valor = igual === -1 ? argv[++i] : a.slice(igual + 1);
    if (valor === undefined || valor === "" || valor.startsWith("--")) return { error: `La opción --${nombre} necesita un valor.` };
    v[nombre] = valor;
  }
  return { v, f };
}

/** @param {string|undefined} t @returns {number|undefined} */
const numero = (t) => (t === undefined ? undefined : /^-?\d+(\.\d+)?$/.test(t) ? Number(t) : NaN);

const porciento = (/** @type {number|null} */ x) => (x === null ? "sin datos" : `${Math.round(x * 100)} %`);

/** @param {Record<string, any>} r */
export function textoDelInforme(r) {
  const l = [];
  if (r.tipo === "autoprueba") {
    const bien = r.tareas.filter((/** @type {any} */ t) => t.referencia === "pasa" && t.defectuosa === "falla").length;
    l.push(AVISO_AUTOPRUEBA, `Calificadores que distinguen: ${bien} de ${r.tareas.length}. Calificación: ${r.calificacion}.`);
    for (const t of r.tareas) if (t.detalle) l.push(`  MAL ${t.id}: referencia ${t.referencia}, defectuosa ${t.defectuosa}\n${String(t.detalle).slice(-800)}`);
  } else {
    l.push(`Medición de ${r.proveedor} / ${r.modelo} · Fragua ${r.version} · ${r.intentosPorTarea} intentos por tarea · tope ${r.tope} USD`);
    for (const t of r.tareas) l.push(`  ${t.id}: ${t.aciertos}/${t.contados} (${porciento(t.tasa)})`);
    if (r.total) l.push(`Total: ${r.total.aciertos} de ${r.total.intentos} intentos (${porciento(r.total.tasa)}).`);
    l.push("Es el resultado de este modelo en este conjunto de tareas, no una medida general del modelo.");
  }
  l.push(`Gasto: ${r.gasto.usd.toFixed(4)} USD en ${r.gasto.llamadas} llamadas.`);
  if (!r.completa) l.push(`INCOMPLETA (${r.motivoParada})${r.detalleParada ? `: ${r.detalleParada}` : ""}`);
  return l.join("\n");
}

/** @param {ReturnType<typeof compararConBase>} c */
function textoDeComparacion(c) {
  const l = [`Comparación con la línea base de Fragua ${c.base.version}, ${c.base.proveedor} / ${c.base.modelo} (${c.base.fecha}); margen ${porciento(c.margen)}.`];
  if (!c.mismoModelo) l.push("  Aviso: la línea base es de otro proveedor o modelo.");
  for (const [titulo, filas] of /** @type {const} */ ([["Empeoran", c.empeoran], ["Mejoran", c.mejoran]])) {
    for (const f of filas) l.push(`  ${titulo}: ${f.id} ${porciento(f.antes)} → ${porciento(f.ahora)}${f.instruccionesCambiadas ? " (sus instrucciones cambiaron)" : ""}`);
  }
  if (c.noComparables.length) l.push(`  No comparables (tarea nueva o cambiada): ${c.noComparables.join(", ")}`);
  if (c.ausentes.length) l.push(`  En la línea base y no en esta ejecución: ${c.ausentes.join(", ")}`);
  l.push(c.hayRegresion ? "Hay regresión." : "Sin regresión por encima del margen.");
  return l.join("\n");
}

/**
 * @param {string[]} argv
 * @param {{ salida?: (t: string) => void, errores?: (t: string) => void }} [deps]
 * @returns {Promise<number>}
 */
export async function principal(argv, deps = {}) {
  const salida = deps.salida ?? ((t) => process.stdout.write(t + "\n"));
  const errores = deps.errores ?? ((t) => process.stderr.write(t + "\n"));
  const no = (/** @type {string} */ m) => { errores(`✗ ${m}`); return SALIDA.NO_EJECUTADA; };

  const o = leerArgumentos(argv);
  if ("error" in o) return no(`${o.error}\n${AYUDA}`);
  const { v, f } = o;
  if (f.has("ayuda")) { salida(AYUDA); return 0; }

  let tareas = cargarTareas();
  const problemas = validarConjunto(tareas);
  if (problemas.length > 0) return no(`El conjunto de tareas está mal formado:\n  ${problemas.join("\n  ")}`);
  if (f.has("lista")) {
    for (const t of tareas) salida(`${t.id}  [${t.calificador.tipo}]  ${t.instrucciones}  — ${t.titulo}`);
    salida(`${tareas.length} tareas.`);
    return 0;
  }

  let tope;
  try { tope = exigirTope(numero(v.tope)); } catch (e) { return no(/** @type {Error} */ (e).message); }
  const autoprueba = f.has("autoprueba");
  if (autoprueba && (f.has("guardar-linea-base") || v.comparar !== undefined)) return no("De una autocomprobación no se guarda ni se compara una línea base: no mide ningún modelo.");
  if (!autoprueba && f.has("aislado")) return no("--aislado solo tiene sentido con --autoprueba: en una medición el código siempre se ejecuta aislado.");

  if (v.solo !== undefined) {
    if (f.has("guardar-linea-base")) return no("Una ejecución parcial (--solo) no sirve de línea base.");
    const pedidas = v.solo.split(",").map((x) => x.trim()).filter(Boolean);
    const desconocidas = pedidas.filter((id) => !tareas.some((t) => t.id === id));
    if (pedidas.length === 0 || desconocidas.length > 0) return no(`Tareas desconocidas: ${desconocidas.join(", ") || "(ninguna indicada)"}. Mira --lista.`);
    tareas = tareas.filter((t) => pedidas.includes(t.id));
  }
  const margen = numero(v.margen);
  if (margen !== undefined && !(margen >= 0 && margen <= 1)) return no("--margen debe ser un número entre 0 y 1.");
  // La línea base se lee ANTES de gastar
  let base = null;
  if (v.comparar !== undefined) {
    try { base = leerLineaBase(resolve(v.comparar)); } catch (e) { return no(/** @type {Error} */ (e).message); }
  }
  const carpetaBases = v["carpeta-bases"] !== undefined ? resolve(v["carpeta-bases"]) : CARPETA_LINEAS_BASE;

  /** @type {any} */
  let proveedor;
  let neutral = null;
  if (!autoprueba) {
    // Lo que se pide en la línea de órdenes manda sobre las dos formas de la variable
    if (v.proveedor !== undefined) fijarVariable("LLM_PROVIDER", v.proveedor);
    try {
      const { crearProvider } = await import("../core/llm-providers/index.js");
      neutral = carpetaNeutral();
      proveedor = crearProvider({ cwd: neutral });
    } catch (e) {
      return no(/** @type {Error} */ (e).message);
    } finally {
      if (neutral) rmSync(neutral, { recursive: true, force: true });
    }
  }

  let r;
  // J-03: las claves de sello de las sesiones de evaluación no van al estado real. Con suscripción sí: ahí vive su permiso.
  const aislado = proveedor?.esSuscripcion ? null : mkdtempSync(join(tmpdir(), "fragua-eval-estado-"));
  const previa = leerVariableRestrictiva("HOME", process.env, undefined);
  if (aislado) fijarVariable("HOME", aislado);
  try {
    if (!autoprueba && proveedor.nombre !== "stub") {
      const { tienePrecio } = await import("../core/precio-llamada.js");
      const modelo = proveedor.resolveModelId(v.modelo ?? "medio");
      if (!tienePrecio(proveedor.nombre, modelo)) salida(`Aviso: «${modelo}» no tiene precio conocido; se cuenta al más caro conocido.`);
      salida(`Se va a gastar dinero real con ${proveedor.nombre} / ${modelo}: como mucho ${tope} USD.`);
    }
    r = await ejecutarEvals({
      tareas, tope, autoprueba, aislado: f.has("aislado"), proveedor,
      modelo: v.modelo, intentos: numero(v.intentos), maxTokens: numero(v["max-tokens"]), conservar: f.has("conservar"),
      alAvanzar: (t) => salida(`  ${t}`),
    });
  } catch (e) {
    if (/** @type {any} */ (e)?.code === "opciones") return no(/** @type {Error} */ (e).message);
    throw e;
  } finally {
    if (aislado) {
      for (const p of PREFIJOS) delete process.env[`${p}HOME`];
      if (previa !== undefined) fijarVariable("HOME", previa);
      rmSync(aislado, { recursive: true, force: true });
    }
  }

  salida(textoDelInforme(r));
  let codigo = r.codigoSalida;
  if (base) {
    const c = compararConBase(r, base, margen === undefined ? {} : { margen });
    r.comparacion = c;
    salida(textoDeComparacion(c));
    if (c.hayRegresion && codigo === SALIDA.OK) codigo = SALIDA.FALLO;
  }
  const destino = v.informe !== undefined ? resolve(v.informe)
    : r.tipo === "medicion" ? join(RAIZ, "evals", "resultados", `${r.fecha.replace(/[:.]/g, "-")}.json`) : null;
  if (destino) {
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, JSON.stringify(r, null, 2) + "\n", "utf8");
    salida(`Informe: ${destino}`);
  }
  if (f.has("guardar-linea-base")) {
    try {
      salida(`Línea base guardada: ${guardarLineaBase(crearLineaBase(r), carpetaBases, { reemplazar: f.has("reemplazar") })}`);
    } catch (e) {
      errores(`✗ ${/** @type {Error} */ (e).message}`);
      if (codigo === SALIDA.OK) codigo = SALIDA.FALLO;
    }
  }
  return codigo;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.argv.slice(2)).then(
    (c) => { process.exitCode = c; },
    (e) => { console.error(e); process.exitCode = 1; },
  );
}

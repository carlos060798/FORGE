#!/usr/bin/env node
// @ts-check
/**
 * medir.mjs — Mide el conjunto de evals k veces y resume pass@1, pass^k, tokens por intento resuelto, coste y acierto
 * de caché (spec 2026-12-06-agnosticismo-y-contexto-medible, CA-006-01). Reutiliza el arnés de evals/arnes: misma
 * petición, mismo calificador, mismo libro de gasto y mismo tope.
 *
 *   node evals/medir.mjs --proveedor stub --k 2 --tope 1     prueba del arnés: sin red, sin claves, sin modelo
 *   node evals/medir.mjs --k 3 --tope 5                      con el proveedor de tu entorno (GASTA dinero; Docker)
 *
 *   node evals/medir.mjs --ciclo --proveedor stub --k 1 --tope 1   el CICLO VERIFICADO completo con el proveedor de pruebas: sin red, sin claves, sin Docker
 *   node evals/medir.mjs --ciclo --k 3 --tope 5              el ciclo con el proveedor de tu entorno (GASTA dinero; Docker). Aún sin ejecutar aquí
 *
 * Sin `--ciclo` se mide una llamada por intento (evals/arnes/ejecutar.js): no hay conversación, así que historial y compactaciones
 * no existen. Con `--ciclo` cada intento lanza el ciclo verificado (evals/arnes/ciclo.js; su cabecera dice qué mide y qué no) y
 * esas dos cifras salen de los eventos del ciclo. El JSON queda en evals/resultados/<fecha>-<proveedor>.json. Tabla: node evals/informe.mjs <archivo>.
 * Códigos de salida: los de evals/ejecutar.mjs (0 hecho, 2 no se ejecutó, 3 incompleta, 4 sin entorno aislado).
 */

import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { fijarVariable } from "../core/entorno.js";
import { StubProvider } from "../core/llm-providers/stub-provider.js";
import { cargarTareas, validarConjunto, RAIZ } from "./arnes/conjunto.js";
import { SALIDA, carpetaNeutral, construirPeticion, ejecutarEvals, exigirTope } from "./arnes/ejecutar.js";
import { calcularMetricas, leerEventos } from "./arnes/metricas.js";
import { ARNES_CICLO, ejecutarCiclo, proveedorDeReferenciaCiclo } from "./arnes/ciclo.js";

export const ARNES = "evals/arnes (una llamada por intento)";
export const K_POR_DEFECTO = 3;

export const AYUDA = `Uso: node evals/medir.mjs --tope <USD> [opciones]
  --tope <USD>          OBLIGATORIO. Tope de gasto TOTAL de la medición (todas las tareas y repeticiones)
  --k <n>               Intentos por tarea (por defecto ${K_POR_DEFECTO}); da pass@1 y pass^k
  --proveedor <nombre>  Proveedor (por defecto, el de tu entorno). "stub" = prueba del arnés, no mide ningún modelo
  --modelo <nivel|id>   alto, medio, economico o un identificador (por defecto, medio)
  --max-tokens <n>      Tope de salida por llamada
  --solo <id,id>        Solo esas tareas
  --ciclo               Ejecuta el ciclo verificado de verdad (no una llamada por intento) y mide historial y compactaciones
                        de sus eventos. Solo tareas de rol coder. Con un proveedor real necesita el entorno aislado
  --eventos <archivo>   Registro JSONL del ciclo del que leer compactaciones y bytes de historial (sin --ciclo)
  --salida <carpeta>    Dónde escribir el JSON (por defecto evals/resultados/)`;

/** @param {string} t */
const escaparRegex = (t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const estimar = (/** @type {string} */ t) => Math.ceil(t.length / 3);

/**
 * Proveedor de pruebas que responde a cada tarea con su solución de referencia y declara un consumo estimado.
 * @param {import('./arnes/conjunto.js').Tarea[]} tareas
 */
export function proveedorDeReferencia(tareas) {
  return new StubProvider({
    completar: tareas.map((t) => {
      const salida = JSON.stringify({ archivos: t.referencia });
      const { systemPrompt, userPrompt } = construirPeticion(t);
      return { si: `Tarea de evaluación: ${escaparRegex(t.id)}\\n`, salida, inputTokens: estimar(systemPrompt + userPrompt), outputTokens: estimar(salida) };
    }),
  });
}

/**
 * Envuelve un proveedor para anotar el consumo de cada llamada (con la caché) y a qué tarea pertenece.
 * @param {any} proveedor
 * @param {any[]} llamadas
 */
function anotador(proveedor, llamadas) {
  return {
    get nombre() { return proveedor.nombre; },
    resolveModelId: (/** @type {string} */ a) => proveedor.resolveModelId(a),
    async complete(/** @type {any} */ p) {
      const r = await proveedor.complete(p);
      const tarea = /^Tarea de evaluación: (\S+)\n/.exec(String(p.userPrompt ?? ""))?.[1] ?? "?";
      llamadas.push({ tarea, inputTokens: r?.inputTokens, outputTokens: r?.outputTokens, cacheReadTokens: r?.cacheReadTokens, cacheCreationTokens: r?.cacheCreationTokens });
      return r;
    },
  };
}

/**
 * @param {{ tareas: import('./arnes/conjunto.js').Tarea[], k?: number, tope: number, proveedor: any, modelo?: string,
 *   maxTokens?: number, aislamiento?: import('./arnes/calificar.js').Aislamiento, eventos?: string, alAvanzar?: (t: string) => void,
 *   ciclo?: boolean, motor?: Record<string, any>, comprobarEntorno?: Function, crearRunner?: Function }} o
 *   `ciclo`: ejecuta el ciclo verificado por intento (evals/arnes/ciclo.js); `motor`, `comprobarEntorno` y `crearRunner` solo valen con él.
 */
export async function medir(o) {
  const tope = exigirTope(o.tope);
  const k = o.k ?? K_POR_DEFECTO;
  if (o.ciclo === true) {
    const informe = await ejecutarCiclo({
      tareas: o.tareas, intentos: k, tope, proveedor: o.proveedor, modelo: o.modelo, motor: o.motor, aislamiento: o.aislamiento,
      pruebaDelArnes: o.proveedor?.nombre === "stub", comprobarEntorno: /** @type {any} */ (o.comprobarEntorno), crearRunner: /** @type {any} */ (o.crearRunner), alAvanzar: o.alAvanzar,
    });
    informe.arnes = ARNES_CICLO;
    informe.metricas = calcularMetricas(informe, informe.consumos ?? [], k, { compactaciones: informe.eventos.compactaciones, bytesMaxHistorial: informe.eventos.bytesMaxHistorial }, { ciclo: true, omitidas: informe.omitidas });
    return informe;
  }
  /** @type {any[]} */
  const llamadas = [];
  const pruebaDelArnes = o.proveedor?.nombre === "stub";
  const informe = await ejecutarEvals({
    tareas: o.tareas, tope, intentos: k, proveedor: anotador(o.proveedor, llamadas), modelo: o.modelo, maxTokens: o.maxTokens,
    aislamiento: o.aislamiento, pruebaDelArnes, alAvanzar: o.alAvanzar,
  });
  informe.arnes = ARNES;
  informe.metricas = calcularMetricas(informe, llamadas, k, o.eventos ? leerEventos(o.eventos) : null);
  return informe;
}

const CON_VALOR = new Set(["tope", "k", "proveedor", "modelo", "max-tokens", "solo", "eventos", "salida"]);
const SIN_VALOR = new Set(["ayuda", "ciclo"]);

/** @param {string[]} argv @returns {{ error: string } | { v: Record<string, string>, f: Set<string> }} */
function leerOpciones(argv) {
  /** @type {Record<string, string>} */
  const v = {};
  const f = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--") && SIN_VALOR.has(a.slice(2))) { f.add(a.slice(2)); continue; }
    if (!a.startsWith("--")) return { error: `Argumento inesperado: «${a}».` };
    const igual = a.indexOf("=");
    const nombre = a.slice(2, igual === -1 ? undefined : igual);
    if (!CON_VALOR.has(nombre)) return { error: `Opción desconocida: ${a}.` };
    const valor = igual === -1 ? argv[++i] : a.slice(igual + 1);
    if (valor === undefined || valor === "" || valor.startsWith("--")) return { error: `La opción --${nombre} necesita un valor.` };
    v[nombre] = valor;
  }
  return { v, f };
}

const porciento = (/** @type {number|null} */ x) => (x === null || x === undefined ? "sin datos" : `${Math.round(x * 100)} %`);

/**
 * @param {string[]} argv
 * @param {{ salida?: (t: string) => void, errores?: (t: string) => void }} [deps]
 * @returns {Promise<number>}
 */
export async function principal(argv, deps = {}) {
  const salida = deps.salida ?? ((t) => process.stdout.write(t + "\n"));
  const errores = deps.errores ?? ((t) => process.stderr.write(t + "\n"));
  const no = (/** @type {string} */ m) => { errores(`✗ ${m}`); return SALIDA.NO_EJECUTADA; };

  const o = leerOpciones(argv);
  if ("error" in o) return no(`${o.error}
${AYUDA}`);
  const { v, f } = o;
  if (f.has("ayuda")) { salida(AYUDA); return 0; }

  let tope;
  try { tope = exigirTope(v.tope === undefined ? undefined : /^\d+(\.\d+)?$/.test(v.tope) ? Number(v.tope) : NaN); } catch (e) { return no(/** @type {Error} */ (e).message); }
  const k = v.k === undefined ? K_POR_DEFECTO : /^\d+$/.test(v.k) ? Number(v.k) : NaN;
  if (!(k >= 1)) return no("--k debe ser un entero mayor que 0.");

  let tareas = cargarTareas();
  const problemas = validarConjunto(tareas);
  if (problemas.length > 0) return no(`El conjunto de tareas está mal formado:\n  ${problemas.join("\n  ")}`);
  if (v.solo !== undefined) {
    const pedidas = v.solo.split(",").map((x) => x.trim()).filter(Boolean);
    const desconocidas = pedidas.filter((id) => !tareas.some((t) => t.id === id));
    if (pedidas.length === 0 || desconocidas.length > 0) return no(`Tareas desconocidas: ${desconocidas.join(", ") || "(ninguna indicada)"}.`);
    tareas = tareas.filter((t) => pedidas.includes(t.id));
  }

  const ciclo = f.has("ciclo");
  if (ciclo && v.eventos !== undefined) return no("--eventos no se combina con --ciclo: el ciclo ya da sus propios eventos.");
  const referencia = (/** @type {any[]} */ ts) => (ciclo ? proveedorDeReferenciaCiclo(ts) : proveedorDeReferencia(ts));
  /** @type {any} */
  let proveedor;
  if (v.proveedor === "stub") proveedor = referencia(tareas);
  else {
    if (v.proveedor !== undefined) fijarVariable("LLM_PROVIDER", v.proveedor);
    const neutral = carpetaNeutral();
    try {
      const { crearProvider } = await import("../core/llm-providers/index.js");
      proveedor = crearProvider({ cwd: neutral });
    } catch (e) {
      return no(/** @type {Error} */ (e).message);
    } finally {
      rmSync(neutral, { recursive: true, force: true });
    }
    if (proveedor.nombre === "stub") proveedor = referencia(tareas);
    else salida(`Se va a gastar dinero real con ${proveedor.nombre} / ${proveedor.resolveModelId(v.modelo ?? "medio")}: como mucho ${tope} USD en total.`);
  }

  let r;
  try {
    r = await medir({
      tareas, k, tope, proveedor, modelo: v.modelo, maxTokens: v["max-tokens"] === undefined ? undefined : Number(v["max-tokens"]), ciclo,
      eventos: v.eventos !== undefined ? resolve(v.eventos) : undefined, alAvanzar: (t) => salida(`  ${t}`),
    });
  } catch (e) {
    if (/** @type {any} */ (e)?.code === "opciones" || /** @type {any} */ (e)?.name === "ErrorDeOpciones") return no(/** @type {Error} */ (e).message);
    throw e;
  }

  const m = r.metricas;
  if (r.aviso) salida(r.aviso);
  salida(`${r.proveedor} / ${r.modelo} · ${r.arnes ?? ARNES} · k=${k} · ${r.tareas.length} tareas`);
  if (ciclo) salida(`Historial máximo: ${m.bytesMaxHistorial === null ? "sin datos" : `${m.bytesMaxHistorial} bytes`} · compactaciones: ${m.compactaciones === null ? "sin datos" : m.compactaciones}`);
  salida(`pass@1 ${porciento(m.pass1)} · pass^${k} ${porciento(m.passK)} · tareas resueltas ${m.tareasResueltas}/${m.tareasContadas} · acierto de caché ${porciento(m.aciertoCache)}`);
  salida(`Tokens por intento resuelto: ${m.tokensPorIntentoResuelto === null ? "sin datos" : Math.round(m.tokensPorIntentoResuelto)}`);
  salida(`Gasto total: ${Number(r.gasto.usd).toFixed(4)} USD en ${r.gasto.llamadas} llamadas (compáralo con el panel de tu proveedor).`);
  for (const n of m.notas) salida(`Nota: ${n}`);
  if (!r.completa) salida(`INCOMPLETA (${r.motivoParada})${r.detalleParada ? `: ${r.detalleParada}` : ""}`);

  const carpeta = v.salida !== undefined ? resolve(v.salida) : join(RAIZ, "evals", "resultados");
  mkdirSync(carpeta, { recursive: true });
  const destino = join(carpeta, `${r.fecha.replace(/[:.]/g, "-")}-${String(r.proveedor).replace(/[^\w-]/g, "_")}.json`);
  writeFileSync(destino, JSON.stringify(r, null, 2) + "\n", "utf8");
  salida(`Resultado: ${destino}`);
  return r.codigoSalida;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.argv.slice(2)).then(
    (c) => { process.exitCode = c; },
    (e) => { console.error(e); process.exitCode = 1; },
  );
}

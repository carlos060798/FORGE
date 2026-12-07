// @ts-check
/**
 * ejecutar.js — Recorre el conjunto de tareas, con tope de gasto obligatorio y varios intentos por tarea
 * (spec 2026-12-04-evals-propias; ADR-62)
 *
 * Dos clases de ejecución que no se mezclan:
 *   autoprueba  el proveedor de pruebas devuelve la solución de referencia y la defectuosa de cada tarea. Comprueba el
 *               ARNÉS (que cada calificador distingue), no la calidad de ningún modelo. No produce líneas base.
 *   medicion    un proveedor real, N intentos por tarea.
 *
 * El gasto se anota en el mismo libro que el resto del motor (core/libro-costos.js) y, además, ninguna llamada se
 * inicia si su coste máximo estimado no cabe en lo que queda del tope.
 */

import { readFileSync, rmSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { LibroDeSesion, ErrorConsumo } from "../../core/libro-costos.js";
import { precioCompletoDe } from "../../core/precio-llamada.js";
import { redactar } from "../../core/ciclo/redactar.js";
import { StubProvider } from "../../core/llm-providers/stub-provider.js";
import { RAIZ } from "./conjunto.js";
import { aislamientoReal, aplicarSalida, archivosDePartida, calificar, prepararCopia } from "./calificar.js";

export const FORMATO = 1;
export const INTENTOS_POR_DEFECTO = 3;
export const MAXIMO_INTENTOS = 50;
export const MAX_TOKENS_POR_DEFECTO = 4000;
export const TOPE_MAXIMO_USD = 100;
export const TIEMPO_LLAMADA_MS = 180_000;
/** Errores seguidos del proveedor tras los que se abandona: no se insiste contra un servicio caído. */
export const MAXIMO_ERRORES_SEGUIDOS = 3;
/** Códigos de salida de una ejecución. */
export const SALIDA = Object.freeze({ OK: 0, FALLO: 1, NO_EJECUTADA: 2, INCOMPLETA: 3, SIN_AISLAMIENTO: 4 });

export const AVISO_PRUEBA_DEL_ARNES = "PRUEBA DEL ARNÉS DE MEDICIÓN con el proveedor de pruebas: recorre la medición con las soluciones de referencia; no mide ningún modelo.";
export const AVISO_AUTOPRUEBA = "AUTOCOMPROBACIÓN DEL ARNÉS con el proveedor de pruebas: comprueba que cada calificador distingue la solución correcta de la defectuosa; no mide la calidad de ningún modelo.";

const PROTOCOLO = [
  "Responde con un único bloque JSON, sin más texto:",
  '{"archivos": [{"ruta": "carpeta/archivo", "contenido": "contenido completo del archivo"}]}',
  "Incluye cada archivo que crees o cambies, entero. Las rutas son relativas a la raíz del proyecto.",
  "No puedes ejecutar órdenes ni leer más archivos que los que se te dan.",
].join("\n");

const REGLA_DE_ROL = Object.freeze({
  coder: "Eres quien implementa: las pruebas que ya existan no se pueden cambiar. No toques dependencias ni configuración.",
  qa: "Eres quien escribe pruebas: solo puedes escribir archivos de prueba.",
});

export class ErrorDeOpciones extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) { super(mensaje); this.name = "ErrorDeOpciones"; this.code = "opciones"; }
}

/** @param {unknown} tope @returns {number} */
export function exigirTope(tope) {
  if (typeof tope !== "number" || !Number.isFinite(tope) || tope <= 0 || tope > TOPE_MAXIMO_USD) {
    throw new ErrorDeOpciones(`Falta un tope de gasto válido: --tope <USD>, un número mayor que 0 y como mucho ${TOPE_MAXIMO_USD}. Sin tope no se ejecuta nada.`);
  }
  return tope;
}

/** @param {unknown} v @param {string} nombre @param {number} defecto @param {number} maximo */
function entero(v, nombre, defecto, maximo) {
  if (v === undefined) return defecto;
  if (typeof v !== "number" || !Number.isInteger(v) || v < 1 || v > maximo) throw new ErrorDeOpciones(`${nombre} debe ser un entero entre 1 y ${maximo}.`);
  return v;
}

export function versionDelMarco() {
  return String(JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8")).version);
}

/** @param {import('./conjunto.js').Tarea} t */
export function construirPeticion(t) {
  const instrucciones = readFileSync(join(RAIZ, t.instrucciones), "utf8").replace(/\r\n/g, "\n");
  const systemPrompt = `${instrucciones}\n\n---\n\n${REGLA_DE_ROL[t.rol]}\n\n${PROTOCOLO}`;
  const archivos = archivosDePartida(t).map((a) => `### ${a.ruta}\n\n\`\`\`\n${a.contenido}\n\`\`\``).join("\n\n");
  const userPrompt = `Tarea de evaluación: ${t.id}\n\n${t.enunciado}\n\n## Archivos del proyecto\n\n${archivos || "(ninguno)"}`;
  return { systemPrompt, userPrompt, instrucciones };
}

/** Tokens de un texto, por lo alto (un token rara vez son menos de 3 caracteres en estos textos). @param {string} texto */
const tokensEstimados = (texto) => Math.ceil(texto.length / 3);

/** @param {unknown} e */
const mensajeDe = (e) => redactar(e instanceof Error ? e.message : String(e)).slice(0, 500);

/** @param {string} nombre @param {import('./conjunto.js').Tarea} t @param {'referencia'|'defectuosa'} cual */
function proveedorDePruebas(nombre, t, cual) {
  return new StubProvider({ completar: [{ si: `Tarea de evaluación: ${nombre}\\n`, salida: JSON.stringify({ archivos: t[cual] }) }] });
}

/**
 * @typedef {{
 *   tareas: import('./conjunto.js').Tarea[], tope: number, intentos?: number, maxTokens?: number, modelo?: string,
 *   proveedor?: any, autoprueba?: boolean, aislado?: boolean, aislamiento?: import('./calificar.js').Aislamiento,
 *   conservar?: boolean, pruebaDelArnes?: boolean, timeoutMs?: number, alAvanzar?: (texto: string) => void
 * }} OpcionesEvals
 */

/**
 * Autocomprobación: cada tarea con su solución correcta y con la defectuosa, a través del proveedor de pruebas.
 * @param {OpcionesEvals} o
 */
async function autoprueba(o) {
  const aislamiento = o.aislamiento ?? aislamientoReal();
  const enAnfitrion = o.aislado !== true;
  const informe = base({ tipo: "autoprueba", proveedor: "stub", modelo: "stub", intentos: 1, tope: o.tope });
  informe.aviso = AVISO_AUTOPRUEBA;
  informe.calificacion = enAnfitrion ? "en este equipo (solo soluciones del repositorio)" : "en el entorno aislado";
  const libro = new LibroDeSesion({ tope_usd: o.tope });
  for (const t of o.tareas) {
    /** @type {Record<string, any>} */
    const fila = { id: t.id, huella: t.huella };
    for (const cual of /** @type {const} */ (["referencia", "defectuosa"])) {
      const proveedor = proveedorDePruebas(t.id, t, cual);
      const { systemPrompt, userPrompt } = construirPeticion(t);
      const r = await proveedor.complete({ model: "stub", systemPrompt, userPrompt });
      libro.registrar({ proveedor: proveedor.nombre, modelo: "stub", inputTokens: r.inputTokens, outputTokens: r.outputTokens });
      const copia = prepararCopia(t);
      try {
        const aplicacion = aplicarSalida(copia.proyecto, r.output, t);
        // Las dos soluciones deben llegar al calificador: una que no se puede aplicar no demuestra que él distinga nada
        const juicio = aplicacion.ok
          ? await calificar(t, copia, aplicacion, { aislamiento, enAnfitrion })
          : { estado: /** @type {const} */ ("no_aplicable"), codigo: null, detalle: `${aplicacion.motivo} ${JSON.stringify(aplicacion.rechazados)}` };
        fila[cual] = juicio.estado;
        if (juicio.estado !== (cual === "referencia" ? "pasa" : "falla")) fila.detalle = `${cual}: ${juicio.detalle}`;
        if ("infraestructura" in juicio && juicio.infraestructura) return cerrar(informe, libro, "aislamiento", juicio.detalle, fila);
      } finally {
        rmSync(copia.base, { recursive: true, force: true, maxRetries: 3 });
      }
    }
    informe.tareas.push(fila);
    o.alAvanzar?.(`${fila.referencia === "pasa" && fila.defectuosa === "falla" ? "ok " : "MAL"} ${t.id}`);
  }
  const bien = informe.tareas.every((/** @type {any} */ f) => f.referencia === "pasa" && f.defectuosa === "falla");
  informe.gasto = gastoDe(libro);
  informe.completa = true;
  informe.codigoSalida = bien ? SALIDA.OK : SALIDA.FALLO;
  return informe;
}

/** @param {{ tipo: string, proveedor: string, modelo: string, intentos: number, tope: number }} d */
export function base(d) {
  return /** @type {Record<string, any>} */ ({
    formato: FORMATO, tipo: d.tipo, version: versionDelMarco(), fecha: new Date().toISOString(),
    proveedor: d.proveedor, modelo: d.modelo, intentosPorTarea: d.intentos, tope: d.tope,
    completa: false, motivoParada: null, detalleParada: null, codigoSalida: SALIDA.INCOMPLETA,
    gasto: { usd: 0, llamadas: 0, tokensEntrada: 0, tokensSalida: 0 }, tareas: [],
  });
}

/** @param {LibroDeSesion} libro */
function gastoDe(libro) {
  const p = libro.presupuesto;
  return { usd: Number(p.gastado_usd.toFixed(6)), llamadas: p.llamadas, tokensEntrada: p.tokens_in, tokensSalida: p.tokens_out };
}

/**
 * Parada anticipada: la ejecución queda incompleta y dice por qué.
 * @param {Record<string, any>} informe @param {LibroDeSesion} libro @param {string} motivo @param {string} [detalle] @param {any} [fila]
 */
function cerrar(informe, libro, motivo, detalle, fila) {
  informe.gasto = gastoDe(libro);
  return cerrarInforme(informe, motivo, detalle, fila);
}

/**
 * Lo común de toda parada anticipada (también la del modo --ciclo, evals/arnes/ciclo.js): el gasto ya está en el informe.
 * @param {Record<string, any>} informe @param {string} motivo @param {string} [detalle] @param {any} [fila]
 */
export function cerrarInforme(informe, motivo, detalle, fila) {
  if (fila) informe.tareas.push(fila);
  informe.completa = false;
  informe.motivoParada = motivo;
  informe.detalleParada = detalle ? redactar(detalle).slice(0, 1000) : null;
  informe.codigoSalida = motivo === "aislamiento" ? SALIDA.SIN_AISLAMIENTO : SALIDA.INCOMPLETA;
  if (informe.tipo !== "autoprueba") totalizar(informe);
  return informe;
}

/** @param {Record<string, any>} informe */
export function totalizar(informe) {
  let aciertos = 0;
  let intentos = 0;
  for (const t of informe.tareas) {
    const contados = t.intentos.filter((/** @type {any} */ i) => i.estado === "pasa" || i.estado === "falla");
    t.aciertos = contados.filter((/** @type {any} */ i) => i.estado === "pasa").length;
    t.contados = contados.length;
    t.tasa = contados.length > 0 ? t.aciertos / contados.length : null;
    aciertos += t.aciertos;
    intentos += contados.length;
  }
  informe.total = { aciertos, intentos, tasa: intentos > 0 ? aciertos / intentos : null };
}

/**
 * Ejecuta el conjunto. Lanza `ErrorDeOpciones` (y no ejecuta nada) si falta el tope o las opciones no valen.
 * @param {OpcionesEvals} o
 * @returns {Promise<Record<string, any>>}
 */
export async function ejecutarEvals(o) {
  const tope = exigirTope(o.tope);
  if (!Array.isArray(o.tareas) || o.tareas.length === 0) throw new ErrorDeOpciones("No hay tareas que ejecutar.");
  if (o.autoprueba === true) {
    if (o.proveedor !== undefined) throw new ErrorDeOpciones("La autocomprobación usa siempre el proveedor de pruebas: no admite otro.");
    return autoprueba({ ...o, tope });
  }
  const proveedor = o.proveedor;
  if (!proveedor) throw new ErrorDeOpciones("Falta el proveedor de modelos.");
  // `pruebaDelArnes` (evals/medir.mjs con el proveedor de pruebas): recorre la medición entera con las soluciones de
  // referencia del repositorio y las califica en este equipo. No mide ningún modelo ni sirve de línea base.
  const pruebaDelArnes = o.pruebaDelArnes === true;
  if (proveedor.nombre === "stub" && !pruebaDelArnes) throw new ErrorDeOpciones("Con el proveedor de pruebas no se mide nada: usa --autoprueba para comprobar el arnés, o elige un proveedor real.");
  if (pruebaDelArnes && proveedor.nombre !== "stub") throw new ErrorDeOpciones("La prueba del arnés solo admite el proveedor de pruebas: el código de un modelo nunca se califica fuera del entorno aislado.");
  const intentos = entero(o.intentos, "--intentos", INTENTOS_POR_DEFECTO, MAXIMO_INTENTOS);
  const maxTokens = entero(o.maxTokens, "--max-tokens", MAX_TOKENS_POR_DEFECTO, 64_000);
  const alias = o.modelo ?? "medio";
  const modelo = String(proveedor.resolveModelId(alias));
  const aislamiento = o.aislamiento ?? aislamientoReal();
  const informe = base({ tipo: pruebaDelArnes ? "prueba_del_arnes" : "medicion", proveedor: String(proveedor.nombre), modelo, intentos, tope });
  if (pruebaDelArnes) informe.aviso = AVISO_PRUEBA_DEL_ARNES;
  informe.maxTokens = maxTokens;
  const libro = new LibroDeSesion({ tope_usd: tope });

  // Antes de gastar: si hay tareas que ejecutan código y no hay dónde ejecutarlo, no se empieza
  const conEjecucion = o.tareas.find((t) => t.calificador.tipo === "ejecucion");
  if (conEjecucion && !pruebaDelArnes) {
    const copia = prepararCopia(conEjecucion);
    try {
      const d = await aislamiento.disponible(copia.proyecto);
      if (!d.ok) return cerrar(informe, libro, "aislamiento", d.error ?? "el entorno aislado no está disponible");
    } finally {
      rmSync(copia.base, { recursive: true, force: true, maxRetries: 3 });
    }
  }

  let erroresSeguidos = 0;
  for (const t of o.tareas) {
    const { systemPrompt, userPrompt, instrucciones } = construirPeticion(t);
    /** @type {Record<string, any>} */
    const fila = { id: t.id, huella: t.huella, instrucciones: t.instrucciones, huellaInstrucciones: await huellaTexto(instrucciones), intentos: [] };
    for (let n = 1; n <= intentos; n++) {
      const precio = precioCompletoDe(proveedor.nombre, modelo);
      const entradaEstimada = tokensEstimados(systemPrompt + userPrompt);
      const peor = entradaEstimada * Math.max(precio.input, precio.cacheWrite) + maxTokens * precio.output;
      const queda = tope - libro.presupuesto.gastado_usd;
      if (!libro.puedeLlamar() || peor > queda) {
        return cerrar(informe, libro, "tope", `la siguiente llamada podía costar hasta ${peor.toFixed(4)} USD y quedan ${Math.max(0, queda).toFixed(4)} USD del tope`, fila);
      }
      const senal = AbortSignal.timeout(o.timeoutMs ?? TIEMPO_LLAMADA_MS);
      let respuesta;
      try {
        respuesta = await proveedor.complete({ model: alias, systemPrompt, userPrompt, maxTokens, signal: senal });
      } catch (e) {
        // Una llamada cortada por tiempo pudo cobrarse: se anota su entrada
        if (senal.aborted) libro.registrarAbortada({ abortada: true, tokensEstimados: entradaEstimada, proveedor: proveedor.nombre, modelo });
        fila.intentos.push({ n, estado: "error_proveedor", motivo: mensajeDe(e) });
        if (/** @type {any} */ (e)?.code === "clave_ausente") return cerrar(informe, libro, "proveedor", mensajeDe(e), fila);
        if (++erroresSeguidos >= MAXIMO_ERRORES_SEGUIDOS) return cerrar(informe, libro, "proveedor", mensajeDe(e), fila);
        continue;
      }
      erroresSeguidos = 0;
      try {
        libro.registrar({ proveedor: proveedor.nombre, modelo, inputTokens: respuesta?.inputTokens, outputTokens: respuesta?.outputTokens, cacheCreationTokens: respuesta?.cacheCreationTokens, cacheReadTokens: respuesta?.cacheReadTokens });
      } catch (e) {
        if (!(e instanceof ErrorConsumo)) throw e;
        return cerrar(informe, libro, "sin_consumo", e.message, fila);
      }
      const copia = prepararCopia(t);
      /** @type {Record<string, any>} */
      const intento = { n };
      try {
        const aplicacion = aplicarSalida(copia.proyecto, respuesta.output, t);
        if (!aplicacion.ok) {
          Object.assign(intento, { estado: "falla", motivo: aplicacion.motivo, rechazados: aplicacion.rechazados.map((x) => ({ ruta: redactar(x.ruta), motivo: x.motivo })) });
        } else {
          const juicio = await calificar(t, copia, aplicacion, { aislamiento, enAnfitrion: pruebaDelArnes });
          Object.assign(intento, { estado: juicio.estado, codigo: juicio.codigo });
          if (juicio.estado !== "pasa") intento.detalle = redactar(juicio.detalle).slice(-1500);
          if (juicio.infraestructura) {
            fila.intentos.push(intento);
            return cerrar(informe, libro, "aislamiento", juicio.detalle, fila);
          }
        }
      } finally {
        if (o.conservar) intento.carpeta = copia.proyecto;
        else rmSync(copia.base, { recursive: true, force: true, maxRetries: 3 });
      }
      fila.intentos.push(intento);
    }
    informe.tareas.push(fila);
    const contados = fila.intentos.filter((/** @type {any} */ i) => i.estado === "pasa" || i.estado === "falla");
    o.alAvanzar?.(`${t.id}: ${contados.filter((/** @type {any} */ i) => i.estado === "pasa").length}/${contados.length} · gastado ${libro.presupuesto.gastado_usd.toFixed(4)} USD`);
  }

  totalizar(informe);
  informe.gasto = gastoDe(libro);
  const sinCalificar = informe.tareas.some((/** @type {any} */ t) => t.contados < intentos);
  informe.completa = !sinCalificar;
  if (sinCalificar) {
    informe.motivoParada = "intentos_sin_calificar";
    informe.codigoSalida = SALIDA.INCOMPLETA;
  } else informe.codigoSalida = SALIDA.OK;
  return informe;
}

/** @param {string} texto */
async function huellaTexto(texto) {
  const { createHash } = await import("node:crypto");
  return createHash("sha256").update(texto).digest("hex").slice(0, 16);
}

/** Carpeta vacía desde la que se crea el proveedor, para que ninguna configuración de proyecto lo decida. */
export function carpetaNeutral() {
  return mkdtempSync(join(tmpdir(), "fragua-eval-config-"));
}

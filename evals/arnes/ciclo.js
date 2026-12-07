// @ts-check
/**
 * ciclo.js — Mide ejecutando el CICLO VERIFICADO de verdad, no una llamada por intento
 * (spec 2026-12-06-agnosticismo-y-contexto-medible, CA-006-03; plan de cambios C2-02)
 *
 * Por cada intento de cada tarea se monta un proyecto desechable con los archivos de partida y se lanza `CicloVerificado`
 * (core/ciclo/index.js): planificador, pruebas, implementador por turnos (con compactación y memoria), ejecución de las
 * pruebas y reintentos, con el mismo libro de gasto que `fragua run`. Del registro de eventos de ese ciclo
 * (`ciclo:historial`, `ciclo:compactacion`, `ciclo:compactacion_omitida`) salen el historial máximo y las compactaciones
 * por intento. El veredicto del intento lo da el MISMO calificador del arnés de una llamada (evals/arnes/calificar.js) sobre
 * lo que el ciclo dejó en el proyecto: el ciclo tiene que terminar con éxito Y el calificador tiene que aceptarlo.
 *
 * Lo que mide y lo que no (declarado, no supuesto):
 *   - Con un proveedor real, el ciclo verifica en el entorno aislado de siempre (`construirSandbox`: Docker o aislado-so).
 *     ESA RUTA NO SE HA EJECUTADO AQUÍ (sin Docker, sin red y sin modelo): está escrita contra la misma construcción que usa
 *     `fragua run` y solo se ha ejercitado hasta la comprobación previa del entorno. La primera medición real la hace el dueño.
 *   - Con el proveedor de pruebas (`--proveedor stub`) corre completo sin claves ni Docker, pero NO mide ningún modelo:
 *     responde con las soluciones de referencia y las pruebas del ciclo las ejecuta un corredor de referencia en proceso
 *     (`corredorDeReferencia`: comprueba que los archivos que escribió el implementador son los esperados; no ejecuta código).
 *     Demuestra que el ciclo corre, que los eventos se leen y que las cifras de historial y compactación salen del ciclo.
 *   - Solo se ejecutan las tareas de rol `coder`. Las de rol `qa` (escribir pruebas) no tienen forma en el ciclo, donde las
 *     pruebas las escribe otro agente: se listan en `omitidas` y no cuentan en ninguna cifra.
 *   - El historial se conoce turno a turno solo en el modo por turnos (el que usa este modo siempre). En modo de bloque no existe.
 *   - El tope de gasto se aplica por intento (lo que queda del tope total) y se resta tras cada uno; no se estima el peor caso
 *     de cada llamada como hace el arnés de una llamada por intento.
 */

import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { EventLog } from "../../core/event-log.js";
import { createAgentRegistry } from "../../core/agent-registry.js";
import { CicloVerificado, crearLlamador } from "../../core/ciclo/index.js";
import { POR_DEFECTO } from "../../core/ciclo/config.js";
import { redactar } from "../../core/ciclo/redactar.js";
import { CONTRATO_RESUMEN } from "../../core/ciclo/compactar.js";
import { StubProvider } from "../../core/llm-providers/stub-provider.js";
import { RAIZ } from "./conjunto.js";
import { aislamientoReal, calificar, prepararCopia } from "./calificar.js";
import { ErrorDeOpciones, SALIDA, base, cerrarInforme, exigirTope, totalizar } from "./ejecutar.js";
import { leerEventos } from "./metricas.js";

export const ARNES_CICLO = "evals/arnes/ciclo.js (ciclo verificado completo: planificador, pruebas, implementador por turnos y verificación)";
export const AVISO_PRUEBA_DEL_CICLO = "PRUEBA DEL ARNÉS DEL CICLO con el proveedor de pruebas: recorre el ciclo verificado completo con las soluciones de referencia y un corredor de referencia en proceso; no mide ningún modelo ni ejecuta pruebas aisladas.";

const AGENTE = "desarrollador-backend";
const COMANDO_DE_PRUEBAS = "npm test";
const PAQUETE = JSON.stringify({ name: "tarea-de-eval", private: true, type: "module", scripts: { test: "node --test" } }, null, 2) + "\n";
const escaparRegex = (/** @type {string} */ t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const estimar = (/** @type {string} */ t) => Math.ceil(t.length / 3);

/**
 * Tareas que el ciclo puede ejecutar y las que no.
 * @param {import('./conjunto.js').Tarea[]} tareas
 */
export function repartirTareas(tareas) {
  const aplicables = tareas.filter((t) => t.rol === "coder");
  const omitidas = tareas.filter((t) => t.rol !== "coder").map((t) => ({ id: t.id, motivo: `rol ${t.rol}: en el ciclo las pruebas las escribe otro agente, no hay forma de medirlo con este modo` }));
  return { aplicables, omitidas };
}

/** @param {import('./conjunto.js').Tarea} t */
const promptDelCiclo = (t) => `Tarea de evaluación: ${t.id}\n\n${t.enunciado}`;

/**
 * Corredor de pruebas de referencia: en lugar de ejecutar pruebas en un contenedor, comprueba que cada archivo esperado existe
 * en el proyecto con exactamente el contenido esperado. Antes de implementar da rojo; con lo escrito por el implementador de
 * referencia da verde. No ejecuta código de nadie.
 * @param {{ ruta: string, contenido: string }[]} esperados
 */
export function corredorDeReferencia(esperados) {
  let n = 0;
  return {
    /** @param {string} cwd */
    async test(cwd) {
      n++;
      const mal = esperados.filter((a) => {
        try { return readFileSync(join(cwd, a.ruta), "utf8").replace(/\r\n/g, "\n") !== a.contenido; } catch { return true; }
      });
      const ok = mal.length === 0;
      return {
        exitCode: ok ? 0 : 1, timedOut: false, infraError: false, durationMs: 1,
        stdout: `# tests 1\n# pass ${ok ? 1 : 0}\n# fail ${ok ? 0 : 1}\n# ejecución ${n}\n`,
        stderr: ok ? "" : `no coinciden con lo esperado: ${mal.map((a) => a.ruta).join(", ")}`,
      };
    },
  };
}

/**
 * Proveedor de pruebas para el ciclo: responde al planificador, al agente de pruebas y al implementador por turnos con la
 * solución de referencia de cada tarea (o con la defectuosa). Con `lecturas` el implementador lee antes de escribir, para que el
 * historial crezca y haya compactaciones que medir.
 * @param {import('./conjunto.js').Tarea[]} tareas
 * @param {{ lecturas?: number, defectuosa?: boolean }} [o]
 */
export function proveedorDeReferenciaCiclo(tareas, { lecturas = 0, defectuosa = false } = {}) {
  /** @param {string} id */
  const tarea = (id) => tareas.find((t) => t.id === id);
  /** @param {import('./conjunto.js').Tarea} t */
  const solucion = (t) => (defectuosa ? t.defectuosa : t.referencia);
  const planificador = tareas.map((t) => {
    const salida = "```json\n" + JSON.stringify({ pasos: ["escribir la solución"], archivosObjetivo: solucion(t).map((a) => a.ruta) }) + "\n```";
    return { si: `Descompón la tarea en pasos pequeños.*Tarea de evaluación: ${escaparRegex(t.id)}\\n`, salida, inputTokens: estimar(t.enunciado), outputTokens: estimar(salida) };
  });
  const pruebas = tareas.map((t) => {
    const prueba = `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { existsSync } from 'node:fs';\n\ntest('la tarea ${t.id} deja sus archivos', () => {\n${solucion(t).map((a) => `  assert.ok(existsSync(${JSON.stringify(a.ruta)}));`).join("\n")}\n});\n`;
    const salida = "```json\n" + JSON.stringify({ archivos: [{ ruta: "tests/arnes-ciclo.test.js", contenido: prueba }] }) + "\n```";
    return { si: `Escribe las pruebas automáticas de esta tarea.*Tarea de evaluación: ${escaparRegex(t.id)}\\n`, salida, inputTokens: estimar(t.enunciado), outputTokens: estimar(salida) };
  });
  let usos = 0;
  /** @type {Map<string, number>} */
  const turnos = new Map();
  const proveedor = new StubProvider({
    completar: [...planificador, ...pruebas],
    guion: (/** @type {any} */ p) => {
      // La petición de resumen de la compactación: sin herramientas y con el contrato de resumen en el prompt de sistema
      if (String(p.systemPrompt ?? "").includes(CONTRATO_RESUMEN)) {
        return { contenido: [{ tipo: "texto", texto: "Resumen de referencia: se leyeron archivos del proyecto y quedaba escribir la solución." }], inputTokens: estimar(JSON.stringify(p.mensajes)), outputTokens: 30 };
      }
      const primero = String(p.mensajes?.[0]?.contenido ?? "");
      const t = tarea(/Tarea de evaluación: (\S+)/.exec(primero)?.[1] ?? "");
      if (!t) throw new Error("stub del ciclo: no reconozco la tarea del primer mensaje");
      // Los turnos se cuentan aquí y no en la conversación: al compactar, los turnos antiguos desaparecen de ella
      if (p.mensajes.length === 1 && !primero.includes("## Resumen de tus turnos anteriores")) turnos.set(t.id, 0);
      const turno = turnos.get(t.id) ?? 0;
      turnos.set(t.id, turno + 1);
      const entrada = estimar(JSON.stringify(p.mensajes));
      if (turno < lecturas) {
        const ruta = t.proyecto[0]?.ruta ?? "package.json";
        return { contenido: [{ tipo: "texto", texto: "Leo." }, { tipo: "uso_herramienta", id: `lee_${++usos}`, nombre: "leer_archivo", entrada: { ruta } }], inputTokens: entrada, outputTokens: 20 };
      }
      if (turno === lecturas) {
        return {
          contenido: [{ tipo: "texto", texto: "Escribo." }, ...solucion(t).map((a) => ({ tipo: "uso_herramienta", id: `ed_${++usos}`, nombre: "editar", entrada: { ruta: a.ruta, contenido: a.contenido } }))],
          inputTokens: entrada, outputTokens: estimar(JSON.stringify(solucion(t))),
        };
      }
      return { contenido: [{ tipo: "texto", texto: "He terminado." }], inputTokens: entrada, outputTokens: 10 };
    },
  });
  // Lo que el corredor de referencia debe encontrar en el proyecto para dar verde
  return Object.assign(proveedor, { archivosEsperados: (/** @type {import('./conjunto.js').Tarea} */ t) => solucion(t) });
}

/**
 * @typedef {{
 *   tareas: import('./conjunto.js').Tarea[], tope: number, intentos?: number, proveedor: any, modelo?: string,
 *   motor?: Record<string, any>, aislamiento?: import('./calificar.js').Aislamiento, pruebaDelArnes?: boolean,
 *   comprobarEntorno?: (copia: { base: string, proyecto: string }) => Promise<{ ok: boolean, error?: string }>,
 *   crearRunner?: (o: { copia: { base: string, proyecto: string }, runId: string, config: any }) => Promise<any>,
 *   alAvanzar?: (texto: string) => void
 * }} OpcionesCiclo
 */

/**
 * Ejecuta las tareas de rol `coder` con el ciclo verificado, `intentos` veces cada una, y devuelve un informe con la misma forma
 * que el del arnés de una llamada por intento, más `eventos` (compactaciones e historial máximo leídos del ciclo) y `omitidas`.
 * @param {OpcionesCiclo} o
 * @returns {Promise<Record<string, any>>}
 */
export async function ejecutarCiclo(o) {
  const tope = exigirTope(o.tope);
  const intentos = o.intentos ?? 3;
  if (!Number.isInteger(intentos) || intentos < 1 || intentos > 50) throw new ErrorDeOpciones("--k debe ser un entero entre 1 y 50.");
  const { aplicables, omitidas } = repartirTareas(o.tareas ?? []);
  if (aplicables.length === 0) throw new ErrorDeOpciones("Con --ciclo no hay ninguna tarea que ejecutar: solo se ejecutan las de rol coder.");
  const proveedor = o.proveedor;
  if (!proveedor) throw new ErrorDeOpciones("Falta el proveedor de modelos.");
  const pruebaDelArnes = o.pruebaDelArnes === true;
  if (proveedor.nombre === "stub" && !pruebaDelArnes) throw new ErrorDeOpciones("Con el proveedor de pruebas no se mide nada: usa --proveedor stub desde medir.mjs para la prueba del ciclo.");
  if (pruebaDelArnes && proveedor.nombre !== "stub") throw new ErrorDeOpciones("La prueba del arnés solo admite el proveedor de pruebas: el código de un modelo nunca se califica fuera del entorno aislado.");
  const alias = o.modelo ?? "medio";
  const modelo = String(proveedor.resolveModelId(alias));
  const aislamiento = o.aislamiento ?? aislamientoReal();
  const informe = base({ tipo: pruebaDelArnes ? "prueba_del_arnes_ciclo" : "medicion_ciclo", proveedor: String(proveedor.nombre), modelo, intentos, tope });
  if (pruebaDelArnes) informe.aviso = AVISO_PRUEBA_DEL_CICLO;
  informe.omitidas = omitidas;
  const eventos = { compactaciones: 0, compactacionesOmitidas: 0, bytesMaxHistorial: /** @type {number|null} */ (null), lineasIlegibles: 0 };
  informe.eventos = eventos;
  let gastado = 0, llamadas = 0, entrada = 0, salida = 0;
  /** @type {any[]} */
  const consumos = [];
  const cerrar = (/** @type {string} */ motivo, /** @type {string|undefined} */ detalle, /** @type {any} */ fila) => {
    informe.gasto = { usd: Number(gastado.toFixed(6)), llamadas, tokensEntrada: entrada, tokensSalida: salida };
    informe.consumos = consumos;
    return cerrarInforme(informe, motivo, detalle, fila);
  };

  // Antes de gastar: con un proveedor real hace falta dónde verificar (las pruebas del ciclo y, en tareas que ejecutan código, el calificador)
  if (!pruebaDelArnes) {
    const copia = prepararCopia(aplicables[0]);
    try {
      const entorno = await (o.comprobarEntorno ?? comprobarEntornoReal)(copia);
      if (!entorno.ok) return cerrar("aislamiento", entorno.error ?? "el entorno aislado no está disponible");
      if (aplicables.some((t) => t.calificador.tipo === "ejecucion")) {
        const d = await aislamiento.disponible(copia.proyecto);
        if (!d.ok) return cerrar("aislamiento", d.error ?? "el entorno aislado no está disponible");
      }
    } finally {
      rmSync(copia.base, { recursive: true, force: true, maxRetries: 3 });
    }
  }

  const registro = createAgentRegistry(RAIZ);
  for (const t of aplicables) {
    /** @type {Record<string, any>} */
    const fila = { id: t.id, huella: t.huella, instrucciones: t.instrucciones, intentos: [] };
    for (let n = 1; n <= intentos; n++) {
      const queda = tope - gastado;
      if (!(queda > 0)) return cerrar("tope", `el tope de ${tope} USD se agotó antes del intento ${n} de ${t.id}`, fila);
      const copia = prepararCopia(t);
      const hecho = !pruebaDelArnes && !existsSync(join(copia.proyecto, "package.json"));
      if (hecho) writeFileSync(join(copia.proyecto, "package.json"), PAQUETE, "utf8");
      const runId = `eval-${t.id}-${n}`.slice(0, 80);
      const dirRegistro = join(copia.base, "registro");
      mkdirSync(dirRegistro, { recursive: true });
      const log = new EventLog(dirRegistro);
      /** @type {Record<string, any>} */
      const intento = { n };
      try {
        const config = {
          ...POR_DEFECTO,
          motor: { ...POR_DEFECTO.motor, grafo: "propio", implementador: "turnos", mutacion: "no", ...o.motor },
          presupuesto: { ...POR_DEFECTO.presupuesto, tope_usd: queda },
        };
        const runner = pruebaDelArnes
          ? corredorDeReferencia(typeof proveedor.archivosEsperados === "function" ? proveedor.archivosEsperados(t) : t.referencia)
          : await (o.crearRunner ?? crearRunnerReal)({ copia, runId, config });
        const ciclo = new CicloVerificado(/** @type {any} */ ({
          cwd: copia.proyecto, runId, config, log, runner, testCmd: COMANDO_DE_PRUEBAS, memoriaDeCiclo: false,
          ...crearLlamador(registro, undefined, copia.proyecto, { proveedor }),
        }));
        const r = await ciclo.ejecutar({ id: t.id, agente: AGENTE, prompt: promptDelCiclo(t), archivos: t.referencia.map((a) => a.ruta), cubre_cas: [] });
        const total = ciclo.libro.total();
        gastado += total.usd; llamadas += total.llamadas; entrada += total.tokens_in; salida += total.tokens_out;
        consumos.push({
          tarea: t.id, inputTokens: total.tokens_in, outputTokens: total.tokens_out,
          ...("tokens_cache_escritura" in total ? { cacheCreationTokens: total.tokens_cache_escritura, cacheReadTokens: total.tokens_cache_lectura } : {}),
        });
        const e = existsSync(log.logPath) ? leerEventos(log.logPath) : { compactaciones: 0, bytesMaxHistorial: null, lineasIlegibles: 0, compactacionesOmitidas: 0 };
        Object.assign(intento, { ciclo: r.estado.resultado, compactaciones: e.compactaciones, compactacionesOmitidas: e.compactacionesOmitidas, bytesMaxHistorial: e.bytesMaxHistorial, usd: Number(total.usd.toFixed(6)) });
        eventos.compactaciones += e.compactaciones;
        eventos.compactacionesOmitidas += e.compactacionesOmitidas;
        eventos.lineasIlegibles += e.lineasIlegibles;
        if (e.bytesMaxHistorial !== null && (eventos.bytesMaxHistorial === null || e.bytesMaxHistorial > eventos.bytesMaxHistorial)) eventos.bytesMaxHistorial = e.bytesMaxHistorial;
        if (r.estado.resultado !== "exito") {
          const motivo = String(r.estado.revision?.motivo ?? r.estado.resultado);
          // Un fallo del entorno o del proveedor no es un fallo del intento: no se califica
          Object.assign(intento, { estado: motivo === "infraestructura" ? "sin_calificar" : "falla", motivo, detalle: redactar(String(r.estado.revision?.detalle ?? "")).slice(0, 800) });
        } else {
          // El calificador juzga lo que el ciclo dejó en el proyecto, sin los archivos internos del propio ciclo
          rmSync(join(copia.proyecto, ".sdd"), { recursive: true, force: true });
          if (hecho) rmSync(join(copia.proyecto, "package.json"), { force: true });
          const escritos = [...new Set((r.estado.implementacion?.archivos ?? []).map((/** @type {any} */ a) => String(a.ruta)))];
          const juicio = await calificar(t, copia, { ok: true, motivo: null, escritos: /** @type {string[]} */ (escritos), rechazados: [] }, { aislamiento, enAnfitrion: pruebaDelArnes });
          Object.assign(intento, { estado: juicio.estado, codigo: juicio.codigo });
          if (juicio.estado !== "pasa") intento.detalle = redactar(juicio.detalle).slice(-1500);
          if (juicio.infraestructura) { fila.intentos.push(intento); return cerrar("aislamiento", juicio.detalle, fila); }
        }
      } catch (e) {
        Object.assign(intento, { estado: "error_proveedor", motivo: redactar(e instanceof Error ? e.message : String(e)).slice(0, 500) });
      } finally {
        rmSync(copia.base, { recursive: true, force: true, maxRetries: 3 });
      }
      fila.intentos.push(intento);
    }
    informe.tareas.push(fila);
    const contados = fila.intentos.filter((/** @type {any} */ i) => i.estado === "pasa" || i.estado === "falla");
    o.alAvanzar?.(`${t.id}: ${contados.filter((/** @type {any} */ i) => i.estado === "pasa").length}/${contados.length} · gastado ${gastado.toFixed(4)} USD`);
  }

  totalizar(informe);
  informe.gasto = { usd: Number(gastado.toFixed(6)), llamadas, tokensEntrada: entrada, tokensSalida: salida };
  informe.consumos = consumos;
  const sinCalificar = informe.tareas.some((/** @type {any} */ t) => t.contados < intentos);
  informe.completa = !sinCalificar;
  if (sinCalificar) {
    informe.motivoParada = "intentos_sin_calificar";
    informe.codigoSalida = SALIDA.INCOMPLETA;
  } else informe.codigoSalida = SALIDA.OK;
  return informe;
}

/**
 * Comprobación previa del entorno de un proveedor real: la misma de `fragua run`. NO EJECUTADA en la verificación de este módulo
 * (necesita Docker).
 * @param {{ proyecto: string }} copia
 */
async function comprobarEntornoReal(copia) {
  const { comprobarEntorno } = await import("../../core/sandbox/crear-sandbox.js");
  if (!existsSync(join(copia.proyecto, "package.json"))) writeFileSync(join(copia.proyecto, "package.json"), PAQUETE, "utf8");
  const r = await comprobarEntorno({ cwd: copia.proyecto, lenguaje: "javascript", testCmd: COMANDO_DE_PRUEBAS });
  return r.ok === false ? { ok: false, error: r.error } : { ok: true };
}

/**
 * El corredor aislado de un proveedor real: el mismo que construye `fragua run`. NO EJECUTADO en la verificación de este módulo
 * (necesita Docker).
 * @param {{ copia: { base: string, proyecto: string }, runId: string, config: any }} o
 */
async function crearRunnerReal({ copia, runId, config }) {
  const { comprobarEntorno, construirSandbox } = await import("../../core/sandbox/crear-sandbox.js");
  const entorno = await comprobarEntorno({ cwd: copia.proyecto, lenguaje: "javascript", testCmd: COMANDO_DE_PRUEBAS, runtime: config.sandbox.runtime });
  if (entorno.ok === false) throw new Error(entorno.error);
  const dirMotor = join(copia.proyecto, ".sdd", "motor", runId);
  mkdirSync(dirMotor, { recursive: true });
  return construirSandbox({ runId, dirMotor, cli: /** @type {any} */ (entorno).cli, lenguaje: "javascript", testCmd: COMANDO_DE_PRUEBAS, sandbox: config.sandbox });
}

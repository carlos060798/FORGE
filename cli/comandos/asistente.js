// @ts-check
/**
 * asistente.js — `fragua init --guided` (spec 2026-12-04-asistente-guiado-en-cualquier-sistema, brecha C-01).
 *
 * Lee UNA LÍNEA por pregunta con el lector de líneas de la plataforma (teclado o tubería, en cualquier sistema). No escribe
 * nada: devuelve lo elegido y quien instala lo aplica. Si la entrada se acaba antes de tiempo o la respuesta no es válida
 * tres veces, lanza; nunca contesta por la persona.
 */

import { createInterface } from "node:readline";
import { PREGUNTAS, PREGUNTA_PROGRAMAS, personaDeRespuesta, recomendarModo } from "../../core/modos/selector.js";
import { NOMBRES_RIESGO, RIESGOS, rangoRiesgo } from "../../core/modos/tabla.js";

/** Niveles que ofrece el asistente, de más a menos calidad (neutrales: cada proveedor los traduce a su modelo). */
export const NIVELES_DEL_ASISTENTE = Object.freeze(["alto", "medio", "economico"]);

export class ErrorAsistente extends Error {
  /** @param {string} codigo @param {string} mensaje */
  constructor(codigo, mensaje) {
    super(mensaje);
    this.name = "ErrorAsistente";
    this.codigo = codigo;
  }
}

/**
 * Cola de líneas: las que llegan antes de preguntarse no se pierden (con una tubería llegan todas de golpe).
 * @param {NodeJS.ReadStream} entrada @param {NodeJS.WriteStream} salida
 */
export function lectorDeLineas(entrada, salida) {
  const interactivo = Boolean(entrada.isTTY && salida.isTTY);
  const rl = createInterface(interactivo ? { input: entrada, output: salida, terminal: true } : { input: entrada, terminal: false });
  /** @type {string[]} */ const cola = [];
  /** @type {((l: string|null) => void)|null} */ let espera = null;
  let cerrada = false;
  const entregar = (/** @type {string|null} */ l) => { const r = espera; espera = null; if (r) r(l); else if (l !== null) cola.push(l); };
  rl.on("line", entregar);
  rl.on("close", () => { cerrada = true; entregar(null); });
  // Ctrl+C: se trata como entrada cerrada (sin esto el proceso se quedaría en pausa sin decir nada)
  rl.on("SIGINT", () => rl.close());
  entrada.on("error", () => rl.close());
  return {
    interactivo,
    /** @returns {Promise<string|null>} null: la entrada se cerró */
    leer: () => (cola.length ? Promise.resolve(/** @type {string} */ (cola.shift())) : cerrada ? Promise.resolve(null) : new Promise((r) => { espera = r; })),
    cerrar: () => rl.close(),
  };
}

const PREGUNTA_PERFIL = Object.freeze({
  texto: "¿Cómo prefieres trabajar?",
  opciones: [
    { valor: "experto", texto: "experto — flujo técnico directo" },
    { valor: "guiado", texto: "guiado — te conducen paso a paso y en lenguaje sencillo" },
  ],
});
const PREGUNTA_NIVEL = Object.freeze({
  texto: "¿Qué balance calidad/costo prefieres para los agentes?",
  opciones: [
    { valor: NIVELES_DEL_ASISTENTE[0], texto: "calidad alta — el nivel más capaz de tu proveedor donde la configuración lo pide (no cambia nada)" },
    { valor: NIVELES_DEL_ASISTENTE[1], texto: "balanceado — nivel medio como máximo para todos" },
    { valor: NIVELES_DEL_ASISTENTE[2], texto: "económico — nivel económico para todos" },
  ],
});
const PREGUNTA_SESION = Object.freeze({
  texto: "¿Modo de sesión por defecto?",
  opciones: [
    { valor: "normal", texto: "normal — flujo completo con crítico, seguridad y registro de decisiones" },
    { valor: "rapido", texto: "rapido — sin crítico (ahorra ~30% tokens)" },
    { valor: "prototipo", texto: "prototipo — solo implementar, sin revisores" },
  ],
});

/**
 * @param {{ detectados?: readonly { dato: string, fuente: string, detalle: string }[], minimo?: string,
 *   entrada?: NodeJS.ReadStream, salida?: NodeJS.WriteStream }} [o]
 */
export async function asistenteGuiado(o = {}) {
  const entrada = o.entrada ?? process.stdin;
  const salida = o.salida ?? process.stdout;
  const lector = lectorDeLineas(entrada, salida);
  const escribir = (/** @type {string} */ t) => salida.write(`${t}\n`);
  let contestadas = 0;

  /**
   * @param {string} texto @param {readonly { valor: string, texto: string }[]} opciones @param {number} [porDefecto]
   * @returns {Promise<string>}
   */
  async function preguntar(texto, opciones, porDefecto = 0) {
    escribir(`\n${texto}`);
    opciones.forEach((op, i) => escribir(`  ${i + 1}. ${op.texto}`));
    for (let intento = 1; intento <= 3; intento++) {
      salida.write(`  Escribe un número [Enter = ${porDefecto + 1}]: `);
      const linea = await lector.leer();
      if (linea === null) {
        salida.write("\n");
        throw new ErrorAsistente("sin_entrada", `La entrada se cerró antes de contestar todas las preguntas (no hay terminal o la tubería se acabó): paró después de ${contestadas} respuesta(s), antes de contestar «${texto}».\n  Cada pregunta necesita su propia línea (pulsar solo Enter también vale) y el asistente no contesta por ti.`);
      }
      if (!lector.interactivo) salida.write("\n");
      const t = linea.trim();
      const elegida = t === "" ? porDefecto : /^\d+$/.test(t) ? Number(t) - 1 : -1;
      if (elegida >= 0 && elegida < opciones.length) { contestadas++; return opciones[elegida].valor; }
      escribir(`  «${t.slice(0, 20)}» no es una opción: escribe un número del 1 al ${opciones.length}, o pulsa Enter.`);
    }
    throw new ErrorAsistente("respuesta_no_valida", `Tres respuestas no válidas a «${texto}».`);
  }
  const cerrada = (/** @type {import("../../core/modos/selector.js").Pregunta} */ p) => preguntar(p.texto, p.opciones, p.opciones.findIndex((x) => x.valor === p.porDefecto));

  try {
    escribir("\n  ╔══════════════════════════════════════╗");
    escribir("  ║   Fragua — Configuración guiada      ║");
    escribir("  ╚══════════════════════════════════════╝");
    escribir("  Contesta con el número de tu elección. Enter toma la opción marcada. Nada se escribe hasta la última respuesta.");
    // Las de riesgo, la de programar, la confirmación del nivel y las tres de trabajo
    escribir(`  Son ${PREGUNTAS.length + 5} preguntas (una más si pides otro nivel de exigencia).`);

    /** @type {Record<string, string>} */ const respuestas = {};
    for (const p of PREGUNTAS) respuestas[p.id] = await cerrada(p);
    const persona = personaDeRespuesta(await cerrada(PREGUNTA_PROGRAMAS));

    const recomendacion = recomendarModo(respuestas, { detectados: o.detectados, minimo: o.minimo });
    escribir(`\n  ${recomendacion.motivo}`);
    if (recomendacion.fueraDeAlcance) escribir(`  ${recomendacion.fueraDeAlcance}`);
    let riesgo = recomendacion.modo;
    const confirma = await preguntar("¿Usar ese nivel de exigencia?", [
      { valor: "si", texto: `Sí, usar «${NOMBRES_RIESGO[riesgo].es}»` },
      { valor: "otro", texto: "Elegir otro igual o más exigente (uno menor no se ofrece)" },
    ]);
    if (confirma === "otro") {
      const posibles = RIESGOS.filter((r) => r !== "prototipo" && rangoRiesgo(r) >= rangoRiesgo(recomendacion.modo));
      riesgo = /** @type {typeof riesgo} */ (await preguntar("¿Qué nivel?", posibles.map((r) => ({ valor: r, texto: `${NOMBRES_RIESGO[r].es} (${r})` }))));
    }

    // A quien contestó que no programa se le marca la forma guiada
    const perfil = await preguntar(PREGUNTA_PERFIL.texto, PREGUNTA_PERFIL.opciones, persona === "guiado" ? PREGUNTA_PERFIL.opciones.findIndex((o) => o.valor === "guiado") : 0);
    const modelo = await preguntar(PREGUNTA_NIVEL.texto, PREGUNTA_NIVEL.opciones);
    const sesionModo = await preguntar(PREGUNTA_SESION.texto, PREGUNTA_SESION.opciones);

    escribir("\n  Configuración elegida:");
    escribir(`    Nivel de exigencia: ${NOMBRES_RIESGO[riesgo].es} (${riesgo})`);
    escribir(`    Persona:            ${persona} (se guarda en tu usuario, no en el proyecto)`);
    escribir(`    Perfil:             ${perfil}`);
    escribir(`    Modelo:             ${modelo}`);
    escribir(`    Modo sesión:        ${sesionModo}`);
    escribir("");

    return {
      persona,
      modo: { riesgo, datos: recomendacion.datos },
      registro: { version: 1, respuestas, recomendado: recomendacion.modo, motivo: recomendacion.motivo, elegido: riesgo },
      overrides: { perfil, modelo, sesionModo },
    };
  } finally {
    lector.cerrar();
  }
}

/**
 * Las preguntas de la instalación y una hoja de ruta (ADR-80). 1) página sencilla o programa; 2) con qué asistente se trabaja, solo si
 * no se pudo saber; 3) con qué se construye, solo para un programa y si nada lo fija ya. Ninguna opción viene marcada en la última. Sin
 * terminal, o en integración continua, no pregunta.
 */

import { lectorDeLineas } from "./asistente.js";
import { cmdConfig } from "./config.js";
import { leerConfigLlm, proveedorPorCredenciales } from "../../core/llm-providers/index.js";
import { leerVariable } from "../../core/entorno.js";
import { perfilDe } from "../../core/enrutador/perfiles.js";
import { ordenDe } from "../../core/instalacion/invocacion.js";

export const HERRAMIENTAS = Object.freeze([
  { valor: "claude", texto: "Claude Code" },
  { valor: "codex", texto: "Codex" },
]);

export const TIPOS = Object.freeze([
  { valor: "pagina", texto: "Una página web sencilla (sin cuentas ni datos guardados; no necesita clave ni Docker)" },
  { valor: "programa", texto: "Un programa o una aplicación, o trabajar sobre código que ya existe" },
]);

export const VIAS = Object.freeze([
  { valor: "suscripcion-claude", texto: "La suscripción que ya pago de Claude Code (experimental)" },
  { valor: "suscripcion-codex", texto: "La suscripción que ya pago de Codex (experimental)" },
  { valor: "anthropic", texto: "Una clave de API de Anthropic (se paga aparte, por uso)" },
  { valor: "openai", texto: "Una clave de API de OpenAI (se paga aparte, por uso)" },
  { valor: "gemini", texto: "Una clave de API de Gemini (se paga aparte, por uso)" },
  { valor: "ollama", texto: "Un modelo instalado en mi equipo (Ollama)" },
]);

/** ¿Hay una persona delante a quien preguntar? @param {any} entrada @param {any} salida */
const hayPersona = (entrada, salida) => Boolean(entrada.isTTY && salida.isTTY && !process.env.CI);

/** @param {any} entrada @param {any} salida @param {string} texto @param {readonly { valor: string, texto: string }[]} opciones */
async function elegir(entrada, salida, texto, opciones, conEnter = "decidir después") {
  const lector = lectorDeLineas(entrada, salida);
  try {
    salida.write(`\n${texto}\n`);
    opciones.forEach((o, i) => salida.write(`  ${i + 1}. ${o.texto}\n`));
    salida.write(`  Escribe un número y pulsa Enter (solo Enter = ${conEnter}): `);
    const linea = (await lector.leer())?.trim() ?? "";
    return /^\d+$/.test(linea) ? opciones[Number(linea) - 1]?.valor ?? null : null;
  } finally {
    lector.cerrar();
  }
}

/** Lo primero que se pregunta: decide qué recorrido se enseña. null: no hay nadie a quien preguntar. @param {{ entrada?: any, salida?: any }} [o]  @returns {Promise<string|null>} */
export async function preguntarTipo(o = {}) {
  const entrada = o.entrada ?? process.stdin;
  const salida = o.salida ?? process.stdout;
  return hayPersona(entrada, salida) ? await elegir(entrada, salida, "¿Qué quieres hacer: una página sencilla o un programa?", TIPOS, "un programa") ?? "programa" : null;
}

/** El asistente. Sin respuesta, `init` instala la primera de la lista, y la pregunta lo dice. @param {{ entrada?: any, salida?: any }} [o]  @returns {Promise<string|null>} */
export async function preguntarHerramienta(o = {}) {
  const entrada = o.entrada ?? process.stdin;
  const salida = o.salida ?? process.stdout;
  return hayPersona(entrada, salida) ? elegir(entrada, salida, "¿Con qué asistente vas a trabajar?", HERRAMIENTAS, HERRAMIENTAS[0].texto) : null;
}

/**
 * La hoja de ruta: qué carpeta abrir y, paso a paso, qué se escribe en el chat y qué en la terminal.
 * @param {{ carpeta: string, herramienta: string, via: string|null }} o
 */
export function hojaDeRuta({ carpeta, herramienta, via }) {
  const orden = (/** @type {string} */ n) => ordenDe(perfilDe(herramienta), `sdd.${n}`);
  const chat = "EN EL CHAT     ";
  const terminal = "EN LA TERMINAL ";
  // Un proveedor fijado con un alias o fuera de la lista también está elegido: se dice su nombre
  const eleccion = VIAS.find((v) => v.valor === via)?.texto ?? via;
  return [
    "",
    "── Tu hoja de ruta ──",
    `Abre en tu asistente ESTA carpeta (no la de arriba): ${carpeta}`,
    `Construir con: ${eleccion ?? "sin elegir todavía (fragua config set llm.provider <nombre>)"}`,
    `  1. ${chat} ${orden("especificar")}   y cuenta tu idea con tus palabras`,
    `  2. ${terminal} fragua aprobar spec   (lees, y firmas tecleando el código)`,
    `  3. ${chat} ${orden("planificar")}   y después   ${orden("tareas")}`,
    `  4. ${terminal} fragua aprobar spec   (otra vez: ahora firmas las tareas)`,
    `  5. ${chat} ${orden("implementar")}`,
    `¿Dónde voy?     ${orden("estado")}`,
    "En Windows, si la terminal no deja ejecutar «fragua», escribe «fragua.cmd».",
    "",
  ].join("\n");
}

/** La hoja de quien quiere una página: tres pasos, sin firma ni proveedor. @param {{ carpeta: string, herramienta: string }} o */
export function hojaDePagina({ carpeta, herramienta }) {
  return [
    "",
    "── Tu hoja de ruta: una página sencilla ──",
    `Abre en tu asistente ESTA carpeta (no la de arriba): ${carpeta}`,
    `  1. EN EL CHAT      ${ordenDe(perfilDe(herramienta), "forge")}`,
    "  2. EN EL CHAT      describe la página con tus palabras: qué cuenta y para quién",
    "  3. EN LA TERMINAL  fragua comprobar-sitio   (si quedó en una subcarpeta, añade su nombre)",
    "En Windows, si la terminal no deja ejecutar «fragua», escribe «fragua.cmd».",
    "",
  ].join("\n");
}

/** La vía (solo para un programa) y la hoja de ruta. @param {{ entrada?: any, salida?: any, cwd?: string, herramienta?: string, tipo?: string|null }} [o] */
export async function preguntarViaYGuiar(o = {}) {
  const entrada = o.entrada ?? process.stdin;
  const salida = o.salida ?? process.stdout;
  if (!hayPersona(entrada, salida)) return;
  const cwd = o.cwd ?? process.cwd();
  if (o.tipo === "pagina") { salida.write(hojaDePagina({ carpeta: cwd, herramienta: o.herramienta ?? "claude" })); return; }
  let via;
  try { via = leerVariable("LLM_PROVIDER") ?? leerConfigLlm(cwd).provider ?? proveedorPorCredenciales(process.env); } catch { return; /* configuración ilegible: la señala doctor */ }
  if (!via) {
    via = await elegir(entrada, salida, "¿Con qué quieres que Fragua construya?", VIAS);
    if (via?.startsWith("suscripcion-")) salida.write("  Gasta el cupo de tu plan y no se mide en dinero. Revisa las condiciones de tu proveedor.\n");
    if (via) await cmdConfig(["set", "llm.provider", via]);
  }
  salida.write(hojaDeRuta({ carpeta: cwd, herramienta: o.herramienta ?? "claude", via: via ?? null }));
}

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
import { pasosDeEntrada, primeraOrden } from "../../core/instalacion/puerta-de-entrada.js";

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

const EN_WINDOWS = "En Windows, si la terminal no deja ejecutar «fragua», escribe «fragua.cmd».";

/**
 * La hoja de ruta: qué carpeta abrir y, paso a paso, qué se escribe en el chat y qué en la terminal.
 * Los pasos salen de la puerta de entrada de cada ruta. `pasos`: otros, cuando la plantilla ya dejó algo escrito.
 * @param {{ carpeta: string, herramienta: string, via: string|null, ruta?: "guiado"|"tecnico", pasos?: string[]|null, windows?: boolean }} o
 */
export function hojaDeRuta({ carpeta, herramienta, via, ruta = "guiado", pasos = null, windows = true }) {
  const perfil = perfilDe(herramienta);
  // Un proveedor fijado con un alias o fuera de la lista también está elegido: se dice su nombre
  const eleccion = VIAS.find((v) => v.valor === via)?.texto ?? via;
  return [
    "── Tu hoja de ruta ──",
    `Abre en tu asistente ESTA carpeta (no la de arriba): ${carpeta}`,
    `Construir con: ${eleccion ?? "sin elegir todavía. Elígelo antes de firmar: fragua config set llm.provider <nombre>"}`,
    ...(pasos ?? pasosDeEntrada(ruta, perfil)),
    ruta === "guiado" ? "¿Dónde voy?  fragua      Lo técnico:  fragua doctor --detalle" : `¿Dónde voy?     ${ordenDe(perfil, "sdd.estado")}`,
    ...(windows ? [EN_WINDOWS] : []),
    "",
  ].join("\n");
}

/** La hoja de quien quiere una página: tres pasos, sin firma ni proveedor. @param {{ carpeta: string, herramienta: string }} o */
export function hojaDePagina({ carpeta, herramienta }) {
  return [
    "── Tu hoja de ruta: una página sencilla ──",
    `Abre en tu asistente ESTA carpeta (no la de arriba): ${carpeta}`,
    `  1. EN EL CHAT      ${primeraOrden("guiado", perfilDe(herramienta))}`,
    "  2. EN EL CHAT      describe la página con tus palabras: qué cuenta y para quién",
    "  3. EN LA TERMINAL  fragua comprobar-sitio   (si quedó en una subcarpeta, añade su nombre)",
    EN_WINDOWS,
    "",
  ].join("\n");
}

/**
 * La vía (solo para un programa) y la hoja de ruta. `siempre`: la hoja sale también sin una persona delante (sin preguntar nada).
 * @param {{ entrada?: any, salida?: any, cwd?: string, herramienta?: string, tipo?: string|null, ruta?: "guiado"|"tecnico", pasos?: string[]|null, siempre?: boolean, windows?: boolean }} [o]
 */
export async function preguntarViaYGuiar(o = {}) {
  const entrada = o.entrada ?? process.stdin;
  const salida = o.salida ?? process.stdout;
  let preguntar = hayPersona(entrada, salida);
  if (!preguntar && !o.siempre) return;
  const cwd = o.cwd ?? process.cwd();
  if (o.tipo === "pagina") { salida.write(hojaDePagina({ carpeta: cwd, herramienta: o.herramienta ?? "claude" })); return; }
  let via;
  try { via = leerVariable("LLM_PROVIDER") ?? leerConfigLlm(cwd).provider ?? proveedorPorCredenciales(process.env); } catch { /* configuración ilegible: la señala doctor */
    if (!o.siempre) return;
    preguntar = false;
  }
  if (!via && preguntar) {
    via = await elegir(entrada, salida, "¿Con qué quieres que Fragua construya?", VIAS);
    if (via?.startsWith("suscripcion-")) salida.write("  Gasta el cupo de tu plan y no se mide en dinero. Revisa las condiciones de tu proveedor.\n");
    if (via) await cmdConfig(["set", "llm.provider", via]);
  }
  salida.write(hojaDeRuta({ carpeta: cwd, herramienta: o.herramienta ?? "claude", via: via ?? null, ruta: o.ruta, pasos: o.pasos, windows: o.windows }));
}

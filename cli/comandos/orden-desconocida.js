// @ts-check
/**
 * Qué decir ante una orden que no existe (spec 2026-12-29-una-sola-puerta-de-entrada, CA-002-03): la orden que hace lo que se quería, la
 * que más se parece o, si no hay ninguna, el siguiente paso real del proyecto. Solo lee: no ejecuta nada.
 */
import { ordenParecida } from "./argumentos-init.js";
import { perfilesDelProyecto } from "./instalar.js";
import { estadoCambio } from "../../core/estado-local.js";
import { primeraOrden } from "../../core/instalacion/puerta-de-entrada.js";

/** Lo que se quiere hacer → las palabras con que se pide y las órdenes que lo hacen: vale la primera que exista en esta versión. */
const INTENCIONES = Object.freeze([
  { ordenes: ["preparar-publicacion"], palabras: ["publicar", "publish", "desplegar", "deploy", "subir"], sinOrden: "Fragua no publica por ti. En el chat de tu asistente, di «quiero publicarla» y te dirá los pasos." },
  { ordenes: ["abrir"], palabras: ["ver", "preview", "open", "mostrar", "previsualizar"], sinOrden: "Fragua todavía no abre lo construido. Si es una página, haz doble clic en su index.html; si es un programa, pregúntale a tu asistente cómo arrancarlo." },
  { ordenes: ["pedido"], palabras: ["criterios", "requisitos", "lista", "probar"], sinOrden: "" },
  { ordenes: ["ejemplos"], palabras: ["ejemplo", "examples", "acordar"], sinOrden: "" },
  { ordenes: ["volver"], palabras: ["deshacer", "undo", "restaurar", "revertir", "rollback"], sinOrden: "Fragua todavía no vuelve a una versión anterior desde la terminal. Díselo a tu asistente antes de seguir cambiando cosas." },
  { ordenes: ["versiones"], palabras: ["historial", "history"], sinOrden: "" },
  { ordenes: ["aprobar"], palabras: ["firmar", "approve"], escribe: "aprobar spec", sinOrden: "" },
  { ordenes: ["init"], palabras: ["instalar", "install", "empezar"], sinOrden: "" },
  { ordenes: ["run"], palabras: ["construir", "build", "ejecutar", "start"], sinOrden: "" },
  { ordenes: ["status"], palabras: ["estado"], sinOrden: "" },
]);

/** Las palabras del chat (`/forge`, `/sdd.x`, `$sdd-x`), escritas por error en la terminal. */
const ES_DEL_CHAT = /^[/$]?(?:forge|sdd(?:[.:-][\p{L}-]+)?)$/iu;

/** Sin caracteres de control: el texto lo escribió quien llama y vuelve a la terminal. */
const visible = (/** @type {string} */ t) => t.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 60);

/** @param {string} escrita @param {string[]} conocidas @param {string} [cwd] @returns {Promise<string>} */
export async function mensajeDeOrdenDesconocida(escrita, conocidas, cwd = process.cwd()) {
  const inicio = `Comando desconocido: '${visible(escrita)}'.`;
  const ayuda = "Todas las órdenes: fragua --help";
  if (ES_DEL_CHAT.test(escrita)) {
    const { ruta } = await estadoCambio(cwd);
    return `${inicio} Eso se escribe en el chat de tu asistente, no en la terminal.\n  Qué hacer: abre tu asistente en esta carpeta y escribe ${primeraOrden(ruta, perfilesDelProyecto())}.\n  ${ayuda}`;
  }
  const intencion = INTENCIONES.find((i) => i.palabras.includes(escrita.toLowerCase()) || i.ordenes.includes(escrita.toLowerCase()));
  const existe = intencion?.ordenes.find((o) => conocidas.includes(o));
  if (existe) return `${inicio} ¿Querías decir «fragua ${intencion?.escribe ?? existe}»?\n  ${ayuda}`;
  if (intencion?.sinOrden) return `${inicio} ${intencion.sinOrden}\n  ${ayuda}`;
  const parecida = ordenParecida(escrita, conocidas);
  if (parecida) return `${inicio} ¿Querías decir «fragua ${parecida}»?\n  ${ayuda}`;
  const { siguiente } = await estadoCambio(cwd);
  return `${inicio}\n  Tu siguiente paso (${siguiente.actor === "persona" ? "en tu terminal" : "en el chat de tu asistente"}): ${siguiente.orden}\n  ${siguiente.texto}\n  ${ayuda}`;
}

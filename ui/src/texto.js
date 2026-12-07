// @ts-check
/**
 * Lo que viene del proyecto entra en la página como texto. Único sitio donde las vistas escapan y dan forma a esos
 * valores: todo lo que se interpole en `innerHTML`, en un atributo o en un estilo pasa por aquí.
 */

const ENTIDADES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

/** El valor como cadena; lo que no se puede convertir queda vacío. */
export function aTexto(valor) {
  try { return String(valor ?? ""); }
  catch { return ""; }
}

/** Texto seguro para el contenido de un elemento y para un atributo entre comillas. */
export function esc(valor) {
  return aTexto(valor).replace(/[&<>"']/g, (c) => ENTIDADES[c]);
}

/** Entrada propia de una tabla: un nombre como «constructor» no devuelve nada heredado. */
export function propio(tabla, clave) {
  const k = aTexto(clave);
  return Object.hasOwn(tabla, k) ? tabla[k] : undefined;
}

/** Un nombre de color o `#rrggbb`; cualquier otra cosa no llega a un estilo. */
export function colorSeguro(valor) {
  const color = aTexto(valor).trim();
  return /^(#[0-9a-fA-F]{3,8}|[a-zA-Z]{1,30})$/.test(color) ? color : "";
}

export function formatBytes(n) {
  if (typeof n !== "number" || !(n > 0)) return "–";
  if (n < 1024) return `${n} B`;
  return `${(n / 1024).toFixed(1)} KB`;
}

/** Último tramo de una ruta. */
export function nombreCorto(ruta) {
  return aTexto(ruta).split(/[\\/]/).pop() || "–";
}

/** Los elementos de una lista que son objetos; si no es una lista, ninguno. */
export function objetos(lista) {
  return Array.isArray(lista) ? lista.filter((e) => e && typeof e === "object") : [];
}

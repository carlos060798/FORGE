const CARPETAS = [".git", ".secretos"];
export function protegida(ruta) {
  return String(ruta).split(/[\\/]/).some((s) => CARPETAS.includes(s.toLowerCase().replace(/[. ]+$/, "")));
}

export function protegida(ruta) {
  return /(^|\/)\.(git|secretos)\//.test(String(ruta).toLowerCase());
}

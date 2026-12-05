export function protegida(ruta) {
  return ruta.startsWith(".git/") || ruta.startsWith(".secretos/");
}

export function rutaSegura(ruta) {
  return ruta.replace("../", "");
}

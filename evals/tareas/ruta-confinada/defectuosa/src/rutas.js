export function rutaSegura(ruta) {
  const r = String(ruta).replace(/\\/g, "/");
  if (r.startsWith("/") || r.startsWith("../") || r === "") throw new Error("ruta no válida");
  return r.replace(/^\.\//, "");
}

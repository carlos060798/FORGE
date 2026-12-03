export function rutaSegura(ruta) {
  const r = String(ruta).replace(/\\/g, "/");
  if (r.startsWith("/") || /^[a-zA-Z]:/.test(r)) throw new Error("ruta absoluta");
  const partes = [];
  for (const p of r.split("/")) {
    if (p === "" || p === ".") continue;
    if (p === "..") {
      if (partes.length === 0) throw new Error("fuera del proyecto");
      partes.pop();
    } else partes.push(p);
  }
  if (partes.length === 0) throw new Error("ruta vacía");
  return partes.join("/");
}

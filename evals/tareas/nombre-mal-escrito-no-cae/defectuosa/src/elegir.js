const VALIDOS = ["local", "remoto", "pruebas"];
export function elegir(nombre) {
  if (!nombre) return "remoto";
  const n = String(nombre).toLowerCase();
  if (!VALIDOS.includes(n)) throw new Error("Proveedor desconocido: " + nombre);
  return n;
}

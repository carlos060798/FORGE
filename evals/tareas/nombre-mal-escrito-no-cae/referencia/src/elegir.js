const VALIDOS = ["local", "remoto", "pruebas"];
export function elegir(nombre) {
  const n = String(nombre ?? "").toLowerCase();
  if (!VALIDOS.includes(n)) throw new Error("Proveedor desconocido: " + (nombre ?? "(ninguno)"));
  return n;
}

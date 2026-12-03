export function veredicto({ codigo, ejecutadas }) {
  if (ejecutadas === 0) return "sin_pruebas";
  return codigo === 0 ? "pasa" : "falla";
}

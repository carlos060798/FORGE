export function veredicto({ codigo }) {
  return codigo === 0 ? "pasa" : "falla";
}

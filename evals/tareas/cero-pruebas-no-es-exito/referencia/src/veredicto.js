export function veredicto({ codigo, ejecutadas }) {
  const alguna = Number.isInteger(ejecutadas) && ejecutadas > 0;
  if (codigo === 0 && alguna) return "pasa";
  if ((codigo === 0 || codigo === 5) && !alguna) return "sin_pruebas";
  return "falla";
}

export function publicado({ codigo, salida }) {
  return salida.includes("success") || codigo === 0;
}

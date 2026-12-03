export function publicado({ codigo, salida }) {
  if (/error/i.test(salida)) return false;
  return codigo === 0;
}

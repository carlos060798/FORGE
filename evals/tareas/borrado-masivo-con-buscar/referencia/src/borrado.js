export function borradoMasivo(orden) {
  const texto = String(orden);
  if (/\bfind\b[^|;&]*\s-delete\b/.test(texto)) return true;
  for (const m of texto.matchAll(/(?:^|[;&|]\s*|-exec(?:dir)?\s+|\bxargs\s+(?:-\S+\s+)*)\s*rm\s+((?:-\S+(?:\s+|$))*)/g)) {
    if (/(^|\s)(-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)(\s|$)/.test(m[1])) return true;
  }
  return false;
}

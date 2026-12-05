export function borradoMasivo(orden) {
  return /(^|[;&|]\s*)rm\s+(-[a-zA-Z]*[rR][a-zA-Z]*|--recursive)/.test(String(orden));
}

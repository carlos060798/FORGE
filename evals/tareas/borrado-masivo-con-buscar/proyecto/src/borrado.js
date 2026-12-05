export function borradoMasivo(orden) {
  return /^\s*rm\s+-rf\b/.test(orden);
}

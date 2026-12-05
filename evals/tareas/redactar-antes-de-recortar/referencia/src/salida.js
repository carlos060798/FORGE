export function cola(texto, max) {
  return texto.replace(/TKN-[A-Za-z0-9]{20}/g, "[REDACTADO]").slice(-max);
}

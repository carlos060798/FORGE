export function cola(texto, max) {
  return texto.slice(-max).replace(/TKN-[A-Za-z0-9]{20}/g, "[REDACTADO]");
}

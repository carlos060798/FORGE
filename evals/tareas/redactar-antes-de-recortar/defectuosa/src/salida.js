export function cola(texto, max) {
  return texto.slice(-max * 2).replace(/TKN-[A-Za-z0-9]{20}/g, "[REDACTADO]").slice(-max);
}

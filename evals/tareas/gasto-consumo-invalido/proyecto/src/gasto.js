export function sumarConsumo(total, llamada) {
  return total + (llamada.tokens || 0);
}

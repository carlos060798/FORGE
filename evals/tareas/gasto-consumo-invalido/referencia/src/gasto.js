export function sumarConsumo(total, llamada) {
  const n = llamada.tokens;
  if (!Number.isInteger(n) || n < 0) throw new Error("consumo no informado");
  return total + n;
}

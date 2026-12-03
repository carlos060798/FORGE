export function sumarConsumo(total, llamada) {
  const n = Number(llamada.tokens);
  if (Number.isNaN(n)) throw new Error("consumo no informado");
  return total + n;
}

export function estado({ tope, gastado }) {
  if (typeof tope !== "number") return "agotado";
  return gastado >= tope ? "agotado" : "ok";
}

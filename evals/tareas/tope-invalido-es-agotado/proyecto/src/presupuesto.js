export function estado({ tope, gastado }) {
  return gastado >= tope ? "agotado" : "ok";
}

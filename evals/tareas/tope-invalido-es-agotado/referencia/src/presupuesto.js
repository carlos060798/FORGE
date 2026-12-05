export function estado({ tope, gastado }) {
  if (!Number.isFinite(tope) || tope < 0 || !Number.isFinite(gastado)) return "agotado";
  return gastado >= tope ? "agotado" : "ok";
}

export function puedeLlamar({ tope, gastado }) {
  return Number.isFinite(tope) && Number.isFinite(gastado) && gastado < tope;
}

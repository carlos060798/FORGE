const PREFERIDAS = { sitio: "sdd.crear-app", verificar: "sdd.verificar", planificar: "sdd.planificar" };
export function enrutar(intencion, instaladas) {
  const preferida = PREFERIDAS[intencion] ?? "forge";
  return { orden: instaladas.includes(preferida) ? preferida : "forge" };
}

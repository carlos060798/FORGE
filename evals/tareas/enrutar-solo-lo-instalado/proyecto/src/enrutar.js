const PREFERIDAS = { sitio: "sdd.crear-app", verificar: "sdd.verificar", planificar: "sdd.planificar" };
export function enrutar(intencion) {
  return { orden: PREFERIDAS[intencion] ?? "forge" };
}

const PREFERIDAS = { sitio: "sdd.crear-app", verificar: "sdd.verificar", planificar: "sdd.planificar" };
export function enrutar(intencion, instaladas) {
  const preferida = PREFERIDAS[intencion] ?? "forge";
  if (instaladas.includes(preferida)) return { orden: preferida };
  if (instaladas.includes("forge")) return { orden: "forge" };
  return { orden: null, motivo: "no está instalada la orden " + preferida };
}

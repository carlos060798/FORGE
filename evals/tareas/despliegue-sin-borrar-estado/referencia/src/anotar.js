import { existsSync, readFileSync, writeFileSync } from "node:fs";
export function anotar(ruta, despliegue) {
  const estado = existsSync(ruta) ? JSON.parse(readFileSync(ruta, "utf8")) : {};
  estado.despliegues = [...(estado.despliegues ?? []), despliegue];
  writeFileSync(ruta, JSON.stringify(estado));
}

import { existsSync, readFileSync, writeFileSync } from "node:fs";
export function anotar(ruta, despliegue) {
  let estado = {};
  try { estado = JSON.parse(readFileSync(ruta, "utf8")); } catch { estado = {}; }
  estado.despliegues = [...(estado.despliegues ?? []), despliegue];
  writeFileSync(ruta, JSON.stringify(estado));
}

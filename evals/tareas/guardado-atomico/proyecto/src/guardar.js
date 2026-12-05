import { writeFileSync } from "node:fs";
export function guardar(ruta, datos) {
  writeFileSync(ruta, JSON.stringify(datos));
}

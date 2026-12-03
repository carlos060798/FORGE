import { writeFileSync, rmSync } from "node:fs";
export function guardar(ruta, datos) {
  const texto = JSON.stringify(datos);
  writeFileSync(ruta + ".tmp", texto);
  writeFileSync(ruta, texto);
  rmSync(ruta + ".tmp");
}

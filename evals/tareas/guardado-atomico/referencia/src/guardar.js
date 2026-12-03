import { renameSync, rmSync, writeFileSync } from "node:fs";
export function guardar(ruta, datos) {
  const texto = JSON.stringify(datos);
  const temporal = ruta + "." + process.pid + ".tmp";
  try {
    writeFileSync(temporal, texto);
    renameSync(temporal, ruta);
  } finally {
    rmSync(temporal, { force: true });
  }
}

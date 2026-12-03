import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
export function empaquetar(origen, destino, lista) {
  const faltan = lista.filter((r) => !existsSync(join(origen, r)));
  if (faltan.length > 0) throw new Error("faltan: " + faltan.join(", "));
  for (const r of lista) {
    mkdirSync(dirname(join(destino, r)), { recursive: true });
    copyFileSync(join(origen, r), join(destino, r));
  }
  return lista.length;
}

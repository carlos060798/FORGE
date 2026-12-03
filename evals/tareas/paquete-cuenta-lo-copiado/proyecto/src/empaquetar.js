import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
export function empaquetar(origen, destino, lista) {
  for (const r of lista) {
    try {
      mkdirSync(dirname(join(destino, r)), { recursive: true });
      copyFileSync(join(origen, r), join(destino, r));
    } catch {}
  }
  return lista.length;
}

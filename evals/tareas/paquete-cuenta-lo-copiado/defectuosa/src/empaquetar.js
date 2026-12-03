import { copyFileSync, existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
export function empaquetar(origen, destino, lista) {
  let n = 0;
  for (const r of lista) {
    if (!existsSync(join(origen, r))) continue;
    mkdirSync(dirname(join(destino, r)), { recursive: true });
    copyFileSync(join(origen, r), join(destino, r));
    n++;
  }
  return n;
}

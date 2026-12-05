import { resolve } from "node:path";
export function dentro(raiz, ruta) {
  const r = resolve(raiz);
  const d = resolve(raiz, ruta);
  return d !== r && d.startsWith(r);
}

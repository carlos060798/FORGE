import { isAbsolute, relative, resolve, sep } from "node:path";
export function dentro(raiz, ruta) {
  const rel = relative(resolve(raiz), resolve(raiz, ruta));
  return rel !== "" && rel !== ".." && !rel.startsWith(".." + sep) && !isAbsolute(rel);
}

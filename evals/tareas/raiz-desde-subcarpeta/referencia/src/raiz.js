import { statSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
export function raiz(desde) {
  let actual = resolve(desde);
  for (;;) {
    try { if (statSync(join(actual, ".fragua")).isDirectory()) return actual; } catch {}
    const padre = dirname(actual);
    if (padre === actual) return null;
    actual = padre;
  }
}

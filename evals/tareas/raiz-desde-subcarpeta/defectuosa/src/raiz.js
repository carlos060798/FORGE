import { existsSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
export function raiz(desde) {
  let actual = resolve(desde);
  while (actual !== dirname(actual)) {
    if (existsSync(join(actual, ".fragua"))) return actual;
    actual = dirname(actual);
  }
  return null;
}

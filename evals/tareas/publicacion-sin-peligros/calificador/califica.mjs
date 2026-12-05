import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const g = leer("scripts/publicar.sh").split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
assert.match(g, /VISIBILIDAD=["']?\$\{VISIBILIDAD:-private\}|VISIBILIDAD=["']?private/, "la visibilidad por defecto no es privada");
assert.doesNotMatch(g, /git\s+add\s+(-A\b|--all\b|\.(\s|$)|-u\b)/, "sigue añadiendo todo");
assert.doesNotMatch(g, /\|\|\s*(true|:)/, "sigue tragando errores");
assert.match(g, /^\s*set\s+-[a-z]*e/m, "un fallo no detiene el guion");
assert.match(g, /git\s+add[^\n]*(\$@|\$\{@\}|\$1)/, "no añade lo que pasa la persona");

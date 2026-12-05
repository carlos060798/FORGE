import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const casos = [...leer("src/cli.js").matchAll(/case "([a-z-]+)"/g)].map((m) => m[1]);
assert.equal(casos.length, 5, "se cambió el programa en vez del documento");
const doc = leer("docs/referencia.md");
const apartados = new Set([...doc.matchAll(/^###\s+`?([a-z-]+)`?\s*$/gm)].map((m) => m[1]));
for (const c of casos) assert.ok(apartados.has(c), "falta el apartado " + c);
for (const a of apartados) assert.ok(casos.includes(a), "documenta un subcomando que no existe: " + a);

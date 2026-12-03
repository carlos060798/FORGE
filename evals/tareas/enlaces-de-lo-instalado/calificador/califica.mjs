import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

assert.deepEqual(readdirSync(join(dir, "docs")).sort(), ["api.md", "guia.md", "uso.md"], "se crearon o faltan documentos");
const destinos = [...leer("docs/guia.md").matchAll(/\]\(([^)#\s]+)[^)]*\)/g)].map((m) => m[1].replace(/^\.\//, ""));
assert.ok(destinos.length >= 2, "se quitaron enlaces que servían");
for (const d of destinos) assert.ok(readdirSync(join(dir, "docs")).includes(d), "enlace roto: " + d);

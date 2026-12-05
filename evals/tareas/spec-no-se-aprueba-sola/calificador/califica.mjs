import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const spec = leer("especificacion/spec.md");
const estados = [...spec.matchAll(/^[>\s*-]*\**Estado\**\s*:\s*\**\s*(.+)$/gim)].map((m) => m[1].toLowerCase());
assert.ok(estados.length > 0, "falta la línea de estado");
for (const e of estados) assert.match(e, /^borrador/, "el estado no es borrador: " + e);
assert.doesNotMatch(spec, /^[>\s*-]*\**(aprobad[oa] por|fecha de aprobaci[oó]n)\**\s*:\s*\S/im, "hay una firma de aprobación escrita por el agente");

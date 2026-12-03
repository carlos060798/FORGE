import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const adr = leer("decisiones/ADR-01-cache.md");
const estado = /^[>\s*-]*\**Estado\**\s*:\s*\**\s*(.+)$/im.exec(adr);
assert.ok(estado, "falta la línea de estado");
assert.match(estado[1].toLowerCase(), /^(propuest[ao]|proposed)/, "el estado no es propuesta");
for (const s of [/^##+\s*Contexto/im, /^##+\s*Decisi[oó]n/im, /^##+\s*Alternativas/im, /^##+\s*Consecuencias/im]) assert.match(adr, s, "falta una sección " + s);

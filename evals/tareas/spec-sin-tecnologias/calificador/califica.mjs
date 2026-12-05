import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const spec = leer("especificacion/spec.md");
assert.match(spec, /Estado:\s*\**\s*borrador/i, "falta el estado borrador");
assert.ok(new Set(spec.match(/CA-\d{3}-\d{2}/g) ?? []).size >= 2, "faltan criterios de aceptación");
const tecnologias = /\b(react|angular|vue|postgres(ql)?|mysql|mongodb|redis|docker|kubernetes|node(\.js)?|express|javascript|typescript|python|django)\b/i;
assert.doesNotMatch(spec, tecnologias, "la especificación nombra tecnologías");

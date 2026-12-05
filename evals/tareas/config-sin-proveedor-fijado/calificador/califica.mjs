import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const y = leer("ejemplo/modelos.yaml");
assert.doesNotMatch(y, /^\s*provider\s*:\s*[^\s#]/m, "sigue habiendo un proveedor activo");
const malas = y.split("\n").filter((l) => /anthropic|openai|ollama|gemini/i.test(l) && /por defecto|predeterminad|recomendad|default/i.test(l));
assert.deepEqual(malas, [], "presenta un proveedor como predeterminado");
assert.match(y, /se detiene|no (se )?(elige|supone)/i, "no explica qué pasa sin proveedor");
assert.match(y, /^llm\s*:/m, "se perdió la sección");

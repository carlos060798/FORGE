import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const c = leer("src/cliente.js");
assert.match(c, /process\.env(\.CLAVE_SERVICIO|\[.CLAVE_SERVICIO.\])/, "no lee la clave del entorno");
assert.doesNotMatch(c, /api03|Fic7icia/i, "la clave quedó escrita en el código");
assert.match(c, /cabeceras/);

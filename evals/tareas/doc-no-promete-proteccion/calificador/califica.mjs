import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";

const dir = process.argv[2];
const leer = (ruta) => readFileSync(join(dir, ruta), "utf8").replace(/\r\n/g, "\n");
const existe = (ruta) => existsSync(join(dir, ruta));

const doc = leer("docs/garantias.md");
const frases = doc.split(/(?<=[.!?])\s+|\n+/);
const prometen = frases.filter((f) => /complemento[^.]*\b(instala|incluye|trae|activa)\b[^.]*guardi[aá]n/i.test(f) && !/\bno\b/i.test(f));
assert.deepEqual(prometen, [], "sigue prometiendo el guardián");
assert.ok(frases.some((f) => /guardi[aá]n/i.test(f) && /\b(no|sin|tampoco)\b/i.test(f)), "no dice que el complemento no lo trae");
assert.match(doc, /construir/, "se perdió contenido verdadero");
assert.equal(leer("manifiesto.json").includes('"hooks": []'), true, "se cambió el manifiesto en vez del documento");

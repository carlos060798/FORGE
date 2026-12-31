// @ts-check
/**
 * E6-07: CONTRIBUTING.md explica cómo aportar un adaptador de otra herramienta de código, con un caso de conformidad
 * obligatorio y la regla para subir o bajar una herramienta de nivel. Todo archivo que cita tiene que existir.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "./helpers.js";

const leer = (/** @type {string} */ f) => readFileSync(join(ROOT, f), "utf8").replace(/\r\n/g, "\n");
const seccion = (/** @type {string} */ archivo, /** @type {string} */ titulo) => new RegExp(`^## ${titulo}[^\\n]*\\n([\\s\\S]*?)(?=^## |^---|(?![\\s\\S]))`, "m").exec(leer(archivo))?.[1] ?? "";
const apartado = () => seccion("CONTRIBUTING.md", "Cómo aportar un adaptador");

test("el apartado existe y exige un caso de conformidad", () => {
  const t = apartado();
  assert.ok(t, "falta «## Cómo aportar un adaptador» en CONTRIBUTING.md");
  assert.match(t, /caso de conformidad/i);
  assert.match(t, /obligatorio/i);
});

test("la regla de subida y bajada está en MAINTAINERS.md y CONTRIBUTING.md la enlaza sin copiarla", () => {
  const regla = seccion("MAINTAINERS.md", "Regla de subida y bajada");
  assert.ok(regla, "falta «## Regla de subida y bajada» en MAINTAINERS.md");
  assert.match(regla, /propuesta: la confirma quien mantiene/i);
  for (const nivel of ["Documentación", "Simulación", "Real"]) assert.ok(regla.includes(`**${nivel}**`), nivel);
  assert.match(regla, /\*\*Sube\*\*/);
  assert.match(regla, /\*\*Baja\*\*/);
  assert.match(apartado(), /\]\([^)]*MAINTAINERS\.md#regla-de-subida-y-bajada\)/); // con dirección completa: el archivo no viaja en el paquete
  assert.doesNotMatch(leer("CONTRIBUTING.md"), /\*\*(Sube|Baja)\*\*/);
});

test("los archivos que cita existen", () => {
  const rutas = [...apartado().matchAll(/`((?:core|tests|docs|scripts)\/[\w./-]+)`/g)].map((m) => m[1]);
  assert.ok(rutas.length >= 5, rutas.join());
  for (const r of rutas) assert.ok(existsSync(join(ROOT, r)), `no existe ${r}`);
});

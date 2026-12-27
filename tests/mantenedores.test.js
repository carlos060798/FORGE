// @ts-check
/** Informe 540, 3.3 (E0-03): cada herramienta del registro tiene un estado en MAINTAINERS.md y figura en docs/ANFITRIONES.md. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PERFILES } from "../core/enrutador/perfiles.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string[]} */ ...r) => readFileSync(join(RAIZ, ...r), "utf8");

test("cada herramienta del registro aparece con un estado y coincide con docs/ANFITRIONES.md", () => {
  const estados = new Map([...leer("MAINTAINERS.md").matchAll(/^\| `([a-z]+)` \| (mantenido|experimental|sin mantener) \|/gm)].map((m) => [m[1], m[2]]));
  assert.deepEqual([...estados.keys()].sort(), Object.keys(PERFILES).sort());
  const anfitriones = leer("docs", "ANFITRIONES.md");
  for (const clave of estados.keys()) assert.ok(anfitriones.includes(`\`${clave}\``), `docs/ANFITRIONES.md no nombra ${clave}`);
  // Las dos objetivo nunca quedan sin mantener; y sin sesión real ninguna se da por «mantenido»
  for (const clave of ["claude", "codex"]) assert.equal(estados.get(clave), "experimental", clave);
  assert.ok(![...estados.values()].includes("mantenido"));
});

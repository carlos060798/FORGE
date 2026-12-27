// @ts-check
/** `fragua verificar --help` lista cada opción que la orden admite: se leen de cli/verificar.js, no de una lista a mano. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

test("`verificar --help` lista todas las opciones que admite", () => {
  const fuente = readFileSync(join(RAIZ, "cli", "verificar.js"), "utf8");
  const opciones = [...fuente.matchAll(/^const (?:CON_VALOR|BOOLEANAS) = new Set\(\[([^\]]*)\]\);/gm)]
    .flatMap((m) => [...m[1].matchAll(/'([^']+)'/g)].map((x) => x[1]));
  assert.ok(opciones.includes("criterios") && opciones.includes("capturas"), "no se leyeron las opciones del código");
  const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "verificar", "--help"], { encoding: "utf8", timeout: 60_000 });
  assert.equal(r.status, 0, r.stderr);
  const faltan = opciones.filter((o) => !new RegExp(`--${o}(?![a-z-])`).test(r.stdout));
  assert.deepEqual(faltan, [], `la ayuda no lista: ${faltan.join(", ")}`);
});

test("la ayuda completa nombra `--capturas` y no dice que la marca vaya siempre sin captura", () => {
  const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "help", "--todo"], { encoding: "utf8", timeout: 60_000 });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /--pantalla-vista \[--capturas/);
  assert.doesNotMatch(r.stdout, /viste la pantalla \(sin captura\)/);
});

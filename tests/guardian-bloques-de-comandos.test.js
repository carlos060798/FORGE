// @ts-check
/**
 * Spec 2026-12-05-guardian-falsos-positivos-de-comandos: los bloques de terminal de la comprobación de una app recién
 * creada y de la creación del paquete de exportación no los detiene el guardián, sin tocar sus reglas; y las mismas
 * protecciones siguen deteniendo lo que detenían.
 */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";
import { bloquesBash } from "./ayudas/guiones-falsos.js";

const RAIZ = join(fileURLToPath(import.meta.url), "..", "..");
const bloques = (/** @type {string} */ f) => bloquesBash(readFileSync(join(RAIZ, f), "utf8"));

for (const f of ["commands/sdd.crear-app.md", "commands/sdd.exportar.md", "anfitriones/claude/commands/sdd.crear-app.md", "anfitriones/claude/commands/sdd.exportar.md"]) {
  test(`CA-001: ningún bloque de ${f} lo detiene el guardián`, () => {
    const b = bloques(f);
    assert.ok(b.length > 0);
    for (const x of b) assert.equal(evaluarComando(x), null, x.slice(0, 200));
  });
}

test("CA-002: el programa que crea el paquete no lee los campos de aprobación (los lee el paso que no escribe)", () => {
  const crea = bloques("commands/sdd.exportar.md").find((x) => x.includes("forge-bundle"));
  assert.ok(crea);
  assert.doesNotMatch(crea, /spec_aprobado|pipeline_step/);
});

test("CA-003: las reglas siguen deteniendo lo que detenían", () => {
  const detenidos = [
    // cd que no se resuelve y escritura relativa
    'cd "$APP_DIR" && echo x > package.json',
    'cd "$(pwd)/$X" && npm test > salida.txt',
    // un programa que escribe y nombra los campos de aprobación
    "node -e \"const fs=require('fs');const e=JSON.parse(fs.readFileSync('.sdd/estado.json'));e.pipeline_step='done';fs.writeFileSync('.sdd/estado.json',JSON.stringify(e))\"",
    "node -e \"require('fs').writeFileSync('.sdd/estado.json','{\\\"spec_aprobado\\\":true}')\"",
    "echo '{\"spec_aprobado\":true}' > .sdd/estado.json",
    "echo '{\"pipeline_step\":\"done\"}' > ./.sdd/../.sdd/estado.json",
  ];
  // Como el guardián: las rutas se normalizan contra el proyecto
  const opc = { aRelativa: (/** @type {string} */ r) => posix.normalize(r.replaceAll("\\", "/")) };
  for (const c of detenidos) assert.notEqual(evaluarComando(c, opc), null, c);
});

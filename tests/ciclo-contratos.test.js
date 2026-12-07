// @ts-check
/**
 * Contratos de salida del ciclo (core/ciclo/contratos.js). Spec 2026-12-06-agnosticismo-y-contexto-medible (CA-005):
 * el contrato del implementador por turnos nombra TODAS las herramientas de su perfil, sin una lista paralela a mano.
 */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { CONTRATO_CODER_TURNOS } from "../core/ciclo/contratos.js";
import { HERRAMIENTAS_CODER, perfilPorDefecto } from "../core/ciclo/perfiles.js";

test("el contrato por turnos nombra cada herramienta del perfil del implementador (incluida leer_skill)", () => {
  assert.ok(HERRAMIENTAS_CODER.includes("leer_skill"));
  for (const h of HERRAMIENTAS_CODER) assert.match(CONTRATO_CODER_TURNOS, new RegExp("\\b" + h + "\\b"), h);
});

test("coincide con las herramientas del perfil por defecto del implementador y no promete ninguna otra", () => {
  const del_perfil = perfilPorDefecto("coder").herramientas;
  assert.deepEqual([...del_perfil].sort(), [...HERRAMIENTAS_CODER].sort());
  const frase = /con estas herramientas\s+y ninguna otra: ([^.]+)\./.exec(CONTRATO_CODER_TURNOS);
  assert.ok(frase, "la frase de las herramientas existe");
  const nombradas = frase[1].split(/,\s*| y /).map((x) => x.trim()).filter(Boolean);
  assert.deepEqual([...nombradas].sort(), [...HERRAMIENTAS_CODER].sort());
});

test("la lista no está escrita a mano en contratos.js", () => {
  const fuente = readFileSync(new URL("../core/ciclo/contratos.js", import.meta.url), "utf8");
  assert.match(fuente, /HERRAMIENTAS_CODER/);
  assert.doesNotMatch(fuente, /leer_archivo, listar, buscar/);
});

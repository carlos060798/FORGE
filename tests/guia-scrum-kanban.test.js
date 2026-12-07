// @ts-check
/** Spec 2026-12-05-guia-scrum-y-kanban: la guía solo cita lo que existe y dice lo que Fragua no hace. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { PERFILES } from "../core/instalacion/perfiles.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const guia = () => leer("docs/guia-scrum-kanban.md");

test("CA-001-01: dice lo que Fragua no hace", () => {
  const seccion = guia().split("\n## Lo que Fragua no hace\n")[1]?.split("\n## ")[0] ?? "";
  for (const falta of [/tablero/i, /backlog/i, /sprint/i, /estima/i, /trabajo en curso/i]) assert.match(seccion, falta);
});

test("CA-001-02: solo cita órdenes que existen y avisa de las que no son del perfil esencial", () => {
  const texto = guia();
  const cli = leer("cli/index.js");
  const subordenes = [...texto.matchAll(/\bfragua ([a-z][a-z-]*)/g)].map((m) => m[1]);
  assert.ok(subordenes.length > 4);
  for (const s of new Set(subordenes)) assert.ok(cli.includes(`case "${s}"`), `fragua ${s}`);
  const comandos = new Set([...texto.matchAll(/\/(sdd\.[a-zñ-]+[a-zñ])/g)].map((m) => m[1]));
  assert.ok(comandos.size > 3);
  const esenciales = /** @type {readonly string[]} */ (PERFILES.esencial.comandos);
  for (const c of comandos) {
    assert.ok(existsSync(join(ROOT, "commands", `${c}.md`)), c);
    if (esenciales.includes(c)) continue;
    for (const linea of texto.split("\n").filter((l) => l.includes(`/${c}`))) assert.match(linea, /perfil completo/, `${c}: ${linea}`);
  }
});

test("CA-001-03: no confunde los indicadores del ciclo con métricas de flujo ni con DORA", () => {
  const texto = guia();
  assert.match(texto, /no (es|son) (el )?tiempo de ciclo/i);
  assert.match(texto, /no son métricas DORA/i);
});

test("CA-001-04: está en el índice de la documentación", () => {
  assert.ok(leer("docs/0-INDICE.md").includes("(guia-scrum-kanban.md)"));
});

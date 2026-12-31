// @ts-check
/** Proyecto y dependencias mínimas para mirar qué mensaje recibe cada rol del ciclo (E3-02, E3-04, E3-05, D2-04). */

import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";

import { estadoInicial } from "../core/ciclo/estado.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";
import { planner, qa, coder } from "../core/ciclo/nodos.js";
import { crearRecuperador } from "../core/recuperacion/recuperador.js";

export const ESPEC = ".sdd/especificaciones/001-x";
export const NODOS_DE_ROL = { planner, qa, coder };

export function proyecto(/** @type {Record<string, string>} */ archivos = {}) {
  const cwd = realpathSync(mkdtempSync(join(tmpdir(), "ctx-")));
  escribir(cwd, { "package.json": JSON.stringify({ name: "p", type: "module" }), ...archivos });
  return cwd;
}
export function escribir(/** @type {string} */ cwd, /** @type {Record<string, string>} */ archivos) {
  for (const [ruta, texto] of Object.entries(archivos)) {
    mkdirSync(dirname(join(cwd, ruta)), { recursive: true });
    writeFileSync(join(cwd, ruta), texto);
  }
}

const RESPUESTAS = {
  planner: '{"pasos":["uno"],"archivosObjetivo":[]}',
  qa: '```json\n{"archivos":[{"ruta":"tests/a.test.js","contenido":"import \\"node:test\\";\\n"}]}\n```',
  coder: '```json\n{"archivos":[{"ruta":"src/a.js","contenido":"export const a = 1;\\n"}]}\n```',
};

/**
 * Ejecuta un nodo de rol y devuelve lo que devolvió, el mensaje enviado al modelo y los eventos.
 * @param {'planner'|'qa'|'coder'} rol @param {string} cwd @param {Record<string, any>} tarea
 * @param {{ motor?: Record<string, any>, extra?: Record<string, any> }} [o]
 */
export async function ejecutarRol(rol, cwd, tarea, o = {}) {
  const estado = { ...estadoInicial(/** @type {any} */ ({ id: "T1", agente: "desarrollador-backend", prompt: "Haz algo", ...tarea }), { runId: "r1", cwd }) };
  /** @type {any[]} */ const llamadas = [];
  /** @type {any[]} */ const eventos = [];
  const deps = {
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, implementador: "bloque", ...(o.motor ?? {}) } },
    aliasDe: () => "sonnet",
    llamar: async (/** @type {any} */ p) => { llamadas.push(p); return { ok: true, output: RESPUESTAS[rol], inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" }; },
    runner: { test: async () => ({ exitCode: 1, stdout: "", stderr: "falla", timedOut: false, infraError: false, durationMs: 1 }) },
    recuperar: crearRecuperador("archivos"),
    respaldo: { registrar: () => {}, restaurar: () => ({}) },
    log: { append: (/** @type {string} */ type, /** @type {any} */ payload) => eventos.push({ type, payload }) },
    testCmd: "node --test",
    specPath: join(cwd, ESPEC, "spec.md"),
    ...(o.extra ?? {}),
  };
  const parcial = await NODOS_DE_ROL[rol](estado, deps);
  return { parcial, eventos, llamadas, mensaje: String(llamadas[0]?.userPrompt ?? ""), estado };
}

#!/usr/bin/env node
// @ts-check
/**
 * model-registry.js — Nivel de esfuerzo de un agente, en niveles neutrales a proveedor.
 *
 * Spec 2026-12-03-hooks-y-guardian-neutrales (borrador), D8. Este módulo SOLO ALIMENTA OBSERVABILIDAD: `agent-memory.js` lo importa
 * para rellenar `effort_level` (y `provider`) de cada línea de `.sdd/observabilidad/consumo.jsonl`. Ninguna llamada a un modelo se decide
 * aquí: las llamadas reales las hace `core/llm-providers/` con el proveedor que fija quien usa Fragua (`crearProvider`).
 *
 * Por eso no nombra proveedores ni identificadores de modelo ni prefiere a ninguno. El hook del guardián no sabe qué proveedor llama al
 * modelo, así que `provider` se escribe `null` (antes decía «anthropic» sin saberlo).
 *
 * Niveles (los mismos que el motor, core/llm-providers/niveles.js):
 *   alto      → decisiones de arquitectura, revisión, seguridad
 *   medio     → implementación, pruebas, documentación
 *   economico → verificaciones rápidas, formateo
 *
 * El nivel de cada agente es el `nivel:` de su definición en agents/*.md (una prueba comprueba que no se separen).
 */

/** @typedef {"alto" | "medio" | "economico"} Nivel */

/** Los niveles, de más alto a más económico. */
export const NIVELES = Object.freeze(/** @type {const} */ (["alto", "medio", "economico"]));

/**
 * Agentes que piden el nivel alto (el resto, medio). Es el `nivel:` de agents/*.md.
 * @type {ReadonlySet<string>}
 */
const AGENTES_DE_NIVEL_ALTO = new Set(["arquitecto", "asesor-datos", "critico", "product-designer", "revisor", "seguridad"]);

/**
 * Nivel de esfuerzo de un agente.
 * @param {string | null | undefined} agente
 * @returns {Nivel}
 */
export function agentToTier(agente) {
  if (!agente || agente === "main") return "medio";
  return AGENTES_DE_NIVEL_ALTO.has(agente) ? "alto" : "medio";
}

/**
 * Nivel de un agente para el registro de consumo. `provider` es siempre `null`: el guardián no sabe qué proveedor llama al modelo.
 * @param {string | null | undefined} agente
 * @returns {{ provider: null, tier: Nivel }}
 */
export function resolveForAgent(agente) {
  return { provider: null, tier: agentToTier(agente) };
}

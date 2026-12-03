/**
 * shared/sello-guardian.js — sello y verificación de la copia autónoma del guardián.
 *
 * En el repo reexporta la fuente única (core/evidencia/sello-guardian.js). Al copiar el guardián autónomo a
 * `.fragua/guardian/shared/` este archivo se sustituye por una copia de esa fuente, que no importa más que `node:*`
 * (mismo patrón que shared/protegidos.js y shared/guardian-reglas.js).
 */
export * from "../../core/evidencia/sello-guardian.js";

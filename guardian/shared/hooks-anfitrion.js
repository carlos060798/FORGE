/**
 * shared/hooks-anfitrion.js — traducción de los eventos de otras herramientas al contrato de Fragua.
 *
 * En el repo reexporta la fuente única (core/instalacion/hooks-anfitrion.js). Al copiar el guardián autónomo a
 * `.fragua/guardian/shared/` (core/instalacion/guardian-autonomo.js) este archivo se sustituye por una copia de esa
 * fuente, porque la carpeta del proyecto no tiene `core/`. El módulo original no importa nada, así que la copia
 * funciona sola (mismo patrón que shared/protegidos.js y shared/guardian-reglas.js).
 */
export * from "../../core/instalacion/hooks-anfitrion.js";

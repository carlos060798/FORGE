// @ts-check
/**
 * aislamiento-so.js — Interfaz del nivel `aislado-so` (aislamiento de sistema operativo, sin contenedor).
 *
 * Diseño: spec 2026-12-02-aislamiento-sin-docker (borrador) y ADR-47 (propuesta). Alcance de esta versión: spec
 * 2026-12-04-aislamiento-so-declarado. El MECANISMO NO ESTÁ IMPLEMENTADO: exige un paquete opcional y, en Windows, una
 * instalación con elevación que Fragua no hace (D3) y que no se pudo comprobar sin instalar en el sistema. Lo que sí existe:
 *  - el nombre del mecanismo y su texto de límites, para que nunca se presente como un contenedor;
 *  - el techo de garantía (core/modos/garantia.js: `aislamiento: 'aislado-so'` nunca da G2);
 *  - pedirlo detiene la orden con salida 4: nunca se usa el contenedor por defecto en su lugar ni se ejecuta sin aislamiento.
 *
 * Contrato previsto del ejecutor (cuando exista; mismo que SandboxRunner): `test(cwd)` crea la copia con staging.js,
 * ejecuta las tres sondas (red directa falla, escritura fuera de la copia falla, dentro funciona; una sonda que no se puede
 * ejecutar cuenta como fallo), ejecuta el comando dividido sin intérprete con un entorno sin credenciales y devuelve
 * { exitCode, stdout, stderr, timedOut, infraError }. Todo error del mecanismo es infraError.
 */

/** Valores de `sandbox.runtime` que nombran un mecanismo de sistema operativo, no un runtime de Docker. */
export const MECANISMOS_SO = Object.freeze(['srt']);

/** Lo que `aislado-so` NO garantiza (CA-001-03 de la spec de diseño). */
export const LIMITES_AISLADO_SO = Object.freeze({
  es: 'aislamiento de sistema operativo: el código puede leer el equipo fuera de la copia, comparte kernel y no tiene límites de recursos',
  en: 'operating-system isolation: code can read the machine outside the copy, shares the kernel and has no resource limits',
});

/** @param {string|undefined} runtime */
export function esMecanismoSo(runtime) {
  return typeof runtime === 'string' && MECANISMOS_SO.includes(runtime);
}

/** @param {string} runtime */
export function errorAislamientoSoNoDisponible(runtime) {
  return `sandbox.runtime pide "${runtime}", un aislamiento de sistema operativo (nivel aislado-so, sin contenedor). Esta versión de Fragua no lo implementa todavía ` +
    `(diseño: spec 2026-12-02-aislamiento-sin-docker, en borrador): no se ejecutó nada, ni con Docker ni sin aislamiento. ` +
    'Para usar el contenedor, quita sandbox.runtime de .sdd/sdd.config.yaml. ' +
    `/ sandbox.runtime asks for "${runtime}", an operating-system isolation (aislado-so level, no container). This Fragua version does not implement it yet: ` +
    'nothing was run, neither with Docker nor without isolation. To use the container, remove sandbox.runtime from .sdd/sdd.config.yaml.';
}

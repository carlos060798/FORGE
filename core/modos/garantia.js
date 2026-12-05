// @ts-check
/**
 * modos/garantia.js — Nivel de garantía G0-G3 calculado por el código (spec 2026-11-27-nivel-de-garantia-en-evidencia).
 *
 * PURO. Entra una lista de HECHOS que registra el motor (no lo que declara el agente, el proyecto o una opción);
 * sale el nivel, siempre el mínimo de las condiciones (nunca se redondea hacia arriba, CA-002-05):
 *
 *   G0 consultivo  ejecutó el anfitrión, no hubo pruebas del motor, o el proveedor fue `stub`
 *   G1 local       hubo pruebas reales del motor pero falta algo de G2, hay `not_evaluable` o se usó un bypass
 *   G2 aislado     contenedor sin red verificado + rojo→verde comprobado + tope de gasto duro + ningún not_evaluable
 *   G3             exige G2 + firma asimétrica + CI reproducible. NO EXISTE todavía: el código no lo emite (RF-004).
 *
 * Un hecho cuenta solo si vale exactamente `true` (o, en listas, si es una lista): cualquier otro valor es «no consta».
 */

export const GARANTIAS = Object.freeze(['G0', 'G1', 'G2', 'G3']);
/** Todo informe que no produce el motor (skills y comandos en el anfitrión) es G0 por construcción. */
export const GARANTIA_ANFITRION = 'G0';

export const VEREDICTO_CONSULTIVO = Object.freeze({ es: 'consultivo: sin verificar', en: 'advisory: not verified' });
export const FIRMA_LOCAL = Object.freeze({ es: 'firma local, no verificable por terceros', en: 'local signature, not third-party verifiable' });
export const MARCA_STUB = 'STUB — sin modelo real';
/** Marca única de todo lo hecho con el proveedor de pruebas: consola, evidencia legible y respuestas de relleno (C-03). */
export const MARCA_SIN_MODELO_REAL = 'SIN MODELO REAL / NO REAL MODEL';

const NOMBRES = Object.freeze({
  G0: { es: VEREDICTO_CONSULTIVO.es, en: VEREDICTO_CONSULTIVO.en },
  G1: { es: 'local', en: 'local' },
  G2: { es: 'aislado', en: 'isolated' },
  G3: { es: 'verificable por terceros', en: 'third-party verifiable' },
});

/**
 * @typedef {{ ejecutor?: 'motor'|'anfitrion', pruebasEjecutadas?: boolean, aislado?: boolean, rojoVerde?: boolean,
 *   topeDuro?: boolean, noEvaluables?: string[], proveedor?: string|null, bypasses?: string[],
 *   firmaAsimetrica?: boolean, ciReproducible?: boolean, aislamiento?: 'aislado'|'aislado-so'|'local' }} Hechos
 */

/** @param {Hechos} h @returns {'G0'|'G1'|'G2'|'G3'} */
export function calcularGarantia(h) {
  const si = (/** @type {unknown} */ v) => v === true;
  const lista = (/** @type {unknown} */ v) => (Array.isArray(v) ? v : null);
  const noEvaluables = lista(h?.noEvaluables);
  const bypasses = lista(h?.bypasses);
  if (h?.ejecutor !== 'motor' || !si(h.pruebasEjecutadas) || h.proveedor === 'stub' || (bypasses ?? []).includes('stub')) return 'G0';
  // aislado-so (sistema operativo, sin contenedor) nunca es G2: no tiene límites de recursos ni aísla la lectura (C-05)
  const g2 = h.aislamiento !== 'aislado-so' && h.aislamiento !== 'local' && si(h.aislado) && si(h.rojoVerde) && si(h.topeDuro) && noEvaluables !== null && noEvaluables.length === 0 && bypasses !== null && bypasses.length === 0;
  if (!g2) return 'G1';
  // G3 (firma asimétrica + CI reproducible, `h.firmaAsimetrica`/`h.ciReproducible`) no existe todavía: no hay rama que lo devuelva.
  return 'G2';
}

/**
 * Texto legible del nivel. Un informe sin nivel (versión de evidencia 1) dice que no está registrado: nunca G1 o más.
 * @param {string|undefined|null} nivel @param {'es'|'en'} [idioma] @param {{ firmaLocal?: boolean }} [o]
 */
export function textoDeGarantia(nivel, idioma = 'es', o = {}) {
  if (typeof nivel !== 'string' || !GARANTIAS.includes(nivel)) {
    return idioma === 'es' ? 'garantía: no registrada (informe anterior)' : 'assurance: not recorded (older report)';
  }
  const nombre = /** @type {any} */ (NOMBRES)[nivel][idioma];
  const firma = o.firmaLocal === false ? '' : ` · ${FIRMA_LOCAL[idioma]}`;
  const consejo = nivel === 'G0' ? (idioma === 'es' ? ' — ejecuta `fragua verificar` para subir el nivel' : ' — run `fragua verificar` to raise it') : '';
  return `${idioma === 'es' ? 'Garantía' : 'Assurance'}: ${nivel} ${nombre}${firma}${consejo}`;
}

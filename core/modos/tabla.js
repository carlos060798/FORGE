// @ts-check
/**
 * modos/tabla.js — Constantes congeladas de los modos (spec 2026-11-27-modos-de-riesgo-y-persona, ADR-28 en propuesta).
 *
 * Dos ejes independientes:
 *   - riesgo (proyecto, `modo.riesgo` de .sdd/sdd.config.yaml): fija las exigencias;
 *   - persona (estado del usuario, fuera del repo): fija guía y comandos visibles; NUNCA entra en las exigencias.
 *
 * Todo lo de aquí es una constante del paquete, congelada en profundidad: ninguna clave del proyecto ni variable
 * de entorno la modifica (CA-002-04). Sin E/S, sin entorno, sin reloj.
 *
 * Umbrales: todos los números que dependen del modo están en `UMBRALES_NV` y son propuestas SIN DATOS [NV]
 * (spec §11): se calibran tras los pilotos. Cambiarlos aquí es el único sitio.
 */

/** @template T @param {T} o @returns {Readonly<T>} */
function congelar(o) {
  if (o && typeof o === 'object' && !Object.isFrozen(o)) {
    for (const v of Object.values(o)) congelar(v);
    Object.freeze(o);
  }
  return o;
}

/** Eje A, en orden de menor a mayor exigencia. */
export const RIESGOS = congelar(/** @type {const} */ (['prototipo', 'personal', 'mvp', 'producto', 'plataforma']));
/** @typedef {typeof RIESGOS[number]} Riesgo */

/** Sin `modo:` en el proyecto: el recorrido actual (decisión por delegación, spec §11, pendiente de ratificar). */
export const RIESGO_POR_DEFECTO = /** @type {Riesgo} */ ('personal');

/** Aceptados por el resolver pero sin puertas completas (spec §6.1). */
export const RIESGOS_NO_SOPORTADOS = congelar(/** @type {Riesgo[]} */ (['producto', 'plataforma']));

/** Nombres legibles (es/en). */
export const NOMBRES_RIESGO = congelar({
  prototipo: { es: 'Boceto', en: 'Sketch' },
  personal: { es: 'Herramienta personal', en: 'Personal tool' },
  mvp: { es: 'MVP serio', en: 'Real MVP' },
  producto: { es: 'Producto en marcha', en: 'Running product' },
  plataforma: { es: 'Plataforma', en: 'Platform' },
});

/** Eje B. */
export const PERSONAS = congelar(/** @type {const} */ (['guiado', 'individual', 'experto', 'equipo']));
/** @typedef {typeof PERSONAS[number]} Persona */
export const PERSONA_POR_DEFECTO = /** @type {Persona} */ ('individual');

/** Lista cerrada de `modo.datos` (CA-004-01). */
export const DATOS = congelar(/** @type {const} */ (['personales', 'pagos', 'auth', 'borrado', 'publico', 'mensajeria']));
/** @typedef {typeof DATOS[number]} Dato */
/** Disparadores que exigen al menos `mvp` (RF-007). Los demás se registran pero no suben el modo por sí solos. */
export const DATOS_QUE_EXIGEN_MVP = congelar(/** @type {Dato[]} */ (['personales', 'pagos', 'auth', 'publico']));

/**
 * Campos de las exigencias efectivas y su orden («más estricto» = mayor):
 *   orden    → posición en `orden` (el último es el más estricto)
 *   mayor    → número mayor es más estricto
 *   menor    → número menor es más estricto (topes)
 *   booleano → true (exigido) es más estricto
 *   conjunto → superconjunto es más estricto (se resuelve por unión)
 * `clave` es la clave del proyecto que lo alimenta, para los avisos; `aplicado` dice qué lector lo hace cumplir hoy.
 */
export const CAMPOS = congelar({
  mutacion: { tipo: 'orden', orden: ['no', 'informar', 'exigir'], clave: 'motor.mutacion', aplicado: 'core/ciclo/config.js' },
  mutacion_minima: { tipo: 'mayor', clave: 'motor.mutacion_minima', aplicado: 'core/ciclo/config.js' },
  // E1-01 (P10): los otros cuatro umbrales de la medición por mutación; menos alteraciones, menos archivos, menos
  // concluyentes o menos tiempo es una medición más floja, así que el proyecto solo puede subirlos
  mutacion_max: { tipo: 'mayor', clave: 'motor.mutacion_max', aplicado: 'core/ciclo/config.js' },
  mutacion_max_archivos: { tipo: 'mayor', clave: 'motor.mutacion_max_archivos', aplicado: 'core/ciclo/config.js' },
  mutacion_min_concluyentes: { tipo: 'mayor', clave: 'motor.mutacion_min_concluyentes', aplicado: 'core/ciclo/config.js' },
  mutacion_timeout_s: { tipo: 'mayor', clave: 'motor.mutacion_timeout_s', aplicado: 'core/ciclo/config.js' },
  tope_proyecto_usd: { tipo: 'menor', clave: 'presupuesto.tope_usd', aplicado: 'core/ciclo/config.js (techo de lo que el proyecto declara; el entorno del usuario lo sube como hoy)' },
  puertas_obligatorias: { tipo: 'conjunto', clave: 'puertas.*', aplicado: 'core/puertas/config.js' },
  // Reservado para la spec «aislamiento-opcional» (modo directo, sin Docker): `directo` < `contenedor`. Hoy solo
  // se aplica `contenedor` (prohíbe `motor.modo: clasico`); `directo` no existe todavía como camino del motor.
  aislamiento: { tipo: 'orden', orden: ['directo', 'contenedor'], clave: 'motor.modo', aplicado: 'core/ciclo/config.js (solo contenedor ⇒ sin clásico)' },
  piso_nivel_qa: { tipo: 'orden', orden: ['ninguno', 'economico', 'medio', 'alto'], clave: 'motor.nivel_maximo', aplicado: 'core/ciclo/config.js (CA-008-02; la degradación por gasto, CA-008-01, aún no)' },
  aprobacion_plan: { tipo: 'booleano', clave: '(sin clave del proyecto)', aplicado: null },
  tope_duro: { tipo: 'booleano', clave: '(sin clave del proyecto)', aplicado: null },
});
/** @typedef {keyof typeof CAMPOS} Campo */

/** Umbrales propuestos sin datos [NV] (spec §11): un solo sitio. */
export const UMBRALES_NV = congelar({
  /** `motor.mutacion_minima` mínima por modo con `mutacion: exigir`. Propuesta 0,5 / 0,6 / 0,7. */
  mutacion_minima: { prototipo: 0, personal: 0, mvp: 0.5, producto: 0.6, plataforma: 0.7 },
  /** Piso de nivel de modelo del rol `qa` desde mvp. Propuesta «qa ≥ medio». */
  piso_nivel_qa: 'medio',
  /** Techo del tope de gasto que puede declarar un archivo del proyecto (igual que TOPE_POR_DEFECTO_USD de hoy). */
  tope_proyecto_usd: 2.0,
});

/**
 * @typedef {{ mutacion: 'no'|'informar'|'exigir', mutacion_minima: number, mutacion_max: number, mutacion_max_archivos: number,
 *   mutacion_min_concluyentes: number, mutacion_timeout_s: number, tope_proyecto_usd: number,
 *   puertas_obligatorias: readonly string[], aislamiento: 'directo'|'contenedor',
 *   piso_nivel_qa: 'ninguno'|'economico'|'medio'|'alto', aprobacion_plan: boolean, tope_duro: boolean }} Exigencias
 */

/** Suelo del núcleo: lo que ningún modo, archivo ni entorno baja (aplica también a `prototipo`). */
export const SUELO_NUCLEO = congelar(/** @type {Exigencias} */ ({
  mutacion: 'no',
  mutacion_minima: 0,
  // Los valores de fábrica de core/ciclo/config.js (POR_DEFECTO.motor): ningún proyecto los baja
  mutacion_max: 10,
  mutacion_max_archivos: 5,
  mutacion_min_concluyentes: 3,
  mutacion_timeout_s: 300,
  tope_proyecto_usd: UMBRALES_NV.tope_proyecto_usd,
  puertas_obligatorias: [],
  aislamiento: 'directo',
  piso_nivel_qa: 'ninguno',
  aprobacion_plan: false,
  tope_duro: true,
}));

/** @param {Partial<Exigencias>} o @returns {Exigencias} */
const sobreSuelo = (o) => /** @type {Exigencias} */ ({ ...SUELO_NUCLEO, ...o });

const MVP = /** @type {Partial<Exigencias>} */ ({
  mutacion: 'exigir',
  puertas_obligatorias: ['seguridad'],
  aislamiento: 'contenedor',
  piso_nivel_qa: /** @type {any} */ (UMBRALES_NV.piso_nivel_qa),
  aprobacion_plan: true,
});

/**
 * Mínimos por modo. Nota: en `personal` el mínimo de `mutacion` es `no` (el valor POR DEFECTO sigue siendo
 * `informar`, de core/ciclo/config.js): así un proyecto sin `modo:` se comporta exactamente como hoy (CA-001-04).
 */
export const MINIMOS = congelar(/** @type {Record<Riesgo, Exigencias>} */ ({
  prototipo: sobreSuelo({ mutacion_minima: UMBRALES_NV.mutacion_minima.prototipo }),
  personal: sobreSuelo({ mutacion_minima: UMBRALES_NV.mutacion_minima.personal }),
  mvp: sobreSuelo({ ...MVP, mutacion_minima: UMBRALES_NV.mutacion_minima.mvp }),
  producto: sobreSuelo({ ...MVP, mutacion_minima: UMBRALES_NV.mutacion_minima.producto }),
  plataforma: sobreSuelo({ ...MVP, mutacion_minima: UMBRALES_NV.mutacion_minima.plataforma }),
}));

/**
 * Exigencias de §6.3 que NO hace cumplir el código de esta entrega: salen como `falta` (RF-006), nunca como cumplidas.
 */
export const PENDIENTES_POR_MODO = congelar(/** @type {Record<Riesgo, string[]>} */ ({
  prototipo: ['etiqueta PROTOTIPO en la plantilla inicial'],
  personal: ['checklist de RNF', 'copia de datos antes de cambios'],
  mvp: ['seguridad: SCA', 'cobertura informada', 'trazabilidad exigida', 'revisión independiente (IA local)', 'plan aprobado (solo prompt)', 'piso de modelo en la degradación por gasto', 'rollback documentado, dev≠prod'],
  producto: ['todo lo de mvp', 'SAST', 'revisión humana obligatoria', 'umbral de cobertura', 'runbook'],
  plataforma: ['todo lo de producto', 'SBOM', 'CODEOWNERS', 'contratos versionados', 'DR'],
}));

/** Marcas de texto obligatorias (bilingües donde la spec lo pide). */
export const MARCAS = congelar({
  prototipo: 'PROTOTIPO — no usar con datos reales',
  noSoportado: 'modo no soportado: puertas parciales',
  rebajado: (/** @type {{ de: string, a: string, motivo: string, cuando: string }} */ r) => `modo rebajado: de ${r.de} a ${r.a}, motivo: ${r.motivo}, fecha: ${r.cuando}`,
});

/**
 * Códigos de salida propios (spec CA-001-01, CA-004-02, CA-005-01, CA-008-01/02). [NV: asignados por delegación,
 * pendientes de ratificar]. Distintos de los demás de `fragua run` (0/1/3/4, 5 sin runner, 6 sin clave): por eso
 * empiezan en 7. `SALIDA` de core/engine-cli.js los incluye.
 */
export const CODIGOS_SALIDA_MODO = congelar({
  CONFIGURACION: 7,
  RIESGO_NO_DECLARADO: 8,
  BAJADA_SIN_APROBAR: 9,
  PISO_MODELO: 10,
});

/** Posición de un riesgo (−1 si no es válido). @param {unknown} r */
export const rangoRiesgo = (r) => RIESGOS.indexOf(/** @type {any} */ (r));

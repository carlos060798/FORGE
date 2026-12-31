/**
 * resultado.js — Forma estable del resultado de `fragua verificar` (spec 2026-10-13-verificar-sin-modelo)
 *
 * El veredicto lo da el código de salida de las pruebas y reglas fijas, nunca un modelo (Principio VI).
 * Toda cadena que sale hacia fuera (comando, salida de las pruebas, avisos) se redacta antes.
 */

import { cola, redactar } from '../ciclo/redactar.js';
import { AVISO_ADVERSARIO } from './mutacion.js';
import { explicar } from '../lenguaje-claro.js';
import { textoDeGarantia, MARCA_SIN_MODELO_REAL } from '../modos/garantia.js';
import { clasificarFalloDocker } from '../sandbox/diagnostico.js';

/** Versión del formato del objeto; sube si cambia algún campo. */
export const FORMATO = 1;

/** Tope de la salida de las pruebas que se incluye en el resultado. */
export const SALIDA_MAX_BYTES = 8192;

/** @typedef {'pasa'|'falla'|'sin_pruebas'|'infraestructura'|'no_verificable'|'ocupado'} Veredicto */

/**
 * Mismos códigos que `fragua run` (core/engine-cli.js SALIDA). OCUPADO (contrato 1.6, E1-10): otra verificación del mismo
 * proyecto está en curso. Es el 16 porque del 0 al 15 ya tienen dueño en `run` (13 y 14 los usa Node).
 */
export const CODIGOS = { OK: 0, FALLO: 1, SIN_AISLAMIENTO: 4, SIN_LENGUAJE: 5, OCUPADO: 16 };

/** @type {Record<Veredicto, number>} */
const CODIGO_POR_VEREDICTO = {
  pasa: CODIGOS.OK,
  falla: CODIGOS.FALLO,
  sin_pruebas: CODIGOS.FALLO,        // cero pruebas ejecutadas no es éxito
  infraestructura: CODIGOS.SIN_AISLAMIENTO,
  // Sin lenguaje cubierto: no se ejecutó nada; ni «falla» (1) ni «sin aislamiento» (4). Mismo significado que el 5 de `run`
  no_verificable: CODIGOS.SIN_LENGUAJE,
  // No se ejecutó nada porque otra verificación del proyecto tiene el candado. Reintentable; no es un fallo del entorno
  ocupado: CODIGOS.OCUPADO,
};

/** Todos los veredictos que puede emitir `verificar`; la prueba del contrato los recorre uno a uno. */
export const VEREDICTOS = Object.freeze(/** @type {Veredicto[]} */ (Object.keys(CODIGO_POR_VEREDICTO)));

/**
 * @param {Veredicto} veredicto
 * @returns {number} código de salida del proceso
 */
export function codigoDeSalida(veredicto) {
  return CODIGO_POR_VEREDICTO[veredicto] ?? CODIGOS.FALLO;
}

/** Forma de `motivoCodigo` (la misma que exige el esquema). */
export const MOTIVO_CODIGO = /^[a-z][a-z0-9_]{0,63}$/;

/**
 * @param {{
 *   veredicto: Veredicto,
 *   motivo?: string|null,
 *   codigoPruebas?: number|null,
 *   comando?: string|null,
 *   lenguaje?: string|null,
 *   imagen?: string|null,
 *   duracionMs?: number,
 *   cortePorTiempo?: boolean,
 *   cortePorMemoria?: boolean,
 *   salida?: string,
 *   avisos?: string[],
 *   mutacion?: Record<string, any>|null,
 *   puertas?: Record<string, any>|null,
 *   rojoVerde?: Record<string, any>|null,
 *   motivoCodigo?: string|null,
 *   avisosGraves?: import('./graves.js').AvisoGrave[],
 * }} datos
 * `motivoCodigo` (1.6): motivo para máquinas, lista ABIERTA de palabras en minúscula con guion bajo; el consumidor ignora
 * las que no conoce. Solo sale cuando hay uno.
 */
export function crearResultado(datos) {
  const veredicto = datos.veredicto;
  return {
    formato: FORMATO,
    veredicto,
    codigoSalida: codigoDeSalida(veredicto),
    // El motivo puede venir de la salida de un proceso (stderr): se redacta como todo lo que sale
    motivo: datos.motivo == null ? null : redactar(String(datos.motivo)),
    ...(typeof datos.motivoCodigo === 'string' && MOTIVO_CODIGO.test(datos.motivoCodigo) ? { motivoCodigo: datos.motivoCodigo } : {}),
    codigoPruebas: datos.codigoPruebas ?? null,
    comando: datos.comando == null ? null : redactar(datos.comando),
    lenguaje: datos.lenguaje ?? null,
    imagen: datos.imagen ?? null,
    duracionMs: Math.max(0, Math.round(datos.duracionMs ?? 0)),
    cortePorTiempo: datos.cortePorTiempo === true,
    cortePorMemoria: datos.cortePorMemoria === true,
    // `cola` redacta ANTES de recortar: un secreto partido por el recorte no pasa
    salida: cola(datos.salida ?? '', SALIDA_MAX_BYTES),
    avisos: (datos.avisos ?? []).map((a) => redactar(String(a))),
    // 1.10: solo si hay alguno. Con uno y sin que una persona lo acepte, el veredicto no puede ser «pasa» (./graves.js)
    ...(datos.avisosGraves?.length ? { avisosGraves: datos.avisosGraves.map((g) => ({ codigo: g.codigo, detalle: redactar(g.detalle), archivos: g.archivos.map((a) => redactar(a)) })) } : {}),
    // null si no se pidió --mutacion; con --mutacion es siempre un objeto (core/verificar/mutacion.js)
    mutacion: datos.mutacion ?? null,
    // Bloque opcional (core/puertas): SOLO si el proyecto declara puertas. Sin sección, el resultado es el de siempre.
    ...(datos.puertas ? { puertas: sanearPuertas(datos.puertas) } : {}),
    // Solo con --rojo-desde (C-04): informativo; el hecho que sube la garantía no se lee de aquí
    ...(datos.rojoVerde ? { rojoVerde: {
      referencia: redactar(String(datos.rojoVerde.referencia)), comprobado: datos.rojoVerde.comprobado === true, rojo: String(datos.rojoVerde.rojo),
      codigoRojo: typeof datos.rojoVerde.codigoRojo === 'number' ? datos.rojoVerde.codigoRojo : null,
      revertidos: (datos.rojoVerde.revertidos ?? []).map((/** @type {string} */ x) => redactar(String(x))),
      quitados: (datos.rojoVerde.quitados ?? []).map((/** @type {string} */ x) => redactar(String(x))),
      motivo: datos.rojoVerde.motivo == null ? null : redactar(String(datos.rojoVerde.motivo)),
      // 1.9: cuántas veces se repitió, qué pruebas lo demuestran y qué pasó con los errores puestos a propósito
      ...(datos.rojoVerde.pasadas ? { pasadas: datos.rojoVerde.pasadas } : {}),
      ...(datos.rojoVerde.pruebas ? { pruebas: datos.rojoVerde.pruebas.map((/** @type {string} */ x) => redactar(String(x)).slice(0, 200)) } : {}),
      ...(datos.rojoVerde.medida ? { medida: datos.rojoVerde.medida } : {}),
    } } : {}),
    // Con --registrar: { id, archivo } o { error }; null si no se pidió
    registro: /** @type {null | { id?: string, archivo?: string, garantia?: string, sinModeloReal?: boolean, error?: string }} */ (null),
  };
}

/** El código 0 no basta para afirmar que pasaron pruebas si la salida no nombra ninguna. Avisa y quita la garantía; no cambia el veredicto. */
export const SIN_RESUMEN = 'La orden de pruebas terminó bien, pero en su salida no se reconoce ninguna prueba ejecutada: comprueba que la orden las ejecuta.';

/**
 * E2-04: la línea «no comprobado». Todo veredicto dice lo que NO afirma, también el que pasa.
 * @param {Record<string, any>} r  el resultado ya juzgado, con `autorPruebas`
 * @param {{ forzados?: number, rojoMedido?: boolean }} [o]  `rojoMedido`: el rojo quedó demostrado aunque otra medición cambie el veredicto; `forzados`: avances forzados que constan en `.sdd/estado.json`
 * @returns {string[]}
 */
export function loNoComprobado(r, o = {}) {
  const l = [];
  if (r.codigoPruebas === null) l.push('No se ejecutó ninguna prueba.');
  if (r.rojoVerde?.comprobado !== true && o.rojoMedido !== true) l.push('Que las pruebas fallen sin el cambio (usa --rojo-desde <ref>).');
  if (r.mutacion?.concluyente !== true) l.push(r.rojoVerde?.medida?.probados > 0 ? 'Si las pruebas detectan más errores que los pocos que se prueban solos (usa --mutacion: tarda más).' : 'Si las pruebas detectan errores (usa --mutacion).');
  if (r.puertas?.ejecutadas !== true) l.push(r.puertas ? 'Las puertas declaradas: no se ejecutaron.' : 'Tipos, linter, seguridad y cobertura: no hay puertas declaradas.');
  if (r.autorPruebas?.estado !== 'verificado') l.push(r.autorPruebas?.estado === 'declarado' ? 'Quién escribió las pruebas: solo está declarado.' : 'Quién escribió las pruebas.');
  if (r.rojoVerde?.medida && !r.rojoVerde.medida.sinEjecutar) l.push('Qué líneas de tu cambio ejecutan las pruebas: este ejecutor no lo dice sin instalar algo más.');
  if (r.aceptacion) l.push(`Los avisos graves que aceptó una persona (${r.avisosGraves.length}): Fragua no comprobó que su motivo sea cierto.`);
  if (r.sinAislar && r.codigoPruebas !== null) l.push('Que las pruebas se ejecutaran aisladas: corrieron en tu equipo, con tus permisos, tus archivos y la red.');
  if (o.forzados) l.push(`Los pasos del proyecto que se avanzaron a la fuerza (${o.forzados}): se saltaron sus comprobaciones.`);
  if (r.ejemplos?.procedencia === 'autor') l.push('Que el resultado sea el que esperaba otra persona: ningún ejemplo acordado antes del cambio lo respalda (fragua ejemplos).');
  l.push('Si tu asistente hizo lo que dijo: el código de salida del programa que escribió el código no cuenta como evidencia.');
  l.push('Que el código haga lo que querías y que alguien lo haya revisado.');
  return l;
}

/**
 * Copia del bloque `puertas` con todo texto redactado y acotado: lo que sale hacia fuera pasa siempre por aquí.
 * @param {Record<string, any>} p
 */
function sanearPuertas(p) {
  return {
    declaradas: (p.declaradas ?? []).map((/** @type {any} */ d) => ({ nombre: String(d.nombre), comando: redactar(String(d.comando)) })),
    topes: p.topes,
    ejecutadas: p.ejecutadas === true,
    motivo: p.motivo == null ? null : redactar(String(p.motivo)),
    resultados: (p.resultados ?? []).map((/** @type {any} */ r) => ({
      nombre: String(r.nombre), comando: redactar(String(r.comando)), categoria: String(r.categoria),
      codigoSalida: typeof r.codigoSalida === 'number' ? r.codigoSalida : null,
      duracionMs: Math.max(0, Math.round(Number(r.duracionMs) || 0)),
      salida: cola(String(r.salida ?? ''), SALIDA_MAX_BYTES),
      motivo: r.motivo == null ? null : redactar(String(r.motivo)),
    })),
  };
}

/**
 * El motivo para una persona. Sin Docker se dice la causa en una línea y qué hacer en otra, sin el error crudo del sistema; el
 * motivo guardado en los datos no cambia. Solo presenta: el veredicto ya está decidido.
 * @param {{ veredicto: string, motivo: string|null }} r
 * @returns {string[]}
 */
export function lineasDelMotivo(r) {
  const motivo = String(r.motivo);
  if (r.veredicto !== 'infraestructura' || !motivo.startsWith('Docker no está disponible')) return [`Motivo: ${motivo}`];
  const { causa } = clasificarFalloDocker(motivo);
  // La tabla de garantías solo la pide `fragua comprobar`
  const comprobar = Boolean(/** @type {any} */ (r).garantias);
  const orden = comprobar ? 'fragua comprobar' : 'fragua verificar';
  return [...lineasSinDocker(motivo, causa, orden), ...(comprobar ? [SIN_DOCKER] : [])];
}

/** La otra salida cuando no hay Docker, sin quitarle importancia. Solo se nombra: nunca se toma sola. */
const SIN_DOCKER = 'Sin Docker también puedes: fragua comprobar --sin-aislar ejecuta tus pruebas en este equipo, SIN AISLAR: con tus permisos, tus archivos y la red. Solo con código en el que confíes; lo decides tú, con un código en tu terminal.';

/** @param {string} motivo @param {string|null} causa @param {string} orden @returns {string[]} */
function lineasSinDocker(motivo, causa, orden) {
  if (causa === 'no_instalado') return ['Motivo: Docker no está disponible: no está instalado.', `Qué hacer: instala Docker Desktop (https://www.docker.com/products/docker-desktop/) y repite ${orden}.`];
  if (causa === 'no_arrancado') return ['Motivo: Docker no está disponible: está instalado pero parado.', `Qué hacer: arranca Docker (en Windows, abre Docker Desktop y espera a «Engine running») y repite ${orden}.`];
  if (causa === 'sin_permisos') return ['Motivo: Docker no está disponible: tu usuario no tiene permiso para usarlo.', `Qué hacer: añade tu usuario al grupo de Docker («docker-users» en Windows, «docker» en Linux), vuelve a iniciar sesión y repite ${orden}.`];
  return [`Motivo: ${motivo}`, `Qué hacer: comprueba que \`docker version\` responde y repite ${orden}.`];
}

/** Motivos que no son un fallo de las pruebas ni del cambio: no se pudo saber. Cuentan como fallo (código 1). */
const NO_CONCLUYENTES = new Set(['pruebas_cortadas', 'cambio_sin_reponer', 'original_no_disponible', 'rojo_no_concluyente', 'resultado_inestable', 'salida_no_reconocida', 'no_medido', 'bloqueo_no_respetado']);

/**
 * «falla» reúne casos distintos con el mismo código de salida; el título dice cuál es. No cambia el veredicto.
 * @param {ReturnType<typeof crearResultado>} r
 */
function tituloDeFallo(r) {
  if (r.codigoPruebas === null && !r.cortePorTiempo && !r.cortePorMemoria) return 'FALLA: no se ejecutó ninguna prueba.';
  if (r.codigoPruebas !== 0) return 'FALLA: las pruebas no pasan.';
  const puertas = /** @type {any} */ (r).puertas;
  if (puertas?.resultados.some((/** @type {any} */ p) => p.categoria !== 'pass')) return 'FALLA: las pruebas pasan, pero una puerta del proyecto no.';
  const deEjemplos = /** @type {Record<string, string>} */ ({
    ejemplo_incumplido: 'NO CUMPLE LO ACORDADO: las pruebas pasan, pero el código no da el resultado de un ejemplo.',
    ejemplos_cambiados: 'NO CONCLUYENTE: las pruebas pasan, pero cambiaron ejemplos que una persona había firmado (cuenta como fallo).',
    ejemplo_sin_resultado: 'NO CONCLUYENTE: las pruebas pasan, pero no se pudo comprobar un ejemplo (cuenta como fallo).',
  })[String(/** @type {any} */ (r).motivoCodigo)];
  if (deEjemplos) return deEjemplos;
  if (/** @type {any} */ (r).motivoCodigo === 'avisos_graves') return 'NO CONCLUYENTE: las pruebas pasan, pero hay avisos graves (cuenta como fallo).';
  if (NO_CONCLUYENTES.has(String(/** @type {any} */ (r).motivoCodigo))) return 'NO CONCLUYENTE: las pruebas pasan, pero no se pudo saber si demuestran el cambio (cuenta como fallo).';
  return 'NO DEMOSTRADO: las pruebas pasan, pero no demuestran el cambio (cuenta como fallo).';
}

/** Va delante de cualquier título de una comprobación sin contenedor. @param {any} r */
export const marcaSinAislar = (r) => (r.sinAislar ? 'SIN AISLAR · ' : '');

/** El título: qué pasó, en una línea. @param {any} r @returns {string} */
export function tituloDe(r) {
  if (r.sinAislar) {
    if (r.veredicto === 'pasa') return `${marcaSinAislar(r)}PASA${r.aceptacion ? ', CON AVISOS GRAVES ACEPTADOS POR UNA PERSONA' : ''}: las pruebas pasan en tu equipo.`;
    if (r.veredicto === 'infraestructura') return `${marcaSinAislar(r)}INFRAESTRUCTURA: no se pudieron ejecutar las pruebas en tu equipo.`;
  }
  return marcaSinAislar(r) + /** @type {Record<string, string>} */ ({
    pasa: r.aceptacion ? 'PASA, CON AVISOS GRAVES ACEPTADOS POR UNA PERSONA: las pruebas pasan en el contenedor aislado.' : 'PASA: las pruebas pasan en el contenedor aislado.',
    falla: tituloDeFallo(r),
    sin_pruebas: 'SIN PRUEBAS: no se ejecutó ninguna prueba (no cuenta como éxito).',
    infraestructura: 'INFRAESTRUCTURA: no se pudo ejecutar el aislamiento; no se ejecutó nada en tu equipo.',
    ocupado: 'OCUPADO: ya hay otra verificación de este proyecto en curso; no se ejecutó nada. Espera a que termine y repite.',
    no_verificable: 'NO VERIFICABLE: no se reconoce un lenguaje que se pueda verificar en aislamiento (ver el motivo debajo); no se ejecutó nada (no es que tus pruebas fallen).',
  })[r.veredicto];
}

/** De cuándo y de quién es un ejemplo. @type {Record<string, string>} */
const CONDICION = { previo: 'firmado antes del cambio', en_la_base: 'ya estaba en la referencia, sin firma comprobable aquí', posterior: 'firmado con el cambio ya empezado', sin_firma: 'sin firmar', sin_base: 'firmado; no se comparó con el código de antes' };

/** Quién aceptó los avisos graves y por qué; vacío si nadie. @param {any} r @returns {string[]} */
export const lineaDeAceptacion = (r) => (r.aceptacion ? [`Aceptado por una persona (${r.aceptacion.quien}): ${r.aceptacion.motivo}`] : []);

/** La línea que va antes de todo si el código lo escribió el proveedor de pruebas (C-03). @param {any} r @returns {string[]} */
export function marcaDePruebas(r) {
  return r.registro?.sinModeloReal === true ? [`*** ${MARCA_SIN_MODELO_REAL}: evidencia hecha con el proveedor de pruebas (stub); no apta como evidencia ***`] : [];
}

/**
 * Texto para una persona. No decide nada: solo muestra el resultado.
 * @param {ReturnType<typeof crearResultado>} r @param {{ claro?: boolean }} [o]  `claro`: el nivel de garantía se dice sin su código
 */
export function textoDelResultado(r, o = {}) {
  const titulo = tituloDe(r);
  // Hecho con el proveedor de pruebas: la marca va en la primera línea, antes que el veredicto (C-03)
  const l = [...marcaDePruebas(r), titulo];
  if (r.motivo) l.push(...lineasDelMotivo(r));
  if (r.comando) l.push(`Comando: ${r.comando}`);
  if (r.lenguaje) l.push(`Lenguaje: ${r.lenguaje}${r.imagen ? ` · imagen: ${r.imagen}` : ''}`);
  if (r.codigoPruebas !== null) l.push(`Código de salida de las pruebas: ${r.codigoPruebas} · ${r.duracionMs} ms`);
  if (r.cortePorTiempo) l.push('Las pruebas se cortaron por tiempo.');
  if (r.cortePorMemoria) l.push('Las pruebas se cortaron por memoria.');
  const graves = new Set((/** @type {any} */ (r).avisosGraves ?? []).map((/** @type {any} */ g) => g.detalle));
  for (const a of r.avisos) l.push(`${graves.has(a) ? 'Aviso GRAVE' : 'Aviso'}: ${a}`);
  l.push(...lineaDeAceptacion(r));
  if (r.puertas) l.push(...textoDePuertas(r.puertas));
  const rv = /** @type {any} */ (r).rojoVerde;
  if (rv) l.push(`Rojo→verde: ${rv.comprobado ? 'comprobado' : 'NO comprobado'} contra ${rv.referencia} (rojo: ${rv.rojo}; revertidos: ${rv.revertidos.join(', ') || 'ninguno'}; quitados: ${rv.quitados.join(', ') || 'ninguno'})${rv.motivo ? ` · ${rv.motivo}` : ''}`);
  if (r.mutacion) l.push(...textoDeMutacion(r.mutacion));
  const ej = /** @type {any} */ (r).ejemplos;
  if (ej) l.push(ej.detalle, ...ej.resultados.map((/** @type {any} */ f) => `  ${f.estado === 'cumple' ? 'cumple' : f.estado === 'no_cumple' ? 'NO CUMPLE' : f.estado === 'no_ejecutado' ? 'no se ejecutó' : 'SIN RESULTADO'}  ${f.ejemplo} · ${f.que} (${f.archivo}; ${CONDICION[f.condicion]})`), ...ej.problemas.map((/** @type {string} */ p) => `  ${p}`));
  const autor = /** @type {any} */ (r).autorPruebas;
  if (autor) {
    l.push(`Pruebas escritas por: ${autor.estado === 'verificado' ? `${autor.quien} (verificado)` : autor.estado === 'declarado' ? `${autor.quien} (declarado, sin comprobar)` : `no se sabe (${autor.detalle})`}`);
  }
  const garantias = /** @type {any} */ (r).garantias;
  if (garantias) l.push('Garantías:', ...garantias.map((/** @type {any} */ g) => `  ${g.cumple ? 'SÍ' : 'NO'}  ${g.titulo} (${g.detalle})`));
  const falta = /** @type {any} */ (r).noComprobado;
  if (falta?.length) l.push('No comprobado:', ...falta.map((/** @type {string} */ x) => `  - ${x}`));
  if (r.registro) l.push(r.registro.error ? `Registro: NO se pudo registrar: ${r.registro.error}` : `Registro: ${r.registro.archivo}`);
  if (r.registro?.garantia) l.push(o.claro ? `Hasta dónde llega: ${explicar(r.registro.garantia).que} ${explicar(r.registro.garantia).porque}` : textoDeGarantia(r.registro.garantia, 'es'));
  if (r.salida) l.push('--- salida de las pruebas (acotada y redactada) ---', r.salida.trimEnd());
  return l.join('\n');
}

/** @param {Record<string, any>} p */
function textoDePuertas(p) {
  const etiqueta = /** @type {Record<string, string>} */ ({
    pass: 'pasa', fail: 'FALLA', timeout: 'TIEMPO AGOTADO', infra_error: 'INFRAESTRUCTURA', no_ejecutable: 'NO EJECUTABLE', no_ejecutada: 'no se lanzó',
  });
  const l = [`Puertas: ${p.declaradas.map((/** @type {any} */ d) => d.nombre).join(', ')}${p.ejecutadas ? '' : ' (no se ejecutaron)'}`];
  if (p.motivo) l.push(`  ${p.motivo}`);
  for (const r of p.resultados) {
    l.push(`  ${r.nombre}: ${etiqueta[r.categoria] ?? r.categoria}${r.codigoSalida !== null ? ` (código ${r.codigoSalida})` : ''} · ${r.duracionMs} ms · ${r.comando}`);
    if (r.categoria !== 'pass' && r.salida) l.push(...r.salida.trimEnd().split('\n').slice(-12).map((/** @type {string} */ x) => `    | ${x}`));
  }
  return l;
}

/** @param {Record<string, any>} m */
function textoDeMutacion(m) {
  const pct = (/** @type {number} */ x) => `${Math.round(x * 100)} %`;
  const etiqueta = /** @type {Record<string, string>} */ ({
    medida: 'medida', cumple_el_minimo: 'CUMPLE el mínimo', bajo_el_minimo: 'BAJO el mínimo',
    no_concluyente: 'NO CONCLUYENTE (no cuenta como éxito)',
  })[m.veredicto] ?? m.veredicto;
  const detalle = m.concluyente && m.puntuacion !== null ? ` · detecta ${m.detectadas} de ${m.probadas} (${pct(m.puntuacion)})` : '';
  const minima = m.minima !== null ? ` · mínimo ${pct(m.minima)}` : '';
  const l = [`Mutación: ${etiqueta}${detalle}${minima}`];
  if (m.probadas === 0) l.push('  0 variantes: no se probó ningún cambio deliberado; esto no dice nada de tus pruebas.');
  if (m.tiempoAgotado) l.push(`  Tiempo agotado: ${m.tiempoAgotado} cambio(s); no cuentan como detectados.`);
  if (m.archivos?.length) l.push(`  Archivos: ${m.archivos.join(', ')}`);
  for (const x of m.motivos ?? []) l.push(`  No concluyente: ${x}`);
  for (const x of m.rechazadas ?? []) l.push(`  Rechazado: ${x.ruta} (${x.motivo})`);
  for (const s of m.sobrevivientes ?? []) l.push(`  Sin detectar: ${s.ruta}:${s.linea} (${s.operador}) «${s.antes}» → «${s.despues}»`);
  l.push(`  ${AVISO_ADVERSARIO}`);
  return l;
}

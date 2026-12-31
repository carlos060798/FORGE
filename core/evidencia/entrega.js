// @ts-check
/**
 * evidencia/entrega.js — informe de entrega en lenguaje llano (spec 2026-12-05-informe-de-entrega-llano, borrador).
 *
 * Sale SOLO del último informe de la cadena de evidencia ya comprobada, salvo «Lo que pediste» (core/pedido/lista.js), que compara
 * los criterios de la especificación con lo comprobado sobre lo que hay ahora. El resultado lo dan el veredicto y los códigos
 * de salida registrados, con reglas fijas; no interviene ningún modelo, no se ejecuta nada y no se usa la red.
 *
 * Nunca se copian la salida de las pruebas, los motivos, los avisos ni las órdenes de las comprobaciones adicionales.
 * Lo poco que viene del proyecto (orden de pruebas, nombres) pasa por la redacción de secretos, se acota, se omite si
 * lleva una ruta de un equipo o un correo, y se muestra como código en línea para que no pueda alterar el documento.
 * La redacción cubre formatos de secreto conocidos, no todos.
 */

import * as path from 'node:path';
import { leerCadena, specSigueIgual, texto } from './cadena.js';
import { calcularGarantia, textoDeGarantia, GARANTIAS, FIRMA_LOCAL, MARCA_SIN_MODELO_REAL } from '../modos/garantia.js';
import { CODIGOS, codigoDeSalida } from '../verificar/resultado.js';
import { redactar } from '../ciclo/redactar.js';
import { fraseDeNoNotados, medicionDe, medicionDelCiclo, QUE_HACER } from '../ciclo/errores-no-notados.js';
import { leerEventosDe } from '../mantenimiento.js';
import { eventosDelCiclo } from '../spec-del-ciclo.js';
import { leerEstadoProyecto } from '../state-store.js';
import { crearArchivo, crearDirectorio, leerArchivo } from '../escritura-segura.js';
import { listaDelPedido, resumenEnTexto, ROTULO } from '../pedido/lista.js';

export const FORMATO_ENTREGA = 1;
export const DIRECTORIO_ENTREGAS = '.sdd/entregas';

/** @typedef {'pasa'|'falla'|'sin_pruebas'|'infraestructura'|'incoherente'} ResultadoEntrega */
/** @typedef {{ clave: string, corto: string, estado: 'bien'|'mal'|'dato', texto: string, campo: string }} Comprobado */
/** @typedef {{ clave: string, corto: string, texto: string, campo: string }} SinComprobar */

const RUTA_DE_EQUIPO = /[A-Za-z]:[\\/]|\\\\|(^|[\s"'=(:,;<>|&])(\/|~[\\/])/;
const CORREO = /[\w.+-]+@[\w-]+(\.[\w-]+)*\.[A-Za-z]{2,}/;
const INVISIBLES = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu;

/**
 * Texto que viene del proyecto, listo para el documento; null si no está o si no se puede mostrar.
 * @param {unknown} v @param {number} [max] @returns {string|null}
 */
function ajeno(v, max = 200) {
  if (typeof v !== 'string' || v === '') return null;
  // Se redacta ANTES de recortar: un secreto partido por el recorte no pasa
  const limpio = texto(redactar(v.slice(0, 4000)).replace(INVISIBLES, ''), max);
  if (limpio === null || RUTA_DE_EQUIPO.test(limpio) || CORREO.test(limpio)) return null;
  return limpio.replace(/`/g, "'");
}

/** @param {unknown} v @param {string} sinEl @param {number} [max] */
const codigo = (v, sinEl, max) => { const t = ajeno(v, max); return t === null ? sinEl : `\`${t}\``; };
/** @param {unknown} v @returns {any} */
const objeto = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : null);
/** @param {unknown} v @returns {any[]|null} */
const lista = (v) => (Array.isArray(v) ? v : null);

// ---------------------------------------------------------------- resultado

/** ¿El registro se contradice? Entonces no se da nada por comprobado. @param {any} inf @param {any[]} puertas */
function contradictorio(inf, puertas) {
  const v = inf.veredicto;
  if (!['pasa', 'falla', 'sin_pruebas', 'infraestructura'].includes(v)) return true;
  if (inf.codigoSalida !== codigoDeSalida(v)) return true;
  if (v !== 'pasa') return false;
  const m = objeto(inf.mutacion);
  return inf.codigoPruebas !== 0 || inf.cortePorTiempo === true || inf.cortePorMemoria === true
    || puertas.some((p) => p?.categoria !== 'pass' || p?.codigoSalida !== 0)
    || ((lista(inf.avisosGraves)?.length ?? 0) > 0 && objeto(inf.aceptacion) === null)
    || (objeto(inf.rojoVerde) !== null && inf.rojoVerde.comprobado !== true)
    || (m !== null && (m.veredicto === 'bajo_el_minimo' || (typeof m.minima === 'number' && m.veredicto === 'no_concluyente')));
}

/** @param {any} inf @param {any} ev @returns {{ resultado: ResultadoEntrega, comprobado: Comprobado[], sinComprobar: SinComprobar[] }} */
function analizar(inf, ev) {
  /** @type {Comprobado[]} */ const si = [];
  /** @type {SinComprobar[]} */ const no = [];
  const puertas = lista(ev.puertas) ?? [];
  const incoherente = contradictorio(inf, puertas);
  /** @type {ResultadoEntrega} */
  const resultado = incoherente ? 'incoherente' : inf.veredicto;

  if (incoherente) {
    no.push({ clave: 'registro', corto: 'nada: el registro se contradice', texto: 'Las pruebas del proyecto y las comprobaciones adicionales: el registro dice cosas incompatibles entre sí, así que no se da nada por comprobado. Vuelve a verificar y registrar.', campo: 'veredicto, codigoSalida, codigoPruebas' });
  } else {
    pruebasDelProyecto(inf, puertas, si, no);
    comprobacionesAdicionales(puertas, si, no);
    rojoAntesDeVerde(inf, ev, si, no);
    fuerzaDeLasPruebas(inf, si, no);
    ejemplosAcordados(inf, si, no);
    avisosAceptados(inf, no);
  }
  aprobacionDeLoPedido(ev, no);
  no.push(
    { clave: 'lo-pedido', corto: 'que haga lo que se pidió', texto: 'Que lo entregado haga lo que se pidió: la verificación no compara el programa con la especificación; solo ejecuta las pruebas que hay.', campo: 'límite fijo de la verificación' },
    { clave: 'calidad', corto: 'que las pruebas sean suficientes', texto: 'Que las pruebas sean suficientes o correctas: el registro no dice cuántas se ejecutaron ni qué comprueba cada una.', campo: 'límite fijo de la verificación' },
    { clave: 'revision', corto: 'revisión del código por una persona', texto: 'La verificación no incluye que una persona revise el código.', campo: 'límite fijo de la verificación' },
    { clave: 'otros', corto: 'rendimiento, facilidad de uso, protección frente a ataques y puesta en marcha', texto: 'Rendimiento, facilidad de uso, accesibilidad, protección frente a ataques y puesta en marcha: la verificación no los mide por sí sola. Una comprobación adicional solo cubre lo que haga su orden.', campo: 'límite fijo de la verificación' },
    { clave: 'despues', corto: 'cambios posteriores a la verificación', texto: 'Los cambios hechos en el proyecto después de esta verificación, y lo que se haya verificado sin registrar.', campo: 'límite fijo del informe' },
  );
  return { resultado, comprobado: si, sinComprobar: no };
}

/** @param {any} inf @param {any[]} puertas @param {Comprobado[]} si @param {SinComprobar[]} no */
function pruebasDelProyecto(inf, puertas, si, no) {
  const orden = codigo(inf.comando, 'que no se muestra porque lleva datos de un equipo o no consta');
  const campo = 'veredicto, codigoPruebas, comando';
  const n = inf.codigoPruebas;
  const falta = (/** @type {string} */ por) => no.push({ clave: 'pruebas', corto: 'las pruebas del proyecto', texto: `Las pruebas del proyecto: ${por}`, campo });
  if (inf.cortePorTiempo === true) return falta('se cortaron por superar el tiempo máximo y no terminaron.');
  if (inf.cortePorMemoria === true) return falta('se cortaron por falta de memoria y no terminaron.');
  if (inf.veredicto === 'sin_pruebas') return falta('no se ejecutó ninguna.');
  if (typeof n !== 'number') return falta(inf.veredicto === 'infraestructura' ? 'no se pudieron ejecutar.' : 'no se llegaron a ejecutar.');
  if (inf.veredicto === 'infraestructura') {
    const m = objeto(inf.mutacion);
    const siguieron = puertas.some((p) => p?.categoria !== 'no_ejecutada') || (m !== null && m.lineaBase !== 'no_medida');
    if (n !== 0 || !siguieron) return falta('el entorno de ejecución falló y su resultado no es utilizable.');
  }
  const donde = objeto(inf.sinAislar) !== null ? 'en el equipo de quien la lanzó, SIN AISLAR' : typeof inf.imagen === 'string' && inf.imagen !== '' ? 'en un entorno aislado' : 'sin que el registro diga que fue en un entorno aislado';
  si.push(n === 0
    ? { clave: 'pruebas', corto: 'las pruebas del proyecto (terminaron sin error)', estado: 'bien', texto: `Pruebas del proyecto: la orden ${orden} terminó sin error (código 0), ${donde}.`, campo: `${campo}, imagen` }
    : { clave: 'pruebas', corto: 'las pruebas del proyecto (fallaron)', estado: 'mal', texto: `Pruebas del proyecto: la orden ${orden} terminó con error (código ${Math.trunc(n)}), ${donde}.`, campo: `${campo}, imagen` });
}

/** @param {any[]} puertas @param {Comprobado[]} si @param {SinComprobar[]} no */
function comprobacionesAdicionales(puertas, si, no) {
  const campo = 'evidencia.puertas';
  if (puertas.length === 0) {
    no.push({ clave: 'puertas', corto: 'comprobaciones adicionales (no hay ninguna declarada)', texto: 'El registro no trae comprobaciones adicionales (por ejemplo de estilo, de tipos o de seguridad): no consta que se ejecutara ninguna.', campo });
    return;
  }
  for (const p of puertas.slice(0, 50)) {
    const etiqueta = ajeno(p?.nombre, 40) ?? 'sin nombre visible';
    const nombre = `\`${etiqueta}\``;
    const clave = `puerta:${etiqueta}`;
    const n = typeof p?.codigoSalida === 'number' ? Math.trunc(p.codigoSalida) : null;
    if (p?.categoria === 'pass' && n === 0) si.push({ clave, corto: `la comprobación ${nombre} (pasó)`, estado: 'bien', texto: `Comprobación adicional ${nombre}: pasó (código 0).`, campo });
    else if (p?.categoria === 'fail') si.push({ clave, corto: `la comprobación ${nombre} (falló)`, estado: 'mal', texto: `Comprobación adicional ${nombre}: falló${n === null ? '' : ` (código ${n})`}.`, campo });
    else {
      const por = /** @type {Record<string, string>} */ ({
        timeout: 'superó el tiempo máximo y no terminó', infra_error: 'falló el entorno de ejecución',
        no_ejecutable: 'su herramienta no está disponible en el entorno aislado', no_ejecutada: 'no se llegó a ejecutar',
      })[String(p?.categoria)] ?? 'el registro no dice un resultado utilizable';
      no.push({ clave, corto: `la comprobación ${nombre}`, texto: `Comprobación adicional ${nombre}: ${por}.`, campo });
    }
  }
}

/** @param {any} inf @param {any} ev @param {Comprobado[]} si @param {SinComprobar[]} no */
function rojoAntesDeVerde(inf, ev, si, no) {
  const campo = 'evidencia.honestidad.rojo_verde, rojoVerde';
  if (objeto(ev.honestidad)?.rojo_verde === 'comprobado') {
    si.push({ clave: 'rojo-verde', corto: 'que las pruebas fallan sin el cambio', estado: 'bien', texto: `Las pruebas fallan sin el cambio y pasan con él (comparado con la referencia ${codigo(objeto(inf.rojoVerde)?.referencia, 'no registrada', 80)}).`, campo });
    return;
  }
  const pedido = objeto(inf.rojoVerde) !== null;
  no.push({ clave: 'rojo-verde', corto: 'que las pruebas fallen sin el cambio', texto: `${pedido ? 'Se pidió comprobar, y no quedó comprobado,' : 'No se comprobó'} que las pruebas fallen sin el cambio y pasen con él: unas pruebas que pasan pueden pasar también sin lo entregado.`, campo });
}

/** @param {any} inf @param {Comprobado[]} si @param {SinComprobar[]} no */
function fuerzaDeLasPruebas(inf, si, no) {
  const campo = 'mutacion';
  const m = objeto(inf.mutacion);
  if (m && m.concluyente === true && Number.isInteger(m.probadas) && Number.isInteger(m.detectadas) && m.probadas > 0) {
    const archivos = lista(m.archivos)?.length ?? 0;
    const minimo = m.veredicto === 'bajo_el_minimo' ? ' Está por debajo del mínimo exigido.' : m.veredicto === 'cumple_el_minimo' ? ' Cumple el mínimo exigido.' : ' No se exigió un mínimo.';
    si.push({ clave: 'mutacion', corto: 'la fuerza de las pruebas (medida en parte del código)', estado: m.veredicto === 'bajo_el_minimo' ? 'mal' : 'dato', texto: `Las pruebas detectaron ${m.detectadas} de ${m.probadas} errores introducidos a propósito, medido en ${archivos} archivo(s).${minimo}`, campo });
    return;
  }
  no.push({ clave: 'mutacion', corto: 'la fuerza de las pruebas', texto: `${m ? 'La medición no fue concluyente: no se sabe' : 'No se midió'} cuántos errores introducidos a propósito detectan las pruebas.`, campo });
}

/** De quién viene la prueba (core/ejemplos). Un registro anterior no lo trae: no se dice nada. @param {any} inf @param {Comprobado[]} si @param {SinComprobar[]} no */
function ejemplosAcordados(inf, si, no) {
  const campo = 'ejemplos';
  const e = objeto(inf.ejemplos);
  if (e === null) return;
  const [total, cumplen] = [e.total, e.cumplen].map((n) => (Number.isInteger(n) && n >= 0 ? n : 0));
  const suyos = lista(e.resultados) ?? [];
  if (suyos.some((f) => f?.estado === 'no_cumple')) si.push({ clave: 'ejemplos', corto: 'los ejemplos acordados (no se cumplen todos)', estado: 'mal', texto: `Ejemplos acordados: se cumplen ${cumplen} de ${total}.`, campo });
  else if (inf.veredicto === 'pasa' && e.procedencia === 'ejemplo_previo') si.push({ clave: 'ejemplos', corto: 'que se cumple un ejemplo previo', estado: 'bien', texto: `Probado con un ejemplo previo: se cumplen los ${total} ejemplos acordados, y al menos uno lo firmó una persona antes del cambio y sin él no se cumplía.`, campo });
  else if (inf.veredicto === 'pasa' && e.procedencia === 'ejemplo_en_la_base') si.push({ clave: 'ejemplos', corto: 'que se cumple un ejemplo previo, sin firma comprobable', estado: 'dato', texto: `Probado con un ejemplo previo, sin firma comprobable: se cumplen los ${total} ejemplos que hay y al menos uno ya estaba en el repositorio antes del cambio. Donde se verificó no se podía saber si lo acordó una persona.`, campo });
  else no.push({ clave: 'ejemplos', corto: 'el resultado, por alguien distinto del autor', texto: total === 0 ? 'Probado por el autor: nadie acordó antes del cambio un ejemplo de lo que tiene que salir, así que el código y sus pruebas pueden equivocarse igual.' : `Probado por el autor: hay ${total} ejemplo(s) y ${cumplen} constan cumplidos, pero no demuestran que alguien acordara antes lo que cambia.`, campo });
}

/** Lo que una persona dio por bueno sin que se comprobara. @param {any} inf @param {SinComprobar[]} no */
function avisosAceptados(inf, no) {
  const a = objeto(inf.aceptacion);
  if (a === null) return;
  const que = /** @type {Record<string, string>} */ ({
    pruebas_borradas: 'hay pruebas borradas', pruebas_saltadas: 'hay pruebas que se saltan', lineas_sin_ejecutar: 'parte del código cambiado no lo ejecuta ninguna prueba',
    pocos_errores_detectados: 'las pruebas notan menos de la mitad de los errores puestos a propósito', sin_comprobaciones: 'las pruebas que demuestran el cambio no comprueban nada', ejemplos_cambiados: 'se editaron o borraron ejemplos acordados',
  });
  const cuales = [...new Set((lista(inf.avisosGraves) ?? []).map((g) => que[String(g?.codigo)] ?? 'aviso sin nombre visible'))];
  no.push({ clave: 'avisos-aceptados', corto: 'los avisos graves que aceptó una persona', texto: `Avisos graves que una persona aceptó: ${cuales.join('; ')}. Su motivo: ${codigo(a.motivo, 'no se muestra porque lleva datos de un equipo o no consta', 500)}. Fragua no comprobó que sea cierto.`, campo: 'avisosGraves, aceptacion' });
}

/** ¿El registro trae una aprobación comprobada de la especificación? La solo declarada no cuenta. @param {any} ev */
const hayAprobacionComprobable = (ev) => objeto(ev.spec)?.aprobacion === 'verificada' && objeto(ev.aprobador) !== null;

/** @param {any} ev @param {SinComprobar[]} no */
function aprobacionDeLoPedido(ev, no) {
  const spec = objeto(ev.spec);
  if (hayAprobacionComprobable(ev)) return;
  no.push({ clave: 'aprobacion', corto: 'quién aprobó lo pedido', texto: spec ? 'La aprobación de la especificación: el proyecto no registra de forma comprobable quién la aprobó.' : 'La especificación y su aprobación: el registro no dice a qué descripción de lo pedido corresponde esta verificación.', campo: 'evidencia.spec, evidencia.aprobador' });
}

// ---------------------------------------------------------------- lo que pediste

/**
 * Una fila por criterio, con lo que se sabe ahora; null si no hay especificación con criterios. Las rutas de las capturas no salen: el
 * informe se puede compartir y son del equipo de la persona.
 * @param {string} cwd @param {Record<string, string|undefined>} [env]
 */
function loPedido(cwd, env) {
  const l = listaDelPedido(cwd, { env });
  if (l.ok === false) return null;
  return { resumen: l.resumen, criterios: l.filas.map((f) => ({ criterio: f.criterio, texto: ajeno(f.texto, 400) ?? f.criterio, estado: f.estado, porque: ajeno(f.porque, 600) ?? 'El detalle no se muestra porque lleva datos de un equipo.', capturas: f.capturas.length })) };
}

/** @param {NonNullable<ReturnType<typeof loPedido>>} p */
const seccionDelPedido = (p) => [
  '## Lo que pediste y lo que se comprobó', '',
  `${resumenEnTexto(p.resumen)}. Es lo que se sabe del proyecto tal como está ahora, no del momento de la verificación.`, '',
  ...p.criterios.map((c) => `- [${ROTULO[c.estado]}] \`${c.texto}\` (${c.criterio}). ${c.porque}${c.capturas > 0 ? ' Hay captura en el equipo donde se probó.' : ''}`), '',
];

// ---------------------------------------------------------------- lo que las pruebas no notaron

/** Cuántos sitios se enumeran: el resto se cuenta y se dice dónde verlo. */
const MAX_SITIOS = 40;

/**
 * Los errores puestos a propósito que las pruebas no notaron: los de esta verificación si midió, y si no, los medidos al construir.
 * Solo cuentan los anotados antes de la verificación, para que el informe de una misma verificación no cambie.
 * @param {string} cwd @param {any} inf @returns {string[]}
 */
function loQueNoNotaron(cwd, inf) {
  const verificada = objeto(inf.mutacion)?.concluyente === true ? medicionDe(inf.mutacion) : null;
  let m = verificada;
  if (!m) {
    const hasta = String(inf.id ?? '').replace(/\D/g, '').slice(0, 14);
    try {
      m = medicionDelCiclo(eventosDelCiclo(leerEventosDe(cwd), leerEstadoProyecto(cwd)).filter((/** @type {any} */ e) => String(e?.ts ?? '').replace(/\D/g, '').slice(0, 14) <= hasta));
    } catch { /* sin registro legible no hay nada que enseñar */ }
  }
  if (!m) return [];
  const fuente = verificada ? 'Medido en esta verificación.' : 'Medido al construir. Sale del registro de trabajo del proyecto (`.sdd/events.jsonl`), que no está firmado: es un aviso, no una prueba.';
  if (m.probadas <= m.detectadas) return [`Las pruebas notaron los ${m.probadas} errores puestos a propósito. ${fuente}`];
  const ver = m.sobrevivientes.slice(0, MAX_SITIOS);
  return [
    `${fraseDeNoNotados(m)}. ${fuente}`, '',
    ...ver.map((s) => `- ${codigo(`${s.ruta}:${s.linea}`, 'un archivo cuyo nombre no se muestra')}: ninguna prueba nota si esta línea cambia.`),
    ...(m.probadas - m.detectadas > ver.length ? ['- Algunos comparten línea o no caben aquí: `fragua status --detalle` enseña los medidos al construir.'] : []),
    '', `Qué hacer: ${QUE_HACER} Los números de línea son los del momento en que se midió.`,
  ];
}

// ---------------------------------------------------------------- ¿permite entregar?

const POR_QUE_NO = Object.freeze({
  falla: 'la verificación terminó en fallo', sin_pruebas: 'no se ejecutó ninguna prueba',
  infraestructura: 'la verificación no se pudo completar por un fallo del entorno', incoherente: 'el registro se contradice',
});

/**
 * Código de salida del informe, con los de `verificar` (spec 2026-12-06-informe-de-entrega-no-sale-bien-sin-aprobacion): 0 solo si
 * la verificación pasó, hay aprobación comprobable y no se hizo con el proveedor de pruebas; 4 si falló el entorno; 1 en el resto.
 * Sale del resultado y de datos del registro, no del texto del informe.
 * @param {ResultadoEntrega} resultado @param {any} ev @param {boolean} sinModeloReal @param {boolean|null} vigente
 * @param {ReturnType<typeof loPedido>} pedido
 * @returns {{ codigoSalida: number, impedimentos: { clave: string, texto: string }[] }}
 */
function permisoDeEntrega(resultado, ev, sinModeloReal, vigente, pedido) {
  /** @type {{ clave: string, texto: string }[]} */
  const impedimentos = [];
  if (resultado !== 'pasa') impedimentos.push({ clave: 'resultado', texto: POR_QUE_NO[resultado] ?? 'el resultado no permite entregar' });
  if (!hayAprobacionComprobable(ev)) impedimentos.push({ clave: 'aprobacion', texto: 'el registro no trae una aprobación comprobable de la especificación' });
  if (sinModeloReal) impedimentos.push({ clave: 'sin-modelo-real', texto: 'se hizo con el proveedor de pruebas, sin modelo real' });
  if (vigente === false) impedimentos.push({ clave: 'vigencia', texto: 'la especificación ha cambiado desde esta verificación' });
  if (pedido && pedido.resumen.no_cumple > 0) impedimentos.push({ clave: 'pedido', texto: `${pedido.resumen.no_cumple} de las cosas que pediste no se cumple${pedido.resumen.no_cumple === 1 ? '' : 'n'} al probarla${pedido.resumen.no_cumple === 1 ? '' : 's'} en el navegador` });
  // `incoherente` no es un veredicto de `verificar`: cae en el código de fallo
  const delResultado = codigoDeSalida(/** @type {any} */ (resultado));
  const codigoSalida = delResultado !== CODIGOS.OK ? delResultado : impedimentos.length > 0 ? CODIGOS.FALLO : CODIGOS.OK;
  return { codigoSalida, impedimentos };
}

// ---------------------------------------------------------------- nivel de garantía

const NIVELES = Object.freeze({
  G0: { nombre: 'consultivo', frase: 'No sirve como verificación: no consta que Fragua ejecutara pruebas reales, o se usó el proveedor de pruebas.' },
  G1: { nombre: 'local', frase: 'Fragua ejecutó las pruebas, pero falta al menos una condición del nivel G2.' },
  G2: { nombre: 'aislado', frase: 'Las pruebas se ejecutaron en un entorno aislado, se comprobó que fallan sin el cambio y pasan con él, y no consta nada sin evaluar ni atajos registrados.' },
  G3: { nombre: 'verificable por terceros', frase: 'Todavía no existe: Fragua no emite este nivel.' },
});

/**
 * Nivel registrado y nivel que se muestra: el registrado, rebajado si los hechos del propio registro no lo respaldan.
 * @param {any} inf @param {any} ev @param {ResultadoEntrega} resultado @param {boolean} sinModeloReal
 */
function garantiaDe(inf, ev, resultado, sinModeloReal) {
  const registrada = Number.isInteger(ev.version) && ev.version >= 2 && GARANTIAS.includes(ev.garantia) ? /** @type {string} */ (ev.garantia) : null;
  if (registrada === null) return { registrada, mostrada: null };
  const h = objeto(ev.honestidad) ?? {};
  const techo = resultado === 'incoherente' ? 'G0' : calcularGarantia({
    ejecutor: 'motor',
    pruebasEjecutadas: (inf.veredicto === 'pasa' || inf.veredicto === 'falla') && typeof inf.codigoPruebas === 'number',
    aislado: typeof inf.imagen === 'string' && inf.imagen !== '',
    rojoVerde: h.rojo_verde === 'comprobado',
    topeDuro: true,
    noEvaluables: /** @type {string[]|undefined} */ (lista(h.no_evaluables) ?? undefined),
    bypasses: /** @type {string[]|undefined} */ (lista(h.bypasses) ?? undefined),
    proveedor: sinModeloReal ? 'stub' : null,
  });
  return { registrada, mostrada: GARANTIAS[Math.min(GARANTIAS.indexOf(registrada), GARANTIAS.indexOf(techo))] };
}

/** @param {any} inf @param {any} ev @param {{ registrada: string|null, mostrada: string|null }} g @param {any} cadena @param {boolean} sinModeloReal */
function cuantoVale(inf, ev, g, cadena, sinModeloReal) {
  const l = [];
  if (g.mostrada === null) l.push(`${textoDeGarantia(null, 'es')}.`);
  else {
    const n = /** @type {any} */ (NIVELES)[g.mostrada];
    l.push(`Nivel de garantía: ${g.mostrada} (${n.nombre}). ${n.frase}`);
    if (g.registrada !== g.mostrada) l.push(`El registro dice ${g.registrada}, pero los hechos anotados en él solo permiten ${g.mostrada}. Se muestra el menor.`);
  }
  l.push('El nivel dice cómo se comprobó, no si el resultado fue bueno.', '', '| Nivel | Qué significa |', '|---|---|');
  for (const k of GARANTIAS) l.push(`| ${k} ${/** @type {any} */ (NIVELES)[k].nombre} | ${/** @type {any} */ (NIVELES)[k].frase} |`);
  l.push('');
  if (cadena.nivel === 'con_ruptura') l.push(`- Cadena: se rompió antes de este registro (${texto(cadena.ruptura?.detalle ?? 'sin detalle', 200)}). Se siguió registrando, pero lo anterior a la ruptura no se puede dar por intacto y la cadena no vuelve a salir firmada.`);
  else if (cadena.nivel === 'firmada') l.push(`- Firma: ${FIRMA_LOCAL.es}. Solo la comprueban el equipo y el usuario que firmaron, y ese mismo usuario puede leer la clave.`);
  else if (cadena.nivel === 'firmas_no_verificables') l.push(`- Firma: ${FIRMA_LOCAL.es}. En este equipo falta la clave, así que las firmas no se han podido comprobar.`);
  else l.push('- Firma: la cadena está encadenada, no firmada. Quien tenga el proyecto puede rehacerla entera.');
  if (cadena.cabezaGuardada !== 'coincide') l.push('- Desde aquí no se puede detectar si se borraron las verificaciones más recientes.');
  const h = objeto(ev.honestidad);
  const atajos = lista(h?.bypasses);
  if (atajos === null) l.push('- Atajos: este registro no los anota; no se puede saber si se usó alguno.');
  else {
    const nombres = atajos.slice(0, 20).map((a) => /** @type {Record<string, string>} */ ({
      stub: 'se usó el proveedor de pruebas en lugar de un modelo real', modo_rebajado: 'el modo de riesgo del proyecto está rebajado', avisos_graves_aceptados: 'una persona aceptó avisos graves de la verificación',
    })[String(a)] ?? `atajo registrado ${codigo(a, 'sin nombre visible', 40)}`);
    if (nombres.length > 0) l.push(`- Atajos registrados: ${nombres.join('; ')}.`);
    l.push('- Este registro solo anota algunos atajos. De los demás (por ejemplo, saltarse etapas a la fuerza) no se puede saber si se usaron.');
  }
  if (sinModeloReal) l.push('- Se hizo con el proveedor de pruebas, sin modelo real: no sirve como evidencia de una entrega.');
  l.push('- La cadena sirve para notar que un registro guardado se retocó después. No prueba que lo anotado fuera cierto.');
  return l;
}

// ---------------------------------------------------------------- documento

const TITULARES = Object.freeze({
  pasa: ['PASÓ lo que se comprobó.', 'Nada de lo que se ejecutó terminó con error. Revisa abajo lo que no se comprobó antes de aceptar la entrega.'],
  falla: ['NO PASÓ.', 'La verificación terminó en fallo. La entrega no se puede dar por comprobada.'],
  sin_pruebas: ['NO SE EJECUTÓ NINGUNA PRUEBA.', 'Sin pruebas ejecutadas no hay nada que dar por bueno.'],
  infraestructura: ['NO SE PUDO COMPLETAR la verificación.', 'Falló el entorno en el que se comprueba. No dice que el programa esté mal ni que esté bien.'],
  incoherente: ['REGISTRO CONTRADICTORIO.', 'Lo anotado no cuadra entre sí. No se puede dar nada por comprobado.'],
});
const MARCAS = Object.freeze({ bien: 'BIEN', mal: 'MAL', dato: 'DATO' });

/** @param {any} inf @param {any} ev @param {any} cadena */
function referencia(inf, ev, cadena) {
  const id = ajeno(inf.id, 80) ?? 'sin identificador visible';
  const f = /^(\d{4})(\d\d)(\d\d)-(\d\d)(\d\d)(\d\d)/.exec(id);
  const spec = objeto(ev.spec);
  const quien = objeto(ev.aprobador);
  const commit = typeof ev.commit === 'string' && /^[0-9a-f]{40,64}$/.test(ev.commit) ? ev.commit : null;
  const pruebas = objeto(ev.pruebas);
  const modelos = lista(ev.modelos) ?? [];
  const l = [
    `- Verificación: \`${id}\`, la más reciente de la cadena (posición ${cadena.informes} de ${cadena.informes}).`,
    `- Fecha: ${f ? `${f[1]}-${f[2]}-${f[3]} ${f[4]}:${f[5]}:${f[6]} (hora universal, UTC)` : 'no registrada'}.`,
    `- Huella de la verificación: \`${ev.sha256}\``,
    `- Versión de Fragua: ${codigo(ev.fragua, 'no registrada', 64)}.`,
    commit
      ? `- Punto del historial del proyecto: \`${commit}\`. Se verificó la carpeta tal como estaba, que podía tener cambios aún sin guardar en ese punto.`
      : '- Punto del historial del proyecto: no registrado.',
    pruebas && Number.isInteger(pruebas.archivos)
      ? `- Archivos de pruebas presentes al registrar: ${pruebas.archivos}${pruebas.truncado === true ? ' o más' : ''} (no es el número de pruebas ejecutadas).`
      : '- Archivos de pruebas presentes al registrar: no registrados.',
    spec
      ? `- Especificación (lo pedido): ${codigo(spec.id, 'sin identificador visible', 100)}.`
      : '- Especificación (lo pedido): no registrada.',
  ];
  if (spec?.recorrido === 'pequeno') l.push('- Recorrido: cambio pequeño (menos documentos; las mismas comprobaciones).');
  if (spec?.aprobacion === 'verificada' && quien) {
    l.push(`- Aprobación: el registro anota una aprobación con firma local de ${codigo(quien.nombre, 'una persona cuyo nombre no se muestra', 100)}, con fecha ${codigo(quien.cuando, 'no registrada', 40)}.`);
  } else l.push('- Aprobación: el proyecto no registra de forma comprobable quién aprobó la especificación.');
  if (modelos.length === 0) l.push('- Modelos: sin modelo. La verificación no llamó a ninguno.');
  else {
    const nombres = modelos.slice(0, 50).map((m) => `${codigo(m?.proveedor, 'proveedor no registrado', 64)} / ${codigo(m?.modelo, 'modelo no registrado', 128)}`);
    l.push(`- Modelos anotados: ${[...new Set(nombres)].join('; ')}.`, '- El gasto calculado por Fragua nunca se comparó con una factura.');
  }
  return l;
}

/**
 * Lo que necesita quien recoge el trabajo de otro (E6-04). El anfitrión es un dato declarado por el entorno.
 * @param {any} ev @param {string[]} anfitriones @param {boolean|null} vigente
 */
function relevo(ev, anfitriones, vigente) {
  return [
    `- Quién la lanzó: ${ev.anfitrion ? codigo(ev.anfitrion, 'herramienta sin nombre visible', 40) : 'herramienta no anotada'}${ev.ejecutor === 'ci' ? ', en integración continua' : ''} (lo declara el entorno; no se comprueba).`,
    ...(anfitriones.length > 0 ? [`- Herramientas que constan en la cadena: ${anfitriones.map((a) => codigo(a, 'sin nombre visible', 40)).join(', ')}.`] : []),
    vigente === false ? '- Vigencia: la especificación ha cambiado desde esta verificación; lo que aquí consta no vale para el texto de ahora.'
      : vigente === true ? '- Vigencia: la especificación es la misma que se verificó.' : '- Vigencia: no se puede saber si la especificación es la misma.',
  ];
}

const GLOSARIO = [
  '- Verificación: Fragua ejecuta las pruebas del proyecto y anota el resultado.',
  '- Prueba: un programa pequeño que comprueba una parte concreta de lo construido.',
  '- Código de salida: el número con el que termina una orden; 0 significa que terminó sin error.',
  '- Entorno aislado: un espacio separado del equipo y sin red donde se ejecutan las pruebas.',
  '- Comprobación adicional (puerta): otra orden que el proyecto exige además de las pruebas.',
  '- Errores introducidos a propósito (mutación): se altera el código para ver si las pruebas lo notan.',
  '- Cadena de evidencia: los registros de las verificaciones, enlazados para que se note si se retocan.',
  '- Huella: un número largo calculado a partir del registro; si el registro cambia, deja de coincidir.',
];

const ORIGEN = [
  'Todo sale del último registro de `.sdd/verificaciones/`, comprobado antes de escribir este informe.',
  '',
  '| Dato del informe | Campo del registro |', '|---|---|',
  '| Resultado | `veredicto`, `codigoSalida`, `codigoPruebas` |',
  '| Pruebas del proyecto | `comando`, `codigoPruebas`, `cortePorTiempo`, `cortePorMemoria`, `imagen` |',
  '| Comprobaciones adicionales | `evidencia.puertas` |',
  '| Fallan sin el cambio | `evidencia.honestidad.rojo_verde`, `rojoVerde` |',
  '| Errores introducidos a propósito | `mutacion` |',
  '| Errores que las pruebas no notaron | `mutacion.sobrevivientes`; si la verificación no midió, los sucesos `ciclo:mutacion` de `.sdd/events.jsonl`, sin firma |',
  '| Avisos graves aceptados | `avisosGraves`, `aceptacion` |',
  '| Nivel de garantía y atajos | `evidencia.garantia`, `evidencia.honestidad`, `imagen` |',
  '| Lo que pediste | no sale del registro: criterios de la especificación, pruebas y pasos en el navegador, tal como están ahora |',
  '| Firma y borrados | comprobación de la cadena completa |',
  '| Referencia | `id`, `evidencia.sha256`, `evidencia.fragua`, `evidencia.commit`, `evidencia.pruebas`, `evidencia.spec`, `evidencia.aprobador`, `evidencia.modelos` |',
];

/**
 * @typedef {{ ok: true, formato: number, resultado: ResultadoEntrega, informe: { id: string, sha256: string, posicion: number },
 *   cadena: { nivel: string, cabezaGuardada: string }, garantia: { registrada: string|null, mostrada: string|null },
 *   sinModeloReal: boolean, comprobado: Comprobado[], sinComprobar: SinComprobar[], texto: string,
 *   vigente: boolean|null, anfitriones: string[], pedido: ReturnType<typeof loPedido>, codigoSalida: number, impedimentos: { clave: string, texto: string }[] }} Entrega
 * @typedef {{ ok: false, motivo: string, errores: { tipo: string, id: string|null, detalle: string }[] }} SinEntrega
 */

/**
 * Informe de entrega del proyecto. Solo lectura. Con la cadena rota o vacía no hay informe.
 * @param {string} cwd @param {{ env?: Record<string, string|undefined> }} [opciones]
 * @returns {Entrega|SinEntrega}
 */
export function informeDeEntrega(cwd, opciones = {}) {
  const cadena = leerCadena(cwd, opciones);
  if (!cadena.ok) return { ok: false, motivo: 'La cadena de evidencia está rota: no se genera ningún informe de entrega. Detalle completo: fragua verificar --comprobar-evidencia', errores: cadena.errores };
  const inf = cadena.ultimo;
  if (!inf) return { ok: false, motivo: 'Todavía no hay ninguna verificación registrada: no se genera un informe vacío. Registra una con «fragua verificar --registrar» y vuelve a pedirlo. (La revisión de un sitio sin código tiene su propio informe, «fragua comprobar-sitio», y no entra aquí.)', errores: [] };

  const ev = inf.evidencia;
  const h = objeto(ev.honestidad);
  const sinModeloReal = ev.sin_modelo_real === true || h?.proveedor === 'stub' || (lista(h?.bypasses) ?? []).includes('stub');
  const { resultado, comprobado, sinComprobar } = analizar(inf, ev);
  const vigente = specSigueIgual(cwd, objeto(ev.spec));
  const anfitriones = cadena.anfitriones;
  const g = garantiaDe(inf, ev, resultado, sinModeloReal);
  const pedido = loPedido(cwd, opciones.env);

  const noNotados = resultado === 'incoherente' ? [] : loQueNoNotaron(cwd, inf);
  // Lo medido al construir no es de esta verificación, pero callarlo daría a entender que no se sabe nada
  const fuerza = sinComprobar.find((c) => c.clave === 'mutacion');
  if (fuerza && noNotados.length > 0) fuerza.texto += ' Al construir sí se midió: está en «Errores que las pruebas no notaron».';
  const [titular, explicacion] = TITULARES[resultado];
  const pruebasBien = comprobado.some((c) => c.clave === 'pruebas' && c.estado === 'bien');
  const nivel = g.mostrada === null ? textoDeGarantia(null, 'es') : `Nivel de garantía: ${g.mostrada} (${/** @type {any} */ (NIVELES)[g.mostrada].nombre}). ${/** @type {any} */ (NIVELES)[g.mostrada].frase}`;
  const l = [
    ...(sinModeloReal ? [`**${MARCA_SIN_MODELO_REAL}: hecho con el proveedor de pruebas; no sirve como evidencia de una entrega.**`, ''] : []),
    '# Informe de entrega', '',
    '## Resumen', '',
    `Resultado: ${titular}`, '',
    `${explicacion}${resultado !== 'pasa' && pruebasBien ? ' Las pruebas terminaron sin error, pero otra parte de la verificación no se cumplió.' : ''}`, '',
    `- Se comprobó: ${comprobado.length > 0 ? comprobado.map((c) => c.corto).join('; ') : 'nada'}.`,
    `- No se comprobó: ${sinComprobar.map((c) => c.corto).join('; ')}.`,
    `- ${nivel}`, '',
    ...(pedido ? seccionDelPedido(pedido) : []),
    '## Qué se comprobó', '',
    ...(comprobado.length > 0 ? comprobado.map((c) => `- [${MARCAS[c.estado]}] ${c.texto}`) : ['Nada.']), '',
    '## Lo que no se comprobó', '',
    ...sinComprobar.map((c) => `- ${c.texto}`), '',
    ...(noNotados.length > 0 ? ['## Errores que las pruebas no notaron', '', ...noNotados, ''] : []),
    '## Cuánto vale este resultado', '',
    ...cuantoVale(inf, ev, g, cadena, sinModeloReal), '',
    '## A qué se refiere este informe', '',
    ...referencia(inf, ev, cadena), ...relevo(ev, anfitriones, vigente), '',
    '## Palabras que aparecen', '',
    ...GLOSARIO, '',
    '## De dónde sale cada dato', '',
    ...ORIGEN,
  ];
  return {
    ok: true, formato: FORMATO_ENTREGA, resultado,
    informe: { id: String(inf.id), sha256: String(ev.sha256), posicion: cadena.informes },
    cadena: { nivel: cadena.nivel, cabezaGuardada: cadena.cabezaGuardada },
    garantia: g, sinModeloReal, comprobado, sinComprobar, texto: l.join('\n'),
    vigente, anfitriones, pedido,
    ...permisoDeEntrega(resultado, ev, sinModeloReal, vigente, pedido),
  };
}

/**
 * Guarda el informe en `.sdd/entregas/`, con la verificación en el nombre. Nunca sobrescribe: si ya hay uno igual no
 * hace nada; si hay uno distinto, lo dice y no lo toca.
 * @param {string} cwd @param {Entrega} entrega
 * @returns {{ ok: true, archivo: string } | { ok: false, error: string }}
 */
export function guardarEntrega(cwd, entrega) {
  const raiz = path.resolve(cwd);
  const id = entrega.informe.id;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(id) || id.includes('..')) return { ok: false, error: 'el identificador de la verificación no sirve como nombre de archivo' };
  const archivo = `${DIRECTORIO_ENTREGAS}/entrega-${id}.md`;
  const destino = path.join(raiz, archivo);
  const contenido = `${entrega.texto}\n`;
  try {
    crearDirectorio(raiz, path.dirname(destino));
    if (crearArchivo(raiz, destino, contenido) === true) return { ok: true, archivo };
    if (leerArchivo(raiz, destino, { maxBytes: 2 * 1024 * 1024 }) === contenido) return { ok: true, archivo };
    return { ok: false, error: `${archivo} ya existe con otro contenido: no se sobrescribe. Muévelo o bórralo si quieres generarlo de nuevo.` };
  } catch (e) { return { ok: false, error: `no se pudo guardar ${archivo}: ${texto(e instanceof Error ? e.message : String(e), 160)}` }; }
}

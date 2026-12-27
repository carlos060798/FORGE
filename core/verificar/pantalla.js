// @ts-check
/**
 * verificar/pantalla.js — Lo que `fragua comprobar` enseña a una persona, en doce líneas como mucho
 *
 * Primero la respuesta, después por qué, contra qué se comparó y qué hacer. El resto (tabla de garantías, cada archivo, la salida
 * de las pruebas) sale con `--detalle` y siempre en `--json`. No decide nada: el veredicto ya viene dado.
 */

import { SIN_RESUMEN, lineasDelMotivo, marcaDePruebas, tituloDe } from './resultado.js';

/** Avisos que dicen hasta dónde llega un «sí». */
const LIMITA = /no pude (?:medir|separar)|^También cambiaron archivos que no son código|^Ninguna prueba ejecuta|^Lo único que notaron|no contienen ninguna comprobación|^No pude reponer|^Cambiaron dependencias/;

/** Líneas que caben sin tener que subir en una terminal pequeña. */
export const MAX_LINEAS = 12;
const ANCHO = 400;

/** Qué hacer con cada motivo; lo que no está aquí lleva el consejo general. @type {Record<string, string>} */
const QUE_HACER = {
  rojo_no_demostrado: 'añade una prueba que falle con el código de antes y repite. Si tu cambio ya está en un commit, compara con el de antes con --desde.',
  errores_no_detectados: 'haz que la prueba compruebe el resultado (qué devuelve o qué cambia), no solo que el código se ejecuta.',
  sin_comprobaciones: 'añade a la prueba una comprobación (assert, expect…) del resultado que esperas.',
  no_medido: 'mira que la prueba ejecute lo que cambiaste y que compruebe el resultado con assert o expect: otros errores no se reconocen como comprobación.',
  no_aplicable: 'si tu cambio ya está en un commit, compara con el de antes: fragua comprobar --desde <rama o commit>.',
  cambio_sin_reponer: 'confirma ese cambio de configuración por separado y repite con --desde <ese commit>.',
  original_no_disponible: 'descarga el historial completo del repositorio, o elige otra referencia con --desde.',
  resultado_inestable: 'arregla primero la prueba que cambia de resultado (suele ser por la hora, el orden o el azar).',
  rojo_no_concluyente: 'repite; si vuelve a pasar, mira --detalle.',
  salida_no_reconocida: 'usa node --test, jest, vitest, pytest, unittest o go test para poder leer prueba a prueba.',
  pruebas_cortadas: 'quita lo que cierra el proceso (process.exit) del código que cargan las pruebas; si dependen de una condición, márcalas con skip en vez de no declararlas.',
  todas_saltadas: 'quita la marca que las salta (skip, todo) y repite.',
  archivos_sin_pruebas: 'escribe al menos una prueba en esos archivos.',
  referencia_invalida: 'mira si git log --oneline funciona aquí y si sale esa referencia, y repite.',
};

const corta = (/** @type {string} */ t) => { const u = t.replace(/\s*\n\s*/g, ' ').trim(); return u.length > ANCHO ? `${u.slice(0, ANCHO - 1)}…` : u; };
const lista = (/** @type {string[]} */ l, /** @type {number} */ max = 3) => l.slice(0, max).join(', ') + (l.length > max ? ` y ${l.length - max} más` : '');

/**
 * @param {any} r  resultado de `verificar`
 * @param {{ base?: { descripcion: string }|null, sinBase?: string|null }} [o]  contra qué se comparó y cómo se eligió; `sinBase`: por qué no se comparó
 * @returns {string}
 */
export function pantallaDe(r, o = {}) {
  const rv = r.rojoVerde;
  const demostrado = r.veredicto === 'pasa' && rv?.comprobado === true;
  // Los avisos que limitan el «sí» van pegados al título; los demás, contados al final
  const matices = demostrado ? r.avisos.filter((/** @type {string} */ a) => LIMITA.test(a)).slice(0, 3) : [];
  if (demostrado && !(rv.medida?.detectados > 0) && matices.length === 0) matices.push('No pude medir si tus pruebas detectarían un error.');
  const noRegistrado = r.registro?.error ? 'NO REGISTRADO (cuenta como fallo). ' : '';
  const titulo = demostrado
    ? matices.length > 0 ? 'DEMOSTRADO, CON UN AVISO: tus pruebas fallan sin el cambio y pasan con él.' : 'DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.'
    : r.veredicto === 'pasa' ? 'PASA: las pruebas pasan, pero no se comprobó el cambio.' : r.motivoCodigo === 'no_aplicable' ? 'NO APLICABLE: las pruebas pasan, pero no hay código cambiado que comprobar (cuenta como fallo).' : tituloDe(r);
  const l = [...marcaDePruebas(r), `${noRegistrado}${titulo}`, ...matices.map((/** @type {string} */ m) => corta(`Aviso: ${m}`))];
  if (demostrado && noRegistrado) l.push('Qué hacer: mira que se pueda escribir en la carpeta .sdd y repite, o quita --registrar.');

  if (!demostrado) {
    const motivo = r.motivo ? lineasDelMotivo(r) : [];
    l.push(...motivo.map((x) => corta(x.replace('Se pidió comprobar rojo→verde y no quedó comprobado: ', ''))));
    if (r.veredicto === 'pasa' && o.sinBase) l.push(`Motivo: ${o.sinBase}`);
    if (r.veredicto === 'falla' && !r.motivo) l.push(...fallos(r));
    if (!motivo.some((x) => x.startsWith('Qué hacer:'))) l.push(`Qué hacer: ${consejo(r, o.sinBase)}`);
  }
  if (o.base) l.push(corta(`Comparado con: ${o.base.descripcion}`));
  if (rv && rv.revertidos.length + rv.quitados.length > 0) l.push(corta(`Código cambiado: ${lista([...rv.revertidos, ...rv.quitados])}`));
  if (demostrado) {
    l.push(corta(`Pruebas que lo demuestran: ${lista(rv.pruebas ?? [], 2)}`));
    const m = rv.medida;
    if (m?.probados > 0) l.push(corta(`Errores puestos a propósito: detectan ${m.detectados} de ${m.probados}${m.descartados > 0 ? `; ${m.descartados} no sirvieron para medir` : ''}${m.vivos.length > 0 ? `; sin detectar: ${lista(m.vivos.map((/** @type {any} */ x) => `${x.ruta}:${x.linea}`))}` : ''}`));
  }
  if (r.mutacion) l.push(`Medición pedida con --mutacion: ${r.mutacion.concluyente ? `detecta ${r.mutacion.detectadas} de ${r.mutacion.probadas}` : 'no concluyente'}.`);
  if (r.registro) l.push(r.registro.error ? `Registro: NO se pudo registrar: ${r.registro.error}` : `Registro: ${r.registro.archivo}`);
  // Un aviso sobre las pruebas se dice aquí; los demás se cuentan
  const avisos = r.avisos.filter((/** @type {string} */ a) => !matices.includes(a));
  const importantes = avisos.filter((/** @type {string} */ a) => a.startsWith('Pruebas ') || a === SIN_RESUMEN);
  const caben = Math.max(0, Math.min(importantes.length, MAX_LINEAS - l.length - 3));
  l.push(...importantes.slice(0, caben).map((/** @type {string} */ a) => corta(`Aviso: ${a}`)));
  const resto = avisos.length - caben;
  l.push('No dice que el código haga lo que pediste: eso tienes que mirarlo tú. Acordar por escrito lo que pides: todavía no.');
  l.push(`${resto > 0 ? `Hay ${resto} aviso(s) más. ` : ''}Para ver todo: repite con --detalle (vuelve a ejecutar las pruebas).`);
  return l.join('\n');
}

/** Las líneas de la salida que nombran lo que falló. @param {any} r */
function fallos(r) {
  const l = String(r.salida ?? '').split('\n').filter((/** @type {string} */ x) => !/^\s*not ok .*# (?:TODO|SKIP)\b/i.test(x) && /^\s*(?:✖ (?!failing)|✕ |× |FAILED |ERROR |--- FAIL|not ok |● |(?:FAIL|ERROR): )/.test(x)).map((/** @type {string} */ x) => x.trim());
  const unicas = [...new Set(l.map((/** @type {string} */ x) => x.replace(/ \([\d.]+ ?m?s\)$/, '').replace(/^not ok \d+ - /, '✖ ')))];
  if (r.cortePorTiempo) return ['Motivo: se cortaron por tiempo.'];
  if (r.cortePorMemoria) return ['Motivo: se cortaron por memoria.'];
  return [corta(`Motivo: ${unicas.length > 0 ? `fallan ${lista(unicas)}` : `la orden terminó con código ${r.codigoPruebas}`}`)];
}

/** @param {any} r @param {string|null} [sinBase] */
function consejo(r, sinBase) {
  if (r.veredicto === 'pasa' && /no es un repositorio de git/.test(sinBase ?? '')) return 'para comparar hace falta git: guarda la versión de antes con git init y git commit, aplica el cambio y repite.';
  if (r.veredicto === 'pasa') return 'di contra qué comparar: fragua comprobar --desde <rama o commit de antes del cambio>.';
  if (r.motivoCodigo && QUE_HACER[r.motivoCodigo]) return QUE_HACER[r.motivoCodigo];
  if (r.veredicto === 'ocupado') return 'espera a que termine la otra comprobación y repite.';
  if (r.veredicto === 'no_verificable') return 'ejecuta la orden en la carpeta que tiene package.json, requirements.txt, pyproject.toml o go.mod.';
  if (r.veredicto === 'sin_pruebas') return 'escribe una prueba del cambio, o di la orden que las ejecuta con --comando "<pruebas>".';
  if (r.veredicto === 'infraestructura') return 'comprueba que docker version responde y repite.';
  if (r.codigoPruebas !== null && r.codigoPruebas !== 0) return 'arregla lo que falla y repite; la salida completa sale con --detalle.';
  return 'corrige lo que dice el motivo y repite; con --detalle sale todo.';
}

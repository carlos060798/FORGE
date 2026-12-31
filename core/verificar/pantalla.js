// @ts-check
/**
 * verificar/pantalla.js — Lo que `fragua comprobar` enseña a una persona, en doce líneas como mucho
 *
 * Primero la respuesta, después por qué, contra qué se comparó y qué hacer. El resto (tabla de garantías, cada archivo, la salida
 * de las pruebas) sale con `--detalle` y siempre en `--json`. No decide nada: el veredicto ya viene dado.
 */

import { EXPLICACIONES } from '../lenguaje-claro.js';
import { SIN_RESUMEN, lineaDeAceptacion, lineasDelMotivo, marcaDePruebas, marcaSinAislar, tituloDe } from './resultado.js';

/** Avisos que dicen hasta dónde llega un «sí». */
const LIMITA = /no pude (?:medir|separar)|^También cambiaron archivos que no son código|^Lo único que notaron|^No pude reponer|^Cambiaron dependencias/;

/** Líneas que caben sin tener que subir en una terminal pequeña. */
export const MAX_LINEAS = 12;
const ANCHO = 400;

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
  /** @type {string[]} */ const graves = ((r.motivoCodigo === 'avisos_graves' || r.aceptacion) && r.avisosGraves ? r.avisosGraves : []).map((/** @type {any} */ g) => g.detalle);
  const matices = demostrado ? r.avisos.filter((/** @type {string} */ a) => LIMITA.test(a) && !graves.includes(a)).slice(0, graves.length > 0 ? 1 : 3) : [];
  if (demostrado && !(rv.medida?.detectados > 0) && matices.length + graves.length === 0) matices.push('No pude medir si tus pruebas detectarían un error.');
  const noRegistrado = r.registro?.error ? 'NO REGISTRADO (cuenta como fallo). ' : '';
  // El título de `verificar` ya trae la marca de «sin aislar»; los de aquí, no
  const propio = demostrado || r.veredicto === 'pasa' || r.motivoCodigo === 'no_aplicable';
  const titulo = (propio ? marcaSinAislar(r) : '') + (demostrado
    ? r.aceptacion ? 'DEMOSTRADO, CON AVISOS GRAVES ACEPTADOS POR UNA PERSONA: tus pruebas fallan sin el cambio y pasan con él.' : matices.length > 0 ? 'DEMOSTRADO, CON UN AVISO: tus pruebas fallan sin el cambio y pasan con él.' : 'DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.'
    : r.veredicto === 'pasa' ? 'PASA: las pruebas pasan, pero no se comprobó el cambio.' : r.motivoCodigo === 'no_aplicable' ? 'NO APLICABLE: las pruebas pasan, pero no hay código cambiado que comprobar (cuenta como fallo).' : tituloDe(r));
  const l = [...marcaDePruebas(r), `${noRegistrado}${titulo}`, ...graves.slice(0, 3).map((x) => corta(`Aviso grave: ${x}`)), ...lineaDeAceptacion(r).map(corta), ...matices.map((/** @type {string} */ m) => corta(`Aviso: ${m}`))];
  if (demostrado && noRegistrado) l.push('Qué hacer: mira que se pueda escribir en la carpeta .sdd y repite, o quita --registrar.');

  if (!demostrado) {
    // Los avisos graves ya son el motivo
    const motivo = r.motivo && graves.length === 0 ? lineasDelMotivo(r) : [];
    l.push(...motivo.map((x) => corta(x.replace('Se pidió comprobar rojo→verde y no quedó comprobado: ', '').replace(r.motivoCodigo === 'aceptar_exige_persona' ? / Qué hacer: .*$/ : '', ''))));
    if (r.veredicto === 'pasa' && o.sinBase) l.push(`Motivo: ${o.sinBase}`);
    if (r.veredicto === 'falla' && !r.motivo) l.push(...fallos(r));
    if (!motivo.some((x) => x.startsWith('Qué hacer:'))) l.push(`Qué hacer: ${consejo(r, o.sinBase)}`);
  }
  if (r.sinAislar && r.codigoPruebas !== null) l.push('Aislada: NO. Las pruebas corrieron en tu equipo, con tus permisos, tus archivos y la red.');
  if (o.base) l.push(corta(`Comparado con: ${o.base.descripcion}`));
  if (rv && rv.revertidos.length + rv.quitados.length > 0) l.push(corta(`Código cambiado: ${lista([...rv.revertidos, ...rv.quitados])}`));
  if (demostrado) {
    l.push(corta(`Pruebas que lo demuestran: ${lista(rv.pruebas ?? [], 2)}`));
    const m = rv.medida;
    // Los valores fijos de fuera de una función no cuentan, salvo que no haya otra cosa
    const fijos = m?.valoresFijos && m.valoresFijos.probados < m.probados - m.descartados ? m.valoresFijos : { probados: 0, detectados: 0 };
    // Lo que nota otra prueba del proyecto también está vigilado
    const vivos = (m?.vivos ?? []).filter((/** @type {any} */ x) => x.porOtra !== true);
    if (m?.probados > 0) l.push(corta(`Errores puestos a propósito: detectan ${m.detectados - fijos.detectados + m.vivos.length - vivos.length} de ${m.probados - fijos.probados}${fijos.probados > 0 ? `, y ${fijos.detectados} de ${fijos.probados} en valores fijos` : ''}${m.sinEjecutar === null ? '; no se midió qué líneas ejecutan' : ''}${m.descartados > 0 ? `; ${m.descartados} no sirvieron para medir` : ''}${vivos.length > 0 ? `; sin detectar: ${lista(vivos.map((/** @type {any} */ x) => `${x.ruta}:${x.linea}`))}` : ''}`));
  }
  if (r.mutacion) l.push(`Medición pedida con --mutacion: ${r.mutacion.concluyente ? `detecta ${r.mutacion.detectadas} de ${r.mutacion.probadas}` : 'no concluyente'}.`);
  if (r.registro) l.push(r.registro.error ? `Registro: NO se pudo registrar: ${r.registro.error}` : `Registro: ${r.registro.archivo}`);
  // Un aviso sobre las pruebas se dice aquí; los demás se cuentan
  const avisos = r.avisos.filter((/** @type {string} */ a) => !matices.includes(a) && !graves.slice(0, 3).includes(a));
  const importantes = avisos.filter((/** @type {string} */ a) => a.startsWith('Pruebas ') || a === SIN_RESUMEN);
  const caben = Math.max(0, Math.min(importantes.length, MAX_LINEAS - l.length - 3));
  l.push(...importantes.slice(0, caben).map((/** @type {string} */ a) => corta(`Aviso: ${a}`)));
  const resto = avisos.length - caben;
  // De quién viene la prueba. Si ya es el motivo del fallo, no se repite
  const ej = r.ejemplos;
  if (r.veredicto === 'pasa' && ej?.procedencia !== 'autor' && ej) l.push(corta(`${ej.detalle} Fuera de ${ej.total === 1 ? 'ese ejemplo' : `esos ${ej.total} ejemplos`} no dice que el código haga lo que pediste: eso tienes que mirarlo tú.`));
  else if (r.veredicto === 'pasa' && ej) l.push(corta(`${ej.detalle} No dice que el código haga lo que pediste: míralo tú, o acuérdalo antes del próximo cambio con fragua ejemplos.`));
  else l.push('No dice que el código haga lo que pediste: eso tienes que mirarlo tú. Para acordarlo antes de un cambio: fragua ejemplos.');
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
  if (r.motivoCodigo === 'avisos_graves') return `${EXPLICACIONES[r.avisosGraves[0].codigo].hacer.replace(/\.$/, '')}, y repite. Si es correcto así, solo una persona puede aceptarlo, en su terminal: la misma orden con --aceptar-avisos "<por qué>".`;
  if (r.motivoCodigo && Object.hasOwn(EXPLICACIONES, r.motivoCodigo)) return EXPLICACIONES[r.motivoCodigo].hacer;
  if (r.veredicto === 'ocupado') return EXPLICACIONES.verificacion_en_curso.hacer;
  if (r.veredicto === 'no_verificable') return 'ejecuta la orden en la carpeta que tiene package.json, requirements.txt, pyproject.toml o go.mod.';
  if (r.veredicto === 'sin_pruebas') return 'escribe una prueba del cambio, o di la orden que las ejecuta con --comando "<pruebas>".';
  if (r.veredicto === 'infraestructura' && r.sinAislar) return 'mira el motivo y repite; con --detalle sale todo.';
  if (r.veredicto === 'infraestructura') return 'comprueba que docker version responde y repite.';
  if (r.codigoPruebas !== null && r.codigoPruebas !== 0) return 'arregla lo que falla y repite; la salida completa sale con --detalle.';
  return 'corrige lo que dice el motivo y repite; con --detalle sale todo.';
}

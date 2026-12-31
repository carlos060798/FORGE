// @ts-check
/**
 * verificar/paquetes.js — Un cambio en un repositorio con varios paquetes: cada paquete con sus pruebas (P3)
 *
 * Cada archivo de código cambiado va a su paquete más cercano, y cada paquete se comprueba como un proyecto: sus pruebas, sus
 * dependencias y el código actual de los demás. Solo sale «demostrado» si lo está cada uno. Con algo que esto no sabe repartir
 * (código de la raíz, un paquete sin pruebas propias, puertas declaradas, una orden escrita a mano) se comprueba la raíz entera,
 * como un proyecto de un solo paquete.
 */

import * as path from 'node:path';
import { leerPuertas } from '../puertas/config.js';
import { leerPaquete, paqueteMasCercano, paquetesDelEspacio } from '../sandbox/manifiestos.js';
import { detectStack, problemaConOrdenDePruebas } from '../stack-detector.js';
import { impedimentoDelPlan, planDeRojo } from './demostracion.js';
import { sinLasQueCorrieron } from './graves.js';
import { revisarPruebas } from './pruebas-cambiadas.js';
import { crearResultado } from './resultado.js';

/** De peor a mejor: el resultado del conjunto es el del peor. */
const GRAVEDAD = ['falla', 'sin_pruebas', 'infraestructura', 'ocupado', 'no_verificable', 'pasa'];
const lista = (/** @type {string[]} */ l) => l.slice(0, 5).join(', ') + (l.length > 5 ? ` y ${l.length - 5} más` : '');

/**
 * @template R
 * @param {any} opciones  las de `verificar`, con `rojoDesde`
 * @param {(o: any) => Promise<R>} ejecutar  la verificación de un solo proyecto
 * @param {(parte: R) => { ningunaSaltada: boolean, enteros: string[] }|undefined} corrieron  qué se vio ejecutar en un paquete
 * @returns {Promise<{ resultado: any, partes: R[] }|null>}  null: que se compruebe la raíz como siempre
 */
export async function verificarPorPaquetes(opciones, ejecutar, corrieron) {
  const raiz = path.resolve(opciones.cwd ?? process.cwd());
  const paquetes = paquetesDelEspacio(raiz);
  if (paquetes.length === 0) return null;
  const puertas = leerPuertas(raiz);
  if (puertas.ok === false || puertas.declarada) return null;
  const plan = await planDeRojo(raiz, opciones.rojoDesde);
  if (plan.ok === false || plan.deCodigo.length === 0) return null;
  const cambiados = [...new Set(plan.deCodigo.map((r) => paqueteMasCercano(r, paquetes)))].sort();
  const conPruebas = (/** @type {string} */ p) => problemaConOrdenDePruebas(path.join(raiz, p), detectStack(path.join(raiz, p)).test_cmd) === null;
  if (cambiados.some((p) => p === '' || !conPruebas(p))) return null;

  /** @type {any[]} */ const partes = [];
  for (const p of cambiados) partes.push(await ejecutar({ ...opciones, cwd: path.join(raiz, p), configDe: raiz }));

  // Los avisos sobre las pruebas se miran en el repositorio entero: una prueba borrada o saltada cuenta aunque su paquete no tenga
  // código cambiado, y una movida de un paquete a otro no está borrada. Una marca que la ejecución desmiente, solo en su paquete
  const revision = await revisarPruebas(raiz, opciones.rojoDesde);
  const enteros = cambiados.flatMap((p, i) => {
    const visto = corrieron(partes[i]);
    if (visto?.ningunaSaltada) return revision.graves.flatMap((g) => g.archivos).filter((a) => paqueteMasCercano(a, paquetes) === p);
    return (visto?.enteros ?? []).map((a) => `${p}/${a}`);
  });
  const graves = sinLasQueCorrieron(revision.graves, { ningunaSaltada: false, enteros });

  const orden = partes.map((r, i) => ({ r, p: cambiados[i] })).sort((a, b) => GRAVEDAD.indexOf(a.r.veredicto) - GRAVEDAD.indexOf(b.r.veredicto));
  const peor = orden[0];
  // Lo que cambió fuera de los paquetes comprobados y no vuelve a su versión anterior: sin separarlo no hay conclusión
  const impide = peor.r.veredicto === 'pasa' ? impedimentoDelPlan(plan) : null;
  const con = (/** @type {string} */ p, /** @type {string[]} */ l) => l.map((x) => `${p}/${x}`);
  const rv = orden.filter((x) => x.r.rojoVerde);
  const suma = (/** @type {string} */ k) => rv.reduce((s, x) => s + (x.r.rojoVerde.medida?.[k] ?? 0), 0);
  const sumaFijos = (/** @type {string} */ k) => rv.reduce((s, x) => s + (x.r.rojoVerde.medida?.valoresFijos?.[k] ?? 0), 0);
  const demostrado = impide === null && rv.length === orden.length && rv.every((x) => x.r.rojoVerde.comprobado);
  const motivoRojo = impide?.motivo ?? (peor.r.rojoVerde?.motivo ? `${peor.p}: ${peor.r.rojoVerde.motivo}` : null);
  const rojoVerde = rv.length === 0 ? null : {
    ...(peor.r.rojoVerde ?? rv[0].r.rojoVerde), comprobado: demostrado, motivo: demostrado ? null : motivoRojo,
    revertidos: rv.flatMap((x) => con(x.p, x.r.rojoVerde.revertidos)), quitados: rv.flatMap((x) => con(x.p, x.r.rojoVerde.quitados)),
    pruebas: rv.flatMap((x) => con(x.p, x.r.rojoVerde.pruebas ?? [])),
    medida: rv.some((x) => x.r.rojoVerde.medida) ? {
      probados: suma('probados'), detectados: suma('detectados'), descartados: suma('descartados'), posibles: suma('posibles'),
      vivos: rv.flatMap((x) => (x.r.rojoVerde.medida?.vivos ?? []).map((/** @type {any} */ v) => ({ ...v, ruta: `${x.p}/${v.ruta}` }))),
      ...(rv.some((x) => x.r.rojoVerde.medida?.valoresFijos) ? { valoresFijos: { probados: sumaFijos('probados'), detectados: sumaFijos('detectados') } } : {}),
      // Con que un paquete no permita saberlo, no se afirma del conjunto
      sinEjecutar: rv.every((x) => Array.isArray(x.r.rojoVerde.medida?.sinEjecutar))
        ? rv.flatMap((x) => x.r.rojoVerde.medida.sinEjecutar.map((/** @type {any} */ l) => ({ ...l, ruta: `${x.p}/${l.ruta}` }))).slice(0, 50) : null,
    } : undefined,
  };

  const resto = paquetes.filter((p) => !cambiados.includes(p) && conPruebas(p));
  const dependen = resto.filter((p) => { const m = leerPaquete(raiz, `${p}/package.json`); const suyas = { ...m.dependencies, ...m.devDependencies, ...m.peerDependencies }; return cambiados.some((c) => leerPaquete(raiz, `${c}/package.json`).name in suyas); });
  const decir = (/** @type {string} */ a, /** @type {string} */ p) => (a.startsWith('No se respeta ') || a.startsWith('Hay más de un archivo de bloqueo') ? a : `${a} (en ${p})`);
  const propios = [...new Set(orden.flatMap(({ r, p }) => r.avisos.map((/** @type {string} */ a) => decir(a, p))))];
  // Quien llama los convierte en fallo, o pide a una persona que los acepte: todos juntos, los de todos los paquetes
  graves.push(...orden.flatMap(({ r, p }) => (r.avisosGraves ?? []).map((/** @type {any} */ g) => ({ codigo: g.codigo, detalle: decir(g.detalle, p), archivos: con(p, g.archivos) }))));
  const conGraves = new Set(graves.flatMap((g) => g.archivos.map((a) => paqueteMasCercano(a, paquetes))));
  const estado = (/** @type {{ r: any, p: string }} */ x) => (x.r.veredicto !== 'pasa' ? 'no' : conGraves.has(x.p) ? 'con avisos graves' : 'demostrado');
  const motivo = impide ? `Se pidió comprobar rojo→verde y no quedó comprobado: ${impide.motivo}`
    : peor.r.motivo === null ? (peor.r.veredicto === 'falla' ? `Fallan las pruebas de ${peor.p}` : null) : peor.r.motivo.replace(/^(Se pidió comprobar rojo→verde y no quedó comprobado: )?/, (/** @type {string} */ inicio) => `${inicio}${peor.p}: `);
  const resultado = crearResultado({
    veredicto: impide ? 'falla' : peor.r.veredicto, motivo, motivoCodigo: impide?.motivoCodigo ?? /** @type {any} */ (peor.r).motivoCodigo ?? orden.map((x) => /** @type {any} */ (x.r).motivoCodigo).find(Boolean),
    codigoPruebas: peor.r.codigoPruebas, comando: peor.r.comando, lenguaje: peor.r.lenguaje, imagen: peor.r.imagen,
    duracionMs: partes.reduce((s, r) => s + r.duracionMs, 0), cortePorTiempo: peor.r.cortePorTiempo, cortePorMemoria: peor.r.cortePorMemoria,
    salida: orden.length === 1 ? peor.r.salida : `${orden.slice(1).map((x) => `--- ${x.p} ---\n${x.r.salida.trimEnd().split('\n').slice(-8).join('\n')}`).join('\n')}\n--- ${peor.p} ---\n${peor.r.salida}`,
    rojoVerde, avisosGraves: graves,
    avisos: [
      ...revision.avisos, ...propios,
      ...(plan.dependencias.length > 0 && !propios.some((a) => a.startsWith('Cambiaron dependencias')) ? [`Cambiaron dependencias (${lista(plan.dependencias)}): el código de antes se prueba con las de ahora.`] : []),
      `Se comprobó paquete a paquete: ${orden.map((x) => `${x.p} (${estado(x)})`).sort().join(', ')}.`,
      ...(dependen.length > 0 ? [`No se ejecutaron las pruebas de ${lista(dependen)}, que ${dependen.length === 1 ? 'usa' : 'usan'} lo que cambiaste: ejecútalas antes de unir el cambio.`] : []),
      ...(resto.length > dependen.length ? [`Tampoco se ejecutaron las pruebas de los paquetes que no cambiaste (${lista(resto.filter((p) => !dependen.includes(p)))}).`] : []),
    ],
  });
  return { resultado, partes };
}

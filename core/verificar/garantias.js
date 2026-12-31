// @ts-check
/**
 * verificar/garantias.js — La tabla de garantías de `comprobar` (E2-10): cada una con sí o no, sin maquillar
 *
 * «Sí» solo para lo que se vio en esta ejecución o en un registro que se puede comprobar. Lo que Fragua no puede mirar
 * figura igualmente, con «no»: así la lista no hace parecer completo un resultado que solo dice que unas pruebas pasan.
 */

import { verificarAprobacionDeSpec } from '../aprobaciones-registro.js';
import { leerEstadoProyecto } from '../state-store.js';
import { SIN_RESUMEN } from './resultado.js';

/** @typedef {{ id: string, titulo: string, cumple: boolean, detalle: string }} Garantia */

/** ¿Hay una especificación con aprobación firmada y vigente? @param {string} cwd */
function especificacionAprobada(cwd) {
  try {
    const estado = leerEstadoProyecto(cwd);
    return verificarAprobacionDeSpec(cwd, estado) === null;
  } catch {
    return false;
  }
}

/**
 * @param {string} cwd
 * @param {Record<string, any>} r  resultado de `verificar`, ya juzgado
 * @param {{ opcionDeRojo?: string }} [o]  cómo se llama aquí la opción que pide el rojo: `--desde` en `comprobar`
 * @returns {Garantia[]}
 */
export function garantiasDe(cwd, r, o = {}) {
  const sinResumen = (r.avisos ?? []).includes(SIN_RESUMEN);
  const m = r.mutacion;
  const p = r.puertas;
  const fila = (/** @type {string} */ id, /** @type {string} */ titulo, /** @type {boolean} */ cumple, /** @type {string} */ si, /** @type {string} */ no) =>
    ({ id, titulo, cumple, detalle: cumple ? si : no });
  return [
    fila('pruebas_pasan', 'Las pruebas existentes pasan', r.codigoPruebas === 0 && r.veredicto !== 'sin_pruebas' && !sinResumen, 'terminaron con código 0', r.codigoPruebas === null ? 'no se ejecutaron' : sinResumen ? 'la orden terminó con código 0, pero en su salida no se reconoce ninguna prueba' : 'no pasaron o no se ejecutó ninguna'),
    fila('aislada', 'Se ejecutaron en un contenedor aislado', r.codigoPruebas !== null && r.imagen !== null, 'sin red, sobre una copia', r.codigoPruebas === null ? 'no se ejecutó nada' : r.sinAislar ? 'SIN AISLAR: corrieron en tu equipo, con tus permisos, tus archivos y la red' : 'no consta un contenedor'),
    fila('rojo_verde', 'Las pruebas fallan sin el cambio y pasan con él', r.rojoVerde?.comprobado === true, `contra ${r.rojoVerde?.referencia}; las mismas pruebas, varias veces, y notan algún error puesto a propósito, salvo aviso; no dice que comprueben lo que pediste`, r.rojoVerde ? 'no quedó comprobado' : `no se pidió (${o.opcionDeRojo ?? '--rojo-desde'} <ref>)`),
    fila('detectan_cambios', 'Las pruebas detectan cambios deliberados', m?.veredicto === 'cumple_el_minimo', `${m?.detectadas} de ${m?.probadas}, con el mínimo pedido`,
      !m ? 'no se pidió (--mutacion)' : m.veredicto === 'medida' ? `medido ${m.detectadas} de ${m.probadas}; sin mínimo declarado (--mutacion-minima) no se afirma` : 'no concluyente o bajo el mínimo'),
    fila('ejemplo_previo', 'Cumple un ejemplo que una persona acordó antes del cambio', r.veredicto === 'pasa' && r.ejemplos?.procedencia === 'ejemplo_previo', 'firmado en este equipo antes del cambio; sin el cambio no se cumplía', r.ejemplos?.procedencia === 'ejemplo_en_la_base' ? 'ya estaba en la referencia, pero aquí no se puede comprobar la firma' : r.ejemplos?.total ? 'los que hay no lo demuestran' : 'no hay ninguno (fragua ejemplos)'),
    fila('puertas', 'Las puertas declaradas pasan', p?.ejecutadas === true && p.resultados.length > 0 && p.resultados.every((/** @type {any} */ x) => x.categoria === 'pass'), 'todas', p ? 'alguna no pasó o no se ejecutó' : 'no hay puertas declaradas'),
    fila('spec_aprobada', 'Hay una especificación aprobada con registro firmado', especificacionAprobada(cwd), 'firma local, vigente', 'no hay aprobación registrada y vigente'),
    fila('autor_verificado', 'Está comprobado quién escribió las pruebas', r.autorPruebas?.estado === 'verificado', String(r.autorPruebas?.quien), r.autorPruebas?.estado === 'declarado' ? 'solo está declarado' : 'no se sabe'),
    fila('evidencia_registrada', 'Queda evidencia registrada de este resultado', typeof r.registro?.archivo === 'string', String(r.registro?.archivo), r.registro?.error ? 'no se pudo registrar' : 'no se pidió (--registrar)'),
    fila('guardian_observado', 'El guardián vigiló mientras se escribía el código', false, '', 'esta orden no ve cómo se escribió'),
    fila('revision_humana', 'Una persona revisó el código', false, '', 'esta orden no puede saberlo'),
    fila('hace_lo_pedido', 'El código hace lo que querías', false, '', 'las pruebas solo comprueban lo que prueban'),
  ];
}

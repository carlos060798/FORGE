// @ts-check
/**
 * constancias.js — Lo que se comprobó de verdad, para abrir la construcción y cerrar el trabajo
 *
 * Quien ejecuta las pruebas (la verificación aislada con `--registrar` y el ciclo) deja en `.sdd/motor/constancias.json`
 * la última prueba en rojo y el último verde: de qué especificación, con qué orden, sobre qué contenido y con qué código.
 * Cada una va sellada con la clave del usuario (core/ciclo/sello.js): escrita o retocada a mano no vale. El sello no
 * protege frente a quien corre con los permisos de la persona y puede leer esa clave.
 *
 * Todo se decide con códigos de salida, categorías y huellas; nunca con el texto que imprimen las pruebas.
 */

import * as path from 'node:path';
import { huellaDeContenido } from './contenido.js';
import { hashDeArchivo, specActivaDeEstado, specDeEstado } from '../aprobaciones-registro.js';
import { huellaDeDocumentos } from '../aprobacion-documentos.js';
import { crearDirectorio, escribirArchivo, leerArchivo } from '../escritura-segura.js';
import { redactar } from '../ciclo/redactar.js';
import { sellar, selloValido } from '../ciclo/sello.js';
import { leerEstadoProyecto } from '../state-store.js';
import { leerPuertas } from '../puertas/config.js';
import { detectStack } from '../stack-detector.js';
import { raizDeSdd } from '../copia/raiz.js';

export const ARCHIVO = '.sdd/motor/constancias.json';

/** Códigos con los que la orden de pruebas no llegó a ejecutarse: no son una prueba que falla. */
const SIN_EJECUTAR = [0, 126, 127];

/** La orden de pruebas del proyecto, como queda escrita en una constancia. @param {string} cwd */
export const comandoDelProyecto = (cwd) => redactar(String(detectStack(cwd).test_cmd ?? '').trim());

/**
 * Las puertas declaradas, con su orden: una puerta que cambia de orden es otra. null si la declaración no se puede leer.
 * @param {string} cwd @returns {string[]|null}
 */
export function puertasDeclaradas(cwd) {
  const leidas = leerPuertas(cwd);
  if (leidas.ok === false) return null;
  return leidas.declarada ? leidas.puertas.map((p) => marcaDePuerta(p.nombre, redactar(p.comando))) : [];
}

/** @param {string} nombre @param {string} comando */
export const marcaDePuerta = (nombre, comando) => `${nombre}\n${comando}`;

/**
 * La especificación de la que trata lo que se comprueba: la activa y la huella de su texto.
 * @param {string} cwd @param {Record<string, any>} estado
 * @returns {{ id: string, sha256: string|null }|null}
 */
export function especificacionVigente(cwd, estado) {
  if (!specActivaDeEstado(estado) && !estado?.spec_draft_path) return null;
  const { ruta, id } = specDeEstado(cwd, estado);
  let sha256 = null;
  try { sha256 = hashDeArchivo(cwd, ruta); } catch { /* un enlace o un archivo desmesurado: sin huella */ }
  return { id, sha256 };
}

/**
 * La revisión de los documentos que acompañan a la especificación (E3-10); null si no se pueden leer.
 * @param {string} cwd @param {Record<string, any>} estado
 */
export function revisionVigente(cwd, estado) {
  try { return huellaDeDocumentos(cwd, estado); } catch { return null; }
}

/** Evidencia de revisiones anteriores: se conserva para leerla, no abre ni cierra nada. @param {string} cwd @returns {Record<string, any>[]} */
export function constanciasHistoricas(cwd) {
  const h = leer(cwd).historicas;
  return Array.isArray(h) ? h : [];
}

const MAX_HISTORICAS = 20;

/** Antes de sustituir o retirar una constancia de otra revisión, se guarda. @param {Record<string, any>} guardado @param {'rojo'|'verde'} tipo @param {Record<string, unknown>} nueva */
function conservar(guardado, tipo, nueva) {
  const vieja = guardado[tipo];
  if (!vieja || (vieja.revision === nueva.revision && JSON.stringify(vieja.especificacion) === JSON.stringify(nueva.especificacion))) return;
  guardado.historicas = [...(Array.isArray(guardado.historicas) ? guardado.historicas : []), vieja].slice(-MAX_HISTORICAS);
}

/**
 * La foto que se toma ANTES de correr las pruebas.
 * @param {string} cwd
 * @throws {import('../state-store.js').ErrorEstadoIlegible}  con estado.json ilegible no se supone «sin especificación» (E1-08)
 */
export function fotografiar(cwd) {
  const estado = leerEstadoProyecto(cwd);
  const proyecto = raizDeSdd(cwd);
  return { huella: huellaDeContenido(cwd), especificacion: especificacionVigente(proyecto, estado), revision: revisionVigente(proyecto, estado) };
}

/** @param {string} carpeta @returns {Record<string, any>} lo anotado; vacío si no hay nada legible */
function leer(carpeta) {
  const cwd = raizDeSdd(carpeta);
  try {
    const texto = leerArchivo(cwd, path.join(cwd, ARCHIVO), { maxBytes: 1024 * 1024 });
    const datos = texto === null ? null : JSON.parse(texto);
    return datos && typeof datos === 'object' && !Array.isArray(datos) ? datos : {};
  } catch {
    return {};
  }
}

/**
 * La constancia de un tipo, solo si su sello es auténtico.
 * @param {string} cwd @param {'rojo'|'verde'} tipo
 * @returns {{ constancia: Record<string, any>|null, falsa: boolean }}
 */
export function constanciaDe(cwd, tipo) {
  const guardada = leer(cwd)[tipo];
  if (!guardada || typeof guardada !== 'object') return { constancia: null, falsa: false };
  const { sello, ...datos } = guardada;
  if (datos.tipo !== tipo || !selloValido({ constancia: datos }, sello)) return { constancia: null, falsa: true };
  return { constancia: datos, falsa: false };
}

/** @typedef {'aislado'|'aislado-so'|'local'} NivelDeEjecucion */

/**
 * Con qué se aisló una ejecución, según el ejecutor: contenedor, aislamiento del sistema operativo o nada.
 * @param {object} ejecutor  con `local` o `nivelAislamiento` si no es el de contenedor
 * @returns {NivelDeEjecucion}
 */
export function nivelDeEjecutor(ejecutor) {
  const { local, nivelAislamiento } = /** @type {{ local?: boolean, nivelAislamiento?: string }} */ (ejecutor);
  if (local === true) return 'local';
  return nivelAislamiento === 'aislado-so' ? 'aislado-so' : 'aislado';
}

/**
 * Anota el resultado de una ejecución de las pruebas del proyecto. Un verde exige que pasaran con código 0; un rojo, que
 * fallaran habiéndose ejecutado y sin cortes de tiempo ni memoria. Un fallo posterior sobre el mismo contenido retira
 * el verde. Un fallo del entorno no dice nada y no cambia nada.
 *
 * @param {string} cwd
 * @param {{ antes: ReturnType<typeof fotografiar>, origen: 'verificar'|'ciclo', nivel: NivelDeEjecucion, veredicto: string,
 *   codigoPruebas: number|null, comando: string, cortePorTiempo?: boolean, cortePorMemoria?: boolean,
 *   puertas?: string[], rojoComprobado?: boolean }} hecho
 * @returns {string|null}  por qué no quedó constancia, o null
 */
export function anotarComprobacion(cwd, hecho) {
  if (hecho.veredicto === 'infraestructura' || hecho.veredicto === 'no_verificable') return null;
  const sin = (/** @type {string} */ motivo) => `Esta comprobación no sirve para «fragua step»: ${motivo}.`;
  const { huella, especificacion } = hecho.antes;
  if (huella.ok === false) return sin(huella.motivo);
  const despues = huellaDeContenido(cwd);
  if (despues.ok === false) return sin(despues.motivo);
  if (despues.contenido !== huella.contenido) return sin('el contenido del proyecto cambió mientras se comprobaba');
  try {
    if (redactar(hecho.comando.trim()) !== comandoDelProyecto(cwd)) return sin('no se usó la orden de pruebas del proyecto');
    const verde = hecho.veredicto === 'pasa' && hecho.codigoPruebas === 0;
    const rojo = (hecho.veredicto === 'falla' && Number.isInteger(hecho.codigoPruebas) && !SIN_EJECUTAR.includes(/** @type {number} */ (hecho.codigoPruebas))
      && !hecho.cortePorTiempo && !hecho.cortePorMemoria) || (verde && hecho.rojoComprobado === true);
    const comunes = {
      origen: hecho.origen, nivel: hecho.nivel, especificacion, comando: redactar(hecho.comando.trim()),
      contenido: huella.contenido, pruebas: huella.pruebas, cuando: new Date().toISOString(), revision: hecho.antes.revision,
    };
    const sellada = (/** @type {Record<string, unknown>} */ datos) => ({ ...datos, sello: sellar({ constancia: datos }) });
    const guardado = leer(cwd);
    let cambia = false;
    if (verde) { conservar(guardado, 'verde', comunes); guardado.verde = sellada({ tipo: 'verde', ...comunes, codigo: 0, puertas: hecho.puertas ?? [] }); cambia = true; }
    else if (guardado.verde?.contenido === huella.contenido) { delete guardado.verde; cambia = true; }
    // Rojo→verde comprobado en la misma ejecución: el rojo fue sobre el código anterior, con estas mismas pruebas
    if (rojo) { conservar(guardado, 'rojo', comunes); guardado.rojo = sellada({ tipo: 'rojo', ...comunes, codigo: verde ? null : hecho.codigoPruebas }); cambia = true; }
    if (cambia) {
      const proyecto = raizDeSdd(cwd);
      const destino = path.join(proyecto, ARCHIVO);
      crearDirectorio(proyecto, path.dirname(destino));
      escribirArchivo(proyecto, destino, `${JSON.stringify(guardado, null, 2)}\n`);
    }
    return null;
  } catch (e) {
    return sin(e instanceof Error ? e.message : String(e));
  }
}

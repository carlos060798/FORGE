/**
 * verificar/registro.js — `--registrar`: evidencia en `.sdd/` (solo cuando se pide)
 *
 * Toda escritura pasa por core/escritura-segura.js: ningún componente de la ruta puede ser un enlace
 * ni salir del proyecto. El archivo por verificación se crea en exclusiva (`crearArchivo`, nunca
 * sobrescribe) con un id único, así dos verificaciones simultáneas no se pisan. El evento se añade a
 * `.sdd/events.jsonl` con una sola escritura en modo append (como `EventLog`): no se reescribe el
 * archivo entero, para no perder eventos que otro proceso escriba a la vez.
 */

import * as fs from 'fs';
import * as path from 'path';
import { randomBytes } from 'crypto';
import { jsonRedactado } from '../ciclo/redactar.js';
import { crearArchivo, crearDirectorio, verificarRuta, ErrorEnlace } from '../escritura-segura.js';
import { registrarEncadenado } from '../evidencia/cadena.js';
import { anotarComprobacion, marcaDePuerta } from '../evidencia/constancias.js';
import { raizDeSdd } from '../copia/raiz.js';

/**
 * @param {string} cwd
 * @param {Record<string, any>} resultado  ya redactado
 * @param {{ env?: Record<string, string|undefined>, modelos?: unknown, rojoVerde?: boolean, antes?: any }} [opciones]
 *   `antes`: la foto del proyecto previa a las pruebas; con ella queda además la constancia para `fragua step`
 * @returns {{ ok: true, id: string, archivo: string, eventos: string, garantia: string, sinModeloReal?: true, sinConstancia?: string } | { ok: false, error: string }}
 */
export function registrarVerificacion(cwd, resultado, opciones = {}) {
  const codigo = path.resolve(cwd);
  const raiz = raizDeSdd(codigo);   // verificada en la copia de trabajo, la evidencia es del proyecto (ADR-100)
  const id = `${new Date().toISOString().replace(/[-:.]/g, '').replace('T', '-').slice(0, 19)}-${randomBytes(4).toString('hex')}`;
  const archivo = path.posix.join('.sdd', 'verificaciones', `${id}.json`);
  const eventos = path.posix.join('.sdd', 'events.jsonl');
  try {
    // Bloque `evidencia` (cadena de hashes + firma si hay clave local): core/evidencia/cadena.js
    const { informe } = registrarEncadenado(codigo, id, resultado, (informe) => crearArchivo(raiz, path.join(raiz, archivo), JSON.stringify(informe, null, 2) + '\n'), { env: opciones.env ?? process.env, modelos: opciones.modelos, rojoVerde: opciones.rojoVerde === true });

    const destino = verificarRuta(raiz, path.join(raiz, eventos));
    crearDirectorio(raiz, path.dirname(destino));
    let st = null;
    try { st = fs.lstatSync(destino); } catch { /* aún no existe */ }
    if (st && (st.isSymbolicLink() || !st.isFile())) throw new ErrorEnlace(destino, 'events.jsonl no es un archivo normal; no se escribe');
    const evento = {
      id: `${Date.now()}-${process.pid}`,
      type: 'verificar:resultado',
      ts: new Date().toISOString(),
      payload: {
        id, archivo,
        veredicto: resultado.veredicto, codigoSalida: resultado.codigoSalida, comando: resultado.comando,
        lenguaje: resultado.lenguaje, duracionMs: resultado.duracionMs,
        ...(resultado.motivoCodigo ? { motivoCodigo: resultado.motivoCodigo } : {}),
        ...(resultado.avisosGraves ? { avisosGraves: resultado.avisosGraves.map((/** @type {any} */ g) => g.codigo) } : {}),
        ...(resultado.sinAislar ? { aislada: false, sinAislar: resultado.sinAislar } : {}),
        ...(resultado.aceptacion ? { aceptacion: resultado.aceptacion } : {}),
        ...(resultado.ejemplos ? { ejemplos: { procedencia: resultado.ejemplos.procedencia, firma: resultado.ejemplos.firma, total: resultado.ejemplos.total, cumplen: resultado.ejemplos.cumplen } } : {}),
        ...(resultado.mutacion ? { mutacion: {
          veredicto: resultado.mutacion.veredicto, probadas: resultado.mutacion.probadas,
          detectadas: resultado.mutacion.detectadas, puntuacion: resultado.mutacion.puntuacion,
          concluyente: resultado.mutacion.concluyente,
        } } : {}),
      },
    };
    fs.appendFileSync(destino, jsonRedactado(evento) + '\n', { encoding: 'utf8', flag: 'a' });
    const sinConstancia = !opciones.antes ? null : anotarComprobacion(codigo, {
      antes: opciones.antes, origen: 'verificar', nivel: opciones.antes.nivel ?? 'aislado', veredicto: resultado.veredicto, codigoPruebas: resultado.codigoPruebas,
      comando: String(resultado.comando ?? ''), cortePorTiempo: resultado.cortePorTiempo, cortePorMemoria: resultado.cortePorMemoria,
      puertas: (resultado.puertas?.resultados ?? []).filter((/** @type {any} */ p) => p.categoria === 'pass').map((/** @type {any} */ p) => marcaDePuerta(p.nombre, p.comando)),
      rojoComprobado: opciones.rojoVerde === true,
    });
    return { ok: true, id, archivo, eventos, garantia: String(informe.evidencia.garantia), ...(informe.evidencia.sin_modelo_real === true ? { sinModeloReal: true } : {}), ...(sinConstancia ? { sinConstancia } : {}) };
  } catch (e) {
    return { ok: false, error: `No se pudo registrar la verificación: ${e instanceof Error ? e.message : String(e)}` };
  }
}

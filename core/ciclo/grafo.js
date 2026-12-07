/**
 * grafo.js — Aristas del ciclo verificado, sin framework (ADR-01)
 *
 *   planner → retriever → qa → coder → sandbox ─┬─ pass ──────────────▶ mutacion ─┬─▶ fin (éxito)
 *                                  ▲            ├─ fail, quedan topes ─▶ coder     ├─ exigir y bajo el mínimo ─▶ refuerzo ─▶ sandbox
 *                                  └────────────┘                                  └─ sigue bajo el mínimo ───▶ revision_humana
 *                                               └─ tope / gasto / entorno / sin progreso ─▶ revision_humana
 *
 * Con `motor.mutacion: no` el nodo `mutacion` no existe: un pase termina en éxito, como antes de ADR-20.
 * Con `revision.modo` distinto de `no` (ADR-74), antes del éxito pasa por `revisar`; con `exigir`, una revisión que no
 * quede completa va a revision_humana. Lo que digan sus hallazgos no cambia la ruta.
 * `qa` puede acabar en revisión sin pasar por `coder` si sus pruebas no fallan sin implementación.
 *
 * `transicion` es pura: dado el nodo que acaba de terminar y el estado
 * resultante, dice cuál es el siguiente y qué cambia en el estado.
 */

import { pedirRevision } from './nodos.js';
import { decidirRuta, decidirTrasMutacion, detalleMedicionInsuficiente, detallePruebasDebiles, detalleSinProgreso, guardiaPresupuesto } from './router.js';
import { POR_DEFECTO } from './config.js';
import { detalleDeRevisionIncompleta } from '../revision/texto.js';

export const INICIO = 'planner';
export const REVISION = 'revision_humana';

/**
 * Nodo al que se vuelve tras una revisión, según qué la provocó en el router.
 * Sin progreso vuelve al agente de pruebas: repetir con el implementador daría la misma salida.
 */
const REANUDAR = { iteraciones: 'coder', presupuesto: 'coder', infraestructura: 'sandbox', exito_sospechoso: 'coder', sin_progreso: 'qa', pruebas_no_fallan: 'qa', pruebas_debiles: 'refuerzo', revision_incompleta: 'revisar' };

/**
 * @param {string} nodo                                    nodo que acaba de terminar
 * @param {import('./estado.js').EstadoCiclo} estado       estado tras aplicar su resultado
 * @param {{ sinProgreso?: number, mutacion?: string, mutacionMinima?: number, mutacionMinConcluyentes?: number, revision?: string }} [opciones]
 *   `sinProgreso`: motor.sin_progreso; `mutacion`: motor.mutacion (no | informar | exigir); `mutacionMinima`: motor.mutacion_minima; `mutacionMinConcluyentes`: motor.mutacion_min_concluyentes; `revision`: revision.modo (sin él, `no`)
 * @returns {{ siguiente: string|null, parcial: Partial<import('./estado.js').EstadoCiclo> }}
 */
export function transicion(nodo, estado, opciones = {}) {
  if (nodo === REVISION) {
    const { decision, reanudarEn } = estado.revision ?? {};
    if (decision === 'continuar') return { siguiente: reanudarEn ?? 'coder', parcial: { revision: null } };
    return { siguiente: null, parcial: {} };   // aceptar o abortar: el resultado ya lo fijó el nodo
  }

  // Un nodo que no puede continuar deja una revisión pendiente
  if (estado.revision && !estado.revision.decision) return { siguiente: REVISION, parcial: {} };

  switch (nodo) {
    case 'planner': return conGuardia(estado, 'retriever');
    case 'retriever': return { siguiente: 'qa', parcial: {} };
    case 'qa': return conGuardia(estado, 'coder');
    // Tras implementar siempre se ejecutan las pruebas: no cuesta dinero, y si
    // pasan, el trabajo ya pagado termina en éxito aunque el presupuesto se agote.
    case 'coder': return { siguiente: 'sandbox', parcial: {} };
    case 'sandbox': {
      const sinProgreso = opciones.sinProgreso ?? POR_DEFECTO.motor.sin_progreso;
      const r = decidirRuta(estado, { sinProgreso });
      if (r.ruta === 'fin_exito') {
        // Antes de dar el pase por bueno se mide cuánto detectan las pruebas, salvo que esté desactivado
        const modo = opciones.mutacion ?? POR_DEFECTO.motor.mutacion;
        return modo === 'no' ? trasElPase(opciones) : { siguiente: 'mutacion', parcial: {} };
      }
      if (r.ruta === 'coder') return { siguiente: 'coder', parcial: {} };
      // Si el entorno falló, la persona necesita saber por qué: va en la revisión
      const ultima  = estado.ejecuciones[estado.ejecuciones.length - 1];
      const detalle = r.motivo === 'infraestructura' && ultima?.stderrCola ? ultima.stderrCola.slice(-400)
        : r.motivo === 'exito_sospechoso' ? `Las pruebas pasan (código 0), pero: ${(ultima?.sospecha ?? []).join('; ')}. Revisa el resultado y acéptalo si es correcto.`
        : r.motivo === 'sin_progreso' ? detalleSinProgreso(sinProgreso)
        : undefined;
      return { siguiente: REVISION, parcial: pedirRevision(r.motivo, REANUDAR[r.motivo], detalle) };
    }
    case 'mutacion': {
      const minima = opciones.mutacionMinima ?? POR_DEFECTO.motor.mutacion_minima;
      const minConcluyentes = opciones.mutacionMinConcluyentes ?? POR_DEFECTO.motor.mutacion_min_concluyentes;
      const r = decidirTrasMutacion(estado, { modo: opciones.mutacion, minima, minConcluyentes });
      if (r.ruta === 'fin_exito') return trasElPase(opciones);
      // El refuerzo llama a un modelo: no se inicia con el presupuesto agotado
      if (r.ruta === 'refuerzo') return conGuardia(estado, 'refuerzo');
      if (r.motivo === 'infraestructura') {
        const base = estado.mutacion?.motivoParcial === 'linea_base';
        return { siguiente: REVISION, parcial: pedirRevision('infraestructura', 'mutacion',
          base
            ? `Las pruebas pasan, pero fallan en la copia sin alterar que se usa para medir (${estado.mutacion?.detalleInfra || 'sin detalle'}): puede ser una prueba inestable o un archivo que la copia no lleva. No se midió nada. «continuar» repite la medición; «aceptar» da la tarea por buena sin medir.`
            : `Las pruebas pasan, pero el entorno falló al medir cuánto detectan: ${estado.mutacion?.detalleInfra || 'sin detalle'}. «continuar» repite la medición; «aceptar» da la tarea por buena sin medir.`) };
      }
      if (r.insuficiente) {
        return { siguiente: REVISION, parcial: pedirRevision('pruebas_debiles', 'mutacion', detalleMedicionInsuficiente(/** @type {any} */ (estado.mutacion), minConcluyentes)) };
      }
      return { siguiente: REVISION, parcial: pedirRevision(r.motivo, REANUDAR[r.motivo], detallePruebasDebiles(/** @type {any} */ (estado.mutacion), minima)) };
    }
    // Solo cuentan el modo y si quedó completa: el contenido de los hallazgos lo lee una persona (principio VI)
    case 'revisar': {
      if (opciones.revision !== 'exigir' || estado.revisionAutomatica?.estado === 'completa') return exito();
      return { siguiente: REVISION, parcial: pedirRevision('revision_incompleta', REANUDAR.revision_incompleta, detalleDeRevisionIncompleta(estado.revisionAutomatica)) };
    }
    // Las pruebas reforzadas se ejecutan contra la implementación (no cuesta dinero): si fallan, vuelve el implementador
    case 'refuerzo': return { siguiente: 'sandbox', parcial: {} };
    default:
      throw new Error(`grafo: nodo desconocido "${nodo}"`);
  }
}

const exito = () => ({ siguiente: null, parcial: /** @type {Partial<import('./estado.js').EstadoCiclo>} */ ({ resultado: 'exito' }) });

/** Lo que falta tras dar las pruebas por buenas: la revisión automática, si está activada. @param {{ revision?: string }} opciones */
function trasElPase(opciones) {
  return opciones.revision && opciones.revision !== 'no' ? { siguiente: 'revisar', parcial: {} } : exito();
}

function conGuardia(estado, siguiente) {
  const r = guardiaPresupuesto(estado, siguiente);
  if (r.ruta === REVISION) return { siguiente: REVISION, parcial: pedirRevision('presupuesto', siguiente) };
  return { siguiente, parcial: {} };
}

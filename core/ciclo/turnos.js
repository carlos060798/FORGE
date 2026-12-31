/**
 * turnos.js — Implementador por turnos con herramientas (ADR-21)
 *
 * Segundo modo del nodo `coder`. En lugar de una respuesta con todos los archivos, el modelo
 * pide acciones (leer, listar, buscar, editar, ejecutar las pruebas) y el motor las ejecuta en
 * este proceso, turno a turno, hasta que el modelo termina sin pedir nada o se alcanza
 * `motor.turnos_max`. Después el grafo sigue igual que siempre: `sandbox` ejecuta las pruebas
 * y el router decide. Lo que el modelo ejecute por su cuenta no decide el éxito.
 *
 * Un turno NO es una iteración: una iteración sigue siendo una ejecución final de pruebas.
 *
 * ── Diario por turno (Principio IX) ─────────────────────────────────────────────────────────
 * El diario de un hilo (diario.js) guarda lo que está en vuelo dentro de un nodo y se vacía al
 * guardar el punto de ese nodo. El modo de bloque lo indexa por la huella del prompt; aquí el
 * prompt de cada turno es toda la conversación, así que la clave es la POSICIÓN del turno:
 *
 *   turno:<iteración>:inicio    { userPrompt }            el primer mensaje, tal como se envió
 *   turno:<iteración>:<n>       la respuesta del modelo   se anota al recibirla, ANTES de ejecutar nada
 *   turno:<iteración>:<n>:r:<i> el resultado de su herramienta i, se anota al terminar de ejecutarla
 *
 * (el hilo no va en la clave porque cada hilo tiene su propio archivo de diario).
 *
 * Al reanudar tras un corte, el nodo empieza otra vez y recorre los mismos turnos: los que
 * están en el diario no se vuelven a pedir al modelo ni a pagar, y sus herramientas NO se
 * vuelven a ejecutar: se reutiliza el resultado anotado. Sin eso, una sustitución ya aplicada
 * no encontraría su fragmento la segunda vez y el modelo recibiría una conversación distinta
 * de la que pagó. La conversación reproducida es idéntica a la original, y el primer turno
 * que falta en el diario es el primero que se pide de verdad.
 *
 * ── Compactación (spec 2026-12-06, CA-004; ADR-77 en propuesta) ───────────────────────────────
 * Al empezar el turno n, si el historial pasa de `motor.compactacion_umbral_bytes`, se pide un
 * resumen de los turnos antiguos (sin herramientas, nivel haiku con el techo del proyecto) y se
 * sustituyen por él (compactar.js). Dos entradas más en el diario:
 *
 *   turno:<it>:<n>:resumen     la respuesta del resumen (la anota `conversar`: no se paga dos veces)
 *   turno:<it>:<n>:compactado  { conservar, resumen }: al reanudar se aplica lo mismo en el mismo punto
 *
 * Cada turno anota en el registro de eventos `ciclo:historial { turno, bytes, bytes_primer_mensaje }`: lo que se envía.
 *
 * Si el turno n ya está en el diario sin marca de compactación, no se compacta: así se pagó. Si el
 * resumen falla, no hay presupuesto o sale vacío, no se compacta y la conversación sigue entera.
 *
 * Un corte entre que una herramienta escribe y que su resultado se anota se resuelve con una
 * intención: antes de escribir se anota la huella del archivo. Al reanudar, si el archivo ya no
 * tiene esa huella, la acción se da por aplicada y no se repite (una sustitución que contiene su
 * propio fragmento se duplicaría). Ningún caso deja un archivo a medias: la escritura es atómica.
 *
 * ── Rechazo repetido (E2-01, rechazos.js) ───────────────────────────────────────────────────
 * El mismo rechazo de escritura en dos turnos con `editar` seguidos termina el intento sin pedir otro turno. Se calcula
 * desde los resultados, así que al reanudar sale igual; si el diario ya trae pagado el turno siguiente, se reproduce.
 */

import { CONTRATO_CODER_TURNOS, alPausarPorEstado, detalleDeEstado, leerEstadoDeRespuesta } from './contratos.js';
import { comoArchivo } from './dato-no-confiable.js';
import { CONTRATO_RESUMEN, bytesHistorial, compactar, debeCompactar, textoAResumir } from './compactar.js';
import { seccionMemoria, textoDeMemoria } from './memoria-prompt.js';
import { POR_DEFECTO } from './config.js';
import { crearHerramientasCoder } from './herramientas-coder.js';
import { HERRAMIENTAS_CODER, perfilPorDefecto } from './perfiles.js';
import { ErrorConsumo, limitarNivel, modeloEfectivo, puedeLlamar, registrar, avisoSinPrecio, trasAbortada } from './presupuesto.js';
import { cola } from './redactar.js';
import { detalleDeAlcance, seccionDeAlcance } from './alcance.js';
import { estadoDeHumo } from './humo.js';
import { catalogoSkills, seccionSkills } from './skills-coder.js';
import { detalleDeRepetido, seccionRechazo, siguienteRechazo } from './rechazos.js';

/** @typedef {import('./estado.js').EstadoCiclo} EstadoCiclo */

export const MODOS_IMPLEMENTADOR = ['bloque', 'turnos'];

/** @param {number} iteracion @param {number|string} n */
export const claveTurno = (iteracion, n) => `turno:${iteracion}:${n}`;

/** Un fragmento que no encaja se corrige leyendo el archivo: no cuenta como rechazo de escritura (E2-01). */
const FALLOS_DE_FRAGMENTO = ['fragmento_no_encontrado', 'fragmento_repetido'];

/** Lo último que se le rechazó al implementador. @param {any} estado @returns {import('./rechazos.js').Rechazo|null} */
const rechazoPrevio = (estado) => (estado.rechazo?.nodo === 'coder' ? estado.rechazo : null);

const AVISO_CORTADA = 'Tu respuesta anterior se cortó por longitud antes de terminar. Continúa: usa las herramientas con acciones más pequeñas (edita por fragmentos en lugar de reescribir archivos enteros).';

/**
 * El mensaje de fallar cerrado cuando se pidió `turnos` y el proveedor no sabe conversar con herramientas.
 * @param {string} proveedor @param {string} [causa]
 */
export function mensajeSinHerramientas(proveedor, causa = '') {
  return `El proveedor de modelos "${proveedor}" no admite conversaciones con herramientas${causa} y motor.implementador es "turnos": la tarea se detiene; `
    + 'no se pasa al modo de bloque ni a otro proveedor. Elige un proveedor que las admita, o pon motor.implementador: bloque en .sdd/sdd.config.yaml (o quita FRAGUA_IMPLEMENTADOR) y continúa.';
}

/** @param {any} estado @param {any} deps @param {any} presupuesto */
function efectivoDe(estado, deps, presupuesto) {
  return modeloEfectivo(limitarNivel(deps.aliasDe(estado.tarea.agente), deps.config.motor?.nivel_maximo), presupuesto, deps.config.presupuesto?.degradar_a);
}

/**
 * Qué modo usa el nodo `coder` en este hilo, y qué modo queda anotado en su estado.
 *
 * El modo se fija la primera vez que el implementador trabaja en una tarea y se guarda en el
 * estado del hilo (`estado.implementador`): cambiar `motor.implementador` afecta a las tareas
 * nuevas, no a las que ya están en marcha o en pausa (CA-005-03). Orden de decisión:
 *   1. lo anotado en el estado;
 *   2. lo que haya en vuelo en el diario (un corte dentro del primer intento, antes de que
 *      exista ningún punto del nodo): entradas `turno:` → turnos; otras → bloque;
 *   3. un hilo anterior a esta versión que ya tiene implementación o ejecuciones → bloque;
 *   4. `motor.implementador` de la configuración.
 * Si toca `turnos` y el proveedor no admite herramientas, falla cerrado: `modo: 'detenido'` con el motivo (CA-T05;
 * antes caía a `bloque`).
 *
 * @param {EstadoCiclo & { implementador?: string }} estado
 * @param {any} deps
 * @returns {{ modo: 'bloque'|'turnos', marca: 'bloque'|'turnos' } | { modo: 'detenido', marca: 'turnos', error: string }}
 */
export function modoImplementador(estado, deps) {
  let pedido = MODOS_IMPLEMENTADOR.includes(String(estado.implementador)) ? estado.implementador : undefined;
  if (!pedido) {
    const enVuelo = deps.diario?.claves?.() ?? [];
    if (enVuelo.some((/** @type {string} */ c) => c.startsWith('turno:'))) pedido = 'turnos';
    else if (enVuelo.length > 0) pedido = 'bloque';
    else if (estado.implementacion.archivos.length > 0 || estado.ejecuciones.length > 0) pedido = 'bloque';
    else pedido = deps.config.motor?.implementador ?? POR_DEFECTO.motor.implementador;
  }
  if (pedido !== 'turnos') return { modo: 'bloque', marca: 'bloque' };

  const efectivo = efectivoDe(estado, deps, estado.presupuesto);
  const admite = typeof deps.conversar === 'function'
    && deps.admiteHerramientas?.({ agente: estado.tarea.agente, proveedorLocal: efectivo.proveedorLocal }) === true;
  if (!admite) {
    // Spec 2026-11-29-turnos-multiproveedor (CA-T05): se pidió turnos y no se puede; no se degrada a bloque en silencio
    let proveedor = efectivo.proveedorLocal ? 'local' : 'configurado';
    try { proveedor = String(deps.destino?.({ agente: estado.tarea.agente, modeloAlias: efectivo.alias, proveedorLocal: efectivo.proveedorLocal })?.proveedor ?? proveedor); } catch { /* el nombre es solo para el mensaje */ }
    const error = mensajeSinHerramientas(proveedor);
    deps.log.append('ciclo:implementador_sin_herramientas', { aviso: error, ...(efectivo.proveedorLocal ? { proveedor: 'local' } : {}) }, { taskId: estado.taskId });
    return { modo: /** @type {const} */ ('detenido'), marca: /** @type {const} */ ('turnos'), error };
  }
  return { modo: 'turnos', marca: 'turnos' };
}

/**
 * El primer mensaje de la conversación. No lleva el contexto del recuperador: el implementador
 * recibe el mapa de archivos y lee lo que necesita con sus herramientas.
 * @param {EstadoCiclo} estado
 * @param {any} deps
 * @param {{ seccionPlan: Function, leerPruebas: Function, seccionProyecto: Function, seccionMapa: Function, contexto?: string }} ayudas  secciones de nodos.js
 * @param {{ turnosMax: number, pruebasMax: number, skills?: import('./skills-coder.js').Skill[] }} limites  `skills`: solo si el perfil tiene `leer_skill`
 */
export function promptTurnos(estado, deps, ayudas, limites) {
  const ultima = estado.ejecuciones[estado.ejecuciones.length - 1];
  let p = `## Tarea\n${comoArchivo('descripción de la tarea', estado.tarea.descripcion)}${ayudas.contexto ?? ''}${ayudas.seccionPlan(estado)}`
    + `\n\n## Pruebas que deben pasar (no puedes modificarlas)\n${ayudas.leerPruebas(estado)}`
    + seccionDeAlcance(estado.tarea)
    + ayudas.seccionProyecto(estado.cwd, deps.vetadas)
    + (deps.testCmd ? `\n\n## Comando de pruebas del proyecto\n${deps.testCmd}` : '')
    + ayudas.seccionMapa(estado.cwd, deps.vetadas);
  p += seccionMemoria(estado.memoria ?? textoDeMemoria(estado, deps));
  p += seccionSkills(limites.skills ?? []);
  if (estado.implementacion.archivos.length > 0) {
    p += `\n\n## Archivos que ya escribiste en intentos anteriores\n${comoArchivo('archivos escritos', estado.implementacion.archivos.map((a) => `- ${a.ruta}`).join('\n'))}`
      + '\nSiguen en el proyecto tal como los dejaste: léelos antes de cambiarlos.';
  }
  if (ultima) {
    p += `\n\n## Resultado de la ejecución anterior (iteración ${ultima.iteracion}, ${ultima.categoria})`
      + `\n### Salida\n${comoArchivo('salida de las pruebas', ultima.stdoutCola || '(vacía)')}\n### Errores\n${comoArchivo('errores de las pruebas', ultima.stderrCola || '(vacío)')}`;
  }
  p += seccionRechazo(rechazoPrevio(estado));
  p += '\n\n## Límites de este intento'
    + `\n- Como máximo ${limites.turnosMax} turnos (cada respuesta tuya es un turno) y ${limites.pruebasMax} ejecuciones de pruebas.`
    + '\n- Cuando termines, responde sin pedir ninguna herramienta: el ciclo ejecutará las pruebas.';
  return p;
}

/**
 * Pide el resumen de los turnos antiguos. No lanza: devuelve el resumen o el motivo para no compactar.
 * @param {any} estado @param {any} deps @param {any} presupuesto @param {string} clave @param {any[]} mensajes @param {number} conservar @param {string|null|undefined} resumenPrevio
 * @returns {Promise<{ resumen?: string, motivo?: string, presupuesto: any, usd: number }>}
 */
async function resumirTurnos(estado, deps, presupuesto, clave, mensajes, conservar, resumenPrevio) {
  const yaPagado = deps.diario?.obtener(clave) != null;
  if (!yaPagado && !puedeLlamar(presupuesto)) return { motivo: 'presupuesto', presupuesto, usd: 0 };
  const efectivo = modeloEfectivo(limitarNivel('haiku', deps.config.motor?.nivel_maximo), presupuesto, deps.config.presupuesto?.degradar_a);
  let entrada;
  try { entrada = comoArchivo('turnos a resumir', textoAResumir(mensajes, conservar, resumenPrevio ?? undefined)); } catch { return { motivo: 'entrada', presupuesto, usd: 0 }; }
  let r;
  try {
    r = await deps.conversar({ clave, agente: estado.tarea.agente, modeloAlias: efectivo.alias, proveedorLocal: efectivo.proveedorLocal, extraContext: CONTRATO_RESUMEN, mensajes: [{ rol: 'usuario', contenido: entrada }], herramientas: [] });
  } catch (e) { return { motivo: 'fallo', presupuesto, usd: 0 }; }
  if (r?.topeAlcanzado) return { motivo: 'presupuesto', presupuesto, usd: 0 };
  if (!r?.ok) return { motivo: 'fallo', presupuesto: trasAbortada(presupuesto, r ?? {}, { precios: deps.config.precios }), usd: 0 };
  const cuenta = contabilizar(estado, deps, presupuesto, r);
  if ('error' in cuenta) return { motivo: 'consumo', presupuesto, usd: 0 };
  const usd = Math.max(0, cuenta.presupuesto.gastado_usd - presupuesto.gastado_usd);
  const resumen = (Array.isArray(r.contenido) ? r.contenido : []).filter((/** @type {any} */ b) => b?.tipo === 'texto').map((/** @type {any} */ b) => String(b.texto)).join('\n').trim();
  if (!resumen) return { motivo: 'vacio', presupuesto: cuenta.presupuesto, usd };
  return { resumen, presupuesto: cuenta.presupuesto, usd };
}

/**
 * Anota en el presupuesto del estado un turno ya respondido. Mismas funciones y mismos avisos
 * que `invocar` en nodos.js para las llamadas de un solo mensaje.
 * @param {any} estado @param {any} deps @param {any} presupuesto @param {any} r
 * @returns {{ presupuesto: any } | { error: string }}
 */
function contabilizar(estado, deps, presupuesto, r) {
  let siguiente;
  try {
    siguiente = registrar(presupuesto, { proveedor: r.proveedor, modelo: r.modelo, inputTokens: r.inputTokens, outputTokens: r.outputTokens, cacheCreationTokens: r.cacheCreationTokens, cacheReadTokens: r.cacheReadTokens }, { precios: deps.config.precios });
  } catch (e) {
    if (!(e instanceof ErrorConsumo)) throw e;
    return { error: cola(String(e.message), 600) };
  }
  const sinPrecio = r.delDiario ? null : avisoSinPrecio(r, deps.config);
  if (sinPrecio) deps.log.append('ciclo:precio_desconocido', sinPrecio, { taskId: estado.taskId });
  // El gasto de la sesión lo lleva el libro, llamada a llamada: un turno reproducido no se suma dos veces
  if (deps.ajustarGasto) siguiente = deps.ajustarGasto(siguiente);
  if (presupuesto.estado === 'ok' && siguiente.estado !== 'ok') {
    deps.log.append('ciclo:presupuesto_degradado', { gastado_usd: siguiente.gastado_usd, umbral_usd: siguiente.umbral_degradacion_usd }, { taskId: estado.taskId });
  }
  return { presupuesto: siguiente };
}

/**
 * El nodo `coder` en modo por turnos. Devuelve lo mismo que el modo de bloque
 * (`implementacion.archivos` con ruta y huella de lo escrito, y `presupuesto`), más el modo y
 * el número de turnos acumulado de la tarea.
 *
 * @param {EstadoCiclo & { implementador?: string, turnos?: number }} estado
 * @param {any} deps  las de nodos.js, más:
 *   conversar({ clave, agente, modeloAlias, proveedorLocal, extraContext, mensajes, herramientas })
 *       → { ok, contenido, stopReason, inputTokens, outputTokens, modelo, proveedor, error, delDiario? }
 *   admiteHerramientas({ agente, proveedorLocal }) → boolean
 *   diario?.obtener(clave) / diario?.anotar(clave, valor) / diario?.claves()
 * @param {{ seccionPlan: Function, leerPruebas: Function, seccionProyecto: Function, seccionMapa: Function, pedirRevision: Function, detalleDeRevision?: Function, contexto?: string }} ayudas
 * @param {import('./perfiles.js').Perfil} [perfil]  perfil efectivo del rol `coder` (perfiles.js): herramientas, rutas escribibles y topes
 * @returns {Promise<Partial<EstadoCiclo>>}
 */
export async function coderPorTurnos(estado, deps, ayudas, perfil = perfilPorDefecto('coder')) {
  const it         = estado.iteracion;
  const meta       = { taskId: estado.taskId };
  // El tope de la configuración y el del perfil: manda el más estricto
  const turnosMax  = Math.min(deps.config.motor?.turnos_max ?? POR_DEFECTO.motor.turnos_max, perfil.pasosMax);
  const pruebasMax = Math.min(deps.config.motor?.turnos_pruebas_max ?? POR_DEFECTO.motor.turnos_pruebas_max, perfil.pruebasMax);
  const agente     = estado.tarea.agente;

  // E2-01: ya se repitió en el intento anterior; no se paga ni un turno hasta que lo vea una persona
  const previo = rechazoPrevio(estado);
  if (previo && previo.veces >= 2 && !previo.avisado && deps.diario?.obtener(claveTurno(it, 1)) == null) {
    return /** @type {any} */ ({ implementador: 'turnos', rechazo: { ...previo, avisado: true }, ...ayudas.pedirRevision('salida_invalida', 'coder', detalleDeRepetido(previo)) });
  }

  // El primer mensaje se guarda: al reanudar, el mapa de archivos ya no sería el mismo
  const claveInicio = claveTurno(it, 'inicio');
  let inicio = deps.diario?.obtener(claveInicio);
  // Skills: solo dentro del perfil. El catálogo se lee al empezar; lo que el modelo leyó queda en el diario
  /** @type {any[]} */
  let skills = [];
  if (perfil.herramientas.includes('leer_skill')) {
    try { skills = catalogoSkills({ cwd: estado.cwd, ...(deps.raizPaquete ? { raizPaquete: deps.raizPaquete } : {}) }); } catch { skills = []; }
  }
  if (!inicio) {
    inicio = { userPrompt: promptTurnos(estado, deps, ayudas, { turnosMax, pruebasMax, skills }) };
    deps.diario?.anotar(claveInicio, inicio);
  }
  /** @type {{ rol: string, contenido: any }[]} */
  let mensajes = [{ rol: 'usuario', contenido: inicio.userPrompt }];
  // El primer mensaje se reconstruye siempre desde `inicio.userPrompt` + el ÚLTIMO resumen: los resúmenes sucesivos no se acumulan (CA-004-04)
  /** @type {string|undefined} */
  let resumenVigente;
  const motorCfg = deps.config.motor ?? {};
  const compactacionActiva = (motorCfg.compactacion ?? POR_DEFECTO.motor.compactacion) === 'si';
  const umbralCompactacion = Math.min(motorCfg.compactacion_umbral_bytes ?? POR_DEFECTO.motor.compactacion_umbral_bytes, POR_DEFECTO.motor.compactacion_umbral_bytes);
  const conservarTurnos = motorCfg.compactacion_conservar_turnos ?? POR_DEFECTO.motor.compactacion_conservar_turnos;

  const herramientas = crearHerramientasCoder({
    cwd: estado.cwd, vetadas: deps.vetadas, alcance: estado.tarea, pruebas: [...estado.pruebas.archivos.map((a) => a.ruta), ...(Array.isArray(estado.tarea.no_cambiar) ? estado.tarea.no_cambiar : []), ...estadoDeHumo(estado.cwd, estado.tarea, deps.vetadas).rutas],
    respaldo: deps.respaldo, runner: deps.runner, log: deps.log, taskId: estado.taskId, maxPruebas: pruebasMax,
    perfil: { herramientas: perfil.herramientas, rutasEscribir: perfil.rutasEscribir.prefijos }, skills,
  });
  /** Lo que el perfil de ahora no permite y el diario trae ya hecho (se rellena al reproducir un turno) */
  let violacion = '';
  /** @param {{ nombre: string }} u @param {{ escritos?: { ruta: string }[] }} resultado */
  const fueraDePerfil = (u, resultado) => {
    if (HERRAMIENTAS_CODER.includes(u.nombre) && !perfil.herramientas.includes(u.nombre)) return 'la herramienta "' + u.nombre + '" ya no está en tu perfil';
    const prefijos = perfil.rutasEscribir.prefijos;
    const fuera = prefijos ? (resultado.escritos ?? []).find((x) => !prefijos.some((p) => (p.endsWith('/') ? x.ruta.startsWith(p) : x.ruta === p))) : null;
    return fuera ? 'escribió "' + fuera.ruta + '", que el perfil ya no permite' : '';
  };

  let presupuesto = estado.presupuesto;
  /** @type {Map<string, { ruta: string, sha256: string }>} */
  const escritos = new Map();
  /** @type {string[]} */
  /** @type {{ ruta: string, motivo: string, destino?: string }[]} */
  const propuestos = [];
  let respondidos = 0;
  /** E2-02: detalle de la pausa cuando el implementador dice que no puede seguir */
  let detalleEstado = '';
  /** @type {{ notas?: any[] }} */ let alPausar = {};
  let ultimo = previo;
  /** E2-01: lo que se guarda en el estado (undefined: no cambia) @type {import('./rechazos.js').Rechazo|null|undefined} */
  let rechazo;
  /** @type {'estado'|'terminado'|'dependencias'|'presupuesto'|'sin_herramientas'|'turnos_agotados'|'perfil'|'repetido'|null} */
  let fin = null;
  /** @type {string|null} */
  let errorInfra = null;
  /** @type {string|undefined} */
  let detalleTope;

  for (let n = 1; n <= turnosMax && !fin; n++) {
    const clave    = claveTurno(it, n);
    const yaPagada = deps.diario?.obtener(clave) != null;
    if (n > 1) {
      const claveMarca = `${clave}:compactado`;
      const marca = deps.diario?.obtener(claveMarca);
      if (marca) {
        mensajes = compactar(mensajes, marca.conservar, marca.resumen, { base: inicio.userPrompt });
        resumenVigente = marca.resumen;
      } else if (!yaPagada && compactacionActiva && debeCompactar(mensajes, umbralCompactacion, conservarTurnos)) {
        const antes = bytesHistorial(mensajes);
        const c = await resumirTurnos(estado, deps, presupuesto, `${clave}:resumen`, mensajes, conservarTurnos, resumenVigente);
        presupuesto = c.presupuesto;
        if (c.resumen) {
          mensajes = compactar(mensajes, conservarTurnos, c.resumen, { base: inicio.userPrompt });
          resumenVigente = c.resumen;
          deps.diario?.anotar(claveMarca, { conservar: conservarTurnos, resumen: c.resumen });
          deps.log.append('ciclo:compactacion', { iteracion: it, turno: n, bytes_antes: antes, bytes_despues: bytesHistorial(mensajes), bytes_primer_mensaje: Buffer.byteLength(mensajes[0].contenido, 'utf8'), usd: c.usd }, meta);
        } else {
          deps.log.append('ciclo:compactacion_omitida', { iteracion: it, turno: n, bytes: antes, motivo: c.motivo }, meta);
        }
      }
    }
    // El historial que se va a enviar en este turno, para medirlo (evals/medir.mjs --ciclo lee el máximo de estos eventos)
    deps.log.append('ciclo:historial', { iteracion: it, turno: n, bytes: bytesHistorial(mensajes), bytes_primer_mensaje: Buffer.byteLength(mensajes[0].contenido, 'utf8') }, meta);
    const efectivo = efectivoDe(estado, deps, presupuesto);
    if (!yaPagada) {
      // Igual que en una llamada suelta: con el presupuesto agotado no se inicia ningún turno
      if (!puedeLlamar(presupuesto)) { fin = 'presupuesto'; break; }
      if (deps.admiteHerramientas?.({ agente, proveedorLocal: efectivo.proveedorLocal }) !== true) { fin = 'sin_herramientas'; break; }
    }

    const r = await deps.conversar({
      clave, agente, modeloAlias: efectivo.alias, proveedorLocal: efectivo.proveedorLocal,
      extraContext: CONTRATO_CODER_TURNOS, mensajes, herramientas: herramientas.esquemas,
    });
    // No cabía en el tope y no se llamó: como con el presupuesto agotado
    if (!r.ok && r.topeAlcanzado) { fin = 'presupuesto'; detalleTope = String(r.error); break; }
    // El servidor rechazó las herramientas en el primer turno (un compatible que no las admite): el proveedor ya no las
    // declara. Se pidió turnos: se detiene con un mensaje claro, no se cambia de modo ni de proveedor (CA-T05)
    if (!r.ok && !yaPagada && respondidos === 0 && escritos.size === 0 && deps.admiteHerramientas?.({ agente, proveedorLocal: efectivo.proveedorLocal }) !== true) {
      const aviso = mensajeSinHerramientas(String(r.proveedor ?? (efectivo.proveedorLocal ? 'local' : 'configurado')), ` (el servidor las rechazó: ${cola(String(r.error ?? 'sin detalle'), 300)})`);
      deps.log.append('ciclo:implementador_sin_herramientas', { iteracion: it, aviso }, meta);
      return /** @type {any} */ ({ presupuesto: trasAbortada(presupuesto, r, { precios: deps.config.precios }), implementador: 'turnos', ...ayudas.pedirRevision('infraestructura', 'coder', aviso) });
    }
    if (!r.ok) { presupuesto = trasAbortada(presupuesto, r, { precios: deps.config.precios }); errorInfra = `El proveedor de modelos falló en el turno ${n}: ${cola(String(r.error ?? 'sin detalle'), 600)}.${r.abortada ? ' El proveedor pudo procesarla y cobrarla: se anotó una estimación del costo de entrada, y la salida no se conoce. Compara el gasto con tu factura si esto se repite.' : ''}`; break; }

    const cuenta = contabilizar(estado, deps, presupuesto, r);
    if ('error' in cuenta) { errorInfra = cuenta.error; break; }
    presupuesto = cuenta.presupuesto;
    respondidos++;

    const contenido = Array.isArray(r.contenido) ? r.contenido : [];
    const usos = contenido.filter((/** @type {any} */ b) => b?.tipo === 'uso_herramienta');
    mensajes.push({ rol: 'asistente', contenido });
    if (!r.delDiario) {
      deps.log.append('ciclo:turno', {
        iteracion: it, turno: n, stopReason: r.stopReason, herramientas: usos.map((/** @type {any} */ u) => u.nombre),
        inputTokens: r.inputTokens, outputTokens: r.outputTokens, modelo: r.modelo,
      }, meta);
    }

    const cortada = r.stopReason === 'max_tokens';
    if (usos.length === 0) {
      // Una respuesta cortada no es «he terminado»
      if (cortada) { mensajes.push({ rol: 'usuario', contenido: AVISO_CORTADA }); continue; }
      const dicho = leerEstadoDeRespuesta(contenido.filter((/** @type {any} */ b) => b?.tipo === 'texto').map((/** @type {any} */ b) => String(b.texto)).join('\n'));
      if (dicho?.estado) { detalleEstado = detalleDeEstado(agente, dicho); alPausar = alPausarPorEstado(estado, dicho); }
      fin = dicho?.estado ? 'estado' : 'terminado';
      break;
    }

    const resultados = [];
    /** @type {Map<string, { ruta: string, motivo: string }>} */
    const rechazados = new Map();
    let escribio = false;
    for (let i = 0; i < usos.length; i++) {
      const uso = usos[i];
      const claveResultado = `${clave}:r:${i}`;
      let res = deps.diario?.obtener(claveResultado);
      if (res) {
        // Reproducir el diario no se salta el perfil (spikes/reanudacion.md): lo que el perfil de ahora prohíbe pide revisión
        const motivoPerfil = fueraDePerfil(uso, res);
        if (motivoPerfil) { violacion = 'Al reanudar, el diario trae un turno que el perfil actual del implementador no permite: ' + motivoPerfil + '. Revisa el perfil (sección perfiles de .sdd/sdd.config.yaml) o aborta; lo escrito antes del corte sigue en el proyecto.'; break; }
        // Ya se ejecutó antes del corte: se reutiliza el resultado, no se repite la acción
        if (res.pruebas) herramientas.contarPrueba();
      } else {
        // Una respuesta cortada por longitud puede traer la entrada de la herramienta a medias: no se ejecuta
        if (cortada) {
          res = { texto: `No se ejecutó: ${AVISO_CORTADA}`, error: true };
        } else {
          // Si la acción escribe, antes de hacerlo se anota cómo estaba el archivo. Tras un corte entre la
          // escritura y la anotación del resultado, un archivo distinto de como estaba quiere decir que ya se
          // aplicó: repetirla duplicaría el cambio (una sustitución que contiene su propio fragmento).
          const previo = herramientas.estadoDeEscritura(uso.nombre, uso.entrada);
          const claveIntento = `${claveResultado}:i`;
          const intento = previo ? deps.diario?.obtener(claveIntento) : null;
          if (previo && intento && intento.sha256 !== previo.sha256) {
            if (typeof intento.despues === 'string' && previo.sha256 === intento.despues) {
              // El archivo está exactamente como lo habría dejado esta acción: ya se aplicó
              res = {
                texto: 'Este cambio ya se había aplicado antes de que se interrumpiera el trabajo; no se repitió. Lee el archivo si necesitas comprobarlo.',
                error: false, escritos: [{ ruta: previo.ruta, sha256: previo.sha256 }],
              };
            } else {
              // Cambió por otra causa: no se sabe si esta acción llegó a aplicarse. No se repite (podría duplicar)
              // ni se da por hecha (podría no estar): se devuelve al modelo para que mire el archivo
              res = {
                texto: 'El archivo cambió mientras el trabajo estaba interrumpido y no se sabe si este cambio llegó a aplicarse, así que no se repitió. Lee el archivo y vuelve a pedir el cambio si hace falta.',
                error: true,
              };
            }
          } else {
            if (previo && !intento) deps.diario?.anotar(claveIntento, previo);
            res = await herramientas.ejecutar(uso.nombre, uso.entrada);
          }
        }
        deps.diario?.anotar(claveResultado, res);
        deps.log.append('ciclo:herramienta', {
          iteracion: it, turno: n, herramienta: String(uso.nombre).slice(0, 80), ok: !res.error,
          ...(typeof uso.entrada?.ruta === 'string' ? { ruta: uso.entrada.ruta.slice(0, 300) } : {}),
          ...((res.rechazo?.motivo ?? res.motivo) ? { motivo: res.rechazo?.motivo ?? res.motivo } : {}),
        }, meta);
      }
      for (const e of res.escritos ?? []) escritos.set(e.ruta, e);
      if (res.requiereRevision && res.rechazo) propuestos.push(res.rechazo);
      if (uso.nombre === 'editar') {
        if (res.escritos?.length) escribio = true;
        if (res.rechazo && !FALLOS_DE_FRAGMENTO.includes(res.rechazo.motivo)) rechazados.set(`${res.rechazo.motivo} ${res.rechazo.ruta}`, res.rechazo);
      }
      resultados.push({ tipo: 'resultado_herramienta', idUso: uso.id, contenido: res.texto, esError: Boolean(res.error) });
    }
    if (violacion) { fin = 'perfil'; break; }
    mensajes.push({ rol: 'usuario', contenido: resultados });
    // Igual que en modo de bloque: tocar dependencias o configuración termina el intento
    if (propuestos.length > 0) fin = 'dependencias';
    // E2-01: solo cuentan los turnos que escribieron o a los que se les rechazó escribir; leer entre medias no lo olvida
    if (escribio || rechazados.size > 0) {
      const nuevo = siguienteRechazo(ultimo, 'coder', [...rechazados.values()]);
      if (nuevo || ultimo || estado.rechazo) rechazo = nuevo;
      ultimo = nuevo;
      if (!fin && nuevo && nuevo.veces >= 2 && deps.diario?.obtener(claveTurno(it, n + 1)) == null) fin = 'repetido';
    }
  }

  if (!fin && !errorInfra) {
    fin = 'turnos_agotados';
    deps.log.append('ciclo:turnos_agotados', { iteracion: it, turnos: turnosMax, aviso: `El implementador alcanzó el máximo de ${turnosMax} turnos: se ejecutan las pruebas con lo que haya escrito.` }, meta);
  }

  // Se conserva lo ya escrito en iteraciones anteriores; lo nuevo sustituye por ruta
  const porRuta = new Map(estado.implementacion.archivos.map((a) => [a.ruta, a]));
  for (const a of escritos.values()) porRuta.set(a.ruta, a);
  const parcial = {
    implementacion: { archivos: [...porRuta.values()] },
    presupuesto,
    implementador: 'turnos',
    turnos: (estado.turnos ?? 0) + respondidos,
    // Una revisión que ya detiene por esto cuenta como aviso: «continuar» concede un intento
    ...(rechazo === undefined ? {} : { rechazo: rechazo && fin === 'dependencias' ? { ...rechazo, avisado: true } : rechazo }),
  };
  const revision = (/** @type {string} */ motivo, /** @type {any} */ detalle = undefined) => /** @type {any} */ ({ ...parcial, ...ayudas.pedirRevision(motivo, 'coder', detalle) });

  if (errorInfra) return revision('infraestructura', errorInfra);
  switch (fin) {
    case 'estado':
      return { ...revision('salida_invalida', detalleEstado), ...alPausar };
    case 'dependencias':
      if (propuestos.some((p) => p.motivo === 'alcance')) return revision('salida_invalida', detalleDeAlcance(propuestos.filter((p) => p.motivo === 'alcance').map((p) => p.ruta)));
      return revision('dependencias',
        ayudas.detalleDeRevision
          ? ayudas.detalleDeRevision(propuestos)
          : `El implementador propone cambiar dependencias o configuración que alguna herramienta ejecuta sola (${[...new Set(propuestos.map((p) => p.ruta))].join(', ')}). El cambio no se aplicó: revísalo y hazlo tú si es correcto.`);
    case 'repetido': {
      // Con algo escrito se ejecutan las pruebas (no cuestan); el intento siguiente se detiene antes de pedir nada
      if (escritos.size > 0 || !ultimo) return /** @type {any} */ (parcial);
      return /** @type {any} */ ({ ...revision('salida_invalida', detalleDeRepetido(ultimo)), rechazo: { ...ultimo, avisado: true } });
    }
    case 'perfil':
      deps.log.append('ciclo:perfil_cambiado', { rol: 'coder', iteracion: it, campo: 'diario', aviso: violacion }, meta);
      return revision('perfil', violacion);
    case 'presupuesto':
      // Con algo escrito, las pruebas finales no cuestan dinero y pueden dar el trabajo por bueno
      return escritos.size > 0 ? /** @type {any} */ (parcial) : revision('presupuesto', detalleTope);
    case 'sin_herramientas':
      deps.log.append('ciclo:implementador_sin_herramientas', { iteracion: it, aviso: 'El modelo al que se degradó por gasto no admite herramientas: el trabajo por turnos se detiene aquí.' }, meta);
      return escritos.size > 0 ? /** @type {any} */ (parcial)
        : revision('presupuesto', 'El gasto alcanzó el umbral de degradación y el modelo local no admite herramientas. Si continúas, el implementador trabajará en modo de bloque.');
    case 'terminado':
      return escritos.size > 0 ? /** @type {any} */ (parcial)
        : revision('salida_invalida', 'El implementador terminó sin modificar ningún archivo.');
    default:
      return /** @type {any} */ (parcial);   // turnos agotados: pruebas finales con lo que haya (CA-004-02)
  }
}

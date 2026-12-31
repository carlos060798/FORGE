/**
 * nodos.js — Los nodos del ciclo verificado
 *
 * Los nodos `mutacion` y `refuerzo` (ADR-20) viven en pruebas-confiables.js y se registran aquí.
 *
 * Cada nodo es `(estado, deps) => Promise<Partial<EstadoCiclo>>`. No decide a
 * dónde se va después (eso es grafo.js), salvo cuando no puede continuar: en
 * ese caso devuelve `revision`, y el grafo lleva a revisión humana.
 *
 * `deps`:
 *   llamar({ agente, modeloAlias, proveedorLocal, userPrompt, extraContext })
 *       → { ok, output, inputTokens, outputTokens, modelo, proveedor, error }
 *   aliasDe(agente) → alias de modelo del agente (opus | sonnet | haiku | id)
 *   ajustarGasto?(presupuesto) → el presupuesto con el gasto real de la sesión
 *   runner.test(cwd) → resultado de ejecutar las pruebas en el entorno aislado
 *   recuperar(entrada) → contexto y texto (ver core/recuperacion)
 *   respaldo.registrar(ruta) / respaldo.restaurar()
 *   log.append(tipo, payload, meta)
 *   config   → leerConfigCiclo()
 *   testCmd  → comando de pruebas del proyecto
 *   specPath?, vetadas?
 */

import * as fs from 'fs';
import * as path from 'path';
import { leerDecision } from '../decision-tecnica.js';
import { POR_DEFECTO } from './config.js';
import { CONTRATO_CODER, CONTRATO_PLANNER, CONTRATO_QA, alPausarPorEstado, detalleDeEstado, leerEstadoDeRespuesta } from './contratos.js';
import { huellaDeSalida } from './huella.js';
import { ampliar, ErrorConsumo, limitarNivel, modeloEfectivo, puedeLlamar, registrar, avisoSinPrecio, trasAbortada } from './presupuesto.js';
import { aplicarArchivos, canonica, extraerBloque, huellasAlteradas, leerArchivosDeEstado, validarRuta } from './protocolo-archivos.js';
import { clasificar, detalleSinPruebas, sinProgreso, sinPruebasEjecutadas } from './router.js';
import { problemaConOrdenDePruebas } from '../stack-detector.js';
import { cola, redactar } from './redactar.js';
import { detectarSospecha } from './sospecha.js';
import { ejecucionQaConPuertas } from '../puertas/ciclo.js';
import { anotarComprobacion, fotografiar, marcaDePuerta, nivelDeEjecutor } from '../evidencia/constancias.js';
import { ejecutarNoCambiar, textoDeRegresion, validarNoCambiar } from './regresion.js';
import { leerPuertas } from '../puertas/config.js';
import { categoriaDePuerta, clonar, ejecutarPuertas } from '../puertas/ejecutar.js';
import { coderPorTurnos, modoImplementador } from './turnos.js';
import { detalleDeAlcance, seccionDeAlcance } from './alcance.js';
import { anotarContexto, contextoDelProyecto } from './contexto-proyecto.js';
import { MAX_NOTAS, validarNota } from './nota.js';
import { ejecutarRojo } from './rojo-acotado.js';
import { estadoDeHumo } from './humo.js';
import { ejemplosDeLaTarea, puertaDeEjemplos } from '../ejemplos/motor.js';
import { seccionMemoria, textoDeMemoria } from './memoria-prompt.js';
import { perfilEfectivo } from './perfiles.js';
import { revisar } from './nodo-revision.js';
import { DETALLE_PRUEBAS_NO_FALLAN, mutacion, refuerzo, seccionPasabanAntes, seccionPasanSinImplementacion } from './pruebas-confiables.js';
import { listarArchivosIndexables } from '../recuperacion/indice-vectorial.js';
import { nombreListable, comoArchivo } from './dato-no-confiable.js';
import { actorActual, hayTerminal } from '../actor.js';
import { causaDeNadaEscrito, detalleDeRepetido, seccionRechazo, siguienteRechazo } from './rechazos.js';
import { seccionDePasos } from '../pedido/para-quien-prueba.js';

/** @typedef {import('./estado.js').EstadoCiclo} EstadoCiclo */

/**
 * Lo que se le pide a un agente en una llamada.
 * @typedef {Object} PeticionAgente
 * @property {string} agente
 * @property {string} userPrompt
 * @property {string} [extraContext]
 * @property {string} [clavePrompt]  parte del prompt que no cambia por lo que el nodo escribe en disco; el diario la usa en vez de userPrompt para reconocer una respuesta ya pagada
 * @property {string} [nivel]  nivel de modelo para esta llamada; sin él, el que declara el agente
 */

const DECISIONES = ['continuar', 'aceptar', 'abortar'];

/**
 * @param {string} motivo
 * @param {string} reanudarEn  nodo desde el que se sigue si la persona decide continuar
 * @param {string} [detalle]
 */
export function pedirRevision(motivo, reanudarEn, detalle) {
  return {
    revision: { motivo, reanudarEn, ...(detalle ? { detalle } : {}) },
    resultado: /** @type {const} */ ('revision_pendiente'),
  };
}

/**
 * Llama a un agente contabilizando el gasto. Nunca inicia una llamada con el
 * presupuesto agotado.
 * @returns {Promise<{ salida: string, presupuesto: any, usd: number, modelo?: string, proveedor?: string } | { fallo: Partial<EstadoCiclo> }>}
 *   `usd`: costo de esta respuesta (también si salió del diario)
 */
export async function invocar(estado, deps, presupuesto, nodo, /** @type {PeticionAgente} */ { agente, userPrompt, extraContext, clavePrompt, nivel }) {
  const efectivo = modeloDeInvocacion(deps, agente, presupuesto, nivel);
  // Una respuesta ya pagada y guardada en el diario no cuesta nada: se usa aunque haya agotado el tope
  const yaPagada = deps.respondida?.({ agente, userPrompt, extraContext, ...(clavePrompt ? { clavePrompt } : {}) }) === true;
  if (!yaPagada && !puedeLlamar(presupuesto)) {
    return { fallo: { presupuesto, ...pedirRevision('presupuesto', nodo) } };
  }
  const r = await deps.llamar({ agente, modeloAlias: efectivo.alias, proveedorLocal: efectivo.proveedorLocal, userPrompt, extraContext, ...(clavePrompt ? { clavePrompt } : {}) });
  // No se llamó: no cabía en el tope. Es una pausa por presupuesto, no un fallo del proveedor
  if (!r.ok && r.topeAlcanzado) return { fallo: { presupuesto, ...pedirRevision('presupuesto', nodo, String(r.error)) } };
  if (!r.ok) {
    return { fallo: { presupuesto: trasAbortada(presupuesto, r, { precios: deps.config.precios }), ...pedirRevision('infraestructura', nodo, `El proveedor de modelos falló: ${cola(String(r.error ?? 'sin detalle'), 600)}.${r.abortada ? ' El proveedor pudo procesarla y cobrarla: se anotó una estimación del costo de entrada, y la salida no se conoce. Compara el gasto con tu factura si esto se repite.' : ''}`) } };
  }

  let siguiente;
  try {
    siguiente = registrar(presupuesto, { proveedor: r.proveedor, modelo: r.modelo, inputTokens: r.inputTokens, outputTokens: r.outputTokens, cacheCreationTokens: r.cacheCreationTokens, cacheReadTokens: r.cacheReadTokens }, { precios: deps.config.precios });
  } catch (e) {
    if (!(e instanceof ErrorConsumo)) throw e;
    return { fallo: { presupuesto, ...pedirRevision('infraestructura', nodo, cola(String(e.message), 600)) } };
  }
  const usd = Math.max(0, siguiente.gastado_usd - presupuesto.gastado_usd);
  // Un modelo sin precio se cobra al más caro conocido, y se avisa con su nombre (ADR-19)
  const sinPrecio = avisoSinPrecio(r, deps.config);
  if (sinPrecio) deps.log.append('ciclo:precio_desconocido', sinPrecio, { taskId: estado.taskId });
  // El gasto de la sesión suma lo de todas las tareas, también las cortadas
  if (deps.ajustarGasto) siguiente = deps.ajustarGasto(siguiente);

  if (presupuesto.estado === 'ok' && siguiente.estado !== 'ok') {
    deps.log.append('ciclo:presupuesto_degradado', { gastado_usd: siguiente.gastado_usd, umbral_usd: siguiente.umbral_degradacion_usd }, { taskId: estado.taskId });
  }
  return { salida: r.output, presupuesto: siguiente, usd, modelo: r.modelo, proveedor: r.proveedor };
}

/**
 * Modelo con el que se haría una llamada: el nivel pedido o el del agente, con el techo del proyecto y la degradación.
 * @param {any} deps @param {string} agente @param {any} presupuesto @param {string} [nivel]
 */
export function modeloDeInvocacion(deps, agente, presupuesto, nivel) {
  return modeloEfectivo(limitarNivel(nivel || deps.aliasDe(agente), deps.config.motor?.nivel_maximo), presupuesto, deps.config.presupuesto.degradar_a);
}

/** Rechazos que el modelo puede corregir sabiendo el motivo (E2-01). */
const REINTENTABLES = ['destino_nuevo', 'prueba_inmutable', 'no_es_prueba'];

/**
 * Llama al agente y aplica los archivos que devuelve. Si la salida no se puede
 * interpretar, lo intenta una vez más antes de pedir revisión.
 * @returns {Promise<{ presupuesto?: any, aplicado?: any, fallo?: any, rechazo?: import('./rechazos.js').Rechazo|null }>}
 */
export async function generarArchivos(estado, deps, nodo, { agente, userPrompt, contrato, rol, pruebas, clavePrompt, perfil }) {
  let presupuesto = estado.presupuesto;
  let error = '';
  // E2-01: lo último que se le rechazó a este nodo; `rechazo` es lo que se guarda (undefined: no cambia)
  const previo = estado.rechazo?.nodo === nodo ? estado.rechazo : null;
  if (previo && previo.veces >= 2 && !previo.avisado) {
    return { fallo: { presupuesto, rechazo: { ...previo, avisado: true }, ...pedirRevision('salida_invalida', nodo, detalleDeRepetido(previo)) } };
  }
  let ultimo = previo;
  /** @type {import('./rechazos.js').Rechazo|null|undefined} */ let rechazo;
  const conRechazo = () => (rechazo === undefined ? {} : { rechazo });

  for (let intento = 0; intento < 2; intento++) {
    const reintento = (intento === 0 || !error ? '' : `\n\n## Tu respuesta anterior no se pudo interpretar\n${error}\nResponde solo con el bloque JSON pedido.`)
      + seccionRechazo(ultimo);
    const r = await invocar(estado, deps, presupuesto, nodo, {
      agente, userPrompt: userPrompt + reintento, extraContext: contrato,
      ...(clavePrompt ? { clavePrompt: clavePrompt + reintento } : {}),
    });
    if ('fallo' in r) return { fallo: { ...r.fallo, ...conRechazo() } };
    presupuesto = r.presupuesto;

    // E2-02: «falta contexto» y «no puedo» pausan con su código, sin escribir nada y sin reintentar
    const dicho = leerEstadoDeRespuesta(r.salida);
    if (dicho?.estado) return { fallo: { presupuesto, ...conRechazo(), ...alPausarPorEstado(estado, dicho), ...pedirRevision('salida_invalida', nodo, detalleDeEstado(agente, dicho)) } };
    if (dicho?.error) { error = dicho.error; continue; }

    const bloque = extraerBloque(r.salida);
    if (bloque.ok === false) { error = bloque.error; continue; }

    const aplicado = aplicarArchivos(estado.cwd, bloque.archivos, {
      rol, pruebas, vetadas: deps.vetadas,
      ...(rol === 'coder' ? { alcance: estado.tarea } : {}),
      // M1: un implementador cuyo perfil no incluye `editar` no escribe en modo bloque tampoco
      ...(rol === 'coder' && perfil && !perfil.herramientas.includes('editar') ? { rutasEscribir: [] } : perfil?.rutasEscribir.prefijos ? { rutasEscribir: perfil.rutasEscribir.prefijos } : {}),
      antesDeEscribir: (ruta) => deps.respaldo.registrar(ruta),
    });
    for (const rechazo of aplicado.rechazados) {
      deps.log.append('ciclo:escritura_rechazada', { nodo, ruta: rechazo.ruta, motivo: rechazo.motivo }, { taskId: estado.taskId });
      // Control de salida: se anota la ruta, el tipo y la regla; nunca el valor (CA-002-05)
      if (rechazo.tipo) {
        deps.log.append('ciclo:contenido_rechazado', { nodo, ruta: rechazo.ruta, tipo: rechazo.tipo, regla: rechazo.regla, ...(rechazo.linea !== undefined ? { linea: rechazo.linea } : {}), ...(rechazo.destino !== undefined ? { destino: rechazo.destino } : {}) }, { taskId: estado.taskId });
      }
    }
    for (const aviso of aplicado.avisos ?? []) {
      deps.log.append('ciclo:contenido_aviso', { nodo, ruta: aviso.ruta, tipo: aviso.tipo, linea: aviso.linea }, { taskId: estado.taskId });
    }
    const nuevo = siguienteRechazo(ultimo, nodo, aplicado.rechazados);
    if (nuevo || ultimo || estado.rechazo) rechazo = nuevo;
    ultimo = nuevo;
    // Sin nada escrito, lo que el modelo puede corregir se reintenta una vez; lo demás lo decide una persona
    const reintentable = nuevo && aplicado.escritos.length === 0 && (rol !== 'coder' || !aplicado.requiereRevision)
      && aplicado.rechazados.every((x) => REINTENTABLES.includes(x.motivo));
    if (reintentable && nuevo.veces >= 2) {
      return { fallo: { presupuesto, rechazo: { ...nuevo, avisado: true }, ...pedirRevision('salida_invalida', nodo, detalleDeRepetido(nuevo)) } };
    }
    if (reintentable && intento === 0) { error = ''; continue; }
    // Una revisión que ya detiene por esto cuenta como aviso: «continuar» concede un intento
    if (nuevo && aplicado.requiereRevision) rechazo = { ...nuevo, avisado: true };
    return { presupuesto, aplicado, ...conRechazo() };
  }

  return { fallo: { presupuesto, ...conRechazo(), ...pedirRevision('salida_invalida', nodo, `El agente "${agente}" no devolvió una salida utilizable: ${error}`) } };
}

async function textoDeContexto(estado, deps, perfil, proyecto = contextoDelProyecto(estado, deps, perfil)) {
  const r = await deps.recuperar({
    cwd: estado.cwd, tarea: estado.tarea, plan: estado.plan,
    // Lo aprobado cuenta dentro del tope; con los criterios completos no se repiten las líneas sueltas de la spec
    maxBytes: Math.max(0, proyecto.tope - proyecto.bytes), specPath: proyecto.conCriterios ? undefined : deps.specPath, vetadas: deps.vetadas,
    embeddings: deps.config.motor.embeddings, embeddingsModelo: deps.config.motor.embeddings_modelo,
  });
  // Una búsqueda semántica que falla no detiene el ciclo, pero queda anotada
  if (r.contexto?.aviso) deps.log.append('custom', { message: r.contexto.aviso }, { taskId: estado.taskId });
  return { ...r, texto: contextoComoDato(r) };
}

/**
 * Cada fragmento del recuperador va en su propio bloque de dato no confiable, con su propio identificador (derivado
 * del contenido). Se delimita aquí, al armar el prompt, y no en el recuperador: el tope `contexto_max_bytes` aplica al
 * contenido, no a los marcadores. Un recuperador que sólo devuelve texto pegado se entrega entero como UN bloque
 * (falla cerrado: nunca como texto suelto).
 * @param {{ texto?: string, contexto?: { fragmentos?: { ruta: string, contenido?: string, rotulo?: string }[], truncado?: boolean } }} r
 */
function contextoComoDato(r) {
  const fragmentos = r.contexto?.fragmentos ?? [];
  if (fragmentos.length > 0 && fragmentos.every((f) => typeof f.contenido === 'string')) {
    return fragmentos.map((f) => comoArchivo(f.rotulo ?? f.ruta, /** @type {string} */ (f.contenido))).join('\n\n')
      + (r.contexto?.truncado ? '\n\n[contexto recortado al tamaño máximo]' : '');
  }
  return typeof r.texto === 'string' && r.texto !== '' ? comoArchivo('contexto', r.texto) : '';
}

function seccionPlan(estado) {
  return estado.plan?.pasos?.length ? `\n\n## Plan\n${comoArchivo('plan', estado.plan.pasos.map((p, i) => `${i + 1}. ${p}`).join('\n'))}` : '';
}

/**
 * La descripción de la tarea sale de `tareas.md` o de una especificación importada: puede venir de un tercero.
 * Va como dato, igual que el resto del texto que no escribe FORGE.
 * @param {EstadoCiclo} estado
 */
export function seccionTarea(estado) {
  return `## Tarea\n${comoArchivo('descripción de la tarea', estado.tarea.descripcion)}`;
}

/**
 * Rutas que `no_cambiar` declara: ningún agente que escribe puede tocarlas, ni el de pruebas ni el implementador.
 * @param {EstadoCiclo} estado
 */
export function noCambiarDe(estado) {
  return Array.isArray(estado.tarea.no_cambiar) ? estado.tarea.no_cambiar.filter((r) => typeof r === 'string') : [];
}

/**
 * Criterios de aceptación que cubre la tarea y la instrucción de citarlos en las pruebas (HU-003, CA-003-02).
 * Solo ids con la forma `CA-xxx-yy`: nada libre de la tarea llega al prompt por esta vía. Sin criterios, no añade nada.
 * @param {EstadoCiclo} estado
 */
export function seccionCriterios(estado) {
  const ids = [...new Set((estado.tarea.cas ?? []).filter((c) => typeof c === 'string' && /^CA-\d{3}-\d{2}$/.test(c)))];
  if (ids.length === 0) return '';
  return `

## Criterios de aceptación que cubre esta tarea
${ids.join(', ')}
Cita cada identificador, tal cual, en un comentario o en el nombre de la prueba que comprueba ese criterio.`;
}

/**
 * Qué se le dice a la persona cuando el control de salida o la ruta detienen el trabajo. Sin valores: sólo rutas y tipos.
 * @param {{ ruta: string, motivo: string, destino?: string }[]} rechazados
 */
export function detalleDeRevision(rechazados) {
  const de = (/** @type {string[]} */ ...motivos) => rechazados.filter((x) => motivos.includes(x.motivo));
  const partes = [];
  const deps = de('dependencias', 'configuracion');
  if (deps.length) partes.push(`El implementador propone cambiar dependencias o configuración que alguna herramienta ejecuta sola (${deps.map((x) => x.ruta).join(', ')}). El cambio no se aplicó: revísalo y hazlo tú si es correcto.`);
  const dest = de('destino_nuevo');
  if (dest.length) partes.push(`El implementador escribe hacia un destino de red nuevo que no está autorizado (${dest.map((x) => `${x.ruta}${x.destino ? ` → ${x.destino}` : ''}`).join(', ')}). El cambio no se aplicó: revísalo y, si es legítimo, autoriza el destino con FRAGUA_DESTINOS_PERMITIDOS o aplícalo tú.`);
  const ile = de('contenido_ilegible');
  if (ile.length) partes.push(`El implementador propone contenido que no se pudo comprobar (binario o de más de 1 MB: ${ile.map((x) => x.ruta).join(', ')}). El cambio no se aplicó.`);
  return partes.join(' ');
}

const MAX_BYTES_PROPIOS = 24 * 1024;
/** Un manifiesto (package.json, go.mod) más grande que esto no es normal: no se lee para el prompt. */
const MAX_BYTES_MANIFIESTO = 256 * 1024;

/** Pistas en un manifiesto de Python o de Go: nombres fijos, nunca texto del proyecto. */
const MARCOS = [['fastapi', 'FastAPI'], ['django', 'Django'], ['flask', 'Flask'], ['starlette', 'Starlette'], ['gin-gonic/gin', 'Gin'], ['labstack/echo', 'Echo'], ['gofiber/fiber', 'Fiber'], ['go-chi/chi', 'Chi']];
const BASES_DE_DATOS = [['psycopg', 'PostgreSQL'], ['asyncpg', 'PostgreSQL'], ['lib/pq', 'PostgreSQL'], ['jackc/pgx', 'PostgreSQL'], ['mysql', 'MySQL'], ['pymongo', 'MongoDB'], ['mongo-driver', 'MongoDB'], ['redis', 'Redis'], ['sqlite', 'SQLite'], ['sqlalchemy', 'SQLAlchemy']];

/**
 * Nombre de dependencia seguro para el prompt: letras y cifras de cualquier alfabeto, sin espacios
 * ni control, invisibles o separadores raros (un nombre con espacios podría ser una instrucción).
 * @param {string} nombre
 */
function nombreDependencia(nombre) {
  return /^[\p{L}\p{N}@._/-]{1,80}$/u.test(nombre) && nombreListable(nombre);
}

/**
 * Datos del proyecto que condicionan cómo se escribe el código y que no dependen de la tarea.
 * Sin esto, el agente de pruebas escribía `require` en un proyecto de módulos ES y ninguna
 * implementación podía pasar (hallazgo H6 de la validación con modelo real).
 * Solo se leen campos concretos del manifiesto, nunca su texto completo.
 * @param {string} cwd
 */
export function seccionProyecto(cwd, vetadas = []) {
  /** Lee un manifiesto con las mismas reglas que el recuperador: nada vetado, nada de fuera del proyecto. */
  const leerManifiesto = (ruta) => {
    const v = validarRuta(cwd, ruta, { vetadas });
    if (v.ok === false && v.motivo !== 'dependencias' && v.motivo !== 'configuracion') return null;
    try {
      const abs = path.resolve(cwd, ruta);
      // Un manifiesto de varios MB no se lee entero (JSON.parse de decenas de MB bloquea el proceso): se avisa y no se resume
      if (fs.statSync(abs).size > MAX_BYTES_MANIFIESTO) { demasiado.push(ruta); return null; }
      return fs.readFileSync(abs, 'utf8').replace(/^\uFEFF/, '');
    } catch { return null; }
  };
  /** @type {string[]} */
  const demasiado = [];
  /** Una sola línea, sin secretos: lo que venga del manifiesto no puede abrir secciones propias en el prompt. */
  const unaLinea = (texto, max) => redactar(String(texto)).replace(/[\s\u0000-\u001f]+/g, ' ').replace(/[#`]/g, '').trim().slice(0, max);

  /** Reglas de FORGE (no dependen del contenido del manifiesto) */
  const lineas = [];
  /** Lo que se copia del manifiesto: texto del proyecto, va como dato */
  const datos = [];
  const crudo = leerManifiesto('package.json');
  if (crudo !== null) {
    try {
      const pkg = JSON.parse(crudo);
      if (!pkg || typeof pkg !== 'object' || Array.isArray(pkg)) throw new Error('no es un objeto');
      const nombres = [...Object.keys(pkg.dependencies ?? {}), ...Object.keys(pkg.devDependencies ?? {})]
        .filter(nombreDependencia);
      const esTs = nombres.includes('typescript') || fs.existsSync(path.join(cwd, 'tsconfig.json'));
      if (esTs) lineas.push('- Proyecto TypeScript: en los archivos .ts usa import/export.');
      if (pkg.type === 'module') lineas.push('- package.json declara "type": "module": los archivos .js son módulos ES. Usa import/export; `require` no existe.');
      else if (pkg.type === 'commonjs' || !esTs) lineas.push('- package.json no declara "type": "module": los archivos .js son CommonJS. Usa require/module.exports (o la extensión .mjs para módulos ES).');
      else lineas.push('- package.json no declara "type": los archivos .js siguen el estilo de los que ya hay en el proyecto.');
      if (typeof pkg.scripts?.test === 'string') datos.push(`- Script de pruebas: ${unaLinea(pkg.scripts.test, 200)}`);
      if (nombres.length) datos.push(`- Dependencias instaladas: ${nombres.slice(0, 40).join(', ')}`);
      else lineas.push('- Sin dependencias instaladas: usa solo la biblioteca estándar.');
    } catch { /* package.json ilegible: no se dice nada */ }
  }
  const gomod = leerManifiesto('go.mod');
  if (gomod !== null) {
    const mod = /^module\s+([\w./~-]{1,200})\s*$/m.exec(gomod);
    if (mod) datos.push(`- Módulo de Go: ${mod[1]}`);
  }
  // E4-05: Python y Go no decían lenguaje, marco ni datos. En JavaScript y TypeScript ya lo dice su manifiesto
  const python = crudo === null ? [leerManifiesto('pyproject.toml'), leerManifiesto('requirements.txt')].filter((t) => t !== null) : [];
  // La decisión de tecnología firmada (E4-03) manda sobre lo que se adivine de los manifiestos
  let decision = null;
  try { decision = leerDecision(cwd); } catch { /* ilegible: lo detienen el arranque y la firma */ }
  if (decision) lineas.push(`- Lenguaje: ${decision.lenguaje}.`);
  else if (python.length > 0) lineas.push('- Lenguaje: python.');
  else if (gomod !== null) lineas.push('- Lenguaje: go.');
  const declarado = [...python, gomod ?? ''].join('\n').toLowerCase();
  const marco = decision?.marco ?? MARCOS.find(([pista]) => declarado.includes(pista))?.[1];
  if (marco) datos.push(`- Marco: ${unaLinea(marco, 120)}`);
  const base = decision?.datos ?? BASES_DE_DATOS.find(([pista]) => declarado.includes(pista))?.[1];
  if (base) datos.push(`- Datos: ${unaLinea(base, 120)}`);
  for (const ruta of demasiado) lineas.push(`- ${ruta} es demasiado grande para leerlo (más de ${MAX_BYTES_MANIFIESTO / 1024} KiB): no se resume aquí.`);
  if (lineas.length === 0 && datos.length === 0) return '';
  const bloque = datos.length ? comoArchivo('datos de los manifiestos', datos.join('\n')) : '';
  return `\n\n## Proyecto\n${[...lineas, ...(bloque ? [bloque] : [])].join('\n')}`;
}

const MAX_ARCHIVOS_MAPA = 200;

export { nombreListable };

/**
 * Lista de archivos del proyecto, con los mismos vetos que el índice de búsqueda (secretos, rutas
 * protegidas, carpetas internas y enlaces simbólicos quedan fuera). Solo nombres, nunca contenido.
 * Sin ella, el planificador no podía nombrar archivos reales y, si devolvía una lista vacía, el
 * recuperador no aportaba nada: los agentes trabajaban sin ver el proyecto (hallazgo H9).
 * El orden es fijo: la misma carpeta da el mismo texto.
 * @param {string} cwd
 * @param {string[]} [vetadas]
 */
export function seccionMapa(cwd, vetadas = []) {
  let rutas;
  try {
    rutas = listarArchivosIndexables(cwd, vetadas).map((a) => a.ruta)
      .filter(nombreListable)   // un nombre raro no entra en el prompt
      .sort();
  } catch { return ''; }
  if (rutas.length === 0) return '';
  const visibles = rutas.slice(0, MAX_ARCHIVOS_MAPA);
  const resto = rutas.length - visibles.length;
  return `\n\n## Archivos del proyecto\n${comoArchivo('archivos del proyecto', `${visibles.map((r) => `- ${r}`).join('\n')}${resto > 0 ? `\n(y ${resto} más)` : ''}`)}`;
}

/**
 * Lo que el implementador ya escribió en iteraciones anteriores. Sin esto corregía a ciegas:
 * recibía el fallo pero no el código que lo produjo (hallazgo H7).
 * @param {EstadoCiclo} estado
 * @param {Set<string>} yaEnContexto  rutas que el recuperador ya incluyó
 */
function seccionImplementacionActual(estado, yaEnContexto, vetadas = []) {
  let restante = MAX_BYTES_PROPIOS;
  const partes = [];
  /** @type {string[]} */ const omitidos = [];
  for (const { ruta } of estado.implementacion.archivos) {
    if (yaEnContexto.has(ruta)) continue;
    // La ruta viene de un punto de guardado y el disco pudo cambiar entre iteraciones: se valida otra vez,
    // con las mismas reglas que al escribir (nada vetado, nada fuera del proyecto, enlaces resueltos)
    if (validarRuta(estado.cwd, ruta, { vetadas }).ok !== true) continue;
    let contenido;
    try { contenido = fs.readFileSync(path.resolve(estado.cwd, ruta), 'utf8'); } catch { continue; }
    const bytes = Buffer.byteLength(contenido, 'utf8');
    if (bytes > restante) { omitidos.push(ruta); partes.push(comoArchivo(ruta, '(omitido: no cabe en el contexto)')); continue; }
    restante -= bytes;
    partes.push(comoArchivo(ruta, contenido));
  }
  return { texto: partes.length ? `\n\n## Tu implementación actual (la que produjo el resultado de abajo)\n${partes.join('\n\n')}` : '', omitidos };
}

/**
 * E2-03: en modo bloque el implementador devuelve archivos enteros. De los que tiene que cambiar (los de la tarea y los
 * suyos), los que existen y no le llegan enteros. Un binario no es contexto y no cuenta.
 * @param {EstadoCiclo} estado @param {Set<string>} enteros  rutas que van completas en el contexto
 * @param {string[]} omitidos  archivos propios que no caben @param {boolean} recortado  el contexto se recortó
 */
function sinEnviarEnteros(estado, enteros, omitidos, recortado, vetadas = []) {
  const faltan = new Set(omitidos);
  if (recortado) {
    for (const declarado of estado.tarea.archivos ?? []) {
      const v = validarRuta(estado.cwd, declarado, { vetadas });
      if (v.ok !== true || enteros.has(v.rutaPosix) || estado.implementacion.archivos.some((a) => a.ruta === v.rutaPosix)) continue;
      try {
        const abs = path.resolve(estado.cwd, v.rutaPosix);
        if (fs.statSync(abs).isFile() && !fs.readFileSync(abs).includes(0)) faltan.add(v.rutaPosix);
      } catch { /* aún no existe: se crea */ }
    }
  }
  return [...faltan];
}

/** ¿El fragmento lleva el archivo completo? Sin contenido aparte no se puede saber y se da por bueno. */
function fragmentoEntero(/** @type {string} */ cwd, /** @type {{ ruta: string, contenido?: unknown }} */ f) {
  if (typeof f.contenido !== 'string') return true;
  try { return fs.readFileSync(path.resolve(cwd, f.ruta), 'utf8') === f.contenido; } catch { return false; }
}

/**
 * Cuando el agente de pruebas reescribe tras una pausa por «sin progreso», necesita saber qué
 * escribió y qué salida se repitió: con el mismo prompt devolvería las mismas pruebas (hallazgo H8).
 * @param {EstadoCiclo} estado
 */
function seccionPruebasAnteriores(estado, deps) {
  const n = deps.config.motor?.sin_progreso ?? POR_DEFECTO.motor.sin_progreso;
  if (estado.pruebas.archivos.length === 0 || !sinProgreso(estado, n)) return '';
  const ultima = estado.ejecuciones[estado.ejecuciones.length - 1];
  return `\n\n## Tus pruebas anteriores no dejaron avanzar`
    + `\nLas últimas ${n} ejecuciones fallaron con la misma salida aunque la implementación cambió. `
    + 'Puede que las pruebas estén rotas por sí mismas (no cargan, importan algo que no existe, usan otro sistema de módulos). '
    + 'Reescríbelas de modo que una implementación correcta pueda pasarlas.'
    + `\n${leerPruebas(estado)}`
    + `\n### Salida que se repitió\n${comoArchivo('salida de las pruebas', ultima.stdoutCola || '(vacía)')}\n### Errores\n${comoArchivo('errores de las pruebas', ultima.stderrCola || '(vacío)')}`;
}

/**
 * Al reescribir las pruebas porque el ejecutor no las encontró: sin esto el prompt era idéntico al
 * primero y el agente devolvería lo mismo (R5 de la revisión independiente).
 * @param {EstadoCiclo} estado
 */
function seccionPruebasNoEncontradas(estado) {
  // La revisión ya se borró al decidir «continuar». Que haya pruebas escritas sin ninguna implementación ni
  // ejecución solo ocurre por ese camino: el ejecutor no las encontró justo después de escribirlas.
  if (estado.pruebas.archivos.length === 0 || estado.implementacion.archivos.length > 0 || estado.ejecuciones.length > 0) return '';
  return '\n\n## El ejecutor no encontró tus pruebas anteriores'
    + `\nEscribiste: ${estado.pruebas.archivos.map((a) => a.ruta).join(', ')}. El comando de pruebas terminó sin encontrar ninguna. `
    + 'Usa los mismos nombres de archivo y corrige lo que impide que el comando las encuentre '
    + '(carpeta, nombre, y con unittest un tests/__init__.py).';
}

// ── perfiles ─────────────────────────────────────────────────────────────────

/**
 * Envuelve un nodo con su perfil de rol (perfiles.js): lo resuelve antes de gastar nada (si no se puede, revisión
 * 'perfil'), lo registra en el estado y en el motor, y si al reanudar quedó más estrecho que el guardado pide revisión.
 * @param {'planner'|'qa'|'coder'} rolPerfil
 * @param {string} nodo  nodo desde el que se sigue tras una revisión
 * @param {(estado: EstadoCiclo, deps: any, perfil: import('./perfiles.js').Perfil) => Promise<any>} interno
 */
export function conPerfil(rolPerfil, nodo, interno) {
  return async (/** @type {EstadoCiclo} */ estado, /** @type {any} */ deps) => {
    const meta = { taskId: estado.taskId };
    let r;
    try {
      r = perfilEfectivo(rolPerfil, estado);
    } catch (e) {
      return pedirRevision('perfil', nodo, 'No se pudo resolver el perfil del rol "' + rolPerfil + '": ' + cola(String(e instanceof Error ? e.message : e), 500) + ' No se llamó a ningún modelo. Corrígelo y continúa.');
    }
    const perfiles = { ...(estado.perfiles ?? {}), [rolPerfil]: r.perfil };
    if (r.guardado === null) {
      deps.log.append('ciclo:perfil_resuelto', { rol: rolPerfil, nodo, herramientas: r.perfil.herramientas, rutas_escribir: r.perfil.rutasEscribir, pasos_max: r.perfil.pasosMax, pruebas_max: r.perfil.pruebasMax, contexto_max_bytes: r.perfil.contextoMaxBytes }, meta);
    }
    for (const a of r.avisos) deps.log.append('ciclo:perfil_ampliacion_ignorada', { rol: a.rol, capa: a.capa, campo: a.campo, pedido: a.pedido.slice(0, 80), motivo: a.motivo }, meta);
    if (r.estrechado.length > 0) {
      deps.log.append('ciclo:perfil_cambiado', { rol: rolPerfil, nodo, campos: r.estrechado }, meta);
      return { perfiles, ...pedirRevision('perfil', nodo, 'El perfil del rol "' + rolPerfil + '" es ahora más estrecho que con el que empezó esta tarea (' + r.estrechado.join('; ') + '). Se aplicará el estrecho. Revísalo: "continuar" sigue con él, "abortar" restaura los archivos.') };
    }
    return { ...(await interno(estado, deps, r.perfil)), perfiles };
  };
}

// ── planner ──────────────────────────────────────────────────────────────────

/** @param {EstadoCiclo} estado */
async function plannerInterno(estado, deps, perfil) {
  const proyecto = contextoDelProyecto(estado, deps, perfil);
  if (proyecto.fallo) return pedirRevision('salida_invalida', 'planner', proyecto.fallo);
  anotarContexto(estado, deps, 'planner', proyecto);
  const r = await invocar(estado, deps, estado.presupuesto, 'planner', {
    agente: 'arquitecto',
    userPrompt: `${seccionTarea(estado)}${proyecto.texto}${seccionMapa(estado.cwd, deps.vetadas)}${seccionProyecto(estado.cwd, deps.vetadas)}\n\n## Comando de pruebas del proyecto\n${deps.testCmd}`,
    extraContext: CONTRATO_PLANNER,
  });
  if ('fallo' in r) return r.fallo;

  // El plan orienta, no decide: si no se puede interpretar se sigue con los archivos de la tarea
  let plan = { pasos: [], archivosObjetivo: estado.tarea.archivos };
  const ini = r.salida.indexOf('{');
  const fin = r.salida.lastIndexOf('}');
  try {
    const json = JSON.parse(r.salida.slice(ini, fin + 1));
    if (Array.isArray(json.pasos)) {
      plan = {
        pasos: json.pasos.filter((p) => typeof p === 'string'),
        archivosObjetivo: Array.isArray(json.archivosObjetivo) ? json.archivosObjetivo.filter((a) => typeof a === 'string') : estado.tarea.archivos,
      };
    }
  } catch { /* plan por defecto */ }

  return { plan, memoria: estado.memoria ?? textoDeMemoria(estado, deps, plan), presupuesto: r.presupuesto };
}
export const planner = conPerfil('planner', 'planner', plannerInterno);

// ── qa ───────────────────────────────────────────────────────────────────────

/** La explicación va antes de la salida de las pruebas: se conserva su principio, no la cola. @param {unknown} stderr */
export function motivoDelEntorno(stderr) {
  const texto = String(stderr ?? '').split('\n--- salida')[0].trim();
  if (!texto) return 'sin detalle';
  return texto.length > 600 ? `${texto.slice(0, 600)}…` : texto;
}

/**
 * Escribe las pruebas y comprueba que fallan antes de que exista la implementación («rojo
 * obligatorio», ADR-20). Si pasan, el agente de pruebas lo intenta una vez más sabiendo por qué;
 * si vuelven a pasar, la tarea se pausa con el motivo `pruebas_no_fallan` y el implementador no
 * se ejecuta. Una tarea que declara partir de código existente queda exenta.
 * @param {EstadoCiclo} estado
 */
async function qaInterno(estado, deps, perfil) {
  const meta = { taskId: estado.taskId };
  // Un fallo del entorno dejó las pruebas escritas y sin comprobar: al continuar se comprueban, sin volver a pagarlas
  const soloComprobar = estado.rojo?.estado === 'sin_comprobar' && estado.pruebas.archivos.length > 0
    && huellasAlteradas(estado.cwd, estado.pruebas.archivos).length === 0;
  const exenta = estado.tarea.parte_de_codigo_existente === true;
  // CA-001-11: antes de pagar al agente de pruebas; con esa orden no habrá rojo que valga
  const sinOrden = problemaConOrdenDePruebas(estado.cwd, deps.testCmd);
  if (sinOrden) return { rojo: null, ...pedirRevision('infraestructura', 'qa', sinOrden) };

  const proyecto = contextoDelProyecto(estado, deps, perfil);
  if (proyecto.fallo) return pedirRevision('salida_invalida', 'qa', proyecto.fallo);
  anotarContexto(estado, deps, 'qa', proyecto);
  const contexto = (await textoDeContexto(estado, deps, perfil, proyecto)).texto;
  const partes = (mapa, extra = '') => `${seccionTarea(estado)}${seccionCriterios(estado)}${seccionDePasos(estado.cwd, estado.tarea.cas ?? [])}${proyecto.texto}${seccionPlan(estado)}`
    + (contexto ? `\n\n## Contexto del proyecto\n${contexto}` : mapa)
    + seccionProyecto(estado.cwd, deps.vetadas)
    + `\n\n## Comando de pruebas del proyecto\n${deps.testCmd}`
    + seccionPruebasAnteriores(estado, deps)
    // Tras una pausa por «pruebas_no_fallan» el agente necesita saber qué pasó: con el mismo prompt devolvería lo mismo
    + (estado.rojo?.estado === 'pasan' ? seccionPasabanAntes(estado) : seccionPruebasNoEncontradas(estado))
    + extra;

  let presupuesto = estado.presupuesto;
  /** @type {{ rechazo?: any }} */ let visto = {};
  /** Pide las pruebas al agente; `extra` es lo que se le añade en el reintento. */
  const pedir = async (extra = '') => {
    const r = await generarArchivos({ ...estado, ...visto, presupuesto }, deps, 'qa', {
    agente: 'tester', userPrompt: partes(seccionMapa(estado.cwd, deps.vetadas), extra), contrato: CONTRATO_QA, rol: 'qa', pruebas: [...noCambiarDe(estado), ...estadoDeHumo(estado.cwd, estado.tarea, deps.vetadas).rutas.filter((x) => fs.existsSync(path.join(estado.cwd, x)))], perfil,
    // El mapa cambia cuando este mismo nodo escribe las pruebas: fuera de la clave del diario
    clavePrompt: partes('', extra),
    });
    if (r.rechazo !== undefined) visto = { rechazo: r.rechazo };
    return r;
  };

  let archivos    = soloComprobar ? estado.pruebas.archivos : [];
  let reintentado = soloComprobar && estado.rojo?.reintentado === true;

  if (!soloComprobar) {
    const r = await pedir();
    if ('fallo' in r) return r.fallo;
    presupuesto = r.presupuesto;
    if (r.aplicado.escritos.length === 0) {
      return { presupuesto, ...visto, ...pedirRevision('salida_invalida', 'qa', `El agente de pruebas no escribió ninguna prueba válida. ${causaDeNadaEscrito(r.aplicado.rechazados)}`) };
    }
    archivos = r.aplicado.escritos;
  }

  for (;;) {
    const pruebas = { archivos, comando: deps.testCmd };
    // M15: solo las pruebas nuevas, para que una ajena rota no cuente como rojo
    const { resultado: previa, comando, acotado } = await ejecutarRojo(deps.runner, estado.cwd, deps.testCmd, archivos.map((a) => a.ruta));
    // Si el ejecutor no encuentra las pruebas recién escritas, implementar sería pagar por nada
    if ((estado.implementacion?.archivos?.length ?? 0) === 0 && sinPruebasEjecutadas(previa, comando)) {
      return { pruebas, presupuesto, rojo: null, ...pedirRevision('infraestructura', 'qa', detalleSinPruebas(comando)) };
    }
    const categoria = clasificar(previa, { hayPruebas: true, pruebasIntactas: true });

    // Un fallo del entorno no dice ni «fallan» ni «pasan» (CA-001-04): decide una persona, sin gastar más
    if (categoria === 'infra_error') {
      deps.log.append('ciclo:rojo', { resultado: 'sin_comprobar', exitCode: previa.exitCode ?? null }, meta);
      return { pruebas, presupuesto, rojo: { estado: 'sin_comprobar', reintentado },
        ...pedirRevision('infraestructura', 'qa', `No se pudo comprobar que las pruebas fallan sin implementación porque el entorno falló: ${motivoDelEntorno(previa.stderr)}. «continuar» repite la comprobación sin volver a pedir las pruebas.`) };
    }
    // Fallar o agotar el tiempo sin implementación es el rojo que se espera
    if (categoria !== 'pass') {
      deps.log.append('ciclo:rojo', { resultado: 'fallan', categoria, reintentado, ...(acotado ? { acotado } : {}) }, meta);
      return { pruebas, presupuesto, ...visto, rojo: { estado: 'fallan', reintentado } };
    }

    deps.log.append('custom', { message: 'Aviso: las pruebas recién escritas pasan sin implementación', aviso: 'pruebas_no_fallan' }, meta);
    // Reanudar qa con la implementación ya escrita (sin_progreso) hace que unas pruebas correctas pasen: eso no es «pasan sin implementación»
    const yaImplementado = (estado.implementacion?.archivos?.length ?? 0) > 0;
    if (exenta || yaImplementado) {
      deps.log.append('ciclo:rojo', { resultado: 'exenta', motivo: yaImplementado ? 'ya hay implementación: las pruebas reescritas pasan contra ella' : 'la tarea declara parte_de_codigo_existente: las pruebas pueden pasar antes de implementar' }, meta);
      return { pruebas, presupuesto, ...visto, rojo: { estado: 'exenta', reintentado } };
    }
    if (reintentado) {
      deps.log.append('ciclo:rojo', { resultado: 'pasan', reintentado: true, ...(acotado ? { acotado } : {}) }, meta);
      return { pruebas, presupuesto, rojo: { estado: 'pasan', reintentado: true }, ...pedirRevision('pruebas_no_fallan', 'qa', DETALLE_PRUEBAS_NO_FALLAN) };
    }

    // Un solo reintento, y cuenta para el presupuesto como cualquier otra llamada (CA-001-05)
    deps.log.append('ciclo:rojo', { resultado: 'pasan', reintentado: false, ...(acotado ? { acotado } : {}) }, meta);
    reintentado = true;
    const r = await pedir(seccionPasanSinImplementacion(estado.cwd, archivos));
    // Si el reintento no se pudo hacer, al reanudar el agente de pruebas sabrá que las anteriores pasaban
    if ('fallo' in r) return { pruebas, rojo: { estado: 'pasan', reintentado: false }, ...r.fallo };
    presupuesto = r.presupuesto;
    if (r.aplicado.escritos.length === 0) {
      return { pruebas, presupuesto, rojo: { estado: 'pasan', reintentado: false }, ...pedirRevision('salida_invalida', 'qa', `El agente de pruebas no escribió ninguna prueba válida al corregir unas pruebas que pasaban sin implementación. ${causaDeNadaEscrito(r.aplicado.rechazados)}`) };
    }
    const porRuta = new Map(archivos.map((a) => [canonica(a.ruta), a]));
    for (const a of r.aplicado.escritos) porRuta.set(canonica(a.ruta), a);
    archivos = [...porRuta.values()];
  }
}
export const qa = conPerfil('qa', 'qa', qaInterno);

// ── coder ────────────────────────────────────────────────────────────────────

function leerPruebas(estado) {
  return leerArchivosDeEstado(estado.cwd, estado.pruebas.archivos)
    .map((a) => comoArchivo(a.ruta, a.contenido ?? (a.rechazo ? '(ruta no válida)' : '(no existe)')))
    .join('\n\n');
}

/**
 * Dos modos (ADR-21): `bloque`, el de siempre, y `turnos`, con herramientas (core/ciclo/turnos.js).
 * El modo usado queda anotado en el estado del hilo: lo empezado en un modo sigue en ese modo.
 * @param {EstadoCiclo} estado
 */
async function coderInterno(estado, deps, perfil) {
  // «Lo que no debe cambiar» (HU-006): antes de implementar, esas pruebas deben pasar tal como están
  const base = await comprobarLineaBase(estado, deps);
  if ('parcial' in base) return base.parcial;
  const r = await coderConModo(estado, deps, perfil);
  return base.verde ? { ...r, regresion: { base: /** @type {const} */ ('verde') } } : r;
}

/**
 * Línea base de `no_cambiar` (CA-006-02, CA-006-05). Sin la declaración no hace nada. Una declaración no válida o una
 * línea base que ya falla piden revisión humana en lugar de seguir. Una vez en verde queda anotado en el estado.
 * @param {EstadoCiclo} estado
 * @returns {Promise<{ revision: false, verde: boolean } | { revision: true, parcial: Partial<EstadoCiclo> }>}
 */
export async function comprobarLineaBase(estado, deps) {
  const declarada = estado.tarea.no_cambiar;
  if (declarada === undefined) return { revision: false, verde: false };
  const v = validarNoCambiar(estado.cwd, declarada);
  if (v.ok === false) return { revision: true, parcial: pedirRevision('regresion', 'coder', v.error) };
  if (estado.regresion?.base === 'verde') return { revision: false, verde: false };
  const r = await ejecutarNoCambiar({ runner: deps.runner, cwd: estado.cwd, testCmd: deps.testCmd, rutas: v.rutas, fase: 'base', excluir: estado.pruebas.archivos.map((a) => a.ruta) });
  deps.log.append('ciclo:regresion', { fase: 'base', categoria: r.categoria, exitCode: r.exitCode, archivos: r.rutas.length }, { taskId: estado.taskId });
  if (r.categoria !== 'pass') return { revision: true, parcial: pedirRevision('regresion', 'coder', textoDeRegresion(r, 'base')) };
  return { revision: false, verde: true };
}

/** @param {EstadoCiclo} estado */
async function coderConModo(estado, deps, perfil) {
  const elegido = modoImplementador(estado, deps);
  // Se pidió turnos y el proveedor no admite herramientas: se detiene, no se cae a bloque (spec turnos-multiproveedor, CA-T05)
  if (elegido.modo === 'detenido') return { ...pedirRevision('infraestructura', 'coder', elegido.error), implementador: elegido.marca };
  const { modo, marca } = elegido;
  const proyecto = contextoDelProyecto(estado, deps, perfil, { turnos: modo === 'turnos' });
  if (proyecto.fallo) return pedirRevision('salida_invalida', 'coder', proyecto.fallo);
  anotarContexto(estado, deps, 'coder', proyecto);
  if (modo === 'turnos') {
    return coderPorTurnos(estado, deps, { seccionPlan, leerPruebas, seccionProyecto, seccionMapa, pedirRevision, detalleDeRevision, contexto: proyecto.texto }, perfil);
  }
  return { ...(await coderEnBloque(estado, deps, perfil, proyecto)), implementador: marca };
}
/** El perfil es del rol del nodo, no del agente: `tarea.agente` lo elige el repositorio y no cambia nada de esto. */
export const coder = conPerfil('coder', 'coder', coderInterno);

/**
 * @param {EstadoCiclo} estado
 * @param {any} deps @param {any} perfil
 * @param {ReturnType<typeof contextoDelProyecto>} proyecto
 */
async function coderEnBloque(estado, deps, perfil, proyecto) {
  const recuperado = await textoDeContexto(estado, deps, perfil, proyecto);
  const contexto = recuperado.texto;
  const ultima   = estado.ejecuciones[estado.ejecuciones.length - 1];

  const enteros = new Set((recuperado.contexto?.fragmentos ?? []).filter((f) => fragmentoEntero(estado.cwd, f)).map((f) => f.ruta));
  const propia = ultima ? seccionImplementacionActual(estado, enteros, deps.vetadas) : { texto: '', omitidos: [] };
  const faltan = sinEnviarEnteros(estado, enteros, propia.omitidos, recuperado.contexto?.truncado === true, deps.vetadas);
  if (faltan.length > 0) {
    return pedirRevision('salida_invalida', 'coder', `ARCHIVO-NO-CABE: ${faltan.join(', ')} no cabe entero en el mensaje, y en modo bloque el implementador tendría que reescribirlo sin haberlo visto. No se llamó a ningún modelo. Divide el archivo o la tarea, sube motor.contexto_max_bytes en .sdd/sdd.config.yaml o usa el implementador por turnos, y continúa.`);
  }

  // `volatil`: lo que este mismo nodo cambia en el disco al escribir (el mapa de archivos y su propia
  // versión anterior). Va en el prompt, pero no en la clave del diario (R3).
  const partes = (volatil) => {
    let p = `${seccionTarea(estado)}${proyecto.texto}${seccionPlan(estado)}`
      + `\n\n## Pruebas que deben pasar (no puedes modificarlas)\n${leerPruebas(estado)}`
      + seccionDeAlcance(estado.tarea)
      + (contexto ? `\n\n## Contexto del proyecto\n${contexto}` : (volatil ? seccionMapa(estado.cwd, deps.vetadas) : ''))
      + seccionProyecto(estado.cwd, deps.vetadas)
      + seccionMemoria(estado.memoria)
      + `\n\n## Comando de pruebas del proyecto\n${deps.testCmd}`;
    if (ultima) {
      if (volatil) p += propia.texto;
      p += `\n\n## Resultado de la ejecución anterior (iteración ${ultima.iteracion}, ${ultima.categoria})`
        + `\n### Salida\n${comoArchivo('salida de las pruebas', ultima.stdoutCola || '(vacía)')}\n### Errores\n${comoArchivo('errores de las pruebas', ultima.stderrCola || '(vacío)')}`;
    }
    return p;
  };
  const userPrompt = partes(true);

  const r = await generarArchivos(estado, deps, 'coder', {
    agente: estado.tarea.agente, userPrompt, contrato: CONTRATO_CODER, rol: 'coder', clavePrompt: partes(false), perfil,
    // E3-05: tampoco reescribe lo que decide la prueba de humo
    pruebas: [...estado.pruebas.archivos.map((a) => a.ruta), ...noCambiarDe(estado), ...estadoDeHumo(estado.cwd, estado.tarea, deps.vetadas).rutas],
  });
  if ('fallo' in r) return r.fallo;

  // Se conserva lo ya escrito en iteraciones anteriores; lo nuevo sustituye por ruta
  const porRuta = new Map(estado.implementacion.archivos.map((a) => [a.ruta, a]));
  for (const a of r.aplicado.escritos) porRuta.set(a.ruta, a);
  const parcial = { implementacion: { archivos: [...porRuta.values()] }, presupuesto: r.presupuesto, ...(r.rechazo !== undefined ? { rechazo: r.rechazo } : {}) };

  const fuera = r.aplicado.rechazados.filter((x) => x.motivo === 'alcance');
  if (fuera.length > 0) return { ...parcial, ...pedirRevision('salida_invalida', 'coder', detalleDeAlcance(fuera.map((x) => x.ruta))) };
  if (r.aplicado.requiereRevision) {
    return { ...parcial, ...pedirRevision('dependencias', 'coder', detalleDeRevision(r.aplicado.rechazados)) };
  }
  if (r.aplicado.escritos.length === 0) {
    return { ...parcial, ...pedirRevision('salida_invalida', 'coder', 'El implementador no escribió ningún archivo válido.') };
  }
  return parcial;
}

// ── sandbox ──────────────────────────────────────────────────────────────────

/** @param {EstadoCiclo} estado */
export async function sandbox(estado, deps) {
  // Si las pruebas cambiaron desde que se escribieron, la ejecución no se realiza (CA-002-03)
  const alteradas = huellasAlteradas(estado.cwd, estado.pruebas.archivos);
  if (alteradas.length > 0) {
    // Reanudar en "sandbox" repetiría el mismo error sin salida: "continuar" vuelve a pedir las pruebas al agente de pruebas
    return pedirRevision('infraestructura', 'qa', `Las pruebas cambiaron desde que se escribieron: ${alteradas.join(', ')}. No se ejecutan. Si continúas, el agente de pruebas las vuelve a escribir; si las cambiaste tú y están bien, acepta.`);
  }

  // Foto de lo que se va a probar, para la constancia con la que se cierra el trabajo (core/evidencia/constancias.js)
  const antes = fotografiar(estado.cwd);
  const r = await deps.runner.test(estado.cwd);
  // Aquí un código 5 NO se trata como «ninguna prueba encontrada»: esa comprobación ya se hizo al escribir
  // las pruebas, antes de que existiera la implementación. Después, el 5 lo puede provocar el propio código
  // (os._exit(5)), y eximirlo de las iteraciones sería un hueco (R4 de la revisión independiente).
  const categoriaPruebas = clasificar(r, { hayPruebas: estado.pruebas.archivos.length > 0, pruebasIntactas: true });
  // Puertas declaradas (fase B2): solo se miran si las pruebas pasaron. Sin puertas, no cambia nada.
  const declaradas = leerPuertas(estado.cwd);
  const hayPuertas = declaradas.ok === true && declaradas.declarada;
  // `no_cambiar` (HU-006) se juzga como una puerta más: si alguna de esas pruebas falla, la ejecución es `fail`
  const noCambiar = estado.tarea.no_cambiar !== undefined ? validarNoCambiar(estado.cwd, estado.tarea.no_cambiar) : null;
  // E3-05: con servidor y pantalla, la prueba de humo decide como una puerta más; sin orden no se da nada por bueno
  const humo = estadoDeHumo(estado.cwd, estado.tarea, deps.vetadas);
  if (humo.falta && categoriaPruebas === 'pass') return pedirRevision('puerta', 'sandbox', humo.falta);
  // Lo que una persona acordó antes, sobre el código que ha escrito esta tarea (core/ejemplos)
  const acordado = ejemplosDeLaTarea(estado.cwd, [...(estado.tarea.archivos ?? []), ...(estado.implementacion?.archivos ?? []).map((a) => a.ruta)]);
  if (acordado.falta && categoriaPruebas === 'pass') return pedirRevision('puerta', 'sandbox', acordado.falta);
  const decision = await ejecucionQaConPuertas({
    categoria: categoriaPruebas,
    puertas: hayPuertas || noCambiar || humo.orden || acordado.ejemplos.length > 0 ? async () => {
      /** @type {any[]} */ const resultados = [];
      if (hayPuertas) resultados.push(...(await ejecutarPuertas({ puertas: declaradas.puertas, topes: declaradas.topes, runner: deps.runner, cwd: estado.cwd })).resultados);
      if (noCambiar) {
        // Una declaración que dejó de ser válida tras implementar (p. ej. se borró un archivo) tampoco es éxito
        resultados.push(noCambiar.ok === false
          ? { nombre: 'regresion', categoria: 'fail', exitCode: null, salida: noCambiar.error }
          : await (async () => {
            const rr = await ejecutarNoCambiar({ runner: deps.runner, cwd: estado.cwd, testCmd: deps.testCmd, rutas: noCambiar.rutas, fase: 'regresion' });
            deps.log.append('ciclo:regresion', { fase: 'regresion', categoria: rr.categoria, exitCode: rr.exitCode, archivos: rr.rutas.length }, { taskId: estado.taskId });
            return rr;
          })());
      }
      if (humo.orden) resultados.push(await ejecutarHumo(deps, estado, humo.orden));
      if (acordado.ejemplos.length > 0) {
        const e = await puertaDeEjemplos({ cwd: estado.cwd, ejemplos: acordado.ejemplos, runner: deps.runner });
        deps.log.append('ciclo:ejemplos', { categoria: e.categoria, total: e.total, cumplen: e.cumplen }, { taskId: estado.taskId });
        resultados.push(e);
      }
      return resultados;
    } : null,
  });
  const categoria = decision.categoria;
  // Si una puerta declarada decidió (no pasó), la ejecución es la de esa puerta: su salida es la que el
  // implementador necesita ver, no la de unas pruebas que sí pasaron (F3.2).
  const porPuerta = decision.motivo !== null;
  const salidaOut = porPuerta ? (decision.salida ?? '') : r.stdout;
  const salidaErr = porPuerta ? '' : r.stderr;

  // Un fallo del entorno no consume iteraciones (CA-005-05)
  const iteracion = categoria === 'infra_error' ? estado.iteracion : estado.iteracion + 1;
  const ejecucion = {
    iteracion, categoria,
    exitCode: porPuerta ? null : (r.exitCode ?? null), timedOut: porPuerta ? false : Boolean(r.timedOut), oomKilled: porPuerta ? false : Boolean(r.oomKilled),
    durationMs: r.durationMs ?? 0, stdoutCola: cola(salidaOut), stderrCola: cola(salidaErr),
    // Para detectar que varias ejecuciones seguidas fallan igual (router.sinProgreso)
    huellaSalida: huellaDeSalida(salidaOut, salidaErr),
  };
  // Un pase solo se da por bueno si la salida lo confirma y el codigo escrito no corta el proceso al cargarse
  if (categoria === 'pass') {
    const archivos = estado.implementacion.archivos.map(({ ruta }) => {
      try { return { ruta, contenido: fs.readFileSync(path.resolve(estado.cwd, ruta), 'utf8') }; } catch { return { ruta, contenido: '' }; }
    });
    const pruebas = estado.pruebas.archivos.map(({ ruta }) => {
      try { return { ruta, contenido: fs.readFileSync(path.resolve(estado.cwd, ruta), 'utf8') }; } catch { return { ruta, contenido: '' }; }
    });
    const sospecha = detectarSospecha({ stdout: r.stdout, stderr: r.stderr, archivos, pruebas });
    if (sospecha.length > 0) ejecucion.sospecha = sospecha;
  }
  if (decision.motivo) ejecucion.puerta = decision.motivo;
  // Un pase sospechoso no cuenta ni a favor ni en contra; un corte por tiempo es un fallo, no una prueba en rojo
  const sinConstancia = anotarComprobacion(estado.cwd, {
    antes, origen: 'ciclo', nivel: nivelDeEjecutor(deps.runner),
    veredicto: categoria === 'pass' && !(/** @type {{ sospecha?: unknown }} */ (ejecucion)).sospecha ? 'pasa' : categoria === 'fail' || categoria === 'timeout' ? 'falla' : 'infraestructura',
    codigoPruebas: r.exitCode ?? null, comando: String(deps.testCmd ?? ''), cortePorTiempo: Boolean(r.timedOut), cortePorMemoria: Boolean(r.oomKilled),
    puertas: hayPuertas && categoria === 'pass' ? declaradas.puertas.map((p) => marcaDePuerta(p.nombre, redactar(p.comando))) : [],
  });
  deps.log.append('ciclo:ejecucion', { categoria, exitCode: ejecucion.exitCode, timedOut: ejecucion.timedOut, durationMs: ejecucion.durationMs, iteracion, ...(sinConstancia ? { sinConstancia } : {}) }, { taskId: estado.taskId });

  const parcial = { iteracion, ejecuciones: [ejecucion] };
  // Una herramienta ausente (127) no se arregla reintentando: la decide una persona (F3.2)
  if (decision.revision) return { ...parcial, ...pedirRevision('puerta', 'sandbox', decision.motivo ?? undefined) };
  return parcial;
}

/** La orden de humo en el mismo ejecutor que las pruebas. Nunca lanza: un fallo del entorno es `infra_error`. @param {any} deps @param {EstadoCiclo} estado @param {string} orden */
async function ejecutarHumo(deps, estado, orden) {
  /** @type {any} */ let r;
  try {
    const clon = clonar(deps.runner, orden, 'humo', Number(deps.runner?.o?.timeoutMs) || 120_000, 8192);
    r = await clon.test(estado.cwd);
    if (Array.isArray(clon.copiasSinBorrar) && clon.copiasSinBorrar.length > 0 && Array.isArray(deps.runner.copiasSinBorrar)) deps.runner.copiasSinBorrar.push(...clon.copiasSinBorrar);
  } catch (e) {
    r = { exitCode: null, infraError: true, timedOut: false, stdout: '', stderr: e instanceof Error ? e.message : String(e) };
  }
  const categoria = categoriaDePuerta(r);
  deps.log.append('ciclo:humo', { categoria, exitCode: typeof r.exitCode === 'number' ? r.exitCode : null }, { taskId: estado.taskId });
  return { nombre: 'humo', categoria, exitCode: typeof r.exitCode === 'number' ? r.exitCode : null, salida: cola(redactar([r.stdout, r.stderr].filter(Boolean).join('\n')), 8192) };
}

// ── revision_humana ──────────────────────────────────────────────────────────

/**
 * Aplica la decisión de una persona. Sin decisión no se ejecuta (el motor se
 * detiene antes): mientras no la haya, no se gasta nada.
 *
 * @param {EstadoCiclo} estado
 * @param {any} deps
 * @param {{ decision: string, iteracionesExtra?: number, presupuestoExtra?: number, nota?: string }} decision
 */
export async function revisionHumana(estado, deps, decision) {
  if (!estado.revision) throw new Error('revision_humana: no hay ninguna revisión pendiente');
  if (!decision || !DECISIONES.includes(decision.decision)) {
    throw new Error(`Decisión no válida. Opciones: ${DECISIONES.join(', ')}`);
  }

  // `quien` es lo que el entorno declara (persona, agente o CI), no una identidad verificada (core/actor.js)
  const quien = actorActual();
  const ts = new Date().toISOString();
  const revision = { ...estado.revision, decision: decision.decision, ts, quien };

  // Se valida ANTES de registrar nada: una decisión rechazada no deja rastro
  let presupuesto = estado.presupuesto;
  let maxIteraciones = estado.maxIteraciones;
  let notas = estado.notas;
  if (decision.nota !== undefined) {
    if (decision.decision !== 'continuar') throw new Error('Una nota solo acompaña a «continuar».');
    // También aquí, y no solo en la orden: es donde la nota entra en lo que recibe el agente
    if (quien.tipo !== 'persona') throw new Error('La nota la escribe la persona en su terminal.');
    const v = validarNota(decision.nota);
    if (v.ok === false) throw new Error(v.motivo);
    if ((notas?.length ?? 0) >= MAX_NOTAS) throw new Error(`Esta tarea ya tiene ${MAX_NOTAS} notas. Si aún le falta información, su sitio es la especificación o el plan: edítalos, fírmalos otra vez, aborta y ejecuta fragua run.`);
    notas = [...(notas ?? []), { texto: v.texto, ts, quien: { tipo: quien.tipo, id: quien.id } }];
  }
  if (decision.decision === 'continuar') {
    if (decision.presupuestoExtra) presupuesto = ampliar(presupuesto, decision.presupuestoExtra);
    if (decision.iteracionesExtra) maxIteraciones += Math.max(0, Math.floor(decision.iteracionesExtra));

    if (presupuesto.estado === 'agotado') {
      throw new Error('El presupuesto sigue agotado. Si gastas dólares, amplíalo con --presupuesto-extra <USD>; si usas tu suscripción, sube el tope tú en tu terminal con fragua config set suscripcion.llamadas_dia <N> (o suscripcion.tokens_dia).');
    }
    // Siempre que se vuelva al implementador: si el motivo fue el gasto en la última iteración,
    // ampliar solo el presupuesto no puede regalar una iteración más
    if (estado.revision.reanudarEn === 'coder' && estado.iteracion >= maxIteraciones) {
      throw new Error('No quedan iteraciones: indica cuántas añadir con --iteraciones-extra <N>.');
    }
    // Reescribir las pruebas acaba en otra llamada al implementador y otra ejecución: tampoco se regala
    if (estado.revision.motivo === 'sin_progreso' && estado.iteracion >= maxIteraciones) {
      throw new Error('No quedan iteraciones para probar las pruebas reescritas: indica cuántas añadir con --iteraciones-extra <N>.');
    }
  }

  deps.log.append('ciclo:revision_decidida', { decision: decision.decision, motivo: revision.motivo, iteracionesExtra: decision.iteracionesExtra, presupuestoExtra: decision.presupuestoExtra, ...(decision.nota !== undefined ? { nota: notas?.at(-1)?.texto } : {}), terminal: hayTerminal() }, { taskId: estado.taskId, quien });

  if (decision.decision === 'abortar') {
    const restaurado = typeof deps.restaurar === 'function' ? deps.restaurar() : deps.respaldo.restaurar();
    deps.log.append('custom', { message: 'Tarea abortada: archivos restaurados', ...restaurado }, { taskId: estado.taskId });
    return { revision, resultado: 'abortada' };
  }
  if (decision.decision === 'aceptar') {
    return { revision, resultado: 'aceptada_por_humano' };
  }
  return { revision, presupuesto, maxIteraciones, ...(notas ? { notas } : {}), resultado: 'en_curso' };
}

export const NODOS = { planner, qa, coder, sandbox, mutacion, refuerzo, revisar, revision_humana: revisionHumana };

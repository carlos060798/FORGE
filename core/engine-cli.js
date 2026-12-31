/**
 * engine-cli.js — CLI del engine FORGE
 *
 * Uso:
 *   node core/engine-cli.js run    [--cwd <path>] [--tasks <json>] [--motor ciclo] [--force]
 *   node core/engine-cli.js resume [--cwd <path>] [--decision continuar|aceptar|abortar]
 *                                  [--iteraciones-extra <N>] [--presupuesto-extra <USD>]
 *
 * Códigos de salida: 0 completado · 1 fallo · 3 revisión humana pendiente · 4 aislamiento no disponible
 *   · 5 reservado (era del motor clásico, retirado) · 6 falta la clave del proveedor de modelos
 *   · 7 configuración no válida para lo pedido (modo de riesgo; el motor clásico o la ejecución en paralelo, retirados)
 *   Para probar sin modelo real: --proveedor stub (o FRAGUA_LLM_PROVIDER=stub en tu entorno); nunca se elige por omisión.
 *   node core/engine-cli.js status [--cwd <path>]
 *   node core/engine-cli.js validate [--cwd <path>] [--spec <path>]
 */

import { hayColor } from "./color.js";
import { comoAbrir } from './abrir/como-abrir.js';
import * as path from 'path';
import * as fs from 'fs';
import { fileURLToPath } from 'url';
import { resolve } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname  = path.dirname(__filename);

import { createStateStore } from './state-store.js';
import { PipelineStateMachine } from './state-machine.js';
import { EventLog } from './event-log.js';
import { createAgentRegistry } from './agent-registry.js';
import { Orchestrator, escribeCodigo, MOTOR_CLASICO_RETIRADO, PARALELO_RETIRADO } from './orchestrator.js';
import { detectStack } from './stack-detector.js';
import { leerDecision } from './decision-tecnica.js';
import { prepararProyecto } from './ciclo/preparar.js';
import { parseSpecMd, validateSpec, checkCoverage } from './spec.js';
import { sessionBudget } from './session-budget.js';
import { libroSobreGasto } from './libro-costos.js';
import { textoAntesDeGastar } from './gasto/estimacion.js';

/** E1-02: el libro del ciclo, con su tope, para que el orquestador no inicie ninguna tarea con él ya alcanzado (no llama a ningún modelo). @param {{ ciclo: any, config: any }} motor */
const libroDelCiclo = (motor) => /** @type {any} */ (libroSobreGasto(motor.ciclo.libro, { tope_usd: motor.config.presupuesto.tope_usd, umbral_degradacion_usd: motor.config.presupuesto.umbral_degradacion_usd, precios: motor.config.precios }));
import { ErrorProveedorDesconocido, ErrorProveedorNoConfigurado, ErrorClaveAusente, ErrorSdkAusente, ErrorSuscripcion, ErrorStubNoPedido, ErrorSinHerramientas, crearProvider } from './llm-providers/index.js';
import { leerVariable, fijarVariable } from './entorno.js';
import { lineaRevision } from './precios.js';
import { lineasDeRevision } from './revision/texto.js';
import { crearTelemetria } from './telemetria/index.js';
import { circuitBreaker } from './execution-context.js';
import { cargarTareas, tareasCerradas, specActiva } from './tareas.js';
import { coberturaDelProyecto, textoCobertura } from './ciclo/cobertura.js';
import { criteriosMalFormados, textoCriteriosMalFormados } from './evidencia/criterios.js';
import { textoDelContextoPrevisto } from './ciclo/ver-contexto.js';
import { eventosDelCiclo } from './spec-del-ciclo.js';
import { guardarVersion } from './versiones/almacen.js';
import { planDeReanudacion } from './plan-de-reanudacion.js';
import { actorActual, deQuien, hayTerminal } from './actor.js';
import { confirmarConCodigo, leerLineaDeTerminal } from './confirmacion-persona.js';
import { leerConfigCiclo, leerRutasProtegidas, proyectoExigeAislamiento } from './ciclo/config.js';
import { tareasARehacer } from './tareas-hechas.js';
import { CicloVerificado, crearLlamador, dirMotorBase, lineaAislamiento, lineasDeLoNoNotado, lineasEstadoCiclo, nuevaSesion, otraSesionConPuntos, puntoDeTarea, sesionActual, tareasDeOtrasSesiones, tienePuntosDeGuardado } from './ciclo/index.js';
import { adquirir, ErrorBloqueado } from './ciclo/candado.js';
import { ErrorCopia, codigoOProyecto, copiaActiva, copiaUtilizable, fichaDeLaCarpeta, raizDeCodigo, textoDentroDeLaCopia } from './copia/raiz.js';
import { deshacerSiNoSeUso, elegirSitio, guardarResultado } from './copia/sitio.js';
import { ARCHIVO_DE_SITIO, datosDeLaSesion, intentoAnteriorCortado, mismoSitio, restaurarIntentos, sesionVigente, situacionDeLaConstruccion, textoDeCorte, textoDeRestauracion, TEXTO_INTENTO_ANTERIOR } from './ciclo/interrumpida.js';
import { barrerCopiasDeSesiones, barrerMutacionesDeProcesosMuertos } from './ciclo/restos.js';
import { lectorDeGasto, lineaDeTarea } from './ciclo/gasto-visible.js';
import { lineasDeNoNotados, medicionDe } from './ciclo/errores-no-notados.js';
import { validarNota } from './ciclo/nota.js';
import { DockerCli } from './sandbox/docker-cli.js';
import { firmarEvento, identidadDelAprobador, motivoSinAprobacionParaEjecutar } from './aprobaciones-identidad.js';
import { comprobarEntorno, construirSandbox } from './sandbox/crear-sandbox.js';
import { comprobarLecturaDeDocker } from './sandbox/lectura.js';
import { RunnerLocal } from './sandbox/runner-local.js';
import { lenguajeCubierto } from './sandbox/preparar-imagen.js';
import { ErrorFirma, nivelDePruebas, SALIDA_FIRMA, vigilanteDeEjecucion } from './ciclo/entorno-pruebas.js';
import { exigirModo } from './modos/puerta.js';
import { faltaEnClaro } from './firma-clara.js';
import { POR_SALIDA, lineasClaras } from './lenguaje-claro.js';
import { hablaClaro, lineasDeFallida, lineasDeRevisionPendiente, pasoQueToca, situacionDeTarea, textoDeParada } from './salida-guiada.js';
import { MARCA_SIN_MODELO_REAL } from './modos/garantia.js';
import { CODIGOS_SALIDA_MODO } from './modos/tabla.js';

export const SALIDA = {
  OK: 0, FALLO: 1, REVISION: 3, SIN_AISLAMIENTO: 4, RUNNER_NO_DISPONIBLE: 5, CLAVE_AUSENTE: 6,
  // Los del modo de riesgo (core/modos/tabla.js), después de los anteriores para no chocar
  MODO_CONFIGURACION: CODIGOS_SALIDA_MODO.CONFIGURACION, MODO_RIESGO_NO_DECLARADO: CODIGOS_SALIDA_MODO.RIESGO_NO_DECLARADO,
  MODO_BAJADA_SIN_APROBAR: CODIGOS_SALIDA_MODO.BAJADA_SIN_APROBAR, MODO_PISO_MODELO: CODIGOS_SALIDA_MODO.PISO_MODELO,
  // Sin proveedor configurado ni credenciales (spec 2026-12-01-independencia-del-anfitrion, D4; el 11 es SALIDA_SIN_HERRAMIENTAS)
  PROVEEDOR_NO_CONFIGURADO: 12,
  // El proveedor está elegido y tiene clave, pero falta el paquete opcional de su cliente (spec 2026-12-06-codigo-propio-sin-el-
  // paquete-del-proveedor). No es 13 ni 14: Node usa esos números para sus propios fallos.
  PAQUETE_DEL_PROVEEDOR_AUSENTE: 15,
  // Lo firmado cambió y hay que volver a firmar (E3-07). El 16 es «ya hay otra verificación en curso»
  FIRMA: SALIDA_FIRMA,
};
/**
 * Con `motor.implementador: turnos` y un proveedor sin herramientas. Fuera de `SALIDA` a propósito: `commands/sdd.implementar.md`
 * tiene una fila por cada código de SALIDA (tests/implementar-por-motor.test.js) y aún no tiene la de este; mientras tanto el
 * comando lo trata como «cualquier otro código: fallo». Para moverlo a `SALIDA`, añadir esa fila.
 */
export const SALIDA_SIN_HERRAMIENTAS = 11;
const DECISIONES = ['continuar', 'aceptar', 'abortar'];
/**
 * «aceptar» da por bueno lo que las pruebas no dieron: solo la persona, en un terminal y tecleando un código (spec
 * 2026-12-28-beta4-tanda-4, CA-001-02). `persona` solo la da quien importa este módulo (las pruebas).
 * @param {string[]} tareas @param {{ stdin?: any, stdout?: any, leerLinea?: (p: string) => Promise<string>, codigo?: string }} [persona]
 */
const exigirPersonaParaAceptar = (tareas, persona) => exigirPersona({
  clave: 'aceptar_exige_persona', que: '«aceptar»', enseñar: `Vas a dar por buena sin más comprobaciones: ${tareas.join(', ')}`, siFalla: 'no se acepta nada',
  salida: 'Desde un agente se puede usar --decision continuar o --decision abortar. Para aceptar, ejecuta tú en tu terminal: fragua resume --decision aceptar',
}, persona);

/** Una nota habla en nombre de la persona: la escribe ella (spec 2026-12-29-retomar-y-aportar-datos, CA-003-03). @param {string} tarea @param {string} texto @param {any} [persona] */
const exigirPersonaParaNota = (tarea, texto, persona) => exigirPersona({
  clave: 'nota_exige_persona', que: 'Una nota', enseñar: `Vas a dar este dato a ${tarea} (no cambia lo que aprobaste):\n  ${texto}`, siFalla: 'no se guarda la nota', salida: SALIDA_DE_NOTA,
}, persona);
const SALIDA_DE_NOTA = 'Un agente puede decirte qué dato falta; la nota la escribes tú en tu terminal: fragua resume --nota "<dato>"';

/** Se niega antes de mirar nada más a quien no es una persona en un terminal. @param {{ clave: string, que: string, salida: string }} o @param {any} [persona] */
function negarSiNoEsPersona({ clave, que, salida }, persona = {}) {
  const quien = actorActual();
  // En la ruta guiada, la salida es el «Qué hacer»
  const negar = (/** @type {string} */ porque) => parar(clave, claro ? porque : `${porque} ${salida}`, 1, `${salida[0].toLowerCase()}${salida.slice(1)}`);
  if (quien.tipo !== 'persona') negar(`${que} ${que === 'Una nota' ? 'la escribe' : 'lo decide'} una persona y esto lo ejecuta ${deQuien(quien)}: no se ha cambiado nada.`);
  if ((persona.stdin ?? process.stdin)?.isTTY !== true || (persona.stdout ?? process.stdout)?.isTTY !== true) {
    negar(`${que} exige un terminal interactivo y que teclees un código: no se ha cambiado nada.`);
  }
}

/** @param {{ clave: string, que: string, enseñar: string, siFalla: string, salida: string }} o @param {any} [persona] */
async function exigirPersona(o, persona = {}) {
  const stdin = persona.stdin ?? process.stdin;
  const stdout = persona.stdout ?? process.stdout;
  negarSiNoEsPersona(o, persona);
  try {
    console.log(o.enseñar);
    await confirmarConCodigo({ escribir: (t) => console.log(t), leerLinea: persona.leerLinea ?? ((p) => leerLineaDeTerminal(stdin, stdout, p)), codigo: persona.codigo });
  } catch {
    err(`El código no coincide o no hubo respuesta: ${o.siFalla}. Vuelve a ejecutar la orden.`, 'sin_confirmar');
  }
}

/** Una decisión que no se puede aplicar nunca termina como éxito (spec 2026-12-06-decision-sin-nada-que-decidir, D15). */
const SIN_NADA_QUE_DECIDIR = 'No hay ninguna tarea esperando una decisión; --decision no se aplica.';

// ── Colores de terminal ───────────────────────────────────────────────────────

const tty = hayColor();
const c = {
  verde:    (s) => tty ? `\x1b[0;32m${s}\x1b[0m` : s,
  amarillo: (s) => tty ? `\x1b[1;33m${s}\x1b[0m` : s,
  rojo:     (s) => tty ? `\x1b[0;31m${s}\x1b[0m` : s,
  azul:     (s) => tty ? `\x1b[0;34m${s}\x1b[0m` : s,
  gris:     (s) => tty ? `\x1b[0;90m${s}\x1b[0m` : s,
};

const ok   = (msg) => console.log(`${c.verde('✓')} ${msg}`);
const warn = (msg) => console.log(`${c.amarillo('⚠')}  ${msg}`);
/** Ruta guiada sin `--detalle`: lo fija `main` al empezar. */
let claro = false;
/**
 * Se para la orden. En la ruta guiada, con el texto de la tabla para ese `codigo` (core/lenguaje-claro.js); si no, con `msg`.
 * @param {string} codigo @param {string} msg @param {number} [salida] @param {string} [hacer]  el paso exacto, si se sabe
 */
const parar = (codigo, msg, salida = 1, hacer) => { console.error(textoDeParada({ claro, codigo, mensaje: msg, hacer, marca: c.rojo('✗') })); process.exit(salida); };
const err  = (msg, codigo = 'fallo') => parar(codigo, msg);

const info = (msg) => console.log(`${c.azul('❯')} ${msg}`);
const dim  = (msg) => console.log(c.gris(msg));

// ── Parser de argumentos ──────────────────────────────────────────────────────

export function parseArgs(argv) {
  const [,, command = 'status', ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith('--')) continue;
    // Con «=» el texto puede empezar por guiones o llevar otro «=»
    if (rest[i].startsWith('--nota=')) { flags['nota'] = rest[i].slice('--nota='.length); continue; }
    const key  = rest[i].slice(2);
    const next = rest[i + 1];
    // Un flag seguido de otro flag (o al final) es booleano: no consume el siguiente
    if (next === undefined || next.startsWith('--')) {
      flags[key] = 'true';
    } else {
      flags[key] = next;
      i++;
    }
  }
  return { command, flags };
}

// ── Fábrica de dependencias ───────────────────────────────────────────────────

/** Variable de entorno de la clave de cada proveedor que la necesita (Ollama y el de pruebas no usan). */
const VARIABLE_DE_CLAVE = { anthropic: 'ANTHROPIC_API_KEY', openai: 'OPENAI_API_KEY', gemini: 'GEMINI_API_KEY' };

/**
 * La clave y el aviso según el proveedor que de verdad se usará (el de `FORGE_LLM_PROVIDER`, el de
 * `llm.provider` de sdd.config.yaml o el detectado), no según Anthropic. Solo Anthropic recibe `apiKey` por
 * parámetro (comportamiento de siempre); los demás leen la suya de su propia variable.
 * @param {string} cwd
 * @returns {{ apiKey: string|undefined, aviso: string|null }}
 */
export function resolverClave(cwd) {
  let proveedor;
  try { proveedor = crearProvider({ cwd }); } catch {
    // Configuración ilegible: se conserva el comportamiento anterior y los agentes darán el error claro
    const clave = process.env['ANTHROPIC_API_KEY'];
    return { apiKey: clave, aviso: clave ? null : 'ANTHROPIC_API_KEY no está definida — fragua run no arranca sin ella (salida 6).' };
  }
  const nombre = proveedor.nombre;
  const apiKey = nombre === 'anthropic' ? (process.env['ANTHROPIC_API_KEY'] || undefined) : undefined;
  const variable = VARIABLE_DE_CLAVE[nombre];
  const sinClave = variable !== undefined && !(/** @type {any} */ (proveedor).apiKey);
  return { apiKey, aviso: sinClave ? `${variable} no está definida — fragua run no arranca sin ella (salida 6).` : null };
}

const BANNER_STUB = `*** ${MARCA_SIN_MODELO_REAL}: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***`;

/**
 * Antes de cualquier efecto (Docker, estado, llamadas): el proveedor elegido debe poder usarse. Sin clave es un error (antes se
 * avisaba y se seguía con texto de relleno). El proveedor de pruebas solo vale si lo pide el usuario (`--proveedor stub` o su
 * entorno), nunca solo el archivo del proyecto. Se decide por la clase del error, no por su texto.
 * @param {string} cwd
 * @returns {{ stub: boolean }}
 * @throws {ErrorClaveAusente|ErrorStubNoPedido|ErrorProveedorDesconocido}
 */
export function exigirProveedorUsable(cwd) {
  // Una configuración ilegible se propaga tal cual, con su archivo y su línea: decir «no hay proveedor» escondía la causa
  const proveedor = crearProvider({ cwd });
  if (proveedor.nombre === 'stub') {
    if (!leerVariable('LLM_PROVIDER')) throw new ErrorStubNoPedido();
    exigirHerramientasSiTurnos(cwd, proveedor);
    return { stub: true };
  }
  const variable = VARIABLE_DE_CLAVE[proveedor.nombre];
  if (variable !== undefined && !(/** @type {any} */ (proveedor).apiKey)) throw new ErrorClaveAusente(proveedor.nombre, variable);
  exigirHerramientasSiTurnos(cwd, proveedor);
  return { stub: false };
}

/**
 * Se pidió el implementador por turnos (`motor.implementador` del archivo o FORGE_IMPLEMENTADOR): el proveedor elegido debe
 * saber conversar con herramientas. No se cae a bloque ni a otro proveedor (spec 2026-11-29-turnos-multiproveedor, CA-T06).
 * @param {string} cwd @param {any} proveedor
 * @throws {ErrorSinHerramientas}
 */
function exigirHerramientasSiTurnos(cwd, proveedor) {
  let implementador = 'bloque';
  try { implementador = leerConfigCiclo(cwd).motor.implementador; } catch { /* configuración ilegible: la leerá y reportará el ciclo */ }
  if (implementador === 'turnos' && proveedor.admiteHerramientas !== true) throw new ErrorSinHerramientas(proveedor.nombre);
}

/**
 * Puerta de `run` y `resume`: nombre desconocido, sin clave o stub no pedido detienen la orden antes de nada. Con stub,
 * el banner sale ahora y de nuevo al terminar, salga como salga.
 * @param {string} cwd @param {Record<string, string>} flags
 */
function exigirProveedor(cwd, flags) {
  if (flags['proveedor'] !== undefined && flags['proveedor'] !== 'true') fijarVariable('LLM_PROVIDER', flags['proveedor']);
  try {
    const { stub } = exigirProveedorUsable(cwd);
    if (stub) {
      console.error(`${c.amarillo('⚠')} ${BANNER_STUB}`);
      process.on('exit', () => console.error(`${c.amarillo('⚠')} ${BANNER_STUB}`));
    }
  } catch (e) {
    if (e instanceof ErrorClaveAusente) parar('sin_clave', e.message, SALIDA.CLAVE_AUSENTE);
    if (e instanceof ErrorSinHerramientas) parar('sin_herramientas', e.message, SALIDA_SIN_HERRAMIENTAS);
    if (e instanceof ErrorProveedorNoConfigurado) parar('sin_proveedor', e.message, SALIDA.PROVEEDOR_NO_CONFIGURADO);
    // Proveedor desconocido, stub no pedido o configuración que no se puede leer: se dice la causa, sin traza
    if (e instanceof ErrorProveedorDesconocido || e instanceof ErrorStubNoPedido) parar('sin_proveedor', e.message);
    parar('modo_configuracion', e instanceof Error ? e.message : String(e));
  }
}

/**
 * Por qué no se podría llamar al modelo elegido, o null. Mirar una pausa no lo necesita: solo se dice (spec
 * 2026-12-29-abrir-y-avisar-antes, HU-003). Un nombre de proveedor que no existe es un error de configuración: detiene la orden aquí,
 * antes de mirar la firma o la pausa. Una configuración que no se lee se propaga: tampoco dejaría leer la pausa.
 * @param {string} cwd @param {Record<string, string>} flags
 */
async function faltaParaElModelo(cwd, flags) {
  if (flags['proveedor'] !== undefined && flags['proveedor'] !== 'true') fijarVariable('LLM_PROVIDER', flags['proveedor']);
  try {
    if (exigirProveedorUsable(cwd).stub) return null;
    return (await codigoSiFaltaElClienteDelProveedor(crearProvider({ cwd })))?.mensaje ?? null;
  } catch (e) {
    if (e instanceof ErrorProveedorDesconocido) err(e.message, 'sin_proveedor');
    if ([ErrorProveedorNoConfigurado, ErrorClaveAusente, ErrorStubNoPedido, ErrorSinHerramientas].some((C) => e instanceof C)) return /** @type {Error} */ (e).message;
    throw e;
  }
}

/**
 * ¿Le falta al proveedor el paquete opcional de su cliente? (spec 2026-12-04-sdk-anthropic-opcional). El cliente se carga de forma
 * perezosa, así que sin esta comprobación el error salía a mitad de una tarea, sin código propio. No llama a ningún modelo: solo
 * intenta construir el cliente. Se decide por la clase del error; cualquier otro fallo se propaga.
 * @param {any} proveedor
 * @returns {Promise<{ codigo: number, mensaje: string }|null>}
 */
export async function codigoSiFaltaElClienteDelProveedor(proveedor) {
  if (typeof proveedor?.clienteConClave !== 'function') return null;
  try { await proveedor.clienteConClave(); } catch (e) {
    if (e instanceof ErrorSdkAusente) return { codigo: SALIDA.PAQUETE_DEL_PROVEEDOR_AUSENTE, mensaje: e.message };
    if (e instanceof ErrorSuscripcion) return { codigo: SALIDA.PROVEEDOR_NO_CONFIGURADO, mensaje: e.message };
    if (e instanceof ErrorClaveAusente) return null; // la clave la juzga exigirProveedor, con su propio código
    throw e;
  }
  return null;
}

/** Puerta de `run` y `resume`, tras `exigirProveedor`: el proveedor elegido tiene instalado su cliente. @param {string} cwd */
async function exigirClienteDelProveedor(cwd) {
  let proveedor;
  try { proveedor = crearProvider({ cwd }); } catch { return; /* ya lo juzgó exigirProveedor */ }
  if (proveedor.nombre === 'stub') return;
  const falta = await codigoSiFaltaElClienteDelProveedor(proveedor);
  if (falta === null) return;
  parar(POR_SALIDA[falta.codigo], falta.mensaje, falta.codigo);
}

/** Los modos de riesgo se comprueban antes de nada. @param {string} cwd */
const exigirModoDelProyecto = (cwd) => exigirModo(cwd, (salida, mensaje) => parar(POR_SALIDA[salida], mensaje, salida));

function buildDeps(cwd) {
  const forgeRoot = path.resolve(__dirname, '..');
  const sddDir    = path.join(cwd, '.sdd');
  const store     = createStateStore(cwd);
  const log       = new EventLog(sddDir);
  const registry  = createAgentRegistry(forgeRoot);
  const fsm       = new PipelineStateMachine(store, log);
  const stack     = detectStack(codigoOProyecto(cwd));
  return { store, log, registry, fsm, stack, sddDir };
}

/**
 * Puerta de aprobación (spec aprobacion-verificable-en-todos-los-caminos, HU-002): en `plan` o más allá, ni `run` ni `resume`
 * arrancan sin el registro firmado y vigente de la spec; `pipeline_step` y `spec_aprobado`
 * de estado.json no bastan. Va antes de Docker, de cualquier modelo y de cambiar nada. `--force` conserva su efecto, pero lo dice
 * y deja un evento firmado.
 */
function exigirAprobacionDeSpec(cwd, flags, deps) {
  const etapa = deps.fsm.currentStep();
  const motivo = motivoSinAprobacionParaEjecutar(cwd, deps.store.read(), etapa);
  if (motivo === null) return;
  if (flags['force'] !== 'true') {
    err(`${motivo} (etapa: "${etapa}"; --force lo omite, y queda registrado)`, 'sin_firma');
  }
  warn(`aprobación de spec no verificada, forzado (--force): ${motivo}`);
  registrarEjecucionForzada(cwd, deps, etapa, `sin comprobar la aprobación registrada de la spec (--force): ${motivo}`);
}

/**
 * E3-03: antes de arrancar, y sin llamar a ningún modelo, cada criterio tiene tarea y lo que se consume se provee antes.
 * @param {string} cwd @param {Record<string, any>} flags @param {any} deps @param {any[]} extra  las tareas de --tasks
 */
function exigirCobertura(cwd, flags, deps, extra) {
  const cobertura = coberturaDelProyecto(cwd, deps.store.read(), extra);
  if (cobertura === null) return;
  for (const aviso of cobertura.avisos) warn(aviso);
  if (cobertura.problemas.length === 0) return;
  // Un criterio con otra forma no se puede forzar: cada tarea se detendría igual al armar su contexto
  const formato = cobertura.problemas.some((p) => p.codigo === 'COBERTURA-CA-FORMATO');
  if (claro && !formato && flags['force'] !== 'true') err(faltaEnClaro(fs.readFileSync(path.join(cwd, '.sdd', 'especificaciones', cobertura.spec, 'spec.md'), 'utf8'), cobertura.problemas), cobertura.problemas[0].codigo);
  if (formato || flags['force'] !== 'true') err(`${textoCobertura(cobertura)}${formato ? '' : '\n--force lo omite, y queda registrado.'}`, formato ? 'COBERTURA-CA-FORMATO' : cobertura.problemas[0].codigo);
  warn(`${textoCobertura(cobertura)}
Forzado (--force): se sigue igualmente.`);
  registrarEjecucionForzada(cwd, deps, deps.fsm.currentStep(), `sin superar la comprobación de cobertura (--force): ${cobertura.problemas.map((p) => p.texto).join(' ')}`);
}

/**
 * Los criterios de la especificación activa se leen con la forma CA-001-01, haya o no lista de tareas propia; también al
 * retomar. @param {string} cwd @param {any} deps
 */
function exigirCriteriosReconocibles(cwd, deps) {
  const estado = deps.store.read();
  const spec = estado?.spec_activa ?? estado?.especificacion_activa ?? null;
  if (typeof spec !== 'string' || spec === '' || /[\\/\0]|^\.\.?$/.test(spec)) return;
  let md;
  try { md = fs.readFileSync(path.join(cwd, '.sdd', 'especificaciones', spec, 'spec.md'), 'utf8'); } catch { return; }
  const malos = criteriosMalFormados(md);
  if (malos.length > 0) err(`La especificación ${spec} tiene ${textoCriteriosMalFormados(malos)} No se llamó a ningún modelo.`, 'COBERTURA-CA-FORMATO');
}

/**
 * E4-04 (ADR-98): con la tecnología decidida y la carpeta sin manifiesto, se crea el mínimo y se vuelve a detectar la
 * pila. Sin modelo. Una decisión ilegible no se juzga aquí: la detienen el arranque y la firma.
 * @param {string} cwd @param {any} deps
 */
function prepararManifiesto(cwd, deps) {
  let decision = null;
  try { decision = leerDecision(cwd); } catch { /* ilegible */ }
  const codigo = raizDeCodigo(cwd);
  const creados = prepararProyecto(codigo, decision);
  if (creados.length === 0) return;
  info(`Preparado, sin dependencias: ${creados.join(', ')} (${decision?.lenguaje})`);
  deps.stack = detectStack(codigo);
}

/**
 * Deja el evento firmado de una ejecución forzada: mismo evento y misma forma que `fragua step --force` (pipeline_step_forzado),
 * con from = step = la etapa en la que se ejecuta.
 * @param {string} cwd @param {any} deps @param {string} etapa @param {string} motivo
 */
function registrarEjecucionForzada(cwd, deps, etapa, motivo) {
  let quien = null;
  try { quien = identidadDelAprobador(cwd); } catch { /* sin identidad: queda null */ }
  const datos = { step: etapa, from: etapa, motivo: motivo.slice(0, 500), quien, cuando: new Date().toISOString() };
  let firma = null;
  try { firma = firmarEvento(cwd, datos); } catch { /* sin clave local: el evento queda sin firma */ }
  deps.log.append('pipeline_step_forzado', { ...datos, firma }, { pipelineStep: etapa });
}

/**
 * Prepara el ciclo verificado. Pedir el motor clásico o la ejecución en paralelo es un error (E2-12).
 * @param {boolean} nueva       true en `fragua run` (sesión y presupuesto nuevos); false en `fragua resume`
 * @param {any[]} [tareas]      las que se van a lanzar: en `resume`, las que tengan puntos de guardado del ciclo se
 *                              reanudan con el ciclo aunque no se pida; en el equipo, solo corren las aprobadas
 * @param {{ cli?: DockerCli, observar?: (llamada: object) => void, deSesion?: { tareas: any[], origen: 'lista'|'tasks' } }} [opciones]  ver `main`; `observar`, ver la telemetría
 */
async function prepararCiclo(cwd, flags, deps, apiKey, nueva, tareas = [], opciones = {}) {
  const previa = sesionVigente(cwd, deps.store.read());
  const conPuntos = !nueva && previa?.modo === 'ciclo' && tareas.some((t) => tienePuntosDeGuardado(cwd, previa.runId, t.id));

  const modo   = flags['motor'] ?? (conPuntos ? 'ciclo' : undefined);
  const config = leerConfigCiclo(cwd, { motor: modo });
  const exigido = proyectoExigeAislamiento(cwd);
  // E2-12: el motor clásico y el paralelo se retiraron; se dice antes de gastar o de cambiar nada. --force no lo cambia
  const retirado = config.motor.modo !== 'ciclo' ? MOTOR_CLASICO_RETIRADO : flags['parallel-threshold'] !== undefined ? PARALELO_RETIRADO : null;
  if (retirado) parar('modo_configuracion', retirado, SALIDA.MODO_CONFIGURACION);

  // Todo lo que puede fallar antes de gastar o de cambiar nada, primero
  const etapa = deps.fsm.currentStep();
  // La etapa es de otra especificación: lo que se ejecutaría no cuenta para la activa, ni en su plan ni en su evidencia
  const ajeno = deps.fsm.cicloAjeno();
  if (ajeno && flags['force'] !== 'true') parar('otra_especificacion', `${ajeno.motivo} (--force lo omite, y queda registrado)`, 1, await pasoQueToca(cwd));
  const avanza = etapa === 'tasks' && deps.fsm.availableTransitions().includes('code');
  if (etapa !== 'code' && !avanza && flags['force'] !== 'true') {
    parar('otra_etapa', `El ciclo verificado solo se ejecuta en la etapa "code" (etapa actual: "${etapa}"). Avanza con "fragua step code" o añade --force.`, 1, await pasoQueToca(cwd));
  }
  // Forzado fuera de su etapa: desde una etapa anterior a `plan` la puerta de la spec no aplica, así que sin esto `--force` ejecutaba
  // el ciclo sin dejar nada escrito (hallazgo de la revisión de documentación, 2026-12-04)
  if ((etapa !== 'code' && !avanza) || ajeno) {
    warn(`ciclo verificado fuera de la etapa "code", forzado (--force): la etapa actual es "${etapa}"${ajeno ? ` y es de la especificación «${ajeno.delCiclo}», no de la activa «${ajeno.activa}»` : ''}. Queda registrado.`);
    registrarEjecucionForzada(cwd, deps, etapa, `ciclo verificado ejecutado fuera de la etapa "code" (--force); etapa actual: "${etapa}"${ajeno ? `, de la especificación ${ajeno.delCiclo} con ${ajeno.activa} activa` : ''}`);
  }

  // Dónde corren las pruebas lo eligió la persona en su spec aprobada (ADR-65); sin elección, aisladas
  /** @type {{ nivel: 'aislado'|'local', aviso?: string }} */
  let nivel = { nivel: 'aislado' };
  try { nivel = nivelDePruebas(cwd, deps.store.read(), process.env, { tareas }); } catch (e) {
    // «Lo firmado cambió» tiene código propio; cualquier otro fallo sale con 1
    if (e instanceof ErrorFirma) parar('firma_cambiada', e.message, e.salida);
    err(e instanceof Error ? e.message : String(e), 'no_se_puede_empezar');
  }
  const enEquipo = nivel.nivel === 'local';
  if (nivel.aviso) warn(nivel.aviso);
  if (enEquipo && !lenguajeCubierto(deps.stack.lenguaje)) err(`El ciclo no cubre todavía proyectos en "${deps.stack.lenguaje}".`, 'no_se_puede_empezar');

  const codigo = raizDeCodigo(cwd);
  // Los programas se buscan fuera del proyecto de la persona, también cuando el código está en la copia
  const deLaCopia = codigo === cwd ? undefined : new DockerCli({ proyecto: cwd });
  const entorno = enEquipo
    ? /** @type {const} */ ({ ok: true, cli: undefined, version: '' })
    : await comprobarEntorno({ cwd: codigo, lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, runtime: config.sandbox.runtime, cli: opciones.cli ?? deLaCopia });
  if (entorno.ok === false) {
    if (entorno.causa === 'proyecto') err(entorno.error, 'no_se_puede_empezar');
    if (claro) parar(entorno.causa !== 'docker' ? 'aislamiento_no_disponible' : exigido ? 'sin_aislamiento_exigido' : 'sin_aislamiento', entorno.error, SALIDA.SIN_AISLAMIENTO);
    console.error(`${c.rojo('✗')} ${entorno.error}`);
    if (exigido) console.error('  El proyecto exige aislamiento (sandbox.requerido: true): sin él no se ejecuta nada.');
    if (entorno.causa === 'docker') {
      console.error('  El ciclo verificado no ejecuta código generado fuera del entorno aislado.');
      console.error('  Arranca Docker y vuelve a intentarlo.');
      if (!exigido) console.error('  O elige probar en tu equipo, sin aislamiento: pon «pruebas_en: equipo» en la cabecera de la especificación y apruébala (fragua aprobar spec).');
    } else if (entorno.causa === 'aislamiento_so_no_disponible') {
      // El mensaje ya dice qué falta y que no se ejecutó nada (core/sandbox/aislamiento-so.js)
      console.error('  El ciclo verificado no empieza con un aislamiento distinto del que pediste.');
    } else if (entorno.causa !== 'runtime_no_permitido') {
      // Un mecanismo de aislamiento pedido que Docker no tiene: mismo desenlace que «sin aislamiento»
      console.error('  El ciclo verificado no empieza con un aislamiento distinto del que pediste.');
      console.error('  Instala ese mecanismo en Docker, o quita sandbox.runtime de .sdd/sdd.config.yaml para usar el de Docker por defecto.');
    }
    process.exit(SALIDA.SIN_AISLAMIENTO);
  }
  // AY-08: avisa sin bloquear
  if ('aviso' in entorno && entorno.aviso) warn(claro && 'sinBloqueo' in entorno && entorno.sinBloqueo ? lineasClaras('otras_versiones', { mensaje: entorno.aviso }).join('\n') : entorno.aviso);
  const { cli, version } = entorno;

  // Un solo ciclo por proyecto: dos a la vez compartirían la copia, el gasto y el barrido de contenedores
  process.on('exit', tomarProyecto(cwd));

  // Una carpeta que Docker no puede leer se dice aquí, no tras gastar en las primeras llamadas (spec 2026-12-29-abrir-y-avisar-antes)
  if (cli) {
    const lee = await comprobarLecturaDeDocker({ cwd, lenguaje: deps.stack.lenguaje, cli, runtime: config.sandbox.runtime, descargar: true });
    if (lee.ok === false) parar('docker_no_lee_la_carpeta', `${lee.texto}\n  No se llamó a ningún modelo.`, SALIDA.SIN_AISLAMIENTO);
    if (lee.ok === null) warn(`No se pudo comprobar que Docker lee la carpeta del proyecto: ${lee.texto}.`);
  }

  // De "tareas generadas" a "construcción" se avanza solo, ya sin riesgo de salir con error: la prueba en rojo que exige
  // `fragua step code` la impone el propio ciclo antes de escribir la implementación (ADR-20)
  if (avanza && deps.fsm.advance('code', false, { verificarEvidencia: () => null }).ok) info('Etapa del proyecto: tasks → code');

  // Una sesión que trabajó en otro sitio no se reutiliza: sus respaldos son de aquella carpeta
  const sesion   = nueva || !previa || !mismoSitio(cwd, previa.runId) ? nuevaSesion(cwd, (dir) => guardarTareasDeSesion(dir, opciones.deSesion?.tareas ?? tareas, opciones.deSesion?.origen ?? 'tasks', tareasCerradas(cwd, deps.store.read()), copiaActiva(cwd)?.ficha.id)) : previa;
  copiaSinUsar = null;
  const dirMotor = path.join(dirMotorBase(cwd), sesion.runId);
  const sandbox  = enEquipo
    ? new RunnerLocal({ runId: sesion.runId, dirMotor, lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, timeoutMs: config.sandbox.timeout_s * 1000, salidaMaxBytes: config.sandbox.salida_max_bytes, vigilar: vigilanteDeEjecucion(cwd, deps.store.read()) })
    : construirSandbox({ cwd: codigo, runId: sesion.runId, dirMotor, cli: /** @type {any} */ (cli), lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, sandbox: config.sandbox });
  const barridos = await sandbox.barrerHuerfanos();
  if (barridos > 0) warn(`Se eliminaron ${barridos} contenedor(es) de una ejecución anterior.`);
  // También las de sesiones anteriores: un `fragua run` tras un corte abre otra sesión, y la copia del
  // proyecto que dejó la cortada no la barría nadie. Con el candado tomado, ninguna está en uso.
  const copiasSinBorrar = [...new Set([...sandbox.barrerCopias(), ...barrerCopiasDeSesiones(cwd)])];
  // Y la copia de una medición por mutación cuyo proceso murió (si no, quedaba hasta seis horas en la carpeta temporal)
  barrerMutacionesDeProcesosMuertos();
  if (copiasSinBorrar.length > 0) warn(`No se pudieron borrar ${copiasSinBorrar.length} copia(s) de trabajo de ejecuciones anteriores; bórralas a mano: ${copiasSinBorrar.join(', ')}`);

  const spec  = specActiva(deps.store.read());
  const ciclo = new CicloVerificado({
    cwd, runId: sesion.runId, config, log: deps.log,
    ...crearLlamador(deps.registry, apiKey, cwd),
    runner: sandbox, testCmd: deps.stack.test_cmd,
    vetadas: leerRutasProtegidas(cwd),
    specPath: spec ? path.join(cwd, '.sdd', 'especificaciones', String(spec), 'spec.md') : undefined,
    observar: opciones.observar,
    // Memoria del ciclo al cerrar con éxito (CA-005, ADR-77): una entrada determinista por archivo tocado, sin llamar a un modelo ni gastar; `motor.memoria_en_prompt: no` la apaga
    memoriaDeCiclo: true,
  });
  const tope = `tope $${(ciclo.libro.tope() ?? config.presupuesto.tope_usd).toFixed(2)}`;
  if (enEquipo) {
    deps.log.append('custom', { message: 'Pruebas en el equipo, sin aislamiento', aviso: 'aislamiento_local', nivel: 'local', spec: spec ? String(spec) : null }, {});
    info(`Motor: ciclo en tu equipo, sin aislamiento · sesión ${sesion.runId} · ${tope}`);
  } else {
    info(`Motor: ciclo verificado · sesión ${sesion.runId} · ${tope} · ${'mecanismoSo' in entorno ? `aislado-so con ${version} (sin contenedor, sin límites de recursos)` : `Docker ${version} · aislamiento: ${config.sandbox.runtime || 'el de Docker por defecto'}`}`);
  }
  return { ciclo, config, dirMotor };
}

/**
 * El ciclo de una sesión sin ejecutor ni modelo: solo sirve para aplicar «abortar», que restaura el respaldo y lo anota.
 * @param {string} cwd @param {any} deps @param {string} runId
 */
function cicloParaAbortar(cwd, deps, runId) {
  const config = leerConfigCiclo(cwd, { motor: 'ciclo' });
  const dirMotor = path.join(dirMotorBase(cwd), runId);
  process.on('exit', tomarProyecto(cwd));
  const sinModelo = () => { throw new Error('Abortar no llama a ningún modelo.'); };
  const ciclo = new CicloVerificado({ cwd, runId, config, log: deps.log, llamar: sinModelo, aliasDe: sinModelo, runner: { test: async () => sinModelo() }, testCmd: deps.stack.test_cmd });
  return { ciclo, config, dirMotor };
}

/** Deja en la sesión sus tareas (`fragua resume` las necesita aunque vinieran de --tasks) y de dónde salieron: de la lista del proyecto (que manda al retomar) o de `--tasks`. */
function guardarTareasDeSesion(/** @type {string} */ dirMotor, /** @type {any[]} */ tareas, /** @type {'lista'|'tasks'} */ origen, /** @type {string[]} */ cerradas = [], /** @type {string|undefined} */ copia = undefined) {
  fs.mkdirSync(dirMotor, { recursive: true });
  if (copia) fs.writeFileSync(path.join(dirMotor, ARCHIVO_DE_SITIO), copia, 'utf8');
  fs.writeFileSync(path.join(dirMotor, 'tareas.json'), JSON.stringify(tareas, null, 2), 'utf8');
  fs.writeFileSync(path.join(dirMotor, 'tareas-origen.json'), JSON.stringify({ origen, cerradas }), 'utf8');
}


/** Lo que la revisión automática dijo de las tareas que acaban de correr. @param {any} result */
function informarRevisionAutomatica(result) {
  for (const t of [...(result.completedTasks ?? []), ...(result.pausedTasks ?? [])]) {
    const [titulo, ...resto] = lineasDeRevision(t.taskId, t.ciclo?.revisionAutomatica);
    if (titulo === undefined) continue;
    info(titulo);
    for (const l of resto) console.log(l);
  }
}

/**
 * Envía la traza de la orden, si la persona activó la telemetría (ADR-76). No cambia el resultado ni el código de salida.
 * @param {ReturnType<typeof crearTelemetria>} telemetria @param {any} result  null si la orden terminó en error
 * @param {{ ciclo: CicloVerificado } | null} motor
 */
async function exportarTrazas(telemetria, result, motor) {
  if (!telemetria) return;
  const resultado = !result ? 'error' : result.pausedTasks?.length > 0 ? 'revision' : result.ok ? 'ok' : 'fallo';
  const r = await telemetria.cerrar({ resultado, sesion: motor?.ciclo.o.runId });
  if (r.aviso) warn(r.texto);
  else info(r.texto);
}

/** El gasto de la sesión en curso, en texto (E2-15). Sin sesión no hay nada que enseñar. @param {string} cwd */
function gastoDeSesion(cwd) {
  const sesion = sesionActual(cwd);
  if (!sesion) return null;
  try {
    return lectorDeGasto(cwd, path.join(dirMotorBase(cwd), sesion.runId), leerConfigCiclo(cwd).presupuesto.tope_usd);
  } catch { return null; }   // una configuración que no se lee ya se dice en su sitio
}

/** J-05: una línea por tarea terminada, y lo que sus pruebas no notaron. @param {string} cwd @param {any[]} [tareas] @param {Record<string, any>} [flags] */
const informarTarea = (cwd, tareas = [], flags = {}) => {
  const titulos = new Map(tareas.map((t) => [t.id, t.titulo ?? t.descripcion ?? t.prompt]));
  const gasto = gastoDeSesion(cwd);
  return (/** @type {any} */ r, /** @type {number} */ n, /** @type {number} */ total) => {
    console.log(lineaDeTarea(r, n, total, gasto?.() ?? 'sin dato'));
    if (r.status !== 'abortada') for (const l of lineasDeNoNotados(medicionDe(r.ciclo?.mutacion), { max: 5, detalle: flags['detalle'] !== undefined, verTodos: 'fragua status --detalle los enseña todos' })) console.log(`  ${l}`);
    if (r.status !== 'completada') return;
    const titulo = `Tarea ${r.taskId} terminada${titulos.get(r.taskId) ? `: ${titulos.get(r.taskId)}` : ''}`;
    puntoDeVuelta(cwd, titulo);
    const aviso = guardarResultado(cwd, titulo);
    if (aviso) warn(aviso);
  };
};

/** Un punto al que volver (`fragua volver`). No poder guardarlo se dice, pero no para la construcción. */
function puntoDeVuelta(/** @type {string} */ cwd, /** @type {string} */ descripcion) {
  try { guardarVersion(raizDeCodigo(cwd), { tipo: 'automatica', descripcion }); } catch (e) { warn(`No se guardó una versión a la que volver: ${e instanceof Error ? e.message : e}`); }
}

/** Toma el candado del proyecto, o termina diciendo qué proceso lo tiene. @param {string} cwd @returns {() => void} */
function tomarProyecto(cwd) {
  try {
    return adquirir(path.join(dirMotorBase(cwd), 'proyecto.lock'), 'El ciclo verificado de este proyecto');
  } catch (e) {
    if (e instanceof ErrorBloqueado) err(`${e.message} No se ha cambiado nada; espera a que termine.`, 'ya_en_marcha');
    throw e;
  }
}

/** Otra sesión en marcha: se dice antes de mirar nada más. @param {import('./ciclo/interrumpida.js').Situacion} s */
function exigirQueNadieTrabaje(s) {
  if (s.viva) err(`El ciclo verificado de este proyecto ya está en curso en otro proceso (pid ${s.viva.pid}). No se ha cambiado nada; espera a que termine.`, 'ya_en_marcha');
}

/**
 * Lo que quedó a medias no se tapa con una sesión nueva: volver a construir encima hace pasar pruebas recién escritas y la tarea se
 * pausa con un motivo falso (spec 2026-12-29-retomar-y-aportar-datos). La persona elige entre retomar y descartar.
 * @param {string} cwd
 */
function exigirNadaAMedias(cwd) {
  const s = situacionDeLaConstruccion(cwd);
  exigirQueNadieTrabaje(s);
  if (s.cortadas.length === 0 && s.restos.length === 0) return;
  if (claro) {
    if (s.cortadas.length === 0) parar('restos_de_un_corte', `Son de ${s.restos.join(', ')}.`, SALIDA.REVISION);
    parar('tarea_cortada', `${s.cortadas.join(', ')} se ${s.cortadas.length > 1 ? 'cortaron' : 'cortó'} a medias.`, SALIDA.REVISION);
  }
  warn(s.cortadas.length > 0 ? textoDeCorte(s) : `${s.restos.join(', ')} se abortó, pero quedan en el proyecto restos de un intento que se cortó antes.`);
  console.log('\n  No se ha empezado otra construcción ni se ha llamado a ningún modelo. Elige:');
  if (s.cortadas.length > 0) console.log('    fragua resume                        (seguir donde estaba)');
  console.log('    fragua resume --decision abortar     (devolver los archivos a como estaban; después, fragua run)');
  process.exit(SALIDA.REVISION);
}

/** Explica por qué se pausó cada tarea y qué puede decidir la persona. No gasta nada. */
function informarRevision(cwd, pausadas, gasto) {
  console.log('');
  warn(`${pausadas.length} tarea(s) esperan tu decisión:`);
  // Con el código de un intento cortado en el proyecto, «las pruebas ya pasan» tiene otra causa que la que cree el motor
  const deUnCorte = (/** @type {any} */ t) => t.motivo === 'pruebas_no_fallan' && intentoAnteriorCortado(cwd, createStateStore(cwd).read(), t.taskId) !== null;
  const conCausa = pausadas.map((/** @type {any} */ t) => (deUnCorte(t) ? { ...t, motivo: 'intento_anterior', detalle: undefined } : t));
  for (const l of lineasDeRevisionPendiente(conCausa, gasto, { claro, marca: c.amarillo('⏸'), gris: c.gris })) console.log(l);
}

// ── Comandos ──────────────────────────────────────────────────────────────────

async function cmdStatus(cwd) {
  const { store, log, fsm, stack } = buildDeps(cwd);
  const estado     = store.read();
  const step       = fsm.currentStep();
  const taskStates = log.replayTaskStates(eventosDelCiclo(log.readAll(), estado));
  const completed  = [...taskStates.values()].filter(v => v.estado === 'completada').length;
  const total      = taskStates.size;

  info(`Proyecto: ${cwd}`);
  console.log(`  Pipeline:   ${c.azul(step)}`);
  console.log(`  Stack:      ${stack.lenguaje} / ${stack.runtime}${stack.framework ? ` (${stack.framework})` : ''}`);
  console.log(`  Tareas:     ${completed}/${total} completadas`);
  const spec = specActiva(estado);
  if (spec) console.log(`  Spec:       ${spec}`);
  if (estado.ultima_actualizacion) dim(`  Actualizado: ${estado.ultima_actualizacion}`);

  const avail = fsm.availableTransitions();
  if (avail.length > 0) dim(`  Próximo paso posible: ${avail.join(', ')}`);

  console.log(`\n💰 Presupuesto sesión: ${sessionBudget.resumen()}`);
  console.log(`   ${lineaRevision()}`);
  console.log(`🔒 Circuit breaker:   ${circuitBreaker.nivel}`);
  console.log(`📦 ${lineaAislamiento(cwd)}`);

  const lineas = lineasEstadoCiclo(cwd);
  if (lineas.length > 0) console.log('\n' + lineas.join('\n'));
  const noNotados = lineasDeLoNoNotado(cwd);
  if (noNotados.length > 0) console.log('\n' + noNotados.join('\n'));
}

function informarFallidas(/** @type {any} */ result) {
  for (const t of result.failedTasks) for (const l of lineasDeFallida(t, { claro, marca: c.rojo('✗') })) console.log(l);
}

function informarAbortadas(/** @type {any} */ result) {
  for (const t of result.abortedTasks ?? []) console.log(`  ${c.amarillo('⏹')} ${t.taskId}: ${t.error}`);
  informarSinIniciar(result);
}

function informarSinIniciar(/** @type {any} */ result) {
  if (result.sinIniciar?.length > 0) dim(`  No llegaron a empezar (retómalas con fragua resume): ${result.sinIniciar.join(', ')}`);
}

/** Por qué no se aplica una decisión, y qué hacer en su lugar. En la ruta guiada, de la tabla de lenguaje claro. */
const avisarRechazo = (/** @type {{ id: string, porque: string }} */ r, /** @type {string} */ decision) => {
  const mensaje = TEXTO_DE_RECHAZO[r.porque](r.id, decision);
  warn(claro ? [`${r.id}: ${lineasClaras(r.porque)[0]}`, ...lineasClaras(r.porque).slice(1)].join('\n').replaceAll('<tarea>', r.id) : mensaje);
};
const TEXTO_DE_RECHAZO = {
  otra_sesion: (/** @type {string} */ id, /** @type {string} */ d) => `${id} quedó en revisión en una sesión anterior y la actual es otra: «${d}» no se aplica y no se ha cambiado nada. Para rehacerla, fragua run --tasks <json con esa tarea>; para descartarla, fragua resume --decision abortar --tarea ${id}.`,
  no_escribe_codigo: (/** @type {string} */ id, /** @type {string} */ d) => `${id} está asignada a un agente que no escribe código: «${d}» no se aplica. Reasígnala en la lista de tareas y repite con «continuar»; si la hiciste tú, márcala como completada en la lista; para descartarla, fragua resume --decision abortar --tarea ${id}.`,
  nada_construido: (/** @type {string} */ id, /** @type {string} */ d) => `${id} no tiene nada construido que dar por bueno: «${d}» no se aplica. Usa «continuar» o «abortar»; si la hiciste tú, márcala como completada en la lista de tareas.`,
};

/** Lo construido se puede ver: se dice con qué orden, y solo si este proyecto tiene algo que abrir. @param {string} cwd */
function decirComoVerlo(cwd) {
  if (comoAbrir(raizDeCodigo(cwd)).tipo !== 'no_se') info(`Para ver lo que has construido: fragua abrir${path.resolve(cwd) === process.cwd() ? '' : ` --cwd "${cwd}"`}`);
  if (copiaActiva(cwd) !== null) info('Está en la copia de trabajo; tu carpeta sigue igual. Mira qué cambió con fragua copia y tráelo con fragua copia traer.');
}

/** Lo que pediste y lo que se comprobó (N5). Informa: no cambia el código de salida. @param {string} cwd */
async function decirLoPedido(cwd) {
  try {
    const { listaDelPedido, textoDeLista } = await import('./pedido/lista.js');
    const l = listaDelPedido(cwd);
    if (l.ok) console.log(`\n${textoDeLista(l, { breve: true })}\n\n  Otra vez: fragua pedido`);
  } catch { /* la construcción ya terminó: la lista se puede pedir aparte */ }
}

function informarNoIniciadas(/** @type {any} */ result) {
  for (const t of result.skippedTasks ?? []) console.log(`  ${c.amarillo('○')} ${t.taskId}: ${t.error}`);
}

/** @param {string} cwd @param {Record<string, any>} [flags] @param {Record<string, any>} [opciones] */
async function cmdResume(cwd, flags = {}, opciones = {}) {
  /** @type {string|undefined} */ let nota;
  if (flags['nota'] !== undefined) {
    if (flags['decision'] && flags['decision'] !== 'continuar') err('--nota da un dato y continúa: no se combina con «aceptar» ni con «abortar». No se ha cambiado nada.', 'uso_invalido');
    negarSiNoEsPersona({ clave: 'nota_exige_persona', que: 'Una nota', salida: SALIDA_DE_NOTA }, opciones.persona);
    const v = validarNota(flags['nota'] === 'true' ? '' : flags['nota']);
    if (v.ok === false) err(`${v.motivo} No se ha cambiado nada.`, 'nota_no_valida');
    else nota = v.texto;
    flags = { ...flags, decision: 'continuar' };
  }
  // Abortar restaura archivos y no llama a ningún modelo: no pide proveedor, modo, firma ni entorno (CA-001-04, tanda 2)
  const abortando = flags['decision'] === 'abortar';
  // Sin decisión solo se mira: si hay algo en pausa se enseña aunque no se pueda llamar al modelo; si no lo hay, se exige como siempre
  const falta = abortando || flags['decision'] ? null : await faltaParaElModelo(cwd, flags);
  const exigirModelo = async () => { exigirProveedor(cwd, flags); await exigirClienteDelProveedor(cwd); };
  if (!abortando) {
    if (falta === null) await exigirModelo();
    exigirModoDelProyecto(cwd);
  }
  const deps = buildDeps(cwd);
  if (!abortando) {
    exigirAprobacionDeSpec(cwd, flags, deps);
    exigirCriteriosReconocibles(cwd, deps);
  }
  const { log, fsm, store, registry } = deps;
  const { apiKey } = resolverClave(cwd);

  if (!log.exists()) {
    if (falta !== null) await exigirModelo();
    warn(claro ? 'Aquí no se ha empezado a construir nada: no hay nada que retomar. Para empezar: fragua run' : 'No hay event log — nada que retomar. Usa "fragua run" para iniciar.');
    if (flags['decision']) err(SIN_NADA_QUE_DECIDIR, 'nada_que_decidir');
    return;
  }

  // Lo registrado es del ciclo de otra especificación: no se retoma con la activa
  const ajeno = fsm.cicloAjeno();
  if (ajeno) parar('otra_especificacion', ajeno.motivo, 1, await pasoQueToca(cwd));
  if (flags['decision'] && flags['tarea'] === 'true') err('--tarea necesita el identificador de la tarea (por ejemplo --tarea T1).', 'uso_invalido');

  // Las fuentes se leen aquí; qué hacer con cada tarea lo decide planDeReanudacion, en un solo sitio
  const estado = store.read();
  const situacion = situacionDeLaConstruccion(cwd, estado);
  exigirQueNadieTrabaje(situacion);
  const { sesion, lista, deSesion, origen, cerradas } = datosDeLaSesion(cwd, estado);
  const taskStates = log.replayTaskStates(eventosDelCiclo(log.readAll(), estado));
  /** @returns {import('./plan-de-reanudacion.js').Punto} */
  const punto = (/** @type {string} */ id) => (sesion && puntoDeTarea(cwd, sesion.runId, id)) || (taskStates.get(id)?.motivo !== 'presupuesto' && otraSesionConPuntos(cwd, sesion?.runId, id) ? 'otra_sesion' : null);
  const plan = planDeReanudacion({
    decision: flags['decision'], tarea: flags['decision'] ? flags['tarea'] : undefined, sucesos: taskStates, lista, cerradas,
    sesion: sesion ? { origen, tareas: deSesion } : null, anteriores: tareasDeOtrasSesiones(cwd, sesion?.runId, estado.ciclo_desde), restos: situacion.restos,
    punto, escribeCodigo: (/** @type {any} */ t) => { const def = registry.get(t.agente); return !def || escribeCodigo(t, def); },
  });
  if (falta !== null && plan.enRevision.length === 0) await exigirModelo();
  const step = log.lastPipelineStep() ?? fsm.currentStep();

  info(claro ? 'Retomando el trabajo donde quedó' : `Retomando desde pipeline step: ${c.azul(step)}`);
  console.log(`  Tareas pendientes${claro ? '' : ' registradas'}: ${plan.pendientes.length}`);
  for (const t of plan.pendientes) {
    const icon = t.estado === 'fallida' ? c.rojo('✗') : c.amarillo('○');
    console.log(`  ${icon} ${t.id} — ${situacionDeTarea(t, claro)}`);
  }
  for (const id of plan.sinEmpezar) console.log(`  ${c.amarillo('○')} ${id} — sin empezar`);
  const nombrar = (/** @type {string} */ texto, /** @type {string[]} */ ids) => { if (ids.length > 0) dim(`  ${texto}: ${ids.join(', ')}`); };
  nombrar('Cerradas a mano en la lista de tareas; no se retoman', plan.cerradasAMano);
  nombrar('Ya no están en la lista de tareas y no se retoman', plan.retiradas);
  nombrar('Sin empezar y fuera de la última ejecución (inícialas con fragua run)', plan.fuera);
  nombrar('Pedidas en una ejecución anterior y sin empezar (si aún las quieres, fragua run --tasks <json>)', plan.olvidadas);

  if (plan.rechazo === 'tarea_desconocida') err(`No hay ninguna tarea en revisión llamada: ${flags['tarea']}`, 'uso_invalido');
  if (plan.rechazo === 'cortada') {
    const espera = `${situacion.cortadas.join(', ') || flags['tarea']} no espera una decisión: se cortó a medias.`;
    err(claro ? espera : `${espera} Para seguir donde estaba: fragua resume. Para devolver los archivos a como estaban: fragua resume --decision abortar`, 'tarea_cortada');
  }
  const abiertas = plan.pendientes.filter((t) => t.estado !== 'omitida' && !plan.retiradas.includes(t.id));
  if (abiertas.length === 0 && plan.sinEmpezar.length === 0 && plan.omitir.length === 0) {
    const omitidas = plan.pendientes.filter((t) => t.estado === 'omitida').map((t) => t.id);
    if (omitidas.length > 0) dim(`  No queda nada que retomar. Abortadas: ${omitidas.join(', ')} (para rehacerlas, fragua run).`);
    else ok(plan.fuera.length + plan.retiradas.length + plan.olvidadas.length > 0 ? 'Las tareas de la última ejecución están completadas.' : 'Todas las tareas registradas están completadas.');
    if (flags['decision']) err(SIN_NADA_QUE_DECIDIR, 'nada_que_decidir');
    return;
  }
  if (plan.rechazo) err(SIN_NADA_QUE_DECIDIR, 'nada_que_decidir');
  if (flags['decision'] && !DECISIONES.includes(flags['decision'])) err(`Decisión no válida: "${flags['decision']}". Opciones: ${DECISIONES.join(', ')}`, 'uso_invalido');

  // Lo que haya ahora se guarda antes de devolver los archivos: puede llevar cambios de la persona
  if (abortando && plan.omitir.length + plan.aplicar.length > 0) puntoDeVuelta(cwd, `Antes de abortar ${[...plan.omitir, ...plan.aplicar].join(', ')}`);
  // Abortar lo que no llegó a pedir la decisión desde el ciclo: no hace falta entorno ni modelo
  const soltar = plan.omitir.length > 0 ? tomarProyecto(cwd) : () => {};
  for (const id of plan.omitir) {
    const donde = punto(id);
    const cortada = taskStates.get(id)?.estado === 'en_progreso' || situacion.restos.includes(id);
    const restaurado = cortada ? restaurarIntentos(cwd, estado, id) : donde === 'a_medias' && sesion ? restaurarIntentos(cwd, estado, id, sesion.runId) : null;
    const otra = donde === 'otra_sesion' ? otraSesionConPuntos(cwd, sesion?.runId, id) : null;
    log.append('ciclo:revision_decidida', { decision: 'abortar', motivo: taskStates.get(id)?.motivo ?? (cortada ? 'interrumpida' : undefined), ...(restaurado ? { restaurado } : {}), terminal: hayTerminal() }, { taskId: id, quien: actorActual() });
    log.append('task_skipped', { taskId: id, motivo: 'abortada', error: `Abortada por decisión de ${deQuien(actorActual())}` }, { taskId: id });
    console.log(`  ${c.amarillo('⏹')} ${id}: abortada${restaurado ? `; ${textoDeRestauracion(restaurado)}` : otra ? `. Quedó a medias en una sesión anterior y sus archivos NO se han restaurado: el respaldo está en .sdd/motor/${otra}/respaldo` : '; no había empezado'}`);
  }
  soltar();
  for (const r of plan.rechazadas) avisarRechazo(r, flags['decision']);
  if (plan.sinDefinicion.length > 0) warn(`No se encontró la definición de: ${plan.sinDefinicion.join(', ')}. Siguen pendientes: ejecútalas con fragua run --tasks <json> o, si ya no las quieres, añádelas como omitidas a la lista de tareas.`);
  nombrar(flags['decision'] === 'abortar' ? 'Con «abortar» no se inicia nada más; siguen pendientes' : 'No se inician mientras haya tareas esperando tu decisión', plan.enEspera);

  if (falta !== null) {
    informarRevision(cwd, plan.enRevision, gastoDeSesion(cwd));
    warn(`No se llamó a ningún modelo. «abortar» ya funciona; para «continuar» o «aceptar» falta esto: ${falta}`);
    process.exit(SALIDA.REVISION);
  }
  if (plan.ejecutar.length === 0) {
    // Lo rechazado sigue en revisión; pedir otra cosa no la ha cambiado
    if (plan.rechazadas.length > 0) process.exit(1);
    if (plan.enRevision.length > 0) {
      informarRevision(cwd, plan.enRevision, gastoDeSesion(cwd));
      process.exit(SALIDA.REVISION);
    }
    if (plan.sinDefinicion.length > 0) process.exit(1);
    return;
  }
  if (nota !== undefined) {
    if (plan.aplicar.length > 1) err(`Hay varias tareas en pausa: di a cuál va el dato con --tarea (${plan.aplicar.join(', ')}). No se ha cambiado nada.`, 'nota_sin_destino');
    if (plan.aplicar.length === 0) err(`${flags['tarea'] ?? 'La tarea en pausa'} se paró antes de empezar y no puede recibir una nota. Continúa sin ella: fragua resume --decision continuar. No se ha cambiado nada.`, 'nota_sin_destino');
    await exigirPersonaParaNota(plan.aplicar[0], nota, opciones.persona);
  }
  if (flags['decision'] === 'aceptar' && plan.aplicar.length > 0) await exigirPersonaParaAceptar(plan.aplicar, opciones.persona);
  const decision = flags['decision'] ? {
    decision: flags['decision'], taskIds: plan.aplicar, ...(nota !== undefined ? { nota } : {}),
    iteracionesExtra: Number(flags['iteraciones-extra']) || undefined,
    presupuestoExtra: Number(flags['presupuesto-extra']) || undefined,
  } : undefined;
  // El tope lo amplía la persona, no quien ejecuta (spec 2026-12-29-gasto-antes-y-con-tope)
  if (decision?.presupuestoExtra && decision.decision === 'continuar') {
    await exigirPersona({
      clave: 'tope_exige_persona', que: 'Ampliar el tope de gasto', enseñar: `Vas a ampliar el tope de gasto de esta sesión en ${decision.presupuestoExtra.toFixed(2)} USD.`, siFalla: 'no se amplía nada',
      salida: `Ejecútalo tú en tu terminal: fragua resume --decision continuar --presupuesto-extra ${flags['presupuesto-extra']}`,
    }, opciones.persona);
  }
  const { sinDefinicion } = plan;
  const sinDecision = plan.enRevision;
  const tareasParaCorrer = plan.ejecutar;

  console.log(abortando ? `\nAbortando ${tareasParaCorrer.length} tarea(s)...` : `\n🔄 Relanzando ${tareasParaCorrer.length} tarea(s)...`);

  const telemetria = abortando ? undefined : crearTelemetria({ comando: 'resume', cwd });
  const motor = abortando && sesion ? cicloParaAbortar(cwd, deps, sesion.runId)
    : await prepararCiclo(cwd, flags, deps, apiKey, false, tareasParaCorrer, { ...opciones, observar: telemetria?.observar, deSesion: { tareas: lista, origen: 'lista' } });
  // Sin decisiones que aplicar dentro del ciclo (la tarea se paró antes de empezar), la ampliación del tope se hace aquí
  if (decision?.presupuestoExtra && decision.taskIds.length === 0) motor.ciclo.libro.guardarTope(libroDelCiclo(motor).presupuesto.tope_usd + Math.max(0, decision.presupuestoExtra));
  // E1-02: el orquestador mira en el libro del ciclo si el tope ya está alcanzado antes de iniciar cada tarea
  const orch  = new Orchestrator(registry, fsm, log, store, { cwd, stopOnFailure: false, ciclo: motor.ciclo, libro: libroDelCiclo(motor), decision, cerradas, conocidas: [...lista, ...deSesion].map((t) => t.id), alTerminarTarea: informarTarea(cwd, tareasParaCorrer, flags) });
  let result;
  try {
    result = await orch.run(tareasParaCorrer, apiKey);
  } catch (e) {
    await exportarTrazas(telemetria, null, motor);
    err(e instanceof Error ? e.message : String(e));
  }
  await exportarTrazas(telemetria, result, motor);

  console.log('');
  const pausadas = [
    ...sinDecision,
    ...(result.pausedTasks ?? []).map(t => ({ taskId: t.taskId, motivo: t.ciclo?.revision?.motivo, detalle: t.ciclo?.revision?.detalle })),
  ];
  informarFallidas(result);
  informarRevisionAutomatica(result);
  if (pausadas.length > 0) {
    informarAbortadas(result);
    informarRevision(cwd, pausadas, gastoDeSesion(cwd));
    process.exit(SALIDA.REVISION);
  }
  informarAbortadas(result);
  if (result.ok && sinDefinicion.length > 0) {
    warn(`${result.completedTasks.length} tareas completadas; sin definición y pendientes: ${sinDefinicion.join(', ')}.`);
    process.exit(1);
  }
  if (result.ok && flags['decision'] === 'abortar') {
    ok(plan.enEspera.length > 0 ? 'Decisión aplicada. Para seguir con lo pendiente: fragua resume' : 'Decisión aplicada.');
    return;
  }
  if (result.ok) {
    ok(`Resume completado: ${result.completedTasks.length} tareas en ${(result.totalDurationMs / 1000).toFixed(1)}s`);
    decirComoVerlo(cwd);
    await decirLoPedido(cwd);
  } else {
    informarNoIniciadas(result);
    warn(`${result.failedTasks.length} fallidas y ${result.skippedTasks.length} sin iniciar.`);
    process.exit(1);
  }
}

/** Una copia creada en esta orden en la que aún no ha empezado ninguna tarea: si la orden se detiene, no se deja. @type {import('./copia/raiz.js').Copia|null} */
let copiaSinUsar = null;

/**
 * Con `--copia` o `motor.trabajar_en: copia`, se construye en un `git worktree` de Fragua (spec 2026-12-29-construir-en-una-copia).
 * @param {string} cwd @param {Record<string, any>} flags @param {any} deps @param {any[]} tareas
 */
async function prepararSitio(cwd, flags, deps, tareas) {
  const { log, store } = deps;
  const terminadas = [...log.replayTaskStates(eventosDelCiclo(log.readAll(), store.read()))].filter(([, v]) => v.estado === 'completada').map(([id]) => id);
  const conocidas = new Map([.../** @type {any[]} */ (cargarTareas(cwd, store.read()).tareas), ...tareas].map((t) => [t.id, t]));
  try {
    const sitio = await elegirSitio(cwd, {
      copia: flags['copia'] !== undefined, sinCopia: flags['sin-copia'] !== undefined, ajuste: leerConfigCiclo(cwd).motor.trabajar_en,
      hechas: terminadas.map((id) => ({ id, archivos: conocidas.get(id)?.archivos ?? [] })),
    });
    for (const aviso of sitio.avisos) info(aviso);
    if (sitio.copia === null) return;
    if (sitio.nueva) {
      copiaSinUsar = sitio.copia;
      process.on('exit', () => { if (copiaSinUsar) deshacerSiNoSeUso(copiaSinUsar); });
    }
    deps.stack = detectStack(sitio.copia.codigo);
  } catch (e) {
    if (e instanceof ErrorCopia) err(e.message, 'copia_no_utilizable');
    throw e;
  }
}

/** @param {string} cwd @param {Record<string, any>} flags @param {Record<string, any>} [opciones] */
async function cmdRun(cwd, flags, opciones = {}) {
  // M13: mirar no exige proveedor ni firma, y no cambia nada
  if (flags['ver-contexto']) {
    const vista = textoDelContextoPrevisto(cwd, { tarea: flags['ver-contexto'] === 'true' ? undefined : flags['ver-contexto'], tasks: flags['tasks'] });
    if (!vista.ok) err(vista.texto, 'uso_invalido');
    console.log(vista.texto);
    return;
  }
  exigirNadaAMedias(cwd);   // antes de pedir proveedor, entorno o gasto
  exigirProveedor(cwd, flags);
  await exigirClienteDelProveedor(cwd);
  exigirModoDelProyecto(cwd);   // modos de riesgo: antes de crear estado o llamar a un modelo (sale con su código propio)
  const deps = buildDeps(cwd);
  exigirAprobacionDeSpec(cwd, flags, deps);
  const { store, log, registry, fsm } = deps;
  const { apiKey, aviso } = resolverClave(cwd);

  if (aviso) warn(aviso);

  let tasks = [];
  if (flags['tasks']) {
    try {
      const raw = fs.existsSync(flags['tasks'])
        ? fs.readFileSync(flags['tasks'], 'utf8')
        : flags['tasks'];
      tasks = JSON.parse(raw);
    } catch {
      err(`No se pudo parsear --tasks: ${flags['tasks']}`, 'uso_invalido');
    }
    if (!Array.isArray(tasks) || tasks.length === 0) err('--tasks debe ser una lista JSON con al menos una tarea. Para ejecutar la lista del proyecto, quita --tasks.', 'uso_invalido');
  }

  const deLaLista = tasks.length === 0;
  if (deLaLista) {
    const cargadas = cargarTareas(cwd, store.read());
    tasks = cargadas.tareas;
    if (cargadas.origen) dim(`  Tareas leídas de ${path.relative(cwd, cargadas.origen)}`);
  }

  if (tasks.length === 0) {
    parar('sin_tareas', 'No hay tareas para ejecutar. Usa --tasks <archivo.json> o genera las tareas con /sdd.tareas.', 1, claro ? await pasoQueToca(cwd) : undefined);
  }
  exigirCriteriosReconocibles(cwd, deps);
  exigirCobertura(cwd, flags, deps, flags['tasks'] ? tasks : []);
  await prepararSitio(cwd, flags, deps, tasks);
  prepararManifiesto(cwd, deps);
  // N10: lo que puede gastar, dicho antes de la primera llamada
  for (const linea of textoAntesDeGastar(cwd, { tareas: tasks, detalle: flags['detalle'] === 'true', orden: 'fragua run --detalle' })) info(linea);

  // Antes de preparar nada: la sesión nueva no debe cambiar lo que cuenta como terminado
  const rehacer = tareasARehacer(cwd, store.read());
  const telemetria = crearTelemetria({ comando: 'run', cwd });
  const motor = await prepararCiclo(cwd, flags, deps, apiKey, true, tasks, { ...opciones, observar: telemetria?.observar, deSesion: { tareas: tasks, origen: deLaLista ? 'lista' : 'tasks' } });
  const orch = new Orchestrator(registry, fsm, log, store, {
    cwd,
    stopOnFailure: flags['stop-on-failure'] !== 'false',
    ciclo: motor.ciclo,
    libro: libroDelCiclo(motor),
    cerradas: tareasCerradas(cwd, store.read(), tasks),
    rehacer,
    conocidas: /** @type {any[]} */ (cargarTareas(cwd, store.read()).tareas).map((t) => t.id),
    alTerminarTarea: informarTarea(cwd, tasks, flags),
  });

  const hechas = log.replayTaskStates(eventosDelCiclo(log.readAll(), store.read()));
  const repetidas = tasks.map((/** @type {any} */ t) => t.id).filter((/** @type {string} */ id) => hechas.get(id)?.estado === 'completada' && !rehacer.includes(id));
  puntoDeVuelta(cwd, `Antes de construir ${tasks.map((/** @type {any} */ t) => t.id).join(', ')}`);
  info(`Ejecutando ${tasks.length} tareas en ${raizDeCodigo(cwd)}`);
  let result;
  try {
    result = await orch.run(tasks, apiKey);
  } catch (e) {
    await exportarTrazas(telemetria, null, motor);
    err(e instanceof Error ? e.message : String(e));
  }
  await exportarTrazas(telemetria, result, motor);

  console.log('');
  informarRevisionAutomatica(result);
  if (result.pausedTasks?.length > 0) {
    informarSinIniciar(result);
    informarRevision(cwd, result.pausedTasks.map(t => ({ taskId: t.taskId, motivo: t.ciclo?.revision?.motivo, detalle: t.ciclo?.revision?.detalle })), gastoDeSesion(cwd));
    process.exit(SALIDA.REVISION);
  }
  informarAbortadas(result);
  if (repetidas.length > 0) dim(`  Ya estaban completadas en este ciclo y no se han repetido: ${repetidas.join(', ')}`);
  if (result.ok) {
    ok(`Pipeline completado: ${result.completedTasks.length} tareas en ${(result.totalDurationMs / 1000).toFixed(1)}s`);
    decirComoVerlo(cwd);
    await decirLoPedido(cwd);
  } else {
    informarFallidas(result);
    informarNoIniciadas(result);
    warn(`${result.failedTasks.length} tareas fallidas y ${result.skippedTasks.length + (result.sinIniciar?.length ?? 0)} sin iniciar. Usa "fragua resume" para retomar.`);
    process.exit(1);
  }
}

async function cmdValidate(cwd, flags) {
  const estado   = createStateStore(cwd).read();
  const activa   = specActiva(estado);
  const specPath = flags['spec'] ?? (activa
    ? path.join(cwd, '.sdd', 'especificaciones', String(activa), 'spec.md')
    : null);

  if (!specPath || !fs.existsSync(specPath)) {
    err('No se encontró spec.md. Usa --spec <ruta> o activa una spec con /sdd.especificar.');
  }

  info(`Validando spec: ${specPath}`);
  const irId = String(estado.ir_path ?? 'unknown');
  const spec = parseSpecMd(specPath, irId);

  const validation = validateSpec(spec);
  for (const e of validation.errors)   console.log(`  ${c.rojo('✗')} ${e}`);
  for (const w of validation.warnings) console.log(`  ${c.amarillo('⚠')}  ${w}`);
  if (validation.valid) {
    ok(`Spec válida: ${spec.requirements.length} requisitos`);
  } else {
    warn('Spec con errores — corrígelos antes de implementar.');
  }

  const srcDir = path.join(cwd, 'src');
  if (fs.existsSync(srcDir)) {
    const coverage = checkCoverage(spec, srcDir);
    console.log('');
    info(`Cobertura de requisitos: ${coverage.coveragePercent}% (${coverage.covered.length}/${spec.requirements.length})`);
    dim(`  Archivos analizados: ${coverage.filesScanned}`);
    if (coverage.uncovered.length > 0) {
      console.log('\n  Requisitos sin cobertura:');
      for (const r of coverage.uncovered) {
        console.log(`  ${c.amarillo('○')} ${r.id} [${r.priority}]: ${r.text.slice(0, 80)}`);
      }
    }
  } else {
    dim('  src/ no existe — omitiendo verificación de cobertura.');
  }
}

// ── Entry point ───────────────────────────────────────────────────────────────

/**
 * @param {{ cli?: DockerCli, persona?: object }} [opciones]  `persona`: el terminal de quien acepta, para las pruebas. `cli`: un `DockerCli` ya creado. Solo lo puede pasar un programa que
 *   importe este módulo (los tests de corte y de concurrencia, con un ejecutor falso); la orden `forge`
 *   no lo recibe de ningún argumento, archivo ni variable de entorno: usa siempre Docker de verdad.
 */
async function main(opciones = {}) {
  const { command, flags } = parseArgs(process.argv);
  const cwd = path.resolve(flags['cwd'] ?? process.cwd());
  circuitBreaker.cwd = cwd;
  // Quien escribe --force ya sabe que existe: se le contesta con el texto técnico
  claro = hablaClaro(cwd, flags['detalle'] !== undefined || flags['force'] !== undefined);
  if (command === 'run' || command === 'resume') {
    try {
      const dentro = fichaDeLaCarpeta(cwd);
      if (dentro) err(textoDentroDeLaCopia(dentro), 'copia_no_utilizable');
      if (!flags['ver-contexto']) copiaUtilizable(cwd);
    } catch (e) { if (e instanceof ErrorCopia) err(e.message, 'copia_no_utilizable'); throw e; }
  }

  switch (command) {
    case 'status':   return cmdStatus(cwd);
    case 'resume':   return cmdResume(cwd, flags, opciones);
    case 'run':      return cmdRun(cwd, flags, opciones);
    case 'validate': return cmdValidate(cwd, flags);
    default:
      console.log('Comandos disponibles: status | resume | run | validate');
      console.log('Uso: node core/engine-cli.js <comando> [--cwd <path>]');
      process.exit(1);
  }
}

export { main };

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  main().catch(e => { console.error(e); process.exit(1); });
}

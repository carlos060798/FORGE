/**
 * engine-cli.js — CLI del engine FORGE
 *
 * Uso:
 *   node core/engine-cli.js run    [--cwd <path>] [--tasks <json>] [--motor clasico|ciclo] [--force]
 *   node core/engine-cli.js resume [--cwd <path>] [--decision continuar|aceptar|abortar]
 *                                  [--iteraciones-extra <N>] [--presupuesto-extra <USD>]
 *
 * Códigos de salida: 0 completado · 1 fallo · 3 revisión humana pendiente · 4 aislamiento no disponible
 *   · 5 sin runner para el lenguaje del proyecto (solo --motor clasico) · 6 falta la clave del proveedor de modelos
 *   · 7 configuración no válida para lo pedido (modo de riesgo; --motor clasico con sandbox.requerido: true o con revision.modo: exigir)
 *   Para probar sin modelo real: --proveedor stub (o FRAGUA_LLM_PROVIDER=stub en tu entorno); nunca se elige por omisión.
 *   node core/engine-cli.js status [--cwd <path>]
 *   node core/engine-cli.js validate [--cwd <path>] [--spec <path>]
 */

import { hayColor } from "./color.js";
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
import { Orchestrator } from './orchestrator.js';
import { detectStack } from './stack-detector.js';
import { runnerForStack, ErrorRunnerNoDisponible } from './runners/index.js';
import { parseSpecMd, validateSpec, checkCoverage } from './spec.js';
import { sessionBudget } from './session-budget.js';
import { abrirLibroClasico } from './libro-clasico.js';
import { ErrorProveedorDesconocido, ErrorProveedorNoConfigurado, ErrorClaveAusente, ErrorSdkAusente, ErrorStubNoPedido, ErrorSinHerramientas, crearProvider } from './llm-providers/index.js';
import { leerVariable, fijarVariable } from './entorno.js';
import { lineaRevision } from './precios.js';
import { lineasDeRevision } from './revision/texto.js';
import { crearTelemetria } from './telemetria/index.js';
import { circuitBreaker } from './execution-context.js';
import { cargarTareas, specActiva } from './tareas.js';
import { eventosDelCiclo } from './spec-del-ciclo.js';
import { leerConfigCiclo, leerRutasProtegidas, proyectoExigeAislamiento } from './ciclo/config.js';
import { CicloVerificado, crearLlamador, dirMotorBase, lineaAislamiento, lineasEstadoCiclo, nuevaSesion, sesionActual, tareasSinTerminarEnElProyecto, tienePuntosDeGuardado } from './ciclo/index.js';
import { adquirir, ErrorBloqueado } from './ciclo/candado.js';
import { barrerCopiasDeSesiones, barrerMutacionesDeProcesosMuertos } from './ciclo/restos.js';
import { DockerCli } from './sandbox/docker-cli.js';
import { firmarEvento, identidadDelAprobador, motivoSinAprobacionParaEjecutar } from './aprobaciones-identidad.js';
import { comprobarEntorno, construirSandbox } from './sandbox/crear-sandbox.js';
import { RunnerLocal } from './sandbox/runner-local.js';
import { lenguajeCubierto } from './sandbox/preparar-imagen.js';
import { nivelDePruebas, vigilanteDeEjecucion } from './ciclo/entorno-pruebas.js';
import { exigirModo } from './modos/puerta.js';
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
};
/**
 * Con `motor.implementador: turnos` y un proveedor sin herramientas. Fuera de `SALIDA` a propósito: `commands/sdd.implementar.md`
 * tiene una fila por cada código de SALIDA (tests/implementar-por-motor.test.js) y aún no tiene la de este; mientras tanto el
 * comando lo trata como «cualquier otro código: fallo». Para moverlo a `SALIDA`, añadir esa fila.
 */
export const SALIDA_SIN_HERRAMIENTAS = 11;
const DECISIONES = ['continuar', 'aceptar', 'abortar'];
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
const err  = (msg) => { console.error(`${c.rojo('✗')} ${msg}`); process.exit(1); };

/**
 * Desde 5.0.0 el ciclo verificado es el modo por defecto: quien no pueda usarlo debe saber cómo salir de él. Si el proyecto
 * exige aislamiento no hay salida que proponer. @param {boolean} exigido
 */
const salidaClasica = (exigido) => (exigido ? '' : 'Para ejecutar sin el ciclo, en tu equipo y sin aislamiento: --motor clasico (o motor.modo: clasico en sdd.config.yaml).');
const CLASICO_CON_EXIGENCIA = 'El proyecto exige aislamiento (sandbox.requerido: true en .sdd/sdd.config.yaml) y el modo clásico ejecutaría las pruebas EN TU EQUIPO, sin él. '
  + 'No se ejecutó nada, y --force no lo cambia. Usa el ciclo verificado: quita --motor clasico y, si está, la línea «motor.modo: clasico».';
/** El modo clásico no tiene paso de revisión: una revisión exigida no se salta en silencio (ADR-74). */
const CLASICO_CON_REVISION_EXIGIDA = 'El proyecto exige revisión automática (revision.modo: exigir en .sdd/sdd.config.yaml) y el modo clásico no revisa. '
  + 'No se ejecutó nada, y --force no lo cambia. Usa el ciclo verificado: quita --motor clasico y, si está, la línea «motor.modo: clasico»; o quita la exigencia de revisión.';
const CLASICO_SIN_REVISION = 'El proyecto pide revisión automática (revision.modo: informar) y el modo clásico no revisa: esta ejecución no se revisa. La hace el ciclo verificado.';
const info = (msg) => console.log(`${c.azul('❯')} ${msg}`);
const dim  = (msg) => console.log(c.gris(msg));

// ── Parser de argumentos ──────────────────────────────────────────────────────

export function parseArgs(argv) {
  const [,, command = 'status', ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i++) {
    if (!rest[i].startsWith('--')) continue;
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
    if (e instanceof ErrorClaveAusente) {
      console.error(`${c.rojo('✗')} ${e.message}`);
      process.exit(SALIDA.CLAVE_AUSENTE);
    }
    if (e instanceof ErrorSinHerramientas) {
      console.error(`${c.rojo('✗')} ${e.message}`);
      process.exit(SALIDA_SIN_HERRAMIENTAS);
    }
    if (e instanceof ErrorProveedorNoConfigurado) {
      console.error(`${c.rojo('✗')} ${e.message}`);
      process.exit(SALIDA.PROVEEDOR_NO_CONFIGURADO);
    }
    // Proveedor desconocido, stub no pedido o configuración que no se puede leer: se dice la causa, sin traza
    err(e instanceof Error ? e.message : String(e));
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
  console.error(`${c.rojo('✗')} ${falta.mensaje}`);
  process.exit(falta.codigo);
}

function buildDeps(cwd) {
  const forgeRoot = path.resolve(__dirname, '..');
  const sddDir    = path.join(cwd, '.sdd');
  const store     = createStateStore(cwd);
  const log       = new EventLog(sddDir);
  const registry  = createAgentRegistry(forgeRoot);
  const fsm       = new PipelineStateMachine(store, log);
  const stack     = detectStack(cwd);
  return { store, log, registry, fsm, stack, sddDir };
}

/**
 * El runner del motor clásico, que ejecuta las pruebas en el equipo. Se crea solo cuando de verdad se va a usar (no en `status`
 * ni en el ciclo verificado). Sin runner para el lenguaje detectado se detiene con su propio código de salida: antes se usaba en
 * silencio el de Node y se ejecutaba `npm test`. Se decide por la clase del error, no por su texto.
 * @param {{ stack: any }} deps @param {string} cwd
 */
function runnerClasico(deps, cwd) {
  try { return runnerForStack(deps.stack, cwd); } catch (e) {
    if (e instanceof ErrorRunnerNoDisponible) {
      console.error(`${c.rojo('✗')} ${e.message}`);
      process.exit(SALIDA.RUNNER_NO_DISPONIBLE);
    }
    throw e;
  }
}

/**
 * Puerta de aprobación (spec aprobacion-verificable-en-todos-los-caminos, HU-002): en `plan` o más allá, ni `run` ni `resume`
 * arrancan (ni en modo ciclo ni en clásico) sin el registro firmado y vigente de la spec; `pipeline_step` y `spec_aprobado`
 * de estado.json no bastan. Va antes de Docker, de cualquier modelo y de cambiar nada. `--force` conserva su efecto, pero lo dice
 * y deja un evento firmado.
 */
function exigirAprobacionDeSpec(cwd, flags, deps) {
  const etapa = deps.fsm.currentStep();
  const motivo = motivoSinAprobacionParaEjecutar(cwd, deps.store.read(), etapa);
  if (motivo === null) return;
  if (flags['force'] !== 'true') {
    err(`${motivo} (etapa: "${etapa}"; --force lo omite, y queda registrado)`);
  }
  warn(`aprobación de spec no verificada, forzado (--force): ${motivo}`);
  registrarEjecucionForzada(cwd, deps, etapa, `sin comprobar la aprobación registrada de la spec (--force): ${motivo}`);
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
 * Prepara el ciclo verificado si el modo es "ciclo"; devuelve null en modo clásico.
 * @param {boolean} nueva       true en `fragua run` (sesión y presupuesto nuevos); false en `fragua resume`
 * @param {any[]} [tareas]      las que se van a lanzar: en `resume`, las que tengan puntos de guardado del ciclo se
 *                              reanudan con el ciclo aunque no se pida; en el equipo, solo corren las aprobadas
 * @param {{ cli?: DockerCli, observar?: (llamada: object) => void }} [opciones]  ver `main`; `observar`, ver la telemetría
 */
async function prepararCiclo(cwd, flags, deps, apiKey, nueva, tareas = [], opciones = {}) {
  const previa = sesionActual(cwd);
  const conPuntos = !nueva && previa?.modo === 'ciclo' && tareas.some((t) => tienePuntosDeGuardado(cwd, previa.runId, t.id));

  const modo   = flags['motor'] ?? (conPuntos ? 'ciclo' : undefined);
  const config = leerConfigCiclo(cwd, { motor: modo });
  const exigido = proyectoExigeAislamiento(cwd);
  // La exigencia del proyecto manda sobre la orden: el modo clásico ejecuta en el equipo, y no se degrada en silencio
  if (exigido && config.motor.modo !== 'ciclo') {
    console.error(`${c.rojo('✗')} ${CLASICO_CON_EXIGENCIA}`);
    process.exit(SALIDA.MODO_CONFIGURACION);
  }
  if (config.motor.modo !== 'ciclo' && config.revision.modo === 'exigir') {
    console.error(`${c.rojo('✗')} ${CLASICO_CON_REVISION_EXIGIDA}`);
    process.exit(SALIDA.MODO_CONFIGURACION);
  }
  // Relanzar en modo clásico una tarea del ciclo ejecutaría en el equipo, sin aislamiento, lo que escribió un modelo
  if (conPuntos && flags['motor'] === 'clasico' && flags['force'] !== 'true') {
    err('Hay tareas empezadas con el ciclo verificado. Relanzarlas en modo clásico ejecutaría en tu equipo, sin aislamiento, código que escribió un modelo. Usa --motor ciclo, o --force si lo asumes.');
  }
  if (config.motor.modo !== 'ciclo') {
    // Ejecutar las pruebas del proyecto en el equipo debe pedirse en el momento: no puede venir solo de un
    // archivo del repositorio (quien clona un proyecto ajeno creería que se ejecuta aislado)
    if (flags['motor'] !== 'clasico') {
      err('sdd.config.yaml pide motor.modo: clasico, que ejecuta las pruebas del proyecto EN TU EQUIPO, sin aislamiento. Por seguridad hay que pedirlo en la orden: añade --motor clasico, o quita esa línea para usar el modo aislado.');
    }
    console.error(`${c.amarillo?.('⚠') ?? '⚠'} Modo clásico (--motor clasico): las pruebas de tu proyecto se ejecutan en tu equipo, sin aislamiento.`);
    if (config.revision.modo === 'informar') warn(CLASICO_SIN_REVISION);
    return null;
  }

  // Todo lo que puede fallar antes de gastar o de cambiar nada, primero
  const etapa = deps.fsm.currentStep();
  // La etapa es de otra especificación: lo que se ejecutaría no cuenta para la activa, ni en su plan ni en su evidencia
  const ajeno = deps.fsm.cicloAjeno();
  if (ajeno && flags['force'] !== 'true') err(`${ajeno.motivo} (--force lo omite, y queda registrado)`);
  const avanza = etapa === 'tasks' && deps.fsm.availableTransitions().includes('code');
  if (etapa !== 'code' && !avanza && flags['force'] !== 'true') {
    err(`El ciclo verificado solo se ejecuta en la etapa "code" (etapa actual: "${etapa}"). Avanza con "fragua step code" o añade --force. ${salidaClasica(exigido)}`.trimEnd());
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
  try { nivel = nivelDePruebas(cwd, deps.store.read(), process.env, { tareas }); } catch (e) { err(e instanceof Error ? e.message : String(e)); }
  const enEquipo = nivel.nivel === 'local';
  if (nivel.aviso) warn(nivel.aviso);
  if (enEquipo && !lenguajeCubierto(deps.stack.lenguaje)) err(`El ciclo no cubre todavía proyectos en "${deps.stack.lenguaje}".`);

  const entorno = enEquipo
    ? /** @type {const} */ ({ ok: true, cli: undefined, version: '' })
    : await comprobarEntorno({ cwd, lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, runtime: config.sandbox.runtime, cli: opciones.cli });
  if (entorno.ok === false) {
    const alternativa = () => { if (!exigido) console.error('  ' + salidaClasica(false)); };
    if (entorno.causa === 'proyecto') err(`${entorno.error} ${salidaClasica(exigido)}`.trimEnd());
    console.error(`${c.rojo('✗')} ${entorno.error}`);
    if (exigido) console.error('  El proyecto exige aislamiento (sandbox.requerido: true): sin él no se ejecuta nada.');
    if (entorno.causa === 'runtime_no_permitido') {
      alternativa();
    } else if (entorno.causa === 'docker') {
      console.error('  El ciclo verificado no ejecuta código generado fuera del entorno aislado.');
      console.error('  Arranca Docker y vuelve a intentarlo.');
      if (!exigido) console.error('  O elige probar en tu equipo, sin aislamiento: pon «pruebas_en: equipo» en la cabecera de la especificación y apruébala (fragua aprobar spec).');
      alternativa();
    } else if (entorno.causa === 'aislamiento_so_no_disponible') {
      // El mensaje ya dice qué falta y que no se ejecutó nada (core/sandbox/aislamiento-so.js)
      console.error('  El ciclo verificado no empieza con un aislamiento distinto del que pediste.');
    } else {
      // Un mecanismo de aislamiento pedido que Docker no tiene: mismo desenlace que «sin aislamiento»
      console.error('  El ciclo verificado no empieza con un aislamiento distinto del que pediste.');
      console.error('  Instala ese mecanismo en Docker, o quita sandbox.runtime de .sdd/sdd.config.yaml para usar el de Docker por defecto.');
    }
    process.exit(SALIDA.SIN_AISLAMIENTO);
  }
  const { cli, version } = entorno;

  // Un solo ciclo por proyecto: dos a la vez compartirían la copia, el gasto y el barrido de contenedores
  let liberar;
  try {
    liberar = adquirir(path.join(dirMotorBase(cwd), 'proyecto.lock'), 'El ciclo verificado de este proyecto');
  } catch (e) {
    if (e instanceof ErrorBloqueado) err(e.message);
    throw e;
  }
  process.on('exit', liberar);

  // De "tareas generadas" a "construcción" se avanza solo, ya sin riesgo de salir con error: la prueba en rojo que exige
  // `fragua step code` la impone el propio ciclo antes de escribir la implementación (ADR-20)
  if (avanza && deps.fsm.advance('code', false, { verificarEvidencia: () => null }).ok) info('Etapa del proyecto: tasks → code');

  const sesion   = nueva || !previa ? nuevaSesion(cwd) : previa;
  const dirMotor = path.join(dirMotorBase(cwd), sesion.runId);
  const sandbox  = enEquipo
    ? new RunnerLocal({ runId: sesion.runId, dirMotor, lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, timeoutMs: config.sandbox.timeout_s * 1000, salidaMaxBytes: config.sandbox.salida_max_bytes, vigilar: vigilanteDeEjecucion(cwd, deps.store.read()) })
    : construirSandbox({ runId: sesion.runId, dirMotor, cli: /** @type {any} */ (cli), lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, sandbox: config.sandbox });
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

/** Las tareas de la sesión se guardan con ella: `fragua resume` las necesita aunque vinieran de --tasks. */
function tareasDeSesion(cwd) {
  const sesion = sesionActual(cwd);
  if (!sesion) return [];
  try {
    return JSON.parse(fs.readFileSync(path.join(dirMotorBase(cwd), sesion.runId, 'tareas.json'), 'utf8'));
  } catch {
    return [];
  }
}

const MOTIVOS_LEGIBLES = {
  iteraciones:     'se alcanzó el máximo de ejecuciones sin que las pruebas pasen',
  presupuesto:     'se alcanzó el tope de gasto de la sesión',
  infraestructura: 'el entorno de ejecución o el proveedor de modelos falló',
  dependencias:    'el implementador propone cambiar las dependencias del proyecto',
  salida_invalida: 'un agente no devolvió una salida utilizable',
  exito_sospechoso: 'las pruebas pasan, pero hay señales de que no demuestran nada (mira el detalle)',
  sin_progreso:    'las pruebas fallan igual varias veces seguidas: puede que estén rotas (mira el detalle)',
  pruebas_no_fallan: 'las pruebas recién escritas pasan sin que exista la implementación: no demuestran nada (mira el detalle)',
  pruebas_debiles: 'las pruebas pasan, pero detectan pocos cambios deliberados en el código (mira el detalle)',
  perfil:          'el perfil de un rol no se pudo resolver o es ahora más estrecho que con el que empezó la tarea (mira el detalle)',
  puerta:          'las pruebas pasan, pero una puerta de calidad declarada no pasa (mira el detalle)',
  regresion:       'las pruebas declaradas en no_cambiar no pasan, o la declaración no es válida (mira el detalle)',
  revision_incompleta: 'las pruebas pasan, pero la revisión automática exigida no se completó (mira el detalle)',
};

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

/** Explica por qué se pausó cada tarea y qué puede decidir la persona. No gasta nada. */
function informarRevision(pausadas) {
  console.log('');
  warn(`${pausadas.length} tarea(s) esperan tu decisión:`);
  for (const t of pausadas) {
    console.log(`  ${c.amarillo('⏸')} ${t.taskId}: ${MOTIVOS_LEGIBLES[t.motivo] ?? t.motivo}`);
    if (t.detalle) dim(`     ${t.detalle}`);
  }
  console.log('\n  Opciones:');
  console.log('    fragua resume --decision continuar [--iteraciones-extra N] [--presupuesto-extra USD]');
  console.log('    fragua resume --decision aceptar     (dar la tarea por buena tal como está)');
  console.log('    fragua resume --decision abortar     (restaurar los archivos al estado previo)');
  dim('  Mientras no decidas, no se gasta nada.');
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
}

async function cmdResume(cwd, flags = {}, opciones = {}) {
  exigirProveedor(cwd, flags);
  await exigirClienteDelProveedor(cwd);
  exigirModo(cwd);
  const deps = buildDeps(cwd);
  exigirAprobacionDeSpec(cwd, flags, deps);
  const { log, fsm, store, registry } = deps;
  const { apiKey } = resolverClave(cwd);

  if (!log.exists()) {
    warn('No hay event log — nada que retomar. Usa "fragua run" para iniciar.');
    if (flags['decision']) err(SIN_NADA_QUE_DECIDIR);
    return;
  }

  // Lo registrado es del ciclo de otra especificación: no se retoma con la activa
  const ajeno = fsm.cicloAjeno();
  if (ajeno) err(ajeno.motivo);
  const taskStates = log.replayTaskStates(eventosDelCiclo(log.readAll(), store.read()));
  const pendientes = [...taskStates.entries()].filter(([, v]) => v.estado !== 'completada');
  const step       = log.lastPipelineStep() ?? fsm.currentStep();

  info(`Retomando desde pipeline step: ${c.azul(step)}`);
  console.log(`  Tareas pendientes: ${pendientes.length}`);

  for (const [id, state] of pendientes) {
    const icon = state.estado === 'fallida' ? c.rojo('✗') : c.amarillo('○');
    console.log(`  ${icon} ${id} — ${state.estado}${state.error ? `: ${state.error.slice(0, 80)}` : ''}`);
  }

  if (pendientes.length === 0) {
    ok('Todas las tareas registradas están completadas.');
    if (flags['decision']) err(SIN_NADA_QUE_DECIDIR);
    return;
  }

  // Tareas del ciclo verificado que esperan una decisión humana
  const enRevision = pendientes.filter(([, v]) => v.estado === 'en_revision');
  let decision;
  /** Pausadas a las que no se ha dado decisión: se informa de ellas, sin gastar nada */
  let sinDecision = enRevision.map(([taskId, v]) => ({ taskId, motivo: v.motivo }));
  if (enRevision.length === 0 && flags['decision']) {
    err(SIN_NADA_QUE_DECIDIR);
  }
  if (enRevision.length > 0 && flags['decision']) {
    if (!DECISIONES.includes(flags['decision'])) {
      err(`Decisión no válida: "${flags['decision']}". Opciones: ${DECISIONES.join(', ')}`);
    }
    // --tarea limita la decisión a una; sin él vale para todas las que esperan
    if (flags['tarea'] === 'true') err('--tarea necesita el identificador de la tarea (por ejemplo --tarea T1).');
    const ids = flags['tarea'] ? [flags['tarea']] : enRevision.map(([id]) => id);
    const desconocidas = ids.filter((id) => !enRevision.some(([i]) => i === id));
    if (desconocidas.length > 0) err(`No hay ninguna tarea en revisión llamada: ${desconocidas.join(', ')}`);
    decision = {
      decision: flags['decision'],
      taskIds: ids,
      iteracionesExtra: Number(flags['iteraciones-extra']) || undefined,
      presupuestoExtra: Number(flags['presupuesto-extra']) || undefined,
    };
    sinDecision = sinDecision.filter((t) => !ids.includes(t.taskId));
  }

  const completed = new Set(
    [...taskStates.entries()].filter(([, v]) => v.estado === 'completada').map(([id]) => id)
  );
  const tareasARelanzar = pendientes
    .filter(([id, v]) => v.estado === 'fallida' || v.estado === 'en_progreso' || (decision?.taskIds.includes(id) && v.estado === 'en_revision'))
    .map(([id]) => id)
    .filter(id => !completed.has(id));

  if (tareasARelanzar.length === 0) {
    if (sinDecision.length > 0) {
      informarRevision(sinDecision);
      process.exit(SALIDA.REVISION);
    }
    dim('  Ejecuta "fragua run --tasks <json>" con las tareas pendientes para continuar.');
    return;
  }

  let { tareas: todasLasTareas } = cargarTareas(cwd, store.read());
  if (!todasLasTareas.some(t => tareasARelanzar.includes(t.id))) todasLasTareas = tareasDeSesion(cwd);

  const tareasParaCorrer = todasLasTareas.filter(t => tareasARelanzar.includes(t.id));
  if (tareasParaCorrer.length === 0) {
    warn('No se encontraron definiciones de tareas en .sdd/estado-tareas.json ni en la spec activa.');
    return;
  }

  console.log(`\n🔄 Relanzando ${tareasParaCorrer.length} tarea(s) fallidas/interrumpidas...`);

  const telemetria = crearTelemetria({ comando: 'resume', cwd });
  const motor = await prepararCiclo(cwd, flags, deps, apiKey, false, tareasParaCorrer, { ...opciones, observar: telemetria?.observar });
  const runner = motor ? undefined : runnerClasico(deps, cwd);
  if (!motor && flags['force'] !== 'true') {
    // Mismo riesgo que en `run`: otra tarea del ciclo pausada tiene codigo de un modelo en el proyecto
    const sinTerminar = tareasSinTerminarEnElProyecto(cwd);
    if (sinTerminar.length > 0) {
      err(`Hay tareas del ciclo verificado sin terminar (${sinTerminar.join(', ')}). El modo clásico ejecutaría en tu equipo, sin aislamiento, código que escribió un modelo. Usa --motor ciclo, o --force si lo asumes.`);
    }
  }
  // Motor clásico: el mismo libro de costos del ciclo, con su gasto guardado (parada dura en el tope)
  const libro = motor ? undefined : abrirLibroClasico(cwd, { nueva: false, presupuestoExtra: decision?.presupuestoExtra });
  const orch  = new Orchestrator(registry, fsm, log, store, { cwd, parallelThreshold: 3, stopOnFailure: false, runner, ciclo: motor?.ciclo, libro, decision });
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
  for (const t of result.failedTasks) {
    console.log(`  ${c.rojo('✗')} ${t.taskId} (${t.agente}): ${t.error?.slice(0, 120) ?? 'sin detalle'}`);
  }
  informarRevisionAutomatica(result);
  if (pausadas.length > 0) {
    informarRevision(pausadas);
    process.exit(SALIDA.REVISION);
  }
  for (const t of result.abortedTasks ?? []) console.log(`  ${c.amarillo('⏹')} ${t.taskId}: ${t.error}`);
  if (result.ok) {
    ok(`Resume completado: ${result.completedTasks.length} tareas en ${(result.totalDurationMs / 1000).toFixed(1)}s`);
  } else {
    warn(`${result.failedTasks.length} tareas aún fallidas.`);
    process.exit(1);
  }
}

async function cmdRun(cwd, flags, opciones = {}) {
  exigirProveedor(cwd, flags);
  await exigirClienteDelProveedor(cwd);
  exigirModo(cwd);   // modos de riesgo: antes de crear estado o llamar a un modelo (sale con su código propio)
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
      err(`No se pudo parsear --tasks: ${flags['tasks']}`);
    }
  }

  if (tasks.length === 0) {
    const cargadas = cargarTareas(cwd, store.read());
    tasks = cargadas.tareas;
    if (cargadas.origen) dim(`  Tareas leídas de ${path.relative(cwd, cargadas.origen)}`);
  }

  if (tasks.length === 0) {
    err('No hay tareas para ejecutar. Usa --tasks <archivo.json> o genera las tareas con /sdd.tareas.');
  }

  const telemetria = crearTelemetria({ comando: 'run', cwd });
  const motor = await prepararCiclo(cwd, flags, deps, apiKey, true, tasks, { ...opciones, observar: telemetria?.observar });
  const runner = motor ? undefined : runnerClasico(deps, cwd);
  if (!motor && flags['force'] !== 'true') {
    // Una sesión del ciclo sin terminar deja código de un modelo en el proyecto: el modo clásico
    // lo ejecutaría en tu equipo, sin aislamiento
    const sinTerminar = tareasSinTerminarEnElProyecto(cwd);
    if (sinTerminar.length > 0) {
      err(`Hay tareas del ciclo verificado sin terminar (${sinTerminar.join(', ')}). El modo clásico ejecutaría en tu equipo, sin aislamiento, código que escribió un modelo. Usa --motor ciclo y fragua resume, o --force si lo asumes.`);
    }
  }
  if (motor) {
    fs.mkdirSync(motor.dirMotor, { recursive: true });
    fs.writeFileSync(path.join(motor.dirMotor, 'tareas.json'), JSON.stringify(tasks, null, 2), 'utf8');
  }
  const orch = new Orchestrator(registry, fsm, log, store, {
    cwd,
    parallelThreshold: Number(flags['parallel-threshold'] ?? 3),
    stopOnFailure: flags['stop-on-failure'] !== 'false',
    runner,
    ciclo: motor?.ciclo,
    // Motor clásico: libro de costos común con parada dura en el tope
    libro: motor ? undefined : abrirLibroClasico(cwd, { nueva: true }),
  });

  info(`Ejecutando ${tasks.length} tareas en ${cwd}`);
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
    informarRevision(result.pausedTasks.map(t => ({ taskId: t.taskId, motivo: t.ciclo?.revision?.motivo, detalle: t.ciclo?.revision?.detalle })));
    process.exit(SALIDA.REVISION);
  }
  for (const t of result.abortedTasks ?? []) console.log(`  ${c.amarillo('⏹')} ${t.taskId}: ${t.error}`);
  if (result.ok) {
    ok(`Pipeline completado: ${result.completedTasks.length} tareas en ${(result.totalDurationMs / 1000).toFixed(1)}s`);
  } else {
    for (const t of result.failedTasks) {
      console.log(`  ${c.rojo('✗')} ${t.taskId} (${t.agente}): ${t.error?.slice(0, 120) ?? 'sin detalle'}`);
    }
    warn(`${result.failedTasks.length} tareas fallidas. Usa "fragua resume" para retomar.`);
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
 * @param {{ cli?: DockerCli }} [opciones]  `cli`: un `DockerCli` ya creado. Solo lo puede pasar un programa que
 *   importe este módulo (los tests de corte y de concurrencia, con un ejecutor falso); la orden `forge`
 *   no lo recibe de ningún argumento, archivo ni variable de entorno: usa siempre Docker de verdad.
 */
async function main(opciones = {}) {
  const { command, flags } = parseArgs(process.argv);
  const cwd = path.resolve(flags['cwd'] ?? process.cwd());
  circuitBreaker.cwd = cwd;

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

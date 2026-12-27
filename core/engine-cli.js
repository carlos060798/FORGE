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
import { eventosDelCiclo } from './spec-del-ciclo.js';
import { planDeReanudacion } from './plan-de-reanudacion.js';
import { actorActual } from './actor.js';
import { leerConfigCiclo, leerRutasProtegidas, proyectoExigeAislamiento } from './ciclo/config.js';
import { CicloVerificado, crearLlamador, dirMotorBase, lineaAislamiento, lineasEstadoCiclo, nuevaSesion, otraSesionConPuntos, puntoDeTarea, restaurarTarea, sesionActual, tareasDeOtrasSesiones, tienePuntosDeGuardado } from './ciclo/index.js';
import { adquirir, ErrorBloqueado } from './ciclo/candado.js';
import { barrerCopiasDeSesiones, barrerMutacionesDeProcesosMuertos } from './ciclo/restos.js';
import { lectorDeGasto, lineaDeTarea } from './ciclo/gasto-visible.js';
import { DockerCli } from './sandbox/docker-cli.js';
import { firmarEvento, identidadDelAprobador, motivoSinAprobacionParaEjecutar } from './aprobaciones-identidad.js';
import { comprobarEntorno, construirSandbox } from './sandbox/crear-sandbox.js';
import { RunnerLocal } from './sandbox/runner-local.js';
import { lenguajeCubierto } from './sandbox/preparar-imagen.js';
import { ErrorFirma, nivelDePruebas, SALIDA_FIRMA, vigilanteDeEjecucion } from './ciclo/entorno-pruebas.js';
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
    err(`${motivo} (etapa: "${etapa}"; --force lo omite, y queda registrado)`);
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
  if (flags['force'] !== 'true') err(`${textoCobertura(cobertura)}
--force lo omite, y queda registrado.`);
  warn(`${textoCobertura(cobertura)}
Forzado (--force): se sigue igualmente.`);
  registrarEjecucionForzada(cwd, deps, deps.fsm.currentStep(), `sin superar la comprobación de cobertura (--force): ${cobertura.problemas.map((p) => p.texto).join(' ')}`);
}

/**
 * E4-04 (ADR-98): con la tecnología decidida y la carpeta sin manifiesto, se crea el mínimo y se vuelve a detectar la
 * pila. Sin modelo. Una decisión ilegible no se juzga aquí: la detienen el arranque y la firma.
 * @param {string} cwd @param {any} deps
 */
function prepararManifiesto(cwd, deps) {
  let decision = null;
  try { decision = leerDecision(cwd); } catch { /* ilegible */ }
  const creados = prepararProyecto(cwd, decision);
  if (creados.length === 0) return;
  info(`Preparado, sin dependencias: ${creados.join(', ')} (${decision?.lenguaje})`);
  deps.stack = detectStack(cwd);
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
  if (retirado) {
    console.error(`${c.rojo('✗')} ${retirado}`);
    process.exit(SALIDA.MODO_CONFIGURACION);
  }

  // Todo lo que puede fallar antes de gastar o de cambiar nada, primero
  const etapa = deps.fsm.currentStep();
  // La etapa es de otra especificación: lo que se ejecutaría no cuenta para la activa, ni en su plan ni en su evidencia
  const ajeno = deps.fsm.cicloAjeno();
  if (ajeno && flags['force'] !== 'true') err(`${ajeno.motivo} (--force lo omite, y queda registrado)`);
  const avanza = etapa === 'tasks' && deps.fsm.availableTransitions().includes('code');
  if (etapa !== 'code' && !avanza && flags['force'] !== 'true') {
    err(`El ciclo verificado solo se ejecuta en la etapa "code" (etapa actual: "${etapa}"). Avanza con "fragua step code" o añade --force.`);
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
    if (e instanceof ErrorFirma) { console.error(`${c.rojo('✗')} ${e.message}`); process.exit(e.salida); }
    err(e instanceof Error ? e.message : String(e));
  }
  const enEquipo = nivel.nivel === 'local';
  if (nivel.aviso) warn(nivel.aviso);
  if (enEquipo && !lenguajeCubierto(deps.stack.lenguaje)) err(`El ciclo no cubre todavía proyectos en "${deps.stack.lenguaje}".`);

  const entorno = enEquipo
    ? /** @type {const} */ ({ ok: true, cli: undefined, version: '' })
    : await comprobarEntorno({ cwd, lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, runtime: config.sandbox.runtime, cli: opciones.cli });
  if (entorno.ok === false) {
    if (entorno.causa === 'proyecto') err(entorno.error);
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
  if ('aviso' in entorno && entorno.aviso) warn(entorno.aviso);   // AY-08: avisa sin bloquear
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

  const sesion   = nueva || !previa ? nuevaSesion(cwd, (dir) => guardarTareasDeSesion(dir, opciones.deSesion?.tareas ?? tareas, opciones.deSesion?.origen ?? 'tasks', tareasCerradas(cwd, deps.store.read()))) : previa;
  const dirMotor = path.join(dirMotorBase(cwd), sesion.runId);
  const sandbox  = enEquipo
    ? new RunnerLocal({ runId: sesion.runId, dirMotor, lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, timeoutMs: config.sandbox.timeout_s * 1000, salidaMaxBytes: config.sandbox.salida_max_bytes, vigilar: vigilanteDeEjecucion(cwd, deps.store.read()) })
    : construirSandbox({ cwd, runId: sesion.runId, dirMotor, cli: /** @type {any} */ (cli), lenguaje: deps.stack.lenguaje, testCmd: deps.stack.test_cmd, sandbox: config.sandbox });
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
/**
 * La sesión del ciclo, si es de la planificación vigente. Una anterior es de otra especificación: ni sus tareas ni sus puntos de
 * guardado sirven, porque los identificadores de tarea se repiten y la nueva se daría por hecha con lo que construyó la otra.
 */
function sesionVigente(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado) {
  const sesion = sesionActual(cwd);
  return sesion && typeof estado?.ciclo_desde === 'string' && !(String(sesion.creada) >= estado.ciclo_desde) ? null : sesion;
}

/** Deja en la sesión sus tareas y de dónde salieron: de la lista del proyecto (que manda al retomar) o de `--tasks`. */
function guardarTareasDeSesion(/** @type {string} */ dirMotor, /** @type {any[]} */ tareas, /** @type {'lista'|'tasks'} */ origen, /** @type {string[]} */ cerradas = []) {
  fs.mkdirSync(dirMotor, { recursive: true });
  fs.writeFileSync(path.join(dirMotor, 'tareas.json'), JSON.stringify(tareas, null, 2), 'utf8');
  fs.writeFileSync(path.join(dirMotor, 'tareas-origen.json'), JSON.stringify({ origen, cerradas }), 'utf8');
}

/** De dónde salieron las tareas de la sesión y cuáles tenía ya cerradas la lista al pedirlas. Sin la anotación (sesiones anteriores a ella) no se sabe: null. */
function origenDeSesion(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado) {
  const sesion = sesionVigente(cwd, estado);
  try {
    return sesion === null ? null : JSON.parse(fs.readFileSync(path.join(dirMotorBase(cwd), sesion.runId, 'tareas-origen.json'), 'utf8'));
  } catch {
    return null;
  }
}

function tareasDeSesion(/** @type {string} */ cwd, /** @type {Record<string, any>} */ estado) {
  const sesion = sesionVigente(cwd, estado);
  if (!sesion) return [];
  try {
    return JSON.parse(fs.readFileSync(path.join(dirMotorBase(cwd), sesion.runId, 'tareas.json'), 'utf8'));
  } catch {
    return [];
  }
}

const MOTIVOS_POR_CODIGO = {
  'FALTA-CONTEXTO': 'el agente dice que le falta información (mira el detalle)',
  'NO-PUEDO': 'el agente dice que no puede hacer la tarea (mira el detalle)',
  'ALCANCE-FUERA': 'se intentó escribir fuera de los archivos que declara la tarea (mira el detalle)',
  'PLAN-SECCION-NO-ENCONTRADA': 'la tarea cita una sección del plan que no está (mira el detalle)',
  'PLAN-SECCION-REPETIDA': 'la tarea cita un título que se repite en el plan (mira el detalle)',
  'HUMO-SIN-ORDEN': 'la tarea une servidor y pantalla y no hay prueba de humo declarada (mira el detalle)',
  'CONTEXTO-NO-CABE': 'lo que la tarea tiene que leer no cabe en el tope de contexto (mira el detalle)',
};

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

/** El gasto de la sesión en curso, en texto (E2-15). Sin sesión no hay nada que enseñar. @param {string} cwd */
function gastoDeSesion(cwd) {
  const sesion = sesionActual(cwd);
  if (!sesion) return null;
  try {
    return lectorDeGasto(cwd, path.join(dirMotorBase(cwd), sesion.runId), leerConfigCiclo(cwd).presupuesto.tope_usd);
  } catch { return null; }   // una configuración que no se lee ya se dice en su sitio
}

/** J-05: una línea por tarea terminada. @param {string} cwd */
const informarTarea = (cwd) => {
  const gasto = gastoDeSesion(cwd);
  return (/** @type {any} */ r, /** @type {number} */ n, /** @type {number} */ total) => console.log(lineaDeTarea(r, n, total, gasto?.() ?? 'sin dato'));
};

/** Explica por qué se pausó cada tarea y qué puede decidir la persona. No gasta nada. */
function informarRevision(pausadas, gasto) {
  console.log('');
  warn(`${pausadas.length} tarea(s) esperan tu decisión:`);
  for (const t of pausadas) {
    console.log(`  ${c.amarillo('⏸')} ${t.taskId}: ${MOTIVOS_POR_CODIGO[String(t.detalle ?? '').split(':')[0]] ?? MOTIVOS_LEGIBLES[t.motivo] ?? t.motivo}`);
    if (t.detalle) dim(`     ${t.detalle}`);
    if (gasto) console.log(`     Gasto acumulado: ${gasto(t.taskId)}`);
  }
  console.log('\n  Opciones:');
  console.log('    fragua resume --decision continuar [--iteraciones-extra N] [--presupuesto-extra USD]');
  dim('     (--presupuesto-extra amplía dólares; el tope de la suscripción lo subes tú en tu terminal: fragua config set suscripcion.llamadas_dia <N>)');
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

function informarAbortadas(/** @type {any} */ result) {
  for (const t of result.abortedTasks ?? []) console.log(`  ${c.amarillo('⏹')} ${t.taskId}: ${t.error}`);
  informarSinIniciar(result);
}

function informarSinIniciar(/** @type {any} */ result) {
  if (result.sinIniciar?.length > 0) dim(`  No llegaron a empezar (retómalas con fragua resume): ${result.sinIniciar.join(', ')}`);
}

/** Por qué no se aplica una decisión, y qué hacer en su lugar. */
const TEXTO_DE_RECHAZO = {
  otra_sesion: (/** @type {string} */ id, /** @type {string} */ d) => `${id} quedó en revisión en una sesión anterior y la actual es otra: «${d}» no se aplica y no se ha cambiado nada. Para rehacerla, fragua run --tasks <json con esa tarea>; para descartarla, fragua resume --decision abortar --tarea ${id}.`,
  no_escribe_codigo: (/** @type {string} */ id, /** @type {string} */ d) => `${id} está asignada a un agente que no escribe código: «${d}» no se aplica. Reasígnala en la lista de tareas y repite con «continuar»; si la hiciste tú, márcala como completada en la lista; para descartarla, fragua resume --decision abortar --tarea ${id}.`,
  nada_construido: (/** @type {string} */ id, /** @type {string} */ d) => `${id} no tiene nada construido que dar por bueno: «${d}» no se aplica. Usa «continuar» o «abortar»; si la hiciste tú, márcala como completada en la lista de tareas.`,
};

function informarNoIniciadas(/** @type {any} */ result) {
  for (const t of result.skippedTasks ?? []) console.log(`  ${c.amarillo('○')} ${t.taskId}: ${t.error}`);
}

/** @param {string} cwd @param {Record<string, any>} [flags] @param {Record<string, any>} [opciones] */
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
  if (flags['decision'] && flags['tarea'] === 'true') err('--tarea necesita el identificador de la tarea (por ejemplo --tarea T1).');

  // Las fuentes se leen aquí; qué hacer con cada tarea lo decide planDeReanudacion, en un solo sitio
  const estado = store.read();
  const sesion = sesionVigente(cwd, estado);
  const lista = /** @type {any[]} */ (cargarTareas(cwd, estado).tareas);
  const deSesion = /** @type {any[]} */ (tareasDeSesion(cwd, estado));
  const anotado = origenDeSesion(cwd, estado);
  const origen = anotado?.origen ?? null;
  // Una tarea que se pidió con `--tasks` no está hecha porque la lista ya tuviera cerrada otra con su nombre; si se cerró después, sí
  const yaCerradas = anotado?.cerradas;
  const cerradas = tareasCerradas(cwd, estado, [...lista, ...(origen === 'tasks' ? deSesion.filter((t) => !yaCerradas || yaCerradas.includes(t.id)) : [])]);
  const taskStates = log.replayTaskStates(eventosDelCiclo(log.readAll(), estado));
  /** @returns {import('./plan-de-reanudacion.js').Punto} */
  const punto = (/** @type {string} */ id) => (sesion && puntoDeTarea(cwd, sesion.runId, id)) || (taskStates.get(id)?.motivo !== 'presupuesto' && otraSesionConPuntos(cwd, sesion?.runId, id) ? 'otra_sesion' : null);
  const plan = planDeReanudacion({
    decision: flags['decision'], tarea: flags['decision'] ? flags['tarea'] : undefined, sucesos: taskStates, lista, cerradas,
    sesion: sesion ? { origen, tareas: deSesion } : null, anteriores: tareasDeOtrasSesiones(cwd, sesion?.runId, estado.ciclo_desde),
    punto, escribeCodigo: (/** @type {any} */ t) => { const def = registry.get(t.agente); return !def || escribeCodigo(t, def); },
  });
  const step = log.lastPipelineStep() ?? fsm.currentStep();

  info(`Retomando desde pipeline step: ${c.azul(step)}`);
  console.log(`  Tareas pendientes registradas: ${plan.pendientes.length}`);
  for (const t of plan.pendientes) {
    const icon = t.estado === 'fallida' ? c.rojo('✗') : c.amarillo('○');
    console.log(`  ${icon} ${t.id} — ${t.estado}${t.error ? `: ${t.error.slice(0, 80)}` : ''}`);
  }
  for (const id of plan.sinEmpezar) console.log(`  ${c.amarillo('○')} ${id} — sin empezar`);
  const nombrar = (/** @type {string} */ texto, /** @type {string[]} */ ids) => { if (ids.length > 0) dim(`  ${texto}: ${ids.join(', ')}`); };
  nombrar('Cerradas a mano en la lista de tareas; no se retoman', plan.cerradasAMano);
  nombrar('Ya no están en la lista de tareas y no se retoman', plan.retiradas);
  nombrar('Sin empezar y fuera de la última ejecución (inícialas con fragua run)', plan.fuera);
  nombrar('Pedidas en una ejecución anterior y sin empezar (si aún las quieres, fragua run --tasks <json>)', plan.olvidadas);

  if (plan.rechazo === 'tarea_desconocida') err(`No hay ninguna tarea en revisión llamada: ${flags['tarea']}`);
  const abiertas = plan.pendientes.filter((t) => t.estado !== 'omitida' && !plan.retiradas.includes(t.id));
  if (abiertas.length === 0 && plan.sinEmpezar.length === 0) {
    const omitidas = plan.pendientes.filter((t) => t.estado === 'omitida').map((t) => t.id);
    if (omitidas.length > 0) dim(`  No queda nada que retomar. Abortadas: ${omitidas.join(', ')} (para rehacerlas, fragua run).`);
    else ok(plan.fuera.length + plan.retiradas.length + plan.olvidadas.length > 0 ? 'Las tareas de la última ejecución están completadas.' : 'Todas las tareas registradas están completadas.');
    if (flags['decision']) err(SIN_NADA_QUE_DECIDIR);
    return;
  }
  if (plan.rechazo) err(SIN_NADA_QUE_DECIDIR);
  if (flags['decision'] && !DECISIONES.includes(flags['decision'])) err(`Decisión no válida: "${flags['decision']}". Opciones: ${DECISIONES.join(', ')}`);

  // Abortar lo que no llegó a pedir la decisión desde el ciclo: no hace falta entorno ni modelo
  for (const id of plan.omitir) {
    const donde = punto(id);
    const restaurado = donde === 'a_medias' && sesion ? restaurarTarea(cwd, sesion.runId, id) : null;
    const otra = donde === 'otra_sesion' ? otraSesionConPuntos(cwd, sesion?.runId, id) : null;
    log.append('ciclo:revision_decidida', { decision: 'abortar', motivo: taskStates.get(id)?.motivo, ...(restaurado ? { restaurado } : {}) }, { taskId: id, quien: actorActual() });
    log.append('task_skipped', { taskId: id, motivo: 'abortada', error: 'Abortada por decisión humana' }, { taskId: id });
    console.log(`  ${c.amarillo('⏹')} ${id}: abortada${restaurado ? '; los archivos se restauraron' : otra ? `. Quedó a medias en una sesión anterior y sus archivos NO se han restaurado: el respaldo está en .sdd/motor/${otra}/respaldo` : '; no había empezado'}`);
  }
  for (const r of plan.rechazadas) warn(TEXTO_DE_RECHAZO[r.porque](r.id, flags['decision']));
  if (plan.sinDefinicion.length > 0) warn(`No se encontró la definición de: ${plan.sinDefinicion.join(', ')}. Siguen pendientes: ejecútalas con fragua run --tasks <json> o, si ya no las quieres, añádelas como omitidas a la lista de tareas.`);
  nombrar(flags['decision'] === 'abortar' ? 'Con «abortar» no se inicia nada más; siguen pendientes' : 'No se inician mientras haya tareas esperando tu decisión', plan.enEspera);

  if (plan.ejecutar.length === 0) {
    // Lo rechazado sigue en revisión; pedir otra cosa no la ha cambiado
    if (plan.rechazadas.length > 0) process.exit(1);
    if (plan.enRevision.length > 0) {
      informarRevision(plan.enRevision, gastoDeSesion(cwd));
      process.exit(SALIDA.REVISION);
    }
    if (plan.sinDefinicion.length > 0) process.exit(1);
    return;
  }
  const decision = flags['decision'] ? {
    decision: flags['decision'], taskIds: plan.aplicar,
    iteracionesExtra: Number(flags['iteraciones-extra']) || undefined,
    presupuestoExtra: Number(flags['presupuesto-extra']) || undefined,
  } : undefined;
  const { sinDefinicion } = plan;
  const sinDecision = plan.enRevision;
  const tareasParaCorrer = plan.ejecutar;

  console.log(`\n🔄 Relanzando ${tareasParaCorrer.length} tarea(s)...`);

  const telemetria = crearTelemetria({ comando: 'resume', cwd });
  const motor = await prepararCiclo(cwd, flags, deps, apiKey, false, tareasParaCorrer, { ...opciones, observar: telemetria?.observar, deSesion: { tareas: lista, origen: 'lista' } });
  // Sin decisiones que aplicar dentro del ciclo (la tarea se paró antes de empezar), la ampliación del tope se hace aquí
  if (decision?.presupuestoExtra && decision.taskIds.length === 0) motor.ciclo.libro.guardarTope(libroDelCiclo(motor).presupuesto.tope_usd + Math.max(0, decision.presupuestoExtra));
  // E1-02: el orquestador mira en el libro del ciclo si el tope ya está alcanzado antes de iniciar cada tarea
  const orch  = new Orchestrator(registry, fsm, log, store, { cwd, stopOnFailure: false, ciclo: motor.ciclo, libro: libroDelCiclo(motor), decision, cerradas, conocidas: [...lista, ...deSesion].map((t) => t.id), alTerminarTarea: informarTarea(cwd) });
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
    informarAbortadas(result);
    informarRevision(pausadas, gastoDeSesion(cwd));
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
  } else {
    informarNoIniciadas(result);
    warn(`${result.failedTasks.length} fallidas y ${result.skippedTasks.length} sin iniciar.`);
    process.exit(1);
  }
}

/** @param {string} cwd @param {Record<string, any>} flags @param {Record<string, any>} [opciones] */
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
    if (!Array.isArray(tasks) || tasks.length === 0) err('--tasks debe ser una lista JSON con al menos una tarea. Para ejecutar la lista del proyecto, quita --tasks.');
  }

  const deLaLista = tasks.length === 0;
  if (deLaLista) {
    const cargadas = cargarTareas(cwd, store.read());
    tasks = cargadas.tareas;
    if (cargadas.origen) dim(`  Tareas leídas de ${path.relative(cwd, cargadas.origen)}`);
  }

  if (tasks.length === 0) {
    err('No hay tareas para ejecutar. Usa --tasks <archivo.json> o genera las tareas con /sdd.tareas.');
  }
  exigirCobertura(cwd, flags, deps, flags['tasks'] ? tasks : []);
  prepararManifiesto(cwd, deps);

  const telemetria = crearTelemetria({ comando: 'run', cwd });
  const motor = await prepararCiclo(cwd, flags, deps, apiKey, true, tasks, { ...opciones, observar: telemetria?.observar, deSesion: { tareas: tasks, origen: deLaLista ? 'lista' : 'tasks' } });
  const orch = new Orchestrator(registry, fsm, log, store, {
    cwd,
    stopOnFailure: flags['stop-on-failure'] !== 'false',
    ciclo: motor.ciclo,
    libro: libroDelCiclo(motor),
    cerradas: tareasCerradas(cwd, store.read(), tasks),
    conocidas: /** @type {any[]} */ (cargarTareas(cwd, store.read()).tareas).map((t) => t.id),
    alTerminarTarea: informarTarea(cwd),
  });

  const hechas = log.replayTaskStates(eventosDelCiclo(log.readAll(), store.read()));
  const repetidas = tasks.map((/** @type {any} */ t) => t.id).filter((/** @type {string} */ id) => hechas.get(id)?.estado === 'completada');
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
    informarSinIniciar(result);
    informarRevision(result.pausedTasks.map(t => ({ taskId: t.taskId, motivo: t.ciclo?.revision?.motivo, detalle: t.ciclo?.revision?.detalle })), gastoDeSesion(cwd));
    process.exit(SALIDA.REVISION);
  }
  informarAbortadas(result);
  if (repetidas.length > 0) dim(`  Ya estaban completadas en este ciclo y no se han repetido: ${repetidas.join(', ')}`);
  if (result.ok) {
    ok(`Pipeline completado: ${result.completedTasks.length} tareas en ${(result.totalDurationMs / 1000).toFixed(1)}s`);
  } else {
    for (const t of result.failedTasks) {
      console.log(`  ${c.rojo('✗')} ${t.taskId} (${t.agente}): ${t.error?.slice(0, 120) ?? 'sin detalle'}`);
    }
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

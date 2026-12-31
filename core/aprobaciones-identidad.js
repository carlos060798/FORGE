/**
 * aprobaciones-identidad.js — Aprobaciones con identidad, hash del artefacto y registro firmado
 * (spec 2026-11-06-aprobaciones-con-identidad; hallazgo C-03 de docs/informes/SEGURIDAD-CIBER.md)
 *
 * Qué hace:
 *   1. `exigirTerminal`        una aprobación exige un terminal interactivo real (stdin y stdout son TTY).
 *   2. `confirmarConCodigo`    muestra un código de un solo uso en el terminal y exige que la persona lo
 *                              teclee. El código se genera en cada intento y no se guarda en ningún sitio.
 *   3. `registrarAprobacion`   deja en `.sdd/aprobaciones.jsonl` (solo adición) quién (git config
 *                              user.email / user.name, o el usuario del SO), cuándo (ISO), qué (tipo + id)
 *                              y el SHA-256 del artefacto aprobado. Cada línea lleva un HMAC-SHA256 con la
 *                              clave local del usuario (core/estado-usuario.js, la misma de la cadena de
 *                              evidencia y de la cola de integraciones) y el HMAC de la línea anterior, así
 *                              que borrar, reordenar o editar una línea del medio se detecta.
 *   4. `comprobarDelegaciones` un artefacto con `estado: aprobado_por_delegacion` solo vale si hay un
 *                              registro verificable (firma, cadena y hash vigente del archivo).
 *   5. `firmarEvento`          firma los eventos de `fragua step --force` (motivo obligatorio).
 *
 * LÍMITE (dicho sin adornos). El agente de código corre con el MISMO usuario del sistema operativo que la
 * persona. Esa clave HMAC es un archivo que ese usuario puede leer, así que un proceso con sus permisos
 * puede, en teoría, (a) leer la clave y fabricar registros firmados, o (b) abrir un seudoterminal
 * (pty), leer el código en pantalla y teclearlo. NO hay separación criptográfica total entre «la persona» y
 * «el agente» mientras compartan usuario del SO. Lo que sí consigue esta mitigación:
 *   - un agente que ejecuta `fragua aprobar` desde una herramienta sin terminal (el caso normal de Claude
 *     Code, scripts, CI) es rechazado; no existe ninguna opción para saltarse el terminal;
 *   - el humano ve y teclea un código: una aprobación accidental o automática por flujo es imposible;
 *   - lo aprobado queda atribuido, fechado y atado al hash del archivo: cambiar el archivo después
 *     invalida la aprobación y editar el registro a mano rompe la firma;
 *   - el truncado de las ÚLTIMAS líneas del registro no se detecta (como en la cadena de evidencia).
 * Cerrar el límite de verdad exige guardar la clave fuera del alcance del agente: llavero del SO (DPAPI en
 * Windows, Keychain en macOS) o firma asimétrica con una clave que pida confirmación. Es una decisión
 * futura (ADR); aquí NO se implementa. Sin dependencias nuevas, sin red.
 */

import { appendFileSync, lstatSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { rutaDePrograma } from './programas.js';
import { userInfo } from 'node:os';
import { resolve } from 'node:path';
import { actorActual, deQuien } from './actor.js';
import { claveLocal, directorioDeEstado, existeEstado, firmar, firmaValida } from './estado-usuario.js';
import { ARCHIVO_REGISTRO, TIPOS, VERSION_REGISTRO, buscarAprobacion, hashDeArchivo, leerRegistro, rutaRegistro, specActivaDeEstado, specDeEstado, verificarAprobacionDeSpec } from './aprobaciones-registro.js';
import { ErrorIdentidad, confirmarConCodigo, exigirTerminal, generarCodigo, leerLineaDeTerminal } from './confirmacion-persona.js';
import { diferenciasDeEjecucion, leerEjecucion } from './aprobacion-ejecucion.js';
import { leerConfirmacion, ofertaDeConfirmacion } from './tareas-hechas.js';
import { leerEstadoProyecto } from './state-store.js';
import { diferenciasDeFirma, leerFirma } from './aprobacion-firma.js';

export { ARCHIVO_REGISTRO, TIPOS, VERSION_REGISTRO, buscarAprobacion, hashDeArchivo, leerRegistro, specActivaDeEstado, specDeEstado, verificarAprobacionDeSpec };
export { ErrorIdentidad, confirmarConCodigo, exigirTerminal, generarCodigo, leerLineaDeTerminal };
export { comprobarDelegaciones, sha256De } from './aprobaciones-registro.js';
export const MIN_MOTIVO = 10;

/** @typedef {import('./aprobaciones-registro.js').Entorno} Entorno */
/** @typedef {import('./aprobaciones-registro.js').Quien} Quien */
/** @typedef {import('./aprobaciones-registro.js').Registro} Registro */

// ── Identidad y hash ────────────────────────────────────────────────────────────────────────

/**
 * Quién aprueba: `git config user.email` / `user.name`; si no hay, el usuario del SO (siempre se anota).
 * @param {string} cwd @param {(cmd: string, args: string[], o: any) => string} [ejecutar]
 * @returns {Quien}
 */
export function identidadDelAprobador(cwd, ejecutar = (c, a, o) => execFileSync(rutaDePrograma(c, { proyecto: cwd }), a, o)) {
  /** @param {string} clave */
  const git = (clave) => {
    try {
      const v = String(ejecutar('git', ['config', '--get', clave], { cwd, encoding: 'utf8', timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'] })).trim();
      return v === '' ? null : v.replace(/[\p{Cc}\p{Cf}]/gu, ' ').slice(0, 200);
    } catch { return null; }
  };
  let usuarioSO = 'desconocido';
  try { usuarioSO = userInfo().username || usuarioSO; } catch { /* sin usuario */ }
  return { email: git('user.email'), nombre: git('user.name'), usuarioSO };
}

/**
 * Añade una aprobación al registro (solo adición). Quien llama ya comprobó TTY y código.
 * @param {string} cwd
 * @param {{ tipo: 'spec'|'delegacion'|'modo', id: string, artefacto: string, sha256: string, quien: Quien, motivo?: string, ejecucion?: import('./aprobacion-ejecucion.js').Huella }} d
 * @param {{ env?: Entorno, ahora?: Date }} [o]
 * @returns {Registro}
 */
export function registrarAprobacion(cwd, d, o = {}) {
  const env = o.env ?? process.env;
  if (!TIPOS.includes(d.tipo)) throw new ErrorIdentidad('tipo_no_valido', `Tipo de aprobación no válido: ${d.tipo}`);
  if (!/^[0-9a-f]{64}$/.test(d.sha256)) throw new ErrorIdentidad('hash_no_valido', 'Falta el hash del artefacto aprobado.');
  const ruta = rutaRegistro(cwd);
  try {
    const st = lstatSync(ruta);
    if (!st.isFile() || st.isSymbolicLink()) throw new ErrorIdentidad('registro_no_normal', `${ARCHIVO_REGISTRO} no es un archivo normal; no se escribe.`);
    if (st.nlink > 1) throw new ErrorIdentidad('registro_no_normal', `${ARCHIVO_REGISTRO} es un enlace duro; no se escribe.`);
  } catch (e) { if (e instanceof ErrorIdentidad) throw e; }
  const previo = leerRegistro(cwd, env);
  if (previo.errores.length > 0) {
    throw new ErrorIdentidad('registro_roto', `${ARCHIVO_REGISTRO} no es íntegro (${previo.errores[0]}); no se añade nada encima. Revísalo antes.`);
  }
  const clave = claveLocal(directorioDeEstado(cwd, env));
  const ultimo = previo.registros.at(-1);
  const sin = {
    version: VERSION_REGISTRO, tipo: d.tipo, id: d.id, artefacto: d.artefacto, sha256: d.sha256, quien: d.quien,
    ...(typeof d.motivo === 'string' ? { motivo: d.motivo } : {}),
    ...(d.tipo === 'spec' && d.ejecucion !== undefined ? { ejecucion: d.ejecucion } : {}),
    cuando: (o.ahora ?? new Date()).toISOString(), anterior: ultimo?.hmac ?? null,
  };
  const registro = /** @type {Registro} */ ({ ...sin, hmac: firmar(clave, sin) });
  appendFileSync(ruta, `${JSON.stringify(registro)}\n`, { encoding: 'utf8', flag: 'a' });
  return registro;
}

// ── Firma única (E3-07) ─────────────────────────────────────────────────────────────────────

const MAX_CAMBIOS = 12;

/**
 * Por qué la firma única ya no cubre lo que hay, o `null`. Solo opina si la ÚLTIMA aprobación de la especificación la
 * lleva (`ejecucion.firma`): sin ninguna aprobación decide la puerta de la spec, y con una anterior a la firma única
 * todo sigue como antes. Manda la última: volver a un contenido firmado antes no revive aquella firma.
 * @param {string} cwd @param {Record<string, any>} estado @param {Entorno} [env]
 * @param {{ tareas?: any[], soloDocumentos?: boolean }} [o]  `soloDocumentos`: especificación, plan, constitución y diseño (al cerrar)
 * @returns {{ motivo: string, orden: string }|null}  `orden`: la que la persona escribe en su terminal para volver a firmar
 */
export function motivoDeFirma(cwd, estado, env = process.env, o = {}) {
  if (!specActivaDeEstado(estado) && !estado?.spec_draft_path) return null;
  const { ruta, id } = specDeEstado(cwd, estado);
  const ultima = leerRegistro(cwd, env).registros.filter((r) => r.tipo === 'spec' && r.id === id).at(-1);
  const firmada = ultima?.ejecucion?.firma;
  if (!ultima?.ejecucion || !firmada) return null;
  const archivo = ultima.ejecucion.archivo?.ruta;
  const orden = `fragua aprobar spec${archivo ? ` --tasks ${/\s/.test(archivo) ? `"${archivo}"` : archivo}` : ''}`;
  const di = (/** @type {string[]} */ cambios) => {
    if (cambios.length === 0) return null;
    const resto = cambios.length > MAX_CAMBIOS ? `; y ${cambios.length - MAX_CAMBIOS} cambios más` : '';
    return { motivo: `Cambió desde que firmaste: ${cambios.slice(0, MAX_CAMBIOS).join('; ')}${resto}.`, orden };
  };
  const activa = specActivaDeEstado(estado);
  if (activa && resolve(ruta) !== resolve(cwd, '.sdd', 'especificaciones', String(activa), 'spec.md')) {
    return { motivo: 'El estado apunta a un borrador distinto de la especificación activa (quita spec_draft_path de .sdd/estado.json).', orden };
  }
  let sha = null;
  try { sha = hashDeArchivo(cwd, ruta); } catch { sha = null; }
  const spec = sha === ultima.sha256 ? [] : ['la especificación (cambiada)'];
  const entorno = /** @type {NodeJS.ProcessEnv} */ (env);
  try {
    if (o.soloDocumentos) return di([...spec, ...diferenciasDeFirma(firmada, leerFirma(cwd, estado, entorno), { soloDocumentos: true })]);
    const actual = leerEjecucion(cwd, { estado, firma: true, env: entorno }).huella;
    return di([...spec, ...diferenciasDeEjecucion(ultima.ejecucion, actual, { aislado: true, ...(o.tareas ? { tareas: o.tareas } : {}) })]);
  } catch (e) {
    return { motivo: `No se puede comprobar lo que firmaste: ${e instanceof Error ? e.message : e}`, orden };
  }
}

/** Etapas a las que solo se llega con la spec aprobada (hallazgos C-01/C-03/C-05, spec aprobacion-verificable-en-todos-los-caminos). */
export const ETAPAS_CON_SPEC_APROBADA = Object.freeze(['plan', 'tasks', 'code', 'done']);
const ETAPAS_ANTERIORES = Object.freeze(['idea', 'discovery', 'ir', 'design', 'spec']);

/**
 * Puerta de ejecución: si el proyecto está en `plan` o más allá, exige el registro firmado y vigente de la spec, sin
 * fiarse de `spec_aprobado` ni de `pipeline_step` (ambos los puede escribir cualquiera con acceso a estado.json).
 * Falla cerrado: una etapa desconocida se trata como posterior a la spec.
 * @param {string} cwd @param {Record<string, any>} estado @param {unknown} etapa  la etapa vigente (p. ej. `fsm.currentStep()`) @param {Entorno} [env]
 * @returns {string|null}  el motivo del rechazo, o null si puede seguir
 */
export function motivoSinAprobacionParaEjecutar(cwd, estado, etapa, env = process.env) {
  if (typeof etapa === 'string' && ETAPAS_ANTERIORES.includes(etapa)) return null;
  return verificarAprobacionDeSpec(cwd, estado ?? {}, env);
}

// ── Aprobación completa (todo menos el efecto sobre estado.json) ────────────────────────────

/**
 * Decisión D1: la persona dice qué tareas ya terminadas siguen valiendo con lo que firma ahora. Sin terminadas no pregunta.
 * @param {Parameters<typeof aprobarConIdentidad>[0]} o @param {any} huella
 */
async function confirmarTareasHechas(o, huella) {
  let oferta;
  try { oferta = ofertaDeConfirmacion(o.cwd, leerEstadoProyecto(o.cwd), o.id, huella, o.env ?? process.env); } catch (e) {
    throw new ErrorIdentidad('ejecucion_ilegible', `No se puede saber qué tareas están terminadas, así que no se aprueba nada: ${e instanceof Error ? e.message : e}`);
  }
  const { ofrecidas, cambiadas } = oferta;
  if (cambiadas.length > 0) o.escribir(`\nTareas terminadas que cambiaron desde entonces (no cuentan; las rehace «fragua run»): ${cambiadas.join(', ')}\n`);
  if (ofrecidas.length === 0) return cambiadas.length > 0 ? { confirmadas: {}, descartadas: [] } : null;
  const ids = ofrecidas.map((t) => t.id);
  o.escribir(`\nTareas ya terminadas: ${ids.join(', ')}\n  Las que no confirmes las rehace «fragua run» (llama al modelo y gasta).\n`);
  const respuesta = leerConfirmacion(await o.leerLinea('¿Cuáles siguen valiendo? (todas, ninguna o sus identificadores): '), ids);
  if (respuesta.ok === false) throw new ErrorIdentidad('confirmacion_no_valida', respuesta.motivo);
  return {
    confirmadas: Object.fromEntries(ofrecidas.filter((t) => respuesta.confirmadas.includes(t.id)).map((t) => [t.id, t.definicion])),
    descartadas: ids.filter((id) => !respuesta.confirmadas.includes(id)),
  };
}

/**
 * Flujo de una aprobación humana: terminal real → vista de lo que se aprueba → código → registro.
 * Las dependencias de entrada/salida se inyectan para poder probarlo sin un terminal; el CLI usa las reales.
 * @param {Object} o
 * @param {string} o.cwd
 * @param {'spec'|'delegacion'|'modo'} o.tipo
 * @param {string} o.id
 * @param {string} o.artefacto        ruta relativa al proyecto
 * @param {string} o.sha256
 * @param {string} [o.motivo]        solo bajadas de modo
 * @param {string} [o.archivoTareas] solo specs: archivo aparte cuyas tareas se aprueban también
 * @param {(lectura: ReturnType<typeof leerEjecucion>) => { resumen: string, exacto: string }} [o.enClaro]  solo specs: el resumen para quien
 *   no programa y la especificación entera. Cambia lo que se enseña primero; lo que se firma es lo mismo
 * @param {string} [o.suelta]        solo specs: lo que se firma sin plan ni tareas (un defecto, core/defecto/), en vez del resumen de lo que se
 *   construiría. No cubre ninguna tarea: si después aparece un plan o una, hay que volver a firmar
 * @param {{ isTTY?: boolean }} o.stdin
 * @param {{ isTTY?: boolean }} o.stdout
 * @param {(pregunta: string) => Promise<string>} o.leerLinea
 * @param {(t: string) => void} o.escribir
 * @param {string} [o.codigo]          solo pruebas
 * @param {Entorno} [o.entornoDeQuien]  de dónde sale quién lo ejecuta, si no es `env`; `env` dice además dónde se guarda el registro
 * @param {Entorno} [o.env]
 * @param {Date} [o.ahora]
 * @param {(cwd: string) => Quien} [o.identidad]
 * @returns {Promise<Registro>}
 */
export async function aprobarConIdentidad(o) {
  // Un agente con un terminal simulado podría leer el código y teclearlo: si el entorno lo declara, se niega antes
  const actor = actorActual(o.entornoDeQuien ?? o.env ?? process.env);
  if (actor.tipo !== 'persona') throw new ErrorIdentidad('exige_persona', `Aprobar lo decide una persona y esto lo ejecuta ${deQuien(actor)}. No se ha aprobado nada.\n  Qué hacer: que la persona abra su terminal en esta carpeta y ejecute ella la misma orden.`);
  exigirTerminal(o.stdin, o.stdout);
  const quien = (o.identidad ?? identidadDelAprobador)(o.cwd);
  const cabecera = `\nVas a aprobar (${o.tipo}): ${o.id}\n  Archivo: ${o.artefacto}\n  SHA-256: ${o.sha256}\n  Como:    ${quien.nombre ?? '(sin user.name)'} <${quien.email ?? 'sin user.email'}> · usuario del SO: ${quien.usuarioSO}\n`;
  const claro = o.tipo === 'spec' ? o.enClaro : undefined;
  if (!claro) o.escribir(cabecera);
  if (typeof o.motivo === 'string') o.escribir(`  Motivo:  ${o.motivo}\n`);
  // Se registra exactamente lo que la persona acaba de leer: si cambia mientras teclea, la huella queda atrás y no se ejecuta
  let ejecucion;
  let exacto = '';
  if (o.tipo === 'spec') {
    try {
      const leer = () => leerEjecucion(o.cwd, { firma: true, ...(o.suelta === undefined ? {} : { estado: { spec_activa: o.id } }), env: /** @type {NodeJS.ProcessEnv|undefined} */ (o.env), ...(o.archivoTareas === undefined ? {} : { archivoTareas: o.archivoTareas }) });
      const leida = leer();
      if (claro) {
        const vista = claro(leida);
        // El resumen lee también otros archivos: lo que se firma tiene que ser lo mismo que se resumió
        if (JSON.stringify(leer().huella) !== JSON.stringify(leida.huella) || hashDeArchivo(o.cwd, resolve(o.cwd, o.artefacto)) !== o.sha256) throw new Error('algo cambió mientras se preparaba el resumen. Vuelve a ejecutar la orden.');
        exacto = `${cabecera}\n${vista.exacto}\n\n${leida.resumen}\n`;
        o.escribir(`\n${vista.resumen}\n\nFirmas como: ${quien.nombre ?? quien.usuarioSO}${quien.email ? ` <${quien.email}>` : ''}\n`);
      } else o.escribir(`\n${o.suelta ?? leida.resumen}\n`);
      ejecucion = o.suelta === undefined ? leida.huella : { ...leida.huella, tareas: {} };
    } catch (e) {
      throw new ErrorIdentidad('ejecucion_ilegible', `No se puede leer lo que se ejecutaría, así que no se aprueba nada: ${e instanceof Error ? e.message : e}`);
    }
    const hechas = o.suelta === undefined ? await confirmarTareasHechas(o, ejecucion) : null;
    if (hechas) ejecucion = { ...ejecucion, tareas_hechas: hechas };
  }
  const codigo = o.codigo ?? generarCodigo();
  // Pedir el texto exacto no gasta el intento: se enseña y se vuelve a preguntar por el mismo código
  const leerLinea = claro ? async (/** @type {string} */ pregunta) => {
    let dado = await o.leerLinea(pregunta);
    while (/^\s*[«"']?texto[»"']?\s*$/i.test(String(dado))) {
      o.escribir(`${exacto}\nEse es el texto exacto. Si estás de acuerdo, teclea el código: ${codigo}\n`);
      dado = await o.leerLinea(pregunta);
    }
    return dado;
  } : o.leerLinea;
  await confirmarConCodigo({ escribir: o.escribir, leerLinea, codigo });
  return registrarAprobacion(o.cwd, { tipo: o.tipo, id: o.id, artefacto: o.artefacto, sha256: o.sha256, quien, ...(typeof o.motivo === 'string' ? { motivo: o.motivo } : {}), ...(ejecucion ? { ejecucion } : {}) }, { env: o.env, ahora: o.ahora });
}

// ── Eventos firmados (step --force) ─────────────────────────────────────────────────────────

/**
 * Firma un evento con la clave local. Crea la clave si no existe.
 * @param {string} cwd @param {Record<string, unknown>} payload @param {Entorno} [env] @returns {string}
 */
export function firmarEvento(cwd, payload, env = process.env) {
  return firmar(claveLocal(directorioDeEstado(cwd, env)), payload);
}

/**
 * Comprueba la firma de un evento `pipeline_step_forzado`.
 * @param {string} cwd @param {{ payload?: Record<string, any> }} evento @param {Entorno} [env]
 */
export function eventoForzadoValido(cwd, evento, env = process.env) {
  const { firma, ...resto } = evento?.payload ?? {};
  if (!existeEstado(cwd, env)) return false;
  return firmaValida(claveLocal(directorioDeEstado(cwd, env)), resto, firma);
}

/** Lee `--motivo "x"` o `--motivo=x`. @param {string[]} args @returns {string|null} */
export function motivoDeArgs(args) {
  const i = args.findIndex((a) => a === '--motivo' || a.startsWith('--motivo='));
  if (i === -1) return null;
  const v = args[i].includes('=') ? args[i].split('=').slice(1).join('=') : (args[i + 1] ?? '');
  return v.trim() === '' ? null : v.trim();
}

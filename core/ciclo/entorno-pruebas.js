// @ts-check
/**
 * entorno-pruebas.js — Dónde corren las pruebas del ciclo: lo elige la persona en su especificación (ADR-65)
 *
 * La cabecera de `spec.md` admite `pruebas_en: equipo | docker`. La elección «equipo» baja una protección, así que
 * solo se obedece si la spec tiene la aprobación firmada y vigente: queda dentro del hash que la persona firma en su
 * terminal. El archivo de configuración (`sandbox.requerido`) y los modos de riesgo que exigen contenedor mandan.
 * La misma aprobación lleva la huella de la configuración, las tareas y las órdenes de prueba: si algo de eso cambia,
 * en el equipo no se ejecuta nada hasta volver a aprobar (ADR-66).
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { diferenciasDeEjecucion, leerEjecucion } from '../aprobacion-ejecucion.js';
import { hashDeArchivo, leerRegistro, motivoDeFirma, specActivaDeEstado, specDeEstado, verificarAprobacionDeSpec } from '../aprobaciones-identidad.js';
import { leerTextoDeConfig } from '../config-proyecto.js';
import { leerModoDeYaml } from '../modos/lector.js';
import { resolverModo } from '../modos/resolver.js';
import { exigeAislamiento, leerSeccion } from './config.js';

export const CAMPO = 'pruebas_en';
export const VALORES = Object.freeze(['equipo', 'docker']);

export const AVISO_LOCAL = 'Pruebas en tu equipo, sin aislamiento: el código que escribe el modelo se ejecuta con tus permisos. '
  + 'Lo elegiste en la especificación (pruebas_en: equipo). Para aislarlo, pon pruebas_en: docker y vuelve a aprobarla.';

/**
 * La elección escrita en la cabecera de la spec. `null` si no la declara. Un valor que no se entiende es un error:
 * no puede acabar en silencio en una u otra opción.
 * @param {string} texto  contenido de spec.md
 * @returns {'equipo'|'docker'|null}
 */
export function pruebasEnDeTexto(texto) {
  const cabecera = /^﻿?---\r?\n([\s\S]*?)\r?\n---/.exec(texto)?.[1];
  if (cabecera === undefined) return null;
  const lineas = cabecera.split(/\r?\n/).filter((l) => /^["']?pruebas_en["']?\s*:/.test(l));
  if (lineas.length === 0) return null;
  if (lineas.length > 1) throw new Error(`La especificación declara ${CAMPO} más de una vez. Deja una sola línea.`);
  const valor = lineas[0].slice(lineas[0].indexOf(':') + 1).replace(/\s+#.*$/, '').trim().replace(/^(["'])(.*)\1$/, '$2');
  if (!VALORES.includes(valor)) {
    throw new Error(`${CAMPO}: «${valor}» no se entiende en la cabecera de la especificación. Valores: ${VALORES.join(' | ')}.`);
  }
  return /** @type {'equipo'|'docker'} */ (valor);
}

/**
 * Frase que lee la persona antes de aprobar.
 * @param {'equipo'|'docker'|null} valor
 */
export function describirEleccion(valor) {
  if (valor === 'equipo') return `Pruebas: en tu equipo, sin aislamiento (${CAMPO}: equipo). El código que escriba el modelo se ejecutará con tus permisos.`;
  if (valor === 'docker') return `Pruebas: aisladas en Docker (${CAMPO}: docker). Hace falta Docker en marcha.`;
  return `Pruebas: aisladas en Docker (la especificación no declara ${CAMPO}). Hace falta Docker en marcha.`;
}

/** @param {string} cwd @param {Record<string, any>} estado @returns {'equipo'|'docker'|null} */
function eleccionDeLaSpec(cwd, estado) {
  if (!specActivaDeEstado(estado) && !estado?.spec_draft_path) return null;
  const { ruta } = specDeEstado(cwd, estado);
  if (!existsSync(ruta)) return null;
  return pruebasEnDeTexto(readFileSync(ruta, 'utf8'));
}

const REAPROBAR = 'Revísalo y, si lo quieres así, vuelve a aprobar en tu terminal: fragua aprobar spec';
/** Código de salida propio de «lo firmado cambió» (E3-07). */
export const SALIDA_FIRMA = 17;

export class ErrorFirma extends Error {
  /** @param {string} mensaje */
  constructor(mensaje) {
    super(mensaje);
    this.name = 'ErrorFirma';
    this.salida = SALIDA_FIRMA;
  }
}
const MAX_CAMBIOS = 12;

/** La última decisión registrada sobre la especificación que nombra el estado. @param {string} cwd @param {Record<string, any>} estado @param {NodeJS.ProcessEnv} env */
function ultimaAprobacion(cwd, estado, env) {
  const { id } = specDeEstado(cwd, estado);
  return leerRegistro(cwd, env).registros.filter((r) => r.tipo === 'spec' && r.id === id).at(-1) ?? null;
}

/**
 * Por qué una aprobación ya no cubre lo que se ejecutaría. `null`: lo cubre.
 * @param {string} cwd @param {Record<string, any>} estado @param {import('../aprobaciones-identidad.js').Registro|null} aprobacion
 * @param {{ soloEntorno?: boolean, tareas?: any[], env?: NodeJS.ProcessEnv }} [o]
 * @returns {string|null}
 */
function motivoDeHuella(cwd, estado, aprobacion, o = {}) {
  if (!aprobacion?.ejecucion) {
    return 'Tu aprobación es del formato anterior: no cubre la configuración, las tareas ni las órdenes de prueba.';
  }
  const firma = !o.soloEntorno && Boolean(aprobacion.ejecucion.firma);
  const cambios = diferenciasDeEjecucion(aprobacion.ejecucion, leerEjecucion(cwd, { estado, firma, env: o.env }).huella, o);
  if (cambios.length === 0) return null;
  const resto = cambios.length > MAX_CAMBIOS ? `; y ${cambios.length - MAX_CAMBIOS} cambios más` : '';
  return `Cambió desde que aprobaste: ${cambios.slice(0, MAX_CAMBIOS).join('; ')}${resto}.`;
}

/**
 * Para `fragua aprobar spec`: qué dejó atrás la aprobación vigente de una spec que pide el equipo. `null`: nada.
 * @param {string} cwd @param {Record<string, any>} estado @param {NodeJS.ProcessEnv} [env]
 * @returns {string|null}
 */
export function huellaAtrasada(cwd, estado, env = process.env) {
  if (eleccionDeLaSpec(cwd, estado ?? {}) !== 'equipo') return motivoDeFirma(cwd, estado ?? {}, env)?.motivo ?? null;
  return motivoDeHuella(cwd, estado ?? {}, ultimaAprobacion(cwd, estado ?? {}, env), { env });
}

/**
 * La comprobación que el ejecutor del equipo repite antes de cada tanda de pruebas: la configuración y las órdenes de
 * prueba contra lo aprobado al empezar.
 * @param {string} cwd @param {Record<string, any>} estado @param {NodeJS.ProcessEnv} [env]
 * @returns {() => string|null}
 */
export function vigilanteDeEjecucion(cwd, estado, env = process.env) {
  const aprobacion = ultimaAprobacion(cwd, estado ?? {}, env);
  return () => {
    let motivo;
    try { motivo = motivoDeHuella(cwd, estado ?? {}, aprobacion, { soloEntorno: true }); } catch (e) {
      motivo = `No se puede comprobar lo que aprobaste: ${e instanceof Error ? e.message : e}`;
    }
    return motivo === null ? null : `No se ejecutan las pruebas en tu equipo. ${motivo} ${REAPROBAR}`;
  };
}

/**
 * Nivel con el que debe correr el ciclo. Lanza si la spec pide el equipo y no se puede obedecer: nunca se cambia
 * de nivel sin decirlo.
 * @param {string} cwd @param {Record<string, any>} estado @param {NodeJS.ProcessEnv} [env]
 * @param {{ tareas?: any[] }} [o]  las tareas que se van a ejecutar: en el equipo, solo las que la persona aprobó
 * @returns {{ nivel: 'aislado'|'local', aviso?: string }}
 */
export function nivelDePruebas(cwd, estado, env = process.env, o = {}) {
  // E3-07: quien va a construir pasa sus tareas; lo firmado tiene que seguir igual, con Docker y en el equipo
  if (o.tareas !== undefined) {
    const firma = motivoDeFirma(cwd, estado ?? {}, env, { tareas: o.tareas });
    if (firma) throw new ErrorFirma(`No se construye nada. ${firma.motivo} Revísalo y, si lo quieres así, vuelve a firmar en tu terminal: ${firma.orden}`);
  }
  if (eleccionDeLaSpec(cwd, estado ?? {}) !== 'equipo') return { nivel: 'aislado' };

  // Un archivo que existe y no se puede leer, o una exigencia en una forma que no se entiende, detiene la orden
  const yaml = leerTextoDeConfig(cwd);
  if (exigeAislamiento(leerSeccion(yaml, 'sandbox'))) {
    return { nivel: 'aislado', aviso: `La especificación pide probar en tu equipo, pero el proyecto exige aislamiento (sandbox.requerido: true): se usa Docker.` };
  }
  const modo = leerModoDeYaml(yaml);
  const resuelto = resolverModo({ riesgo: modo.riesgo, datos: modo.datos, proyecto: {} });
  if (resuelto.exigencias.aislamiento === 'contenedor') {
    throw new Error(`El modo «${resuelto.riesgoEfectivo}» exige ejecución aislada: no admite ${CAMPO}: equipo. Pon ${CAMPO}: docker en la especificación y apruébala, o baja de modo con «fragua aprobar modo».`);
  }
  const sinAprobar = verificarAprobacionDeSpec(cwd, estado ?? {}, env);
  if (sinAprobar !== null) {
    throw new Error(`${CAMPO}: equipo solo vale con la spec aprobada por ti, y --force no lo cambia. ${sinAprobar}`);
  }
  // La elección tiene que estar en la spec que el ciclo va a implementar, no en un borrador que quedó en el estado
  const { ruta: aprobada, id } = specDeEstado(cwd, estado ?? {});
  const activa = specActivaDeEstado(estado);
  if (activa && resolve(aprobada) !== resolve(cwd, '.sdd', 'especificaciones', String(activa), 'spec.md')) {
    throw new Error(`${CAMPO}: equipo no se obedece: el estado apunta a un borrador distinto de la especificación activa. Quita spec_draft_path de .sdd/estado.json y aprueba la especificación activa.`);
  }
  // Y manda la ÚLTIMA decisión: volver a un contenido aprobado antes no revive esa aprobación
  const ultima = ultimaAprobacion(cwd, estado ?? {}, env);
  if (ultima?.sha256 !== hashDeArchivo(cwd, aprobada)) {
    throw new Error(`${CAMPO}: equipo solo vale con la spec aprobada por ti: tu última aprobación de «${id}» fue de otro contenido. Ejecuta: fragua aprobar spec`);
  }
  // Y cubre lo que se ejecutaría, no solo el texto de la spec
  const atrasada = motivoDeHuella(cwd, estado ?? {}, ultima, { env, ...(o.tareas ? { tareas: o.tareas } : {}) });
  if (atrasada !== null) throw new Error(`${CAMPO}: equipo: no se ejecuta nada. ${atrasada} ${REAPROBAR}`);
  return { nivel: 'local', aviso: AVISO_LOCAL };
}

// @ts-check
/**
 * entorno-pruebas.js — Dónde corren las pruebas del ciclo: lo elige la persona en su especificación (ADR-65)
 *
 * La cabecera de `spec.md` admite `pruebas_en: equipo | docker`. La elección «equipo» baja una protección, así que
 * solo se obedece si la spec tiene la aprobación firmada y vigente: queda dentro del hash que la persona firma en su
 * terminal. El archivo de configuración (`sandbox.requerido`) y los modos de riesgo que exigen contenedor mandan.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { hashDeArchivo, leerRegistro, specActivaDeEstado, specDeEstado, verificarAprobacionDeSpec } from '../aprobaciones-identidad.js';
import { leerModoDeYaml } from '../modos/lector.js';
import { resolverModo } from '../modos/resolver.js';
import { leerSeccion } from './config.js';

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

/**
 * Nivel con el que debe correr el ciclo. Lanza si la spec pide el equipo y no se puede obedecer: nunca se cambia
 * de nivel sin decirlo.
 * @param {string} cwd @param {Record<string, any>} estado @param {NodeJS.ProcessEnv} [env]
 * @returns {{ nivel: 'aislado'|'local', aviso?: string }}
 */
export function nivelDePruebas(cwd, estado, env = process.env) {
  if (eleccionDeLaSpec(cwd, estado ?? {}) !== 'equipo') return { nivel: 'aislado' };

  const ruta = join(cwd, '.sdd', 'sdd.config.yaml');
  const yaml = existsSync(ruta) ? readFileSync(ruta, 'utf8') : '';
  const requerido = leerSeccion(yaml, 'sandbox').requerido;
  if (requerido !== undefined && requerido !== 'true' && requerido !== 'false') {
    throw new Error(`sandbox.requerido: «${requerido}» no se entiende en .sdd/sdd.config.yaml. Valores: true | false.`);
  }
  if (requerido === 'true') {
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
  const ultima = leerRegistro(cwd, env).registros.filter((r) => r.tipo === 'spec' && r.id === id).at(-1);
  if (ultima?.sha256 !== hashDeArchivo(cwd, aprobada)) {
    throw new Error(`${CAMPO}: equipo solo vale con la spec aprobada por ti: tu última aprobación fue de otro contenido. Ejecuta: fragua aprobar spec`);
  }
  return { nivel: 'local', aviso: AVISO_LOCAL };
}

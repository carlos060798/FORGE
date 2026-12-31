// @ts-check
/**
 * defecto/cierre.js — En qué está un defecto y qué queda escrito al cerrarlo
 *
 * Usa las mismas piezas que el resto: la firma del registro de aprobaciones y el historial de cierres. No toca `.sdd/estado.json`:
 * el trabajo en curso sigue igual.
 */

import { join } from 'node:path';
import { buscarAprobacion, hashDeArchivo, motivoDeFirma } from '../aprobaciones-identidad.js';
import { motivoDeAclaracionesPendientes } from '../aclaraciones.js';
import { archivarCambio } from '../evidencia/cierre.js';
import { huellaDeContenido } from '../evidencia/contenido.js';
import { criteriosDefinidos, criteriosMalFormados, textoCriteriosMalFormados } from '../evidencia/criterios.js';
import { escribirArchivo } from '../escritura-segura.js';
import { leerCierres } from '../vigente/cierres.js';
import { leerDemostrado } from './pendiente.js';

/** @typedef {import('./documento.js').Defecto} Defecto */
/** @typedef {import('./pendiente.js').Demostrado} Demostrado */

export const rutaDe = (/** @type {string} */ id, archivo = 'spec.md') => `.sdd/especificaciones/${id}/${archivo}`;
export const huellaDelDocumento = (/** @type {string} */ cwd, /** @type {string} */ id) => hashDeArchivo(cwd, join(cwd, rutaDe(id)));

/** ¿Lo firmó una persona, y sigue siendo lo que firmó? @param {string} cwd @param {string} id @param {string} sha */
export const firmado = (cwd, id, sha) => buscarAprobacion(cwd, { tipo: 'spec', id, sha256: sha }) !== null && motivoDeFirma(cwd, { spec_activa: id }, process.env, { soloDocumentos: true }) === null;

const lf = (/** @type {string} */ t) => t.replace(/\r\n/g, '\n');

/** @param {string} cwd @returns {(d: Defecto) => 'abierto'|'falta_firma'|'cerrado'}  se lee el historial una vez para todos */
export function situaciones(cwd) {
  const { cierres } = leerCierres(cwd);
  /** @type {ReturnType<typeof huellaDeContenido>|undefined} */ let ahora;
  return (d) => {
    if (cierres.some((c) => c.spec === d.id && lf(c.documento) === lf(d.texto))) return 'cerrado';
    const listo = leerDemostrado(cwd, d.id);
    if (!listo) return 'abierto';
    ahora ??= huellaDeContenido(cwd);
    return ahora.ok && ahora.contenido === listo.contenido ? 'falta_firma' : 'abierto';
  };
}

/** Lo que falta en el documento; null si está completo. @param {string} cwd @param {Defecto} d @param {string} sha */
export function faltaEnElDocumento(cwd, d, sha) {
  const aclaraciones = motivoDeAclaracionesPendientes(cwd, join(cwd, rutaDe(d.id)), sha);
  if (aclaraciones) return aclaraciones.replace(/\nResuélvelas[\s\S]*$/, '');
  const mal = criteriosMalFormados(d.texto);
  if (mal.length > 0) return `${rutaDe(d.id)} tiene ${textoCriteriosMalFormados(mal)}`;
  return criteriosDefinidos(d.texto).length === 0 ? `${rutaDe(d.id)} no dice qué debería pasar: falta el criterio CA-001-01.` : null;
}

const enCodigo = (/** @type {string} */ t) => `\`${t.replace(/[`\p{Cc}\p{Cf}]/gu, ' ')}\``;
const lista = (/** @type {string[]} */ l, max = 10) => l.slice(0, max).map(enCodigo).join(', ') + (l.length > max ? ` y ${l.length - max} más` : '');

/** @param {Defecto} d @param {Demostrado} p @param {string} sha */
export const constanciaDe = (d, p, sha) => `# Verificación: ${d.titulo}

| Qué | Dónde |
| --- | --- |
| Defecto | \`spec.md\`, huella \`${sha.slice(0, 12)}\` |
| Pruebas que fallan sin el arreglo y pasan con él | ${lista(p.pruebas).replace(/\|/g, '\\|')} |
| Código cambiado | ${lista(p.archivos).replace(/\|/g, '\\|')} |
| Comparado con | commit \`${p.commit.slice(0, 12)}\` |
| Registro | \`${p.verificacion}\` |
| Dónde corrieron | ${p.aislada ? 'en un contenedor, sin red' : 'SIN AISLAR, en el equipo de una persona'} |
${p.avisosAceptados ? `| Avisos graves aceptados por una persona | ${p.avisosAceptados.replace(/\|/g, '\\|')} |\n` : ''}
Límite: Fragua sabe que esas pruebas fallan sin el cambio, no que midan justo este defecto. Eso lo miró quien firmó.
`;

/**
 * Escribe la constancia y archiva el cierre.
 * @param {string} cwd @param {Defecto} d @param {Demostrado} p @param {string} sha
 * @returns {{ constancia: string, cierre: string }}
 */
export function cerrarDefecto(cwd, d, p, sha) {
  const constancia = rutaDe(d.id, 'verificacion.md');
  escribirArchivo(cwd, join(cwd, constancia), constanciaDe(d, p, sha));
  const cierre = archivarCambio(cwd, { spec_activa: d.id }, { forzado: false, evidencia: { tipo: 'defecto', ...p }, suelto: true });
  if (cierre === null) throw new Error('No se pudo archivar el cierre.');
  return { constancia, cierre };
}

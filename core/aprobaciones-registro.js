/**
 * aprobaciones-registro.js — Lectura y verificación del registro firmado de aprobaciones. Solo lectura.
 *
 * Vive aparte de aprobaciones-identidad.js (que lo reexporta) para que quien solo comprueba (`fragua verificar`) no
 * arrastre con ello la firma única, y con ella los proveedores de modelo.
 */

import { createHash } from 'node:crypto';
import { readdirSync } from 'node:fs';
import { join, isAbsolute } from 'node:path';
import { leerArchivo } from './escritura-segura.js';
import { claveLocal, directorioDeEstado, existeEstado, firmaValida } from './estado-usuario.js';

/** La versión 2 añade a la aprobación de una spec la huella de lo que se ejecutaría (Huella, ver aprobacion-ejecucion.js) (ADR-66). */
export const VERSION_REGISTRO = 2;
/** Las anteriores se siguen leyendo: valen para el flujo, no para ejecutar en el equipo (core/ciclo/entorno-pruebas.js). */
const VERSIONES_LEGIBLES = new Set([1, VERSION_REGISTRO]);
export const ARCHIVO_REGISTRO = '.sdd/aprobaciones.jsonl';
export const TIPOS = Object.freeze(['spec', 'delegacion', 'modo']); // «modo»: bajada de modo de riesgo (core/modos/aprobacion.js)
export const MAX_REGISTRO_BYTES = 4 * 1024 * 1024;

/** @typedef {Record<string, string|undefined>} Entorno */
/** @typedef {{ email: string|null, nombre: string|null, usuarioSO: string }} Quien */
/**
 * @typedef {Object} Registro
 * @property {number} version
 * @property {'spec'|'delegacion'|'modo'} tipo
 * @property {string} id           identificador de lo aprobado (spec activa, o «<carpeta>/<archivo>.md»)
 * @property {string} artefacto    ruta relativa al proyecto del archivo aprobado
 * @property {string} sha256       SHA-256 del contenido del artefacto en el momento de aprobar
 * @property {Quien} quien
 * @property {string} [motivo]    solo en las bajadas de modo (tipo «modo»)
 * @property {string} cuando       ISO 8601
 * @property {any} [ejecucion]  solo tipo «spec» desde la versión 2: lo que se ejecutaría (Huella de aprobacion-ejecucion.js)
 * @property {string|null} anterior HMAC de la línea previa (null en la primera)
 * @property {string} hmac
 */

/** SHA-256 hex de un texto o buffer. @param {string|Buffer} contenido */
export const sha256De = (contenido) => createHash('sha256').update(contenido).digest('hex');

/** Hash del archivo del proyecto sin seguir enlaces; null si no existe. @param {string} cwd @param {string} rutaAbs */
export function hashDeArchivo(cwd, rutaAbs) {
  const t = leerArchivo(cwd, rutaAbs, { maxBytes: MAX_REGISTRO_BYTES });
  return t === null ? null : sha256De(t);
}

// ── Registro firmado ────────────────────────────────────────────────────────────────────────

/** @param {string} cwd */
export const rutaRegistro = (cwd) => join(cwd, '.sdd', 'aprobaciones.jsonl');

/**
 * Lee y verifica el registro. Solo lectura: no crea clave ni carpeta de estado.
 * @param {string} cwd @param {Entorno} [env]
 * @returns {{ registros: Registro[], errores: string[], existe: boolean }}
 */
export function leerRegistro(cwd, env = process.env) {
  /** @type {string|null} */
  let texto = null;
  try { texto = leerArchivo(cwd, rutaRegistro(cwd), { maxBytes: MAX_REGISTRO_BYTES }); } catch (e) {
    return { registros: [], errores: [`${ARCHIVO_REGISTRO} no se pudo leer de forma segura: ${e instanceof Error ? e.message : e}`], existe: true };
  }
  if (texto === null) return { registros: [], errores: [], existe: false };
  if (!existeEstado(cwd, env)) {
    return { registros: [], errores: [`${ARCHIVO_REGISTRO} existe pero este usuario no tiene clave local para este proyecto: no se puede verificar nada (¿otro equipo o estado borrado?)`], existe: true };
  }
  const clave = claveLocal(directorioDeEstado(cwd, env));
  /** @type {Registro[]} */
  const registros = [];
  /** @type {string[]} */
  const errores = [];
  /** @type {string|null} */
  let previo = null;
  texto.split('\n').forEach((linea, i) => {
    if (linea.trim() === '') return;
    let v;
    try { v = JSON.parse(linea); } catch { errores.push(`línea ${i + 1}: no es JSON`); return; }
    if (!v || typeof v !== 'object' || Array.isArray(v)) { errores.push(`línea ${i + 1}: forma no válida`); return; }
    const { hmac, ...sin } = v;
    if (!firmaValida(clave, sin, hmac)) { errores.push(`línea ${i + 1}: la firma no vale (editada o creada sin la clave de este usuario)`); return; }
    if ((sin.anterior ?? null) !== previo) { errores.push(`línea ${i + 1}: la cadena no encaja (falta o sobra una línea anterior)`); }
    previo = hmac;
    if (!VERSIONES_LEGIBLES.has(sin.version) || !TIPOS.includes(sin.tipo) || typeof sin.id !== 'string' || !/^[0-9a-f]{64}$/.test(String(sin.sha256))) {
      errores.push(`línea ${i + 1}: campos no válidos`); return;
    }
    registros.push(/** @type {Registro} */ (v));
  });
  return { registros, errores, existe: true };
}

/**
 * ¿Hay una aprobación verificable de `id` con ese hash? (la más reciente que coincida)
 * @param {string} cwd @param {{ tipo?: string, id: string, sha256: string }} q @param {Entorno} [env]
 */
export function buscarAprobacion(cwd, q, env = process.env) {
  const { registros, errores } = leerRegistro(cwd, env);
  if (errores.length > 0) return null;
  return [...registros].reverse().find((r) => r.id === q.id && r.sha256 === q.sha256 && (q.tipo === undefined || r.tipo === q.tipo)) ?? null;
}

/**
 * Archivo de la spec que se aprueba (el borrador indicado o el spec.md de la spec activa) y el id con el que se registra.
 * @param {string} cwd @param {Record<string, any>} estado
 * @returns {{ ruta: string, id: string }}
 */
export function specDeEstado(cwd, estado) {
  const activa = specActivaDeEstado(estado);
  const ruta = estado.spec_draft_path
    ? (isAbsolute(String(estado.spec_draft_path)) ? String(estado.spec_draft_path) : join(cwd, String(estado.spec_draft_path)))
    : join(cwd, '.sdd', 'especificaciones', String(activa), 'spec.md');
  return { ruta, id: String(activa ?? estado.spec_draft_path) };
}

/**
 * Id de la spec activa. Los comandos `/sdd.*` y los agentes escriben `especificacion_activa`; el motor, `spec_activa`:
 * los dos nombres valen, y manda el del motor si están los dos. Un solo lector para la puerta de aprobación, `fragua aprobar`
 * y la cadena de evidencia (antes leían solo `spec_activa` y un usuario real no podía aprobar ni avanzar).
 * @param {Record<string, any>|null|undefined} estado
 * @returns {string|null}
 */
export function specActivaDeEstado(estado) {
  return estado?.spec_activa ?? estado?.especificacion_activa ?? null;
}

/**
 * Puerta real de la spec: el booleano `spec_aprobado` de `.sdd/estado.json` lo puede escribir cualquiera con acceso al
 * archivo (informe REVERIFICACION-SEGURIDAD, C-03), así que pasar de `spec` a `plan` exige además el registro firmado
 * por `fragua aprobar spec` con el hash VIGENTE del archivo: si la spec cambió después de aprobarse, hay que aprobarla de nuevo.
 * @param {string} cwd @param {Record<string, any>} estado @param {Entorno} [env]
 * @returns {string|null}  el motivo del rechazo, o null si hay aprobación verificable
 */
export function verificarAprobacionDeSpec(cwd, estado, env = process.env) {
  const { ruta, id } = specDeEstado(cwd, estado);
  let sha = null;
  try { sha = hashDeArchivo(cwd, ruta); } catch { sha = null; }
  if (sha === null) return 'No se puede leer la spec para comprobar su aprobación.';
  if (buscarAprobacion(cwd, { tipo: 'spec', id, sha256: sha }, env) === null) {
    return 'La spec no tiene una aprobación registrada y vigente en .sdd/aprobaciones.jsonl (nadie la aprobó con `fragua aprobar spec` en un terminal, o el archivo cambió después). Ejecuta: fragua aprobar spec';
  }
  return null;
}

// ── aprobado_por_delegacion ─────────────────────────────────────────────────────────────────

const ESTADO_DELEGADO = /^estado:\s*["']?aprobado_por_delegacion["']?\s*(?:#.*)?$/m;

/**
 * Busca en `.sdd/especificaciones/<id>/*.md` los archivos cuya cabecera dice `estado: aprobado_por_delegacion`
 * y exige, para cada uno, un registro verificable de tipo `delegacion` con ese id y el hash VIGENTE del
 * archivo. Solo lectura.
 * @param {string} cwd @param {Entorno} [env]
 * @returns {{ ok: boolean, delegaciones: { id: string, ok: boolean, motivo?: string }[], errores: string[] }}
 */
export function comprobarDelegaciones(cwd, env = process.env) {
  const base = join(cwd, '.sdd', 'especificaciones');
  /** @type {{ id: string, ok: boolean, motivo?: string }[]} */
  const delegaciones = [];
  /** @param {string} d */
  const listar = (d) => { try { return readdirSync(d, { withFileTypes: true }); } catch { return []; } };
  const registro = leerRegistro(cwd, env);
  for (const carpeta of listar(base)) {
    if (!carpeta.isDirectory()) continue;
    for (const f of listar(join(base, carpeta.name))) {
      if (!f.isFile() || !f.name.endsWith('.md')) continue;
      const abs = join(base, carpeta.name, f.name);
      let texto = null;
      try { texto = leerArchivo(cwd, abs, { maxBytes: MAX_REGISTRO_BYTES }); } catch { continue; }
      if (texto === null) continue;
      const cabecera = /^---\r?\n([\s\S]*?)\r?\n---/.exec(texto)?.[1] ?? '';
      if (!ESTADO_DELEGADO.test(cabecera)) continue;
      const id = `${carpeta.name}/${f.name}`;
      const sha = sha256De(texto);
      if (registro.errores.length > 0) { delegaciones.push({ id, ok: false, motivo: 'el registro de aprobaciones no es íntegro o no se puede verificar' }); continue; }
      const aprobacion = [...registro.registros].reverse().find((r) => r.tipo === 'delegacion' && r.id === id);
      if (!aprobacion) delegaciones.push({ id, ok: false, motivo: `sin registro verificable: la persona debe ejecutar «fragua aprobar delegacion ${id}» en su terminal` });
      else if (aprobacion.sha256 !== sha) delegaciones.push({ id, ok: false, motivo: 'el archivo cambió después de la aprobación registrada (el hash no coincide)' });
      else delegaciones.push({ id, ok: true });
    }
  }
  return { ok: delegaciones.every((d) => d.ok), delegaciones, errores: registro.errores };
}

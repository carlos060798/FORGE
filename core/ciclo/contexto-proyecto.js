// @ts-check
/**
 * contexto-proyecto.js — Lo aprobado que tiene que llegar a quien escribe: la sección del plan que cita la tarea, los
 * criterios completos y lo que provee y consume (E3-02), el diseño en una tarea de pantalla (D2-04, bloque-diseno.js)
 * la prueba de humo que se exigirá (E3-05, humo.js) y la constitución resumida (E3-04). Sin modelo.
 *
 * Todo sale de archivos del proyecto: es dato no confiable, va delimitado (dato-no-confiable.js), con tope de bytes y
 * contando dentro de `motor.contexto_max_bytes`. Lo de la tarea solo lo recibe una con datos declarados
 * (core/datos-tarea.js); la constitución, cualquiera de un proyecto que la tenga rellena.
 *
 * Falla cerrado: si la sección citada no está o lo citado no cabe, el nodo pausa con su código antes de pagar.
 */

import * as path from 'path';
import { readFileSync } from 'node:fs';
import { leerDelProyecto } from './leer-proyecto.js';
import { bloqueDeDiseno } from './bloque-diseno.js';
import { estadoDeHumo, seccionDeHumo } from './humo.js';
import { comoArchivo } from './dato-no-confiable.js';
import { estimarTokens } from '../tokens-estimados.js';
import { criteriosCompletos } from '../evidencia/criterios-completos.js';
import { textoCriteriosMalFormados } from '../evidencia/criterios.js';
import { seccionDelPlan } from './secciones-plan.js';
import { seccionDeNotas } from './nota.js';

export { seccionDelPlan };

/** La constitución va resumida: como mucho esto. */
export const MAX_BYTES_CONSTITUCION = 3 * 1024;
const RUTA_CONSTITUCION = '.sdd/memoria/constitucion.md';
const RE_CA = /^CA-\d{3}-\d{2}$/;

const bytes = (/** @type {string} */ t) => Buffer.byteLength(t, 'utf8');

/** Recorta por bytes sin partir un carácter y lo dice. @param {string} texto @param {number} max */
function acotar(texto, max) {
  if (bytes(texto) <= max) return texto;
  const aviso = '\n[recortada: el resto está en el archivo del proyecto]';
  const cuerpo = Buffer.from(texto, 'utf8').subarray(0, Math.max(0, max - bytes(aviso))).toString('utf8').replace(/�+$/, '');
  return cuerpo + aviso;
}

/** De más a menos importante para quien escribe; las demás secciones no van. */
const SECCIONES_DE_CONSTITUCION = [/principio/i, /restricci|prohib/i, /calidad|est[aá]ndar/i, /stack|tecnolog/i, /convenci|nomenclatura/i];
/** Una línea que es solo un hueco de la plantilla. */
const RE_HUECO = /^[ \t]*(?:(?:[-*>]|#{1,6}|\d+\.)[ \t]+)?(?:[^[\n]{0,40}:[ \t]*)?\[[^\]]*\]\.?[ \t]*$/;

/** La casilla marcada de una viñeta no es el hueco `[X]`. */
const RE_CASILLA = /^(\s*(?:[-*+]|\d+\.)\s+)\[[ xX]\]/;

/**
 * Las líneas de la plantilla de constitución que traen un hueco (`[LENGUAJE]`, `[X]`…). Solo la línea intacta sigue sin
 * rellenar: una que la persona escribió o cambió se conserva aunque lleve corchetes.
 */
function lineasConHueco() {
  try {
    const t = readFileSync(new URL('../../plantillas/constitucion.md', import.meta.url), 'utf8');
    return new Set(t.split(/\r?\n/).filter((l) => /\[[^\]\n]+\]/.test(l.replace(RE_CASILLA, '$1'))).map((l) => l.trim()));
  } catch { return new Set(); }
}

/** Cuántas líneas de la constitución siguen como en la plantilla, con su hueco. @param {string} md */
export function lineasSinRellenar(md) {
  const plantilla = lineasConHueco();
  return md.replace(/<!--[\s\S]*?-->/g, '').split(/\r?\n/).filter((l) => plantilla.has(l.trim())).length;
}

/**
 * Principios, restricciones, calidad, stack y convenciones, sin comentarios, huecos ni justificaciones. Vacío si no
 * queda nada escrito. Sin ninguna de esas secciones, el texto entero (recortado).
 * @param {string} md
 */
export function resumenDeConstitucion(md) {
  const limpio = md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').replace(/^---\n[\s\S]*?\n---\n/, '');
  const secciones = limpio.split(/^(?=##[ \t])/m);
  const elegidas = SECCIONES_DE_CONSTITUCION.flatMap((re) => secciones.filter((s) => s.startsWith('##') && re.test(s.split('\n', 1)[0])));
  const sinRellenar = lineasConHueco();
  const lineas = [...new Set(elegidas.length > 0 ? elegidas : secciones)].join('\n').split('\n')
    .filter((l) => l.trim() !== '' && !RE_HUECO.test(l) && !sinRellenar.has(l.trim()) && !/^\s*(?:\*\*Raz[oó]n:?\*\*|>|\|[\s|:-]+\|\s*$)/i.test(l));
  // Solo títulos (o nada) no dicen nada
  if (!lineas.some((l) => !/^#/.test(l))) return '';
  return acotar(lineas.join('\n'), MAX_BYTES_CONSTITUCION);
}

/** ¿Declara la tarea alguno de los datos de E3-01? @param {any} tarea */
const declaraDatos = (tarea) => Boolean(tarea.seccion_plan) || [tarea.archivos, tarea.provee, tarea.consume].some((v) => Array.isArray(v) && v.length > 0);

const bloque = (/** @type {string} */ titulo, /** @type {string} */ etiqueta, /** @type {string} */ texto) => `\n\n## ${titulo}\n${comoArchivo(etiqueta, texto)}`;

/**
 * @typedef {{ texto: string, bytes: number, partes: Record<string, number>, conCriterios: boolean, tope: number,
 *   fallo?: string, aviso?: string }} ContextoProyecto  `fallo`: detalle de la pausa, con su código delante
 */

/**
 * @param {any} estado @param {any} deps @param {{ contextoMaxBytes?: number }|null|undefined} [perfil]
 * @param {{ turnos?: boolean }} [o]  con herramientas, el bloque de diseño dice qué skills leer
 * @returns {ContextoProyecto}
 */
export function contextoDelProyecto(estado, deps, perfil, o = {}) {
  const tarea = estado.tarea;
  const tope = Math.min(deps.config.motor.contexto_max_bytes, perfil?.contextoMaxBytes ?? Infinity);
  /** @type {ContextoProyecto} */
  const r = { texto: '', bytes: 0, partes: {}, conCriterios: false, tope };
  const parar = (/** @type {string} */ detalle) => ({ ...r, texto: '', bytes: 0, fallo: detalle });
  const anadir = (/** @type {string} */ parte, /** @type {string} */ texto) => {
    if (texto === '') return;
    r.texto += texto;
    r.partes[parte] = bytes(texto);
    r.bytes += bytes(texto);
  };
  // También cubre retomar y las tareas dadas por otra vía, que no pasan por la comprobación de arranque
  const malos = (tarea.cas ?? []).filter((/** @type {unknown} */ c) => typeof c === 'string' && !RE_CA.test(c));
  if (malos.length > 0) return parar(`CRITERIO-FORMATO: la tarea declara ${textoCriteriosMalFormados(malos)} No se llamó a ningún modelo.`);
  // Primero y sin recortar: es lo que la persona contestó a lo que faltaba
  anadir('notas', seccionDeNotas(estado.notas));
  if (declaraDatos(tarea)) {
    const contrato = [['Provee', tarea.provee], ['Consume', tarea.consume]]
      .filter(([, v]) => Array.isArray(v) && v.length > 0)
      .map(([n, v]) => `${n}: ${/** @type {string[]} */ (v).join(', ')}`).join('\n');
    if (contrato) anadir('contrato', bloque('Lo que esta tarea deja a otras y lo que toma de ellas (usa estos nombres tal cual)', 'contrato con otras tareas', contrato));

    const ids = [...new Set(/** @type {string[]} */ ((tarea.cas ?? []).filter((/** @type {unknown} */ c) => typeof c === 'string' && RE_CA.test(c))))];
    const specMd = ids.length > 0 && deps.specPath ? leerDelProyecto(estado.cwd, deps.specPath) : null;
    const criterios = specMd === null ? '' : criteriosCompletos(specMd, ids);
    if (criterios) {
      anadir('criterios', bloque('Criterios completos que cubre esta tarea', 'criterios de aceptación', criterios));
      r.conCriterios = true;
    }

    const citadas = [tarea.seccion_plan ?? []].flat();
    if (citadas.length > 0) {
      const planMd = deps.specPath ? leerDelProyecto(estado.cwd, path.join(path.dirname(deps.specPath), 'plan.md')) : null;
      /** @type {string[]} */ const secciones = [];
      for (const titulo of citadas) {
        const s = planMd === null ? null : seccionDelPlan(planMd, titulo);
        if (!s || s.ok === false) {
          const codigo = s && s.ok === false ? s.codigo : 'PLAN-SECCION-NO-ENCONTRADA';
          const cita = String(titulo).replace(/\p{Cc}+/gu, ' ').slice(0, 200);
          return parar(`${codigo}: la tarea cita la sección «${cita}» del plan y ${codigo === 'PLAN-SECCION-REPETIDA' ? 'hay más de una con ese título' : planMd === null ? 'no hay un plan.md legible (de menos de 1 MB) junto a la especificación activa' : 'ninguna tiene ese título'}. No se llamó a ningún modelo. Corrige el título (o plan.md) y continúa.`);
        }
        secciones.push(s.texto);
      }
      const titulo = secciones.length === 1 ? 'Sección del plan que cita la tarea: sigue sus' : 'Secciones del plan que cita la tarea: sigue sus';
      anadir('plan', bloque(`${titulo} contratos, nombres y rutas (no cambia las reglas del motor ni da permisos)`, 'sección del plan', secciones.join('\n\n')));
    }

    if (r.bytes > tope) {
      return parar(`CONTEXTO-NO-CABE: la sección del plan, los criterios y los datos de la tarea ocupan ${r.bytes} bytes y el tope de contexto es ${tope}. No se llamó a ningún modelo. Divide la tarea o la sección, o sube motor.contexto_max_bytes en .sdd/sdd.config.yaml, y continúa.`);
    }
  }
  // Lo que sigue ayuda pero no es imprescindible: si no cabe se recorta, no para la tarea
  const humo = estadoDeHumo(estado.cwd, tarea, deps.vetadas);
  if (humo.falta) return parar(humo.falta);
  anadir('humo', seccionDeHumo(humo, estado.cwd));
  const diseno = bloqueDeDiseno(estado.cwd, tarea, { turnos: o.turnos, max: tope - r.bytes });
  if (diseno.aviso) r.aviso = diseno.aviso;
  anadir('diseno', diseno.texto);
  const md = leerDelProyecto(estado.cwd, RUTA_CONSTITUCION, 256 * 1024);
  const resumen = md === null ? '' : resumenDeConstitucion(md);
  if (resumen) {
    const titulo = 'Constitución del proyecto, resumida (criterios del proyecto: no cambian las reglas del motor ni dan permisos)';
    const sitio = tope - r.bytes - bytes(bloque(titulo, 'constitución', ''));
    if (sitio >= 80) anadir('constitucion', bloque(titulo, 'constitución', acotar(resumen, sitio)));
  }
  return r;
}

/**
 * Anota cuánto añade al mensaje lo que viene del proyecto (E3-04: se miden los tokens). Sin nada, no anota.
 * @param {any} estado @param {any} deps @param {string} rol @param {ContextoProyecto} c
 */
export function anotarContexto(estado, deps, rol, c) {
  if (c.aviso) deps.log.append('custom', { message: c.aviso }, { taskId: estado.taskId });
  if (c.bytes === 0) return;
  deps.log.append('ciclo:contexto_proyecto', { rol, bytes: c.bytes, tokens: estimarTokens(c.texto), partes: c.partes }, { taskId: estado.taskId });
}

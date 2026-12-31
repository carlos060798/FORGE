// @ts-check
/**
 * datos-tarea.js — Los datos que una tarea declara además de su enunciado (E3-01): sus archivos, la sección del plan
 * que cita, qué provee y qué consume. Viven en `.estado-tareas.json`, no en el texto de `tareas.md`.
 *
 * Una tarea sin estos campos no gana ninguno: los mensajes que recibe el modelo son los de siempre.
 */

const MAX_ELEMENTOS = 200;
const MAX_RUTA = 512;
const MAX_NOMBRE = 200;
const MAX_SECCIONES = 10;

/** @typedef {{ archivos?: string[], seccion_plan?: string|string[], provee?: string[], consume?: string[] }} DatosDeTarea */

const esTexto = (/** @type {unknown} */ v, /** @type {number} */ max) => typeof v === 'string' && v.trim() !== '' && v.length <= max && !/[\r\n\0]/.test(v);

/**
 * Ruta o glob relativo al proyecto, con "/" y sin "./". Null si sale del proyecto o no es una ruta.
 * @param {unknown} v @returns {string|null}
 */
export function rutaDeTarea(v) {
  if (!esTexto(v, MAX_RUTA)) return null;
  const r = String(v).trim().replaceAll('\\', '/').replace(/^(\.\/)+/, '');
  return r === '' || r.startsWith('/') || /^[a-zA-Z]:/.test(r) || r.split('/').includes('..') ? null : r;
}

/**
 * @param {unknown} tarea  la definición tal como está escrita
 * @returns {{ datos: DatosDeTarea, errores: string[] }}  solo los campos con algún valor válido; cada error empieza por su campo
 */
export function leerDatosDeTarea(tarea) {
  const t = /** @type {Record<string, unknown>} */ (tarea && typeof tarea === 'object' ? tarea : {});
  /** @type {DatosDeTarea} */ const datos = {};
  /** @type {string[]} */ const errores = [];

  /** @param {'archivos'|'provee'|'consume'} campo @param {(v: unknown) => string|null} limpiar @param {string} que */
  const lista = (campo, limpiar, que) => {
    const v = t[campo];
    if (v === undefined || v === null) return;
    if (!Array.isArray(v)) { errores.push(`${campo}: tiene que ser una lista de ${que}`); return; }
    if (v.length > MAX_ELEMENTOS) errores.push(`${campo}: más de ${MAX_ELEMENTOS} elementos; sobran los últimos`);
    /** @type {Set<string>} */ const buenos = new Set();
    for (const x of v.slice(0, MAX_ELEMENTOS)) {
      const limpio = limpiar(x);
      if (limpio === null) errores.push(`${campo}: ${JSON.stringify(x)?.slice(0, 80)} no vale (${que})`);
      else buenos.add(limpio);
    }
    if (buenos.size > 0) datos[campo] = [...buenos];
  };
  const nombre = (/** @type {unknown} */ x) => (esTexto(x, MAX_NOMBRE) ? String(x).trim() : null);

  lista('archivos', rutaDeTarea, 'rutas relativas al proyecto, sin ".."');
  // Un título o varios; con uno solo se guarda como texto, como siempre
  const seccion = t.seccion_plan;
  if (seccion !== undefined && seccion !== null && seccion !== '') {
    const citadas = Array.isArray(seccion) ? seccion : [seccion];
    const titulos = citadas.map((s) => (typeof s === 'string' ? s.replace(/^\s*#+/, '').trim() : ''));
    if (titulos.length <= MAX_SECCIONES && titulos.every((s) => esTexto(s, MAX_NOMBRE))) {
      const unicos = [...new Set(titulos)];
      if (unicos.length > 0) datos.seccion_plan = unicos.length === 1 ? unicos[0] : unicos;
    } else errores.push(`seccion_plan: tiene que ser el título de una sección de plan.md, en una línea, o una lista de hasta ${MAX_SECCIONES} títulos`);
  }
  lista('provee', nombre, 'nombres en una línea');
  lista('consume', nombre, 'nombres en una línea');

  return { datos, errores };
}

// @ts-check
/** secciones-plan.js — Los títulos y secciones de plan.md (E3-02). Solo texto: lo usan el contexto y la cobertura. */

const RE_TITULO = /^ {0,3}(#{1,6})[ \t]+(.*?)[ \t]*#*[ \t]*$/;
const RE_VALLA = /^ {0,3}(`{3,}|~{3,})/;

/** Los títulos de un Markdown, sin los que van dentro de un bloque de código. @param {string[]} lineas */
export function titulos(lineas) {
  /** @type {{ linea: number, nivel: number, texto: string }[]} */ const salida = [];
  let valla = '';
  lineas.forEach((l, linea) => {
    const v = RE_VALLA.exec(l);
    if (valla) { if (v && v[1][0] === valla[0] && v[1].length >= valla.length) valla = ''; return; }
    if (v) { valla = v[1]; return; }
    const t = RE_TITULO.exec(l);
    if (t) salida.push({ linea, nivel: t[1].length, texto: t[2] });
  });
  return salida;
}

export const llano = (/** @type {string} */ s) => s.replace(/[*`_]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();
const sinNumero = (/** @type {string} */ s) => llano(s).replace(/^\d+(?:\.\d+)*[.)]?\s+/, '');

/**
 * La sección de plan.md con ese título, hasta el siguiente de su mismo nivel o superior.
 * @param {string} planMd @param {string} titulo
 * @returns {{ ok: true, texto: string } | { ok: false, codigo: 'PLAN-SECCION-NO-ENCONTRADA'|'PLAN-SECCION-REPETIDA' }}
 */
export function seccionDelPlan(planMd, titulo) {
  const lineas = planMd.replace(/\r\n?/g, '\n').split('\n');
  const todos = titulos(lineas);
  let hallados = todos.filter((t) => llano(t.texto) === llano(titulo));
  if (hallados.length === 0) hallados = todos.filter((t) => sinNumero(t.texto) === sinNumero(titulo));
  if (hallados.length !== 1) return { ok: false, codigo: hallados.length === 0 ? 'PLAN-SECCION-NO-ENCONTRADA' : 'PLAN-SECCION-REPETIDA' };
  const [yo] = hallados;
  const fin = todos.find((t) => t.linea > yo.linea && t.nivel <= yo.nivel)?.linea ?? lineas.length;
  return { ok: true, texto: lineas.slice(yo.linea, fin).join('\n').trim() };
}

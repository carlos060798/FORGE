// @ts-check
/**
 * vigente/componer.js — Qué rige hoy, a partir de los cierres de cada especificación. No lee ni escribe archivos
 *
 * De cada especificación cuenta su último cierre. Un requisito rige si ninguna otra lo cambió ni lo retiró. Lo que no se puede
 * decidir con lo declarado es un conflicto: se enseñan las versiones, todas siguen a la vista y ninguna gana. Un conflicto se cierra
 * con otra especificación que cambie o retire las versiones enfrentadas.
 *
 *   varias_versiones  dos especificaciones cambian lo mismo, o una lo cambia y otra lo retira
 *   cambio_posterior  una especificación se cerró de nuevo y tocó un requisito que otra ya había cambiado
 *   circular          se cambian entre sí
 *   no_existe         nombra una especificación o un criterio que no está entre los cerrados y firmados
 *   sin_sustituto     dice «cambia» y no define el criterio nuevo
 *   propio            dice que cambia un criterio suyo
 *   linea_ilegible    una línea de «Cambios en lo vigente» que no se entiende
 */

import { leerDocumento } from './documento.js';

/** @typedef {{ spec: string, cuando: string, documento: string }} Cierre */
/** @typedef {{ spec: string, id: string, area: string|null, texto: string, cuando: string, enConflicto: boolean }} Vigente */
/** @typedef {{ spec: string, id: string, texto: string, papel: string }} Version */
/** @typedef {{ tipo: 'varias_versiones'|'cambio_posterior'|'circular'|'no_existe'|'sin_sustituto'|'propio'|'linea_ilegible', spec: string, detalle: string, versiones: Version[] }} Conflicto */

const clave = (/** @type {string} */ spec, /** @type {string} */ id) => `${spec}\n${id}`;
export const claveDeArea = (/** @type {string|null} */ a) => (a ?? '').normalize('NFC').toLowerCase();
const porFecha = (/** @type {Cierre} */ a, /** @type {Cierre} */ b) => (a.cuando < b.cuando ? -1 : a.cuando > b.cuando ? 1 : a.spec < b.spec ? -1 : a.spec > b.spec ? 1 : 0);

const VACIAS = new Set('a al ante con de del el en es esta la las lo los o para por que se su sus un una y'.split(' '));
/** @param {string} t */
const palabras = (t) => new Set(t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((p) => p && !VACIAS.has(p)));
/** ¿Dicen casi lo mismo sin decir lo mismo? Es un parecido entre palabras, no una prueba. @param {Set<string>} a @param {Set<string>} b */
function seParecen(a, b) {
  if (Math.min(a.size, b.size) < 3) return false;
  let comunes = 0;
  for (const p of a) if (b.has(p)) comunes++;
  const juntas = a.size + b.size - comunes;
  return comunes < juntas && comunes / juntas >= 0.6;
}

/**
 * @param {Cierre[]} cierres  solo los cerrados con evidencia y firmados (./cierres.js)
 * @returns {{ requisitos: Vigente[], conflictos: Conflicto[], parecidos: [Vigente, Vigente][] }}
 */
export function componer(cierres) {
  const orden = [...cierres].sort(porFecha);
  /** @type {Map<string, { cuando: string, doc: ReturnType<typeof leerDocumento> }[]>} */ const historia = new Map();
  for (const c of orden) historia.set(c.spec, [...(historia.get(c.spec) ?? []), { cuando: c.cuando, doc: leerDocumento(c.documento) }]);
  const ultimos = [...historia].map(([spec, h]) => ({ spec, ...h[h.length - 1] })).sort((a, b) => porFecha({ ...a, documento: '' }, { ...b, documento: '' }));

  /** @type {Map<string, { spec: string, id: string, area: string|null, texto: string, bloque: string, cuando: string }>} */ const nodos = new Map();
  for (const u of ultimos) for (const r of u.doc.requisitos) nodos.set(clave(u.spec, r.id), { spec: u.spec, cuando: u.cuando, ...r });
  /** @type {Conflicto[]} */ const conflictos = [];
  /** @type {Set<string>} */ const enConflicto = new Set();
  const version = (/** @type {string} */ k, /** @type {string} */ papel) => { const x = /** @type {any} */ (nodos.get(k)); return { spec: x.spec, id: x.id, texto: x.texto, papel }; };

  /** @typedef {{ spec: string, cuando: string, tipo: 'cambia'|'retira', por: string[] }} Aplicado */
  /** @type {Map<string, Aplicado[]>} */ const efectos = new Map();
  /** @type {{ destino: string, e: Aplicado }[]} */ const posteriores = [];
  for (const u of ultimos) {
    const mal = (/** @type {Conflicto['tipo']} */ tipo, /** @type {string} */ detalle, /** @type {Version[]} */ versiones = []) => { conflictos.push({ tipo, spec: u.spec, detalle, versiones }); };
    for (const l of u.doc.ilegibles) mal('linea_ilegible', `No se entiende la línea «${l}».`);
    for (const e of u.doc.efectos) {
      const destino = clave(e.spec, e.id);
      const dice = `Dice que ${e.tipo} ${e.id} de «${e.spec}»`;
      if (e.spec === u.spec) { mal('propio', `${dice}, que es ella misma: se cambia el texto y se vuelve a firmar.`); continue; }
      if (!nodos.has(destino)) { mal('no_existe', `${dice} y ${historia.has(e.spec) ? 'esa especificación no tiene ese criterio' : 'esa especificación no está cerrada y firmada'}.`); continue; }
      const por = e.por.map((id) => clave(u.spec, id));
      if (e.tipo === 'cambia' && (por.length === 0 || por.some((k) => !nodos.has(k)))) { mal('sin_sustituto', `${dice} y no define el criterio que lo sustituye${e.por.length > 0 ? ` (${e.por.join(', ')})` : ''}.`, [version(destino, 'sigue rigiendo')]); continue; }
      const aplicado = { spec: u.spec, cuando: u.cuando, tipo: e.tipo, por };
      // Lo que decía el otro cuando este se cerró. Si después cambió, este cambio no lo tuvo en cuenta
      const entonces = (historia.get(e.spec) ?? []).filter((h) => h.cuando <= u.cuando).at(-1)?.doc.requisitos.find((r) => r.id === e.id);
      if (entonces?.bloque !== nodos.get(destino)?.bloque) posteriores.push({ destino, e: aplicado });
      else efectos.set(destino, [...(efectos.get(destino) ?? []), aplicado]);
    }
  }

  // Un cambio en círculo dejaría sin nada a los dos: se quedan a la vista
  const siguientes = (/** @type {string} */ k) => (efectos.get(k) ?? []).flatMap((e) => e.por);
  /** @type {(k: string) => Set<string>} */
  const alcanza = (k) => { const v = new Set(siguientes(k)); for (const x of v) for (const y of siguientes(x)) v.add(y); return v; };
  /** @type {Set<string>} */ const circulares = new Set();
  for (const k of efectos.keys()) {
    if (circulares.has(k)) continue;
    const suyo = alcanza(k);
    if (!suyo.has(k)) continue;
    const circulo = [...suyo].filter((x) => alcanza(x).has(k));
    circulo.forEach((x) => circulares.add(x));
    conflictos.push({ tipo: 'circular', spec: /** @type {any} */ (nodos.get(k)).spec, detalle: 'Estos requisitos se cambian entre sí.', versiones: circulo.map((x) => version(x, 'cambiado por el otro')) });
  }
  circulares.forEach((k) => enConflicto.add(k));
  const rige = (/** @type {string} */ k) => circulares.has(k) || !efectos.has(k);

  for (const [k, lista] of efectos) {
    if (circulares.has(k)) continue;
    const vivas = lista.map((e) => ({ ...e, por: e.por.filter(rige) }));
    const cambian = vivas.filter((e) => e.tipo === 'cambia' && e.por.length > 0);
    const retiran = vivas.filter((e) => e.tipo === 'retira');
    if (new Set(cambian.map((e) => e.spec)).size < 2 && !(cambian.length > 0 && retiran.length > 0)) continue;
    const nuevas = cambian.flatMap((e) => e.por);
    nuevas.forEach((x) => enConflicto.add(x));
    conflictos.push({
      tipo: 'varias_versiones', spec: /** @type {any} */ (nodos.get(k)).spec, detalle: `Varias especificaciones deciden sobre lo mismo${retiran.length > 0 ? ` (lo retira: ${retiran.map((e) => `«${e.spec}»`).join(', ')})` : ''}.`,
      versiones: [version(k, 'antes'), ...nuevas.map((x) => version(x, 'ahora'))],
    });
  }
  for (const { destino, e } of posteriores) {
    const nuevas = e.por.filter(rige);
    if (!rige(destino) || (e.tipo === 'cambia' && nuevas.length === 0)) continue;
    [destino, ...nuevas].forEach((x) => enConflicto.add(x));
    conflictos.push({
      tipo: 'cambio_posterior', spec: e.spec, detalle: `«${e.spec}» ${e.tipo === 'cambia' ? 'cambió' : 'retiró'} este requisito, y después «${/** @type {any} */ (nodos.get(destino)).spec}» se cerró con otro texto.`,
      versiones: [version(destino, 'la última en cerrarse'), ...nuevas.map((x) => version(x, 'el cambio anterior'))],
    });
  }

  /** @type {Vigente[]} */ const requisitos = [];
  for (const [k, x] of nodos) if (rige(k)) requisitos.push({ spec: x.spec, id: x.id, area: x.area, texto: x.texto, cuando: x.cuando, enConflicto: enConflicto.has(k) });
  /** @type {[Vigente, Vigente][]} */ const parecidos = [];
  const conPalabras = requisitos.map((r) => ({ r, area: claveDeArea(r.area), p: palabras(r.texto) }));
  conPalabras.forEach((a, i) => { for (const b of conPalabras.slice(i + 1)) if (a.r.spec !== b.r.spec && a.area === b.area && !(a.r.enConflicto && b.r.enConflicto) && seParecen(a.p, b.p)) parecidos.push([a.r, b.r]); });
  return { requisitos, conflictos, parecidos };
}

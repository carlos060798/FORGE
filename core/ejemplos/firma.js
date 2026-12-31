// @ts-check
/**
 * ejemplos/firma.js — Que un ejemplo lo acordó una persona y que fue antes: se demuestra, no se declara (ADR-103)
 *
 * PERSONA. Firmar exige un terminal real y teclear un código (core/confirmacion-persona.js), y se niega a un agente que se declare y a
 * la integración continua. La firma va en los datos del usuario con su clave local (core/estado-usuario.js), fuera del proyecto: un
 * archivo del repositorio no puede fabricarla. Sus límites son los de las demás firmas: un programa que imite un terminal y borre las
 * señales de su entorno puede saltársela.
 *
 * ANTES. Cada firma guarda el commit y la huella de cada archivo del proyecto. Un ejemplo es previo a un cambio si en alguna firma que
 * lo contiene cada archivo de código cambiado estaba como en la referencia; o si el commit firmado es anterior a la referencia y ese
 * archivo no tenía cambios sin confirmar (así vale también para los cambios que vengan después).
 *
 * EN OTRO EQUIPO o en la integración continua no está la clave: la firma no se puede comprobar. Lo único que se afirma ahí es lo que
 * git deja ver: que el ejemplo ya estaba igual en la referencia.
 */

import { existsSync, lstatSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { actorActual, deQuien } from '../actor.js';
import { confirmarConCodigo, leerLineaDeTerminal } from '../confirmacion-persona.js';
import { raizDeCodigo } from '../copia/raiz.js';
import { claveLocal, directorioDeEstado, existeEstado, firmar, firmaValida, rutaDeEstado } from '../estado-usuario.js';
import { archivosPresentes, cambiosDesde, commitActual, esAntepasado, idDeBlob } from '../verificar/cambios.js';
import { CARPETA, leerEjemplos, leerTexto, llamada, loEsperado } from './formato.js';

const ARCHIVO = 'ejemplos-firma.json';
const MAX_FIRMAS = 5;
const MAX_ARCHIVOS = 20_000;
const MAX_BYTES = 8 * 1024 * 1024;
export const ORDEN = 'fragua ejemplos firmar';

/** @typedef {Record<string, string|undefined>} Entorno */
/** @typedef {{ cuando: string, quien: string, commit: string|null, sucios: string[], codigo: Record<string, string>, ejemplos: Record<string, string> }} Firma
 *   `sucios`: lo que difería del commit; `codigo`: ruta → huella; `ejemplos`: huella → cómo se leía */
/** @typedef {import('./formato.js').Ejemplo} Ejemplo */

/** Huella de un archivo sin contar los finales de línea de Windows. @param {Buffer} b */
const huella = (b) => idDeBlob(b.includes(0) ? b : Buffer.from(b.toString('latin1').replace(/\r\n/g, '\n'), 'latin1'));

/** Cómo se lee un ejemplo en una línea. @param {Ejemplo} e */
export const enUnaLinea = (e) => `${llamada(e)} → ${loEsperado(e)}  (${e.que})`;

/**
 * Las firmas de este usuario para este proyecto, de la más antigua a la última. Solo lee: no crea la clave.
 * @param {string} cwd @param {Entorno} [env] @returns {{ firmas: Firma[], motivo: string|null }}  `motivo`: hay algo guardado y no vale
 */
export function leerFirmas(cwd, env = process.env) {
  try {
    if (!existeEstado(cwd, env)) return { firmas: [], motivo: null };
    const dir = rutaDeEstado(cwd, env);
    if (!existsSync(join(dir, ARCHIVO))) return { firmas: [], motivo: null };
    lstatSync(join(dir, 'clave'));
    const { firma, ...datos } = JSON.parse(readFileSync(join(dir, ARCHIVO), 'utf8'));
    if (datos.version !== 1 || !Array.isArray(datos.firmas) || !firmaValida(claveLocal(dir), datos, firma)) throw new Error('no coincide');
    return { firmas: datos.firmas, motivo: null };
  } catch { return { firmas: [], motivo: 'la firma guardada en este equipo está dañada y no vale' }; }
}

/** Guarda algo firmado en los datos del usuario. @param {string} cwd @param {string} nombre @param {Record<string, any>} datos @param {Entorno} env */
export function guardarFirmado(cwd, nombre, datos, env) {
  const dir = directorioDeEstado(cwd, env);
  const ruta = join(dir, nombre);
  const temporal = `${ruta}.${process.pid}.tmp`;
  writeFileSync(temporal, `${JSON.stringify({ ...datos, firma: firmar(claveLocal(dir), datos) })}\n`, { mode: 0o600 });
  renameSync(temporal, ruta);
}

/** Lo que falta en el disco de lo último que se firmó: se cambió o se borró. @param {Firma[]} firmas @param {Ejemplo[]} ejemplos */
export function firmadosQueFaltan(firmas, ejemplos) {
  const hay = new Set(ejemplos.map((e) => e.id));
  return Object.entries(firmas.at(-1)?.ejemplos ?? {}).filter(([id]) => !hay.has(id)).map(([, texto]) => texto);
}

/** Cómo está el código ahora: el de la copia de trabajo, si Fragua construye en una (ADR-100). @param {string} proyecto @returns {Promise<Pick<Firma, 'commit'|'sucios'|'codigo'>>} */
async function foto(proyecto) {
  const cwd = raizDeCodigo(proyecto);
  const commit = await commitActual(cwd);
  const l = await archivosPresentes(cwd);
  if (l.ok === false || commit === null) return { commit: null, sucios: [], codigo: {} };
  const rutas = l.archivos.filter((r) => !r.startsWith('.sdd/'));
  if (rutas.length > MAX_ARCHIVOS) throw new Error(`el proyecto tiene más de ${MAX_ARCHIVOS} archivos y no se puede anotar cómo está el código`);
  /** @type {Record<string, string>} */ const codigo = {};
  for (const r of rutas) {
    try {
      const abs = resolve(cwd, r);
      const st = lstatSync(abs);
      if (st.isFile()) codigo[r] = st.size > MAX_BYTES ? `tamaño ${st.size}` : huella(readFileSync(abs));
    } catch { /* se borró entre medias */ }
  }
  const c = await cambiosDesde(cwd, commit, { esValida: (r) => !r.startsWith('.sdd/'), conAusentes: true });
  if (c.ok === false) throw new Error(c.error);
  return { commit, sucios: [...c.archivos, ...c.demasiadoGrandes, ...c.ausentes, ...c.enlaces, ...c.filtrados].sort(), codigo };
}

/**
 * Por qué no se puede firmar desde aquí, o null.
 * @param {import('../verificar/graves.js').Persona} [persona]
 */
export function impedimentoParaFirmar(persona = {}) {
  const quien = actorActual(persona.env ?? process.env);
  const como = `Qué hacer: que la persona abra su terminal en esta carpeta y ejecute ella: ${ORDEN}`;
  if (quien.tipo !== 'persona') return `Los ejemplos los acuerda una persona y esto lo ejecuta ${deQuien(quien)}. ${como}`;
  if ([persona.stdin ?? process.stdin, persona.stdout ?? process.stdout].some((s) => s?.isTTY !== true)) return `Firmar exige un terminal interactivo y teclear un código. ${como}`;
  return null;
}

/**
 * Enseña los ejemplos y los firma.
 * @param {string} cwd @param {{ escribir: (t: string) => void, persona?: import('../verificar/graves.js').Persona }} o
 * @returns {Promise<{ ok: boolean, texto: string }>}
 */
export async function firmarEjemplos(cwd, { escribir, persona = {} }) {
  const env = persona.env ?? process.env;
  const no = (/** @type {string} */ t) => ({ ok: false, texto: `✗ No se ha firmado nada: ${t}` });
  const impide = impedimentoParaFirmar(persona);
  if (impide) return no(impide);
  const antes = leerEjemplos(cwd);
  if (antes.errores.length > 0) return no(`hay ejemplos que no se entienden.\n${antes.errores.map((e) => `  ${e.en}: ${e.motivo}.`).join('\n')}`);
  const { firmas, motivo } = leerFirmas(cwd, env);
  const faltan = firmadosQueFaltan(firmas, antes.ejemplos);
  if (antes.ejemplos.length === 0 && faltan.length === 0) return no('no hay ejemplos. Añade uno con: fragua ejemplos anadir');
  let ahora;
  try { ahora = await foto(cwd); } catch (e) { return no(`${e instanceof Error ? e.message : String(e)}.`); }

  const ya = new Set(Object.keys(firmas.at(-1)?.ejemplos ?? {}));
  if (motivo) escribir(`Ojo: ${motivo}. Se empieza de nuevo.`);
  escribir('Vas a firmar que esto es lo que tiene que hacer tu aplicación:');
  for (const e of antes.ejemplos) escribir(`  ${ya.has(e.id) ? '  ' : '+ '}${enUnaLinea(e)}`);
  for (const f of faltan) escribir(`  - se quita: ${f}`);
  if (ahora.commit === null) escribir('Ojo: sin un repositorio de git con algún commit no se podrá demostrar que los acordaste antes del cambio.');
  else if (ahora.sucios.length > 0) escribir(`Ojo: hay cambios sin guardar en git (${ahora.sucios.slice(0, 3).join(', ').replace(/[\p{Cc}\p{Cf}]/gu, ' ')}${ahora.sucios.length > 3 ? '…' : ''}). Para esos cambios, los ejemplos nuevos contarán como posteriores.`);
  try {
    await confirmarConCodigo({ escribir, codigo: persona.codigo, leerLinea: persona.leerLinea ?? ((p) => leerLineaDeTerminal(process.stdin, process.stdout, p)) });
  } catch (e) {
    if (e instanceof Error && e.name === 'ErrorIdentidad') return no('el código no coincide o no hubo respuesta (cambia en cada intento).');
    throw e;
  }
  // Mientras se tecleaba pudo cambiar lo que se firma, o el código
  const despues = leerEjemplos(cwd);
  if (JSON.stringify(despues) !== JSON.stringify(antes)) return no('los ejemplos cambiaron mientras confirmabas. Míralos y repite.');
  try {
    if (JSON.stringify(await foto(cwd)) !== JSON.stringify(ahora)) return no('el código del proyecto cambió mientras confirmabas. Repite.');
    const nueva = { cuando: new Date().toISOString(), quien: actorActual(env).id, ...ahora, ejemplos: Object.fromEntries(antes.ejemplos.map((e) => [e.id, enUnaLinea(e)])) };
    guardarFirmado(cwd, ARCHIVO, { version: 1, firmas: [...firmas, nueva].slice(-MAX_FIRMAS) }, env);
  } catch (e) { return no(`${e instanceof Error ? e.message : String(e)}.`); }
  return { ok: true, texto: `Firmado en este equipo: ${antes.ejemplos.length} ${antes.ejemplos.length === 1 ? 'ejemplo' : 'ejemplos'}. Si alguien los cambia o los borra, la comprobación lo dirá.` };
}

/**
 * ¿Existía el ejemplo antes del cambio, con la firma de este equipo?
 * @param {string} cwd @param {Firma[]} firmas @param {any} plan  el de `planDeRojo`: qué cambió desde la referencia
 * @returns {Promise<(e: Ejemplo) => { previo: boolean, empezado: string[] }>}  `empezado`: lo que ya había cambiado al firmar
 */
export async function previosDe(cwd, firmas, plan) {
  const originales = new Map(plan.revertir.map((/** @type {{ ruta: string, original: Buffer }} */ x) => [x.ruta, huella(x.original)]));
  const nuevos = new Set(plan.quitar);
  const estado = await Promise.all(firmas.map(async (f) => {
    if (f.commit === null) return { f, empezado: ['(sin git al firmar)'] };
    const anterior = await esAntepasado(cwd, f.commit, plan.commit);
    const sucios = new Set(f.sucios);
    const empezado = plan.deCodigo.filter((/** @type {string} */ r) => {
      const enLaFirma = Object.hasOwn(f.codigo, r) ? f.codigo[r] : undefined;
      if (nuevos.has(r) ? enLaFirma === undefined : enLaFirma !== undefined && enLaFirma === originales.get(r)) return false;
      return !(anterior && !sucios.has(r));
    });
    return { f, empezado };
  }));
  return (e) => {
    const suyas = estado.filter((x) => Object.hasOwn(x.f.ejemplos, e.id));
    return { previo: suyas.some((x) => x.empezado.length === 0), empezado: suyas.at(-1)?.empezado ?? [] };
  };
}

/**
 * Los ejemplos que había en la referencia, según git. Sin firmas: solo dice qué estaba escrito.
 * @param {string} cwd @param {string} commit
 * @returns {Promise<{ ids: Set<string>, faltan: { id: string, texto: string, en: string }[] }|null>} `faltan`: estaban y ya no; null: no se pudo leer
 */
export async function enLaReferencia(cwd, commit) {
  const c = await cambiosDesde(cwd, commit, { esValida: (r) => r.startsWith(`${CARPETA}/`), conAusentes: true });
  const l = await archivosPresentes(cwd);
  if (c.ok === false || l.ok === false) return null;
  const presentes = new Set(l.archivos);
  const nuevos = new Set(c.nuevos);
  const hoy = leerEjemplos(cwd).ejemplos;
  const cambiados = new Set([...c.archivos, ...c.demasiadoGrandes, ...c.ausentes]);
  // Un archivo que git ignora no sale en la lista: no estaba en la referencia
  const ids = new Set(hoy.filter((e) => presentes.has(e.en) && !cambiados.has(e.en)).map((e) => e.id));
  const deHoy = new Set(hoy.map((e) => e.id));
  /** @type {{ id: string, texto: string, en: string }[]} */ const faltan = [];
  for (const en of cambiados) {
    if (nuevos.has(en)) continue;
    const original = c.originalDe(en);
    /** @type {Ejemplo[]} */ let suyos = [];
    try { if (original !== null) suyos = leerTexto(cwd, original, en); } catch { /* ya no se entendía entonces */ }
    for (const e of suyos) { ids.add(e.id); if (!deHoy.has(e.id)) faltan.push({ id: e.id, texto: enUnaLinea(e), en }); }
  }
  return { ids, faltan };
}

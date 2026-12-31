// @ts-check
/**
 * verificar/documentacion.js — ¿Una solicitud de cambio solo toca documentación? (spec 2026-12-29-veredicto-que-demuestra)
 *
 * Solo lo usa la integración continua, para no dejar en rojo una solicitud sin código que demostrar. La lista es cerrada y
 * ante la duda la respuesta es «no»: lo que no se reconoce sigue como estaba. No cuentan como documentación:
 *   - lo que hay en carpetas ocultas (`.sdd`, `.github`…), junto a las pruebas o junto al código: un `.md` puede ser las
 *     instrucciones de un asistente o un texto que el programa carga;
 *   - `.mdx`, que es código, y los textos con ejemplos `>>>`, que se pueden ejecutar;
 *   - lo que el código nombra entre comillas o incluye (`go:embed`), también por patrón.
 * Límite: un programa que lea una carpeta entera sin nombrar sus archivos no se detecta.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { esRutaDePrueba } from '../ciclo/protocolo-archivos.js';
import { archivosPresentes, cambiosDesde, entradasCambiadas } from './cambios.js';
import { cuentaComoCambio } from './demostracion.js';
import { esArchivoDePruebas } from './pruebas-cambiadas.js';

const EXTENSION = /\.(?:md|rst|adoc)$/i;
/** Documentos que se llaman igual en cualquier proyecto; `README.es.md` también. */
const CONOCIDO = /^(?:README|CHANGELOG|CHANGES|HISTORY|CONTRIBUTING|CODE_OF_CONDUCT|SECURITY|SUPPORT|AUTHORS|NOTICE|LICEN[CS]E)(?:[.-][a-z]{2}(?:-[a-z]{2})?)?\.(?:md|rst|adoc)$/i;
const LICENCIA = /^(?:LICEN[CS]E|NOTICE|AUTHORS)(?:\.txt)?$/;
const CON_CODIGO = /\.(?:[cm]?[jt]sx?|py|go|vue|svelte|astro|mdx|rs|rb|php|java|kt|cs)$/i;
const EJEMPLO = /^[ \t>]*>>>/m;

/** @param {string} ruta  relativa al proyecto, con «/» */
export function esDocumentacion(ruta) {
  const partes = ruta.split('/');
  const nombre = String(partes.pop());
  if (cuentaComoCambio(ruta)) return false;   // la clasificación de `comprobar`; aquí solo se estrecha
  if (partes.some((p) => p.startsWith('.') || p === '..' || p === 'node_modules') || nombre.startsWith('.')) return false;
  if (esRutaDePrueba(ruta) || esArchivoDePruebas(ruta) || partes.some((p) => /^(?:tests?|specs?|__tests__|fixtures|testdata)$/i.test(p))) return false;
  if (CONOCIDO.test(nombre) || LICENCIA.test(nombre)) return true;
  return /^(?:docs?|documentation|documentacion)$/i.test(partes[0] ?? '') && EXTENSION.test(nombre);
}

/** ¿Algún programa del proyecto, sin contar sus pruebas, nombra o incluye uno de esos documentos? @param {string} cwd @param {string[]} documentos @param {string[]} presentes */
function losUsaElCodigo(cwd, documentos, presentes) {
  const carpetas = documentos.filter((d) => d.includes('/')).map((d) => `${d.split('/').slice(-2)[0]}/`.toLowerCase());
  const nombres = documentos.map((d) => String(d.split('/').pop()).toLowerCase());
  const nombra = (/** @type {string} */ t) => {
    const texto = t.trim().replace(/[?#].*$/, '').toLowerCase();
    return nombres.some((n) => texto === n || texto.endsWith(`/${n}`) || texto.endsWith(`\\${n}`))
      || (texto.includes('*') && (/\*\.(?:md|rst|adoc|\{[^}]*(?:md|rst|adoc)[^}]*\})$/.test(texto) || (texto.endsWith('*') && carpetas.some((c) => texto.includes(c)))));
  };
  return presentes.some((ruta) => {
    if (!CON_CODIGO.test(ruta) || esRutaDePrueba(ruta) || esArchivoDePruebas(ruta) || /(?:^|\/)node_modules\//.test(ruta)) return false;
    let texto;
    try {
      const abs = path.resolve(cwd, ruta);
      if (!fs.lstatSync(abs).isFile()) return false;
      texto = fs.readFileSync(abs, 'utf8');
    } catch { return true; }   // no se pudo mirar: no se afirma
    for (const m of texto.matchAll(/(["'`])((?:(?!\1)[^\n\\]|\\.)*)\1/g)) if (nombra(m[2])) return true;
    for (const m of texto.matchAll(/^\/\/go:embed[ \t]+(.+)$/gm)) if (m[1].split(/\s+/).some((x) => nombra(x) || documentos.some((d) => d.startsWith(`${x.replace(/\/$/, '')}/`)))) return true;
    return false;
  });
}

/**
 * ¿Todo lo que cambia entre `base` y lo que hay en la carpeta es documentación? Cuenta el repositorio entero, aunque se
 * compruebe una subcarpeta, y también lo borrado y los dos nombres de lo renombrado. No ejecuta nada del repositorio.
 * @param {string} cwd @param {string} base  commit completo
 * @returns {Promise<boolean>}
 */
export async function soloDocumentacion(cwd, base) {
  const e = await entradasCambiadas(cwd, base);
  if (e === null || e.length === 0) return false;
  for (const x of e) {
    if (!x.normales || !esDocumentacion(x.ruta)) return false;
    for (const leer of x.contenidos) { const texto = await leer(); if (texto === null || EJEMPLO.test(texto)) return false; }
  }
  // Lo que haya en el disco sin confirmar es también lo que se comprobó
  const c = await cambiosDesde(cwd, base);
  if (!c.ok || ![...c.archivos, ...c.demasiadoGrandes, ...c.ausentes, ...c.enlaces].every(esDocumentacion)) return false;
  const p = await archivosPresentes(cwd);
  return p.ok && !losUsaElCodigo(cwd, e.map((x) => x.ruta), p.archivos);
}

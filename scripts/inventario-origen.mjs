#!/usr/bin/env node
// @ts-check
/**
 * inventario-origen.mjs — origen, licencia y huella de cada skill, guía de craft/ y base de diseño (control S10).
 * `origen` y `licencia` los escribe una persona en el JSON; este guion solo calcula huellas y señala lo que falta.
 *
 *   node scripts/inventario-origen.mjs               rehace las huellas (conserva lo anotado)
 *   node scripts/inventario-origen.mjs --verificar   solo comprueba
 *
 * Salida: 0 completo · 1 falta algo · 2 uso incorrecto.
 */
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const INVENTARIO = 'scripts/inventario-origen.json';
const USO = 'Uso: node scripts/inventario-origen.mjs [--verificar]';

/** Una unidad: cada carpeta de skills/ y design-systems/ y cada archivo de craft/. @param {string} raiz */
export function unidades(raiz) {
  return ['skills', 'craft', 'design-systems'].flatMap((base) => existsSync(join(raiz, base))
    ? readdirSync(join(raiz, base), { withFileTypes: true }).filter((e) => base === 'craft' || e.isDirectory()).map((e) => `${base}/${e.name}`)
    : []).sort();
}

/** SHA-256 de sus archivos (ruta y texto), con los finales de línea normalizados: igual en Windows y en Linux. */
export function huella(/** @type {string} */ raiz, /** @type {string} */ unidad) {
  const recorrer = (/** @type {string} */ r) => statSync(join(raiz, r)).isDirectory()
    ? readdirSync(join(raiz, r)).flatMap((n) => recorrer(`${r}/${n}`))
    : [r];
  const h = createHash('sha256');
  for (const archivo of recorrer(unidad).sort()) h.update(`${archivo}\0${readFileSync(join(raiz, archivo), 'utf8').replace(/\r\n/g, '\n')}\0`);
  return h.digest('hex');
}

/** @param {string} raiz @returns {Record<string, { origen: string, licencia: string, huella: string }>} */
const leerInventario = (raiz) => (existsSync(join(raiz, INVENTARIO)) ? JSON.parse(readFileSync(join(raiz, INVENTARIO), 'utf8')) : {});

/** @param {string} raiz @returns {string[]} lo que falta; vacío si está completo */
export function comprobar(raiz) {
  const inventario = leerInventario(raiz);
  const hay = unidades(raiz);
  return [
    ...hay.flatMap((u) => {
      const e = inventario[u];
      if (!e) return [`${u}: sin entrada`];
      return [
        ...(!e.origen?.trim() || !e.licencia?.trim() ? [`${u}: falta anotar origen o licencia`] : []),
        ...(e.huella !== huella(raiz, u) ? [`${u}: la huella no coincide`] : []),
      ];
    }),
    ...Object.keys(inventario).filter((u) => !hay.includes(u)).map((u) => `${u}: está en el inventario y ya no existe`),
  ];
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const raiz = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const args = process.argv.slice(2);
  if (args.length > 1 || (args.length === 1 && args[0] !== '--verificar')) {
    console.error(USO);
    process.exitCode = 2;
  } else {
    if (args.length === 0) {
      const antes = leerInventario(raiz);
      const nuevo = Object.fromEntries(unidades(raiz).map((u) => [u, { origen: antes[u]?.origen ?? '', licencia: antes[u]?.licencia ?? '', huella: huella(raiz, u) }]));
      writeFileSync(join(raiz, INVENTARIO), `${JSON.stringify(nuevo, null, 2)}\n`);
    }
    const faltas = comprobar(raiz);
    for (const f of faltas) console.error(f);
    console.log(faltas.length ? `Inventario incompleto: ${faltas.length} (${INVENTARIO})` : `Inventario completo: ${unidades(raiz).length} unidades.`);
    process.exitCode = faltas.length ? 1 : 0;
  }
}

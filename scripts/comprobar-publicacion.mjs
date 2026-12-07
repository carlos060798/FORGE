#!/usr/bin/env node
// @ts-check
/**
 * Comprobaciones previas a publicar (spec 2026-12-04-publicacion-con-procedencia, CA-003-02 y CA-003-03). No publica nada.
 *
 *   node scripts/comprobar-publicacion.mjs --referencia refs/tags/v<versión> --etiqueta <beta|latest> [--raiz <carpeta>]
 *
 * Exige: la referencia es la etiqueta de git de la versión declarada, todos los manifiestos declaran esa versión, la etiqueta
 * de npm corresponde (preliminar: beta; estable: latest) y el árbol no tiene cambios ni archivos sin confirmar.
 * Las pruebas no se ejecutan aquí. Salida: 0 bien · 1 no se debe publicar · 2 uso incorrecto.
 */

import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { versionesDeclaradas } from './version-verificable.mjs';

/**
 * @param {{ raiz: string, referencia: string, etiqueta: string }} o
 * @returns {string[]} motivos para no publicar; vacío si se puede
 */
export function motivosParaNoPublicar({ raiz, referencia, etiqueta }) {
  /** @type {string[]} */
  const motivos = [];
  const manifiesto = join(raiz, 'package.json');
  if (!existsSync(manifiesto)) return ['falta package.json'];
  const version = String(JSON.parse(readFileSync(manifiesto, 'utf8')).version);

  const distintos = versionesDeclaradas(raiz).filter((v) => v.version !== version);
  for (const d of distintos) motivos.push(`${d.archivo} declara ${d.version} y package.json ${version}`);

  if (referencia !== `refs/tags/v${version}`) {
    motivos.push(`hay que lanzar la publicación sobre la etiqueta v${version}; la referencia es «${referencia}»`);
  }

  const esperada = version.includes('-') ? 'beta' : 'latest';
  if (etiqueta !== esperada) motivos.push(`la versión ${version} solo se publica con la etiqueta de npm «${esperada}», no «${etiqueta}»`);

  const git = spawnSync('git', ['status', '--porcelain', '--untracked-files=all'], { cwd: raiz, encoding: 'utf8', timeout: 60_000, maxBuffer: 16 * 1048576 });
  if (git.status !== 0) motivos.push(`no se pudo comprobar que el árbol esté limpio: ${(git.stderr || git.error?.message || '').trim()}`);
  else if (git.stdout.trim() !== '') motivos.push(`el árbol tiene cambios sin confirmar:\n${git.stdout.trimEnd()}`);

  return motivos;
}

function main() {
  const args = process.argv.slice(2);
  /** @type {Record<string, string>} */
  const o = {};
  for (let i = 0; i < args.length; i += 2) {
    const nombre = /^--(referencia|etiqueta|raiz)$/.exec(args[i])?.[1];
    if (!nombre || args[i + 1] === undefined) { o.mal = args[i]; break; }
    o[nombre] = args[i + 1];
  }
  if (o.mal !== undefined || o.referencia === undefined || o.etiqueta === undefined) {
    console.error('Uso: node scripts/comprobar-publicacion.mjs --referencia refs/tags/v<versión> --etiqueta <beta|latest> [--raiz <carpeta>]');
    process.exitCode = 2;
    return;
  }
  const raiz = o.raiz ? resolve(o.raiz) : resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const motivos = motivosParaNoPublicar({ raiz, referencia: o.referencia, etiqueta: o.etiqueta });
  if (motivos.length === 0) {
    console.log('Etiqueta, versión y árbol comprobados. No se ha publicado nada.');
    return;
  }
  console.error(['No se debe publicar:', ...motivos.map((m) => `- ${m}`)].join('\n'));
  process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

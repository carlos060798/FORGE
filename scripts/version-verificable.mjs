#!/usr/bin/env node
// @ts-check
/**
 * version-verificable.mjs — prepara el paquete con sus sumas y comprueba una firma, sin publicar nada
 * (spec 2026-12-04-higiene-ejecutable; ADR-60, propuesta).
 *
 *   node scripts/version-verificable.mjs preparar --salida <carpeta>
 *   node scripts/version-verificable.mjs comprobar <carpeta> [--firmantes <archivo> --identidad <quien>] [--exigir-firma]
 *
 * La firma la hace el dueño con su clave, fuera de aquí:  ssh-keygen -Y sign -f <clave> -n file <carpeta>/SUMAS.sha256
 * Este guion no crea ni guarda claves. Salida: 0 bien · 1 no se pudo preparar o la comprobación falla · 2 uso incorrecto.
 */

import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SUMAS = 'SUMAS.sha256';
const MANIFIESTOS = ['package.json', '.claude-plugin/plugin.json', '.claude-plugin/marketplace.json'];

const huella = (/** @type {string} */ ruta) => createHash('sha256').update(readFileSync(ruta)).digest('hex');

/** Todos los campos `version` de los manifiestos que existan. @param {string} raiz */
export function versionesDeclaradas(raiz) {
  /** @type {{ archivo: string, version: string }[]} */
  const salida = [];
  const buscar = (/** @type {string} */ archivo, /** @type {unknown} */ v) => {
    if (!v || typeof v !== 'object') return;
    for (const [clave, valor] of Object.entries(v)) {
      if (clave === 'version' && typeof valor === 'string') salida.push({ archivo, version: valor });
      else buscar(archivo, valor);
    }
  };
  for (const archivo of MANIFIESTOS) {
    const ruta = join(raiz, archivo);
    if (!existsSync(ruta)) continue;
    const json = JSON.parse(readFileSync(ruta, 'utf8'));
    // Del package.json solo la versión propia: sus otras claves `version` no son del paquete
    if (archivo === 'package.json') salida.push({ archivo, version: String(json.version) });
    else buscar(archivo, json);
  }
  return salida;
}

function rutaDeNpm() {
  const junto = dirname(process.execPath);
  const candidatas = [process.env.npm_execpath, join(junto, 'node_modules', 'npm', 'bin', 'npm-cli.js'), join(junto, '..', 'lib', 'node_modules', 'npm', 'bin', 'npm-cli.js')];
  const npm = candidatas.find((c) => c !== undefined && c.endsWith('.js') && existsSync(c));
  if (!npm) throw new Error('No se encontró npm junto a Node: no se puede preparar el paquete.');
  return npm;
}

/** @param {string} raiz @param {string[]} args @returns {string | null} */
function git(raiz, args) {
  const r = spawnSync('git', args, { cwd: raiz, encoding: 'utf8', timeout: 60_000 });
  return r.status === 0 ? r.stdout.trim() : null;
}

/** @param {{ raiz: string, salida: string }} o */
export function preparar({ raiz, salida }) {
  const versiones = versionesDeclaradas(raiz);
  if (new Set(versiones.map((v) => v.version)).size !== 1) {
    throw new Error(`Las versiones declaradas no coinciden: ${versiones.map((v) => `${v.archivo}=${v.version}`).join(', ')}`);
  }
  mkdirSync(salida, { recursive: true });
  // --ignore-scripts: empaquetar no ejecuta nada del paquete. Nunca publica.
  const r = spawnSync(process.execPath, [rutaDeNpm(), 'pack', '--ignore-scripts', '--json', '--pack-destination', resolve(salida)], { cwd: raiz, encoding: 'utf8', timeout: 180_000, maxBuffer: 32 * 1048576 });
  if (r.status !== 0) throw new Error(`npm pack falló: ${r.stderr || r.error?.message}`);
  const paquete = basename(String(JSON.parse(r.stdout)[0].filename));
  const estado = git(raiz, ['status', '--porcelain']);
  writeFileSync(join(salida, 'manifiesto.json'), `${JSON.stringify({
    version: versiones[0].version, paquete, confirmacion: git(raiz, ['rev-parse', 'HEAD']), conCambiosSinConfirmar: estado === null || estado !== '',
  }, null, 2)}\n`);
  writeFileSync(join(salida, SUMAS), [paquete, 'manifiesto.json'].map((f) => `${huella(join(salida, f))}  ${f}\n`).join(''));
  return { paquete, version: versiones[0].version };
}

/**
 * @param {{ carpeta: string, firmantes?: string, identidad?: string, exigirFirma?: boolean }} o
 * @returns {{ ok: boolean, firma: 'ausente'|'valida'|'invalida'|'sin-comprobar', motivos: string[] }}
 */
export function comprobar({ carpeta, firmantes, identidad, exigirFirma = false }) {
  /** @type {string[]} */
  const motivos = [];
  const rutaSumas = join(carpeta, SUMAS);
  if (!existsSync(rutaSumas)) return { ok: false, firma: 'ausente', motivos: [`falta ${SUMAS}`] };
  const sumas = readFileSync(rutaSumas);
  const lineas = sumas.toString('utf8').split('\n').filter(Boolean);
  for (const linea of lineas) {
    const m = /^([0-9a-f]{64}) {2}([^/\\]+)$/.exec(linea);
    if (!m) { motivos.push(`línea de sumas no válida: ${linea}`); continue; }
    const ruta = join(carpeta, m[2]);
    if (!existsSync(ruta)) motivos.push(`falta ${m[2]}`);
    else if (huella(ruta) !== m[1]) motivos.push(`la suma de ${m[2]} no coincide`);
  }
  if (!lineas.some((l) => l.endsWith('.tgz'))) motivos.push('las sumas no incluyen ningún paquete');

  const rutaFirma = `${rutaSumas}.sig`;
  /** @type {'ausente'|'valida'|'invalida'|'sin-comprobar'} */
  let firma = 'ausente';
  if (existsSync(rutaFirma)) {
    firma = 'sin-comprobar';
    if (firmantes && identidad) {
      const r = spawnSync('ssh-keygen', ['-Y', 'verify', '-f', firmantes, '-I', identidad, '-n', 'file', '-s', rutaFirma], { input: sumas, timeout: 60_000 });
      firma = r.status === 0 ? 'valida' : 'invalida';
    }
  }
  if (firma === 'invalida') motivos.push('la firma no vale para ese firmante');
  if (exigirFirma && firma !== 'valida') motivos.push(`se exige firma y está ${firma}`);
  return { ok: motivos.length === 0, firma, motivos };
}

const USO = `Uso: node scripts/version-verificable.mjs preparar --salida <carpeta>
     node scripts/version-verificable.mjs comprobar <carpeta> [--firmantes <archivo> --identidad <quien>] [--exigir-firma]`;

function main() {
  const [accion, ...resto] = process.argv.slice(2);
  const valor = (/** @type {string} */ n) => { const i = resto.indexOf(n); return i >= 0 ? resto[i + 1] : undefined; };
  try {
    if (accion === 'preparar' && valor('--salida')) {
      const r = preparar({ raiz: resolve(dirname(fileURLToPath(import.meta.url)), '..'), salida: resolve(String(valor('--salida'))) });
      console.log(`Preparado ${r.paquete} (${r.version}) con ${SUMAS} y manifiesto.json. No se ha publicado ni firmado nada.`);
      return;
    }
    if (accion === 'comprobar' && resto[0] && !resto[0].startsWith('--')) {
      const r = comprobar({ carpeta: resolve(resto[0]), firmantes: valor('--firmantes'), identidad: valor('--identidad'), exigirFirma: resto.includes('--exigir-firma') });
      console.log(`Firma: ${r.firma}.`);
      for (const m of r.motivos) console.log(`- ${m}`);
      console.log(r.ok ? 'Sumas correctas.' : 'La comprobación FALLA.');
      process.exitCode = r.ok ? 0 : 1;
      return;
    }
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exitCode = 1;
    return;
  }
  console.error(USO);
  process.exitCode = 2;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main();

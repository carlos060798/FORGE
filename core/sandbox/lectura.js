// @ts-check
/**
 * lectura.js — ¿Puede Docker leer la carpeta de este proyecto? Se pregunta ANTES de llamar a un modelo
 *
 * Monta, desde el mismo sitio y con el mismo aislamiento que las pruebas, una carpeta con un archivo y lo lee. Sin esto, una
 * carpeta que Docker no ve se descubría al comprobar las pruebas en rojo, con llamadas ya gastadas (spec
 * 2026-12-29-abrir-y-avisar-antes, HU-002). La usan `fragua run`, `fragua resume` y `fragua doctor`.
 */

import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { DockerCli } from './docker-cli.js';
import { argvRun, nombreContenedor, validarRuntime } from './politica.js';
import { carpetaDeCopias, recogerTemporales } from './carpeta-de-copias.js';
import { DIR_TRABAJO, ErrorPreparacion, IMAGENES_BASE, imagenDelProyecto } from './preparar-imagen.js';
import { espacioDe } from './manifiestos.js';
import { CODIGO_SONDA_ILEGIBLE, SONDA_DE_LECTURA } from './sandbox-runner.js';

const ESPERA_MS = 60_000;

/** @param {string} cwd */
export const textoIlegible = (cwd) => `Docker no puede leer la carpeta de este proyecto: ${cwd}\n`
  + '  Por qué: está dentro de demasiadas carpetas para Docker, o en un disco que Docker no tiene permitido leer.\n'
  + `  Qué hacer: mueve el proyecto a una carpeta con menos niveles, por ejemplo ${process.platform === 'win32' ? 'C:\\proyectos\\mi-proyecto' : '~/proyectos/mi-proyecto'}, y repite la orden desde allí.`;

/** Borra las carpetas de `hasta` hacia arriba que se crearon para la comprobación. @param {string} dir @param {string} hasta  la que ya existía */
function recogerVacias(dir, hasta) {
  for (let d = dir; d !== hasta && d.startsWith(hasta); d = path.dirname(d)) { try { fs.rmdirSync(d); } catch { return; } }
}

/**
 * `ok: null` = no se pudo comprobar (falta la imagen y no se pidió descargarla): no es un sí.
 * @param {{ cwd: string, lenguaje: string, cli?: DockerCli, runtime?: string, descargar?: boolean, esperaMs?: number }} o
 *   `descargar`: baja la imagen base si falta (`run`, que la va a necesitar)
 * @returns {Promise<{ ok: boolean|null, texto: string }>}  `texto`: qué pasa, por qué y qué hacer ('' si se lee)
 */
export async function comprobarLecturaDeDocker(o) {
  const cli = o.cli ?? new DockerCli({ proyecto: o.cwd });
  const base = IMAGENES_BASE[/** @type {keyof typeof IMAGENES_BASE} */ (o.lenguaje)] ?? IMAGENES_BASE.javascript;
  let preparada;
  try {
    preparada = imagenDelProyecto(o.cwd, o.lenguaje, undefined, espacioDe(o.cwd))?.imagen;
  } catch (e) {
    // Las pruebas tampoco podrían prepararse: se dice ahora, antes de gastar nada
    if (!(e instanceof ErrorPreparacion)) throw e;
    return { ok: false, texto: `No se pueden preparar las dependencias que necesitan las pruebas: ${e.message}\n  Qué hacer: corrige eso y repite la orden.` };
  }
  let imagen = null;
  for (const i of preparada ? [preparada, base] : [base]) if (imagen === null && await cli.existeImagen(i)) imagen = i;
  if (imagen === null) {
    if (!o.descargar) return { ok: null, texto: 'la imagen que hace falta aún no está en el equipo (se descarga la primera vez)' };
    const p = await cli.descargar(base);
    if (!p.ok) return { ok: false, texto: `No se pudo descargar la imagen ${base.replace(/@.*/, '')} que necesitan las pruebas: ${p.error}\n  Qué hacer: comprueba la conexión a internet y repite la orden.` };
    imagen = base;
  }

  const sesion = `lectura-${process.pid}-${randomBytes(3).toString('hex')}`;
  const dirMotor = path.join(path.resolve(o.cwd), '.sdd', 'motor', sesion);
  const copias = carpetaDeCopias(dirMotor);
  let existia = copias;
  while (!fs.existsSync(existia)) existia = path.dirname(existia);
  const copia = path.join(copias, 'c');
  try {
    fs.mkdirSync(copia, { recursive: true });
    fs.writeFileSync(path.join(copia, 'prueba.txt'), 'x', 'utf8');
    if (process.platform !== 'win32') { fs.chmodSync(copia, 0o777); fs.chmodSync(path.join(copia, 'prueba.txt'), 0o666); }
    const nombre = `${nombreContenedor(sesion, 1)}-sonda`;
    const r = await cli.run(argvRun({
      imagen, nombre, copia, comando: ['sh', '-c', SONDA_DE_LECTURA], dirTrabajo: DIR_TRABAJO, runtime: validarRuntime(o.runtime) || undefined, soloLectura: true,
    }), { nombre, timeoutMs: o.esperaMs ?? ESPERA_MS, salidaMaxBytes: 4096 });
    if (r.timedOut) return { ok: false, texto: `Docker no contestó en ${Math.round((o.esperaMs ?? ESPERA_MS) / 1000)} s al leer la carpeta del proyecto.\n  Qué hacer: espera a que Docker termine de arrancar, o reinícialo, y repite la orden.` };
    if (r.infraError) return { ok: false, texto: `Docker no pudo abrir la carpeta de este proyecto: ${r.stderr.trim().split(/\r?\n/)[0] || 'sin detalle'}\n  Qué hacer: revisa en Docker que esa carpeta o ese disco estén compartidos, o mueve el proyecto a tu carpeta personal, y repite la orden.` };
    if (r.exitCode === 0) return { ok: true, texto: '' };
    if (r.exitCode === CODIGO_SONDA_ILEGIBLE) return { ok: false, texto: textoIlegible(o.cwd) };
    return { ok: null, texto: `la comprobación terminó con el código ${r.exitCode}` };
  } catch (e) {
    return { ok: false, texto: `No se pudo preparar la comprobación de Docker: ${e instanceof Error ? e.message : e}\n  Qué hacer: comprueba que puedes escribir en la carpeta del proyecto.` };
  } finally {
    fs.rmSync(copia, { recursive: true, force: true, maxRetries: 2 });
    recogerVacias(copias, existia);
    recogerTemporales(o.cwd, sesion);
  }
}

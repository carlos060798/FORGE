// @ts-check
/**
 * `fragua preparar-publicacion` — una carpeta limpia fuera del código y los pasos para subirla (spec 2026-12-29-volver-y-publicar).
 * Fragua no publica: no abre red ni ejecuta el proyecto. Salida: 0 carpeta lista · 1 no se preparó nada.
 */
import * as path from 'node:path';
import { prepararPublicacion } from '../../core/publicacion/preparar.js';
import { SERVICIOS } from '../../core/publicacion/servicios.js';
import { ErrorEnlace } from '../../core/escritura-segura.js';
import { ErrorSitio } from '../../core/sitio/comprobar.js';

export const USO = `Uso: fragua preparar-publicacion [carpeta] [--destino <carpeta>] [--servicio ${Object.keys(SERVICIOS).join('|')}] [--detalle] [--cwd <proyecto>]

Copia lo que se puede publicar a una carpeta nueva, al lado de tu proyecto, y te dice los pasos para subirla. Fragua no publica nada.

Se queda fuera: lo de Fragua y de tu asistente (.sdd, AGENTS.md, .mcp.json y las carpetas de cada herramienta), Git, .env, las bases de
datos, las dependencias, las carpetas generadas y lo que Git ignora.
No prepara nada si encuentra una clave o un error: te dice el archivo y la línea, sin enseñar la clave.

  carpeta      la parte que publicas, si no es todo el proyecto (por ejemplo dist)
  --destino    dónde dejarla; por defecto, <proyecto>-para-publicar. No pisa una carpeta que no preparó Fragua
  --servicio   enseña solo los pasos de ese servicio
  --detalle    enseña todo lo que se quedó fuera y todos los avisos

Salida: 0 carpeta lista · 1 no se preparó.`;

const visible = (/** @type {string} */ t) => t.replace(/[\p{Cc}\p{Cf}]/gu, '?');
const donde = (/** @type {import('../../core/publicacion/preparar.js').Problema} */ p) => `${p.archivo === null ? '' : `${visible(p.archivo)}${p.linea === null ? '' : `, línea ${p.linea}`}: `}${p.mensaje}`;

/** @param {string[]} argv @param {{ cwd?: string, escribir?: (t: string) => void }} [ctx] @returns {number} */
export function cmdPrepararPublicacion(argv, ctx = {}) {
  const escribir = ctx.escribir ?? ((/** @type {string} */ t) => console.log(t));
  /** @type {Record<string, string>} */ const v = {};
  /** @type {string[]} */ const sueltos = [];
  let detalle = false;
  for (let i = 0; i < argv.length; i++) {
    const [nombre, ...pegado] = argv[i].split('=');
    if (argv[i] === '--detalle') detalle = true;
    else if (!nombre.startsWith('--')) sueltos.push(argv[i]);
    else if (['--destino', '--servicio', '--cwd'].includes(nombre)) {
      const valor = pegado.length > 0 ? pegado.join('=') : argv[++i];
      if (!valor || (pegado.length === 0 && valor.startsWith('--'))) { escribir(`✗ La opción ${nombre} necesita un valor.\n${USO}`); return 1; }
      v[nombre] = valor;
    } else { escribir(`✗ Opción desconocida: ${nombre}.\n${USO}`); return 1; }
  }
  if (sueltos.length > 1) { escribir(`✗ Solo se prepara una carpeta cada vez.\n${USO}`); return 1; }
  const servicio = v['--servicio'];
  if (servicio !== undefined && !Object.hasOwn(SERVICIOS, servicio)) { escribir(`✗ No tengo los pasos de «${visible(servicio)}». Tengo: ${Object.keys(SERVICIOS).join(', ')}.`); return 1; }

  const aqui = ctx.cwd ?? process.cwd();
  let r;
  try {
    r = prepararPublicacion(path.resolve(aqui, v['--cwd'] ?? '.'), { carpeta: sueltos[0], ...(v['--destino'] === undefined ? {} : { destino: path.resolve(aqui, v['--destino']) }) });
  } catch (e) {
    const codigo = /** @type {any} */ (e)?.code;
    if (!(e instanceof ErrorSitio || e instanceof ErrorEnlace || (typeof codigo === 'string' && /^E[A-Z]+$/.test(codigo)))) throw e;
    escribir(`✗ No se preparó nada: ${/** @type {Error} */ (e).message}`);
    return 1;
  }
  if (r.ok === false) {
    const ver = detalle ? r.problemas : r.problemas.slice(0, 20);
    escribir([`✗ No se preparó nada. ${r.motivo}`, ...ver.map((p) => `  - ${donde(p)}`),
      ...(r.problemas.length > ver.length ? [`  … y ${r.problemas.length - ver.length} más (--detalle los enseña todos)`] : []),
      ...(r.problemas.length > 0 ? ['  Qué hacer: pide a tu asistente que lo arregle y repite la orden.'] : [])].join('\n'));
    return 1;
  }

  const l = [`✓ Carpeta lista: ${r.destino}`, `  ${r.archivos} archivo(s), ${r.bytes < 1024 * 1024 ? `${Math.max(1, Math.round(r.bytes / 1024))} KB` : `${(r.bytes / 1024 / 1024).toFixed(1)} MB`}. No se ha publicado nada.`];
  if (r.fuera.length > 0) {
    const ver = detalle ? r.fuera : r.fuera.slice(0, 8);
    l.push(`  Se quedó fuera: ${ver.map((x) => visible(x.ruta) + (detalle ? ` (${x.motivo})` : '')).join(', ')}${r.fuera.length > ver.length ? ` y ${r.fuera.length - ver.length} más (--detalle)` : ''}.`);
  }
  if (r.fuera.some((x) => x.clase === 'entorno')) l.push('  Tus claves de .env no van en la carpeta: si hacen falta, escríbelas en el panel del servicio.');
  if (r.fuera.some((x) => x.clase === 'datos')) l.push('  Tu base de datos no va: la aplicación publicada empezará sin esos datos.');
  if (r.sinRevisar.length > 0) l.push(`  Sin revisar del todo por su tamaño (sí se buscaron claves): ${r.sinRevisar.map(visible).join(', ')}.`);
  if (r.avisos.length > 0) l.push(`  Avisos (${r.avisos.length}), no impiden publicar:`, ...(detalle ? r.avisos : r.avisos.slice(0, 5)).map((p) => `    - ${donde(p)}`));
  l.push('  Son comprobaciones básicas: no encontrar nada no demuestra que no lo haya. Mira la carpeta antes de subirla.');
  if (r.construida) l.push('', `Hay una página ya construida en «${r.construida}». Si es eso lo que publicas: fragua preparar-publicacion ${r.construida}`);
  else if (r.construye) l.push('', 'Este programa se construye antes de publicarlo. Si el resultado es una página, constrúyela (npm run build) y prepara esa carpeta: fragua preparar-publicacion dist');

  const elegidos = Object.entries(SERVICIOS).filter(([k, s]) => (servicio === undefined ? s.para === r.tipo : k === servicio)).map(([, s]) => s);
  if (elegidos.some((s) => s.para !== r.tipo)) l.push('', `⚠  Los pasos de ${elegidos[0].nombre} son para ${elegidos[0].para === 'pagina' ? 'una página ya terminada, y esto es un programa que hay que arrancar o construir' : 'un programa, y esto es una página'}.`);
  l.push('', servicio === undefined ? 'Pasos siguientes (los das tú). Elige un servicio:' : 'Pasos siguientes (los das tú):');
  for (const s of elegidos) l.push('', `${s.nombre}`, ...s.pasos.map((p, i) => `  ${i + 1}. ${p}`), `  Documentación oficial: ${s.enlace} (leída el ${s.comprobado})`);
  escribir(l.join('\n'));
  return 0;
}

// @ts-check
/**
 * como-abrir.js — Qué hay que hacer para ver lo construido en esta carpeta. Solo lee; no ejecuta nada
 *
 * Por orden: lo que diga `abrir:` en la configuración, lo que declare el plan de la especificación activa («Orden para
 * arrancar»), los scripts `start` o `dev` de package.json y, si no, una página con su index.html. No adivina: un programa sin
 * forma de arrancar declarada se responde con un paso concreto.
 */

import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { isAbsolute, join, relative, resolve, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { leerTextoDeConfig } from '../config-proyecto.js';
import { leerSeccion } from '../ciclo/config.js';
import { leerEstadoDeRuta } from '../state-store.js';
import { specActiva } from '../tareas.js';
import { raizDeSdd } from '../copia/raiz.js';

/**
 * @typedef {{ tipo: 'pagina', carpeta: string, origen: string }} Pagina  `carpeta`: relativa al proyecto, '' = la raíz
 * @typedef {{ tipo: 'programa', orden: string, origen: string, direccion: string|null, ejecuta: string[], falta: { texto: string, paso: string }|null }} Programa
 *   `ejecuta`: lo que hay detrás de la orden (los scripts de package.json), para enseñarlo antes de confirmar
 * @typedef {{ tipo: 'no_se', motivo: string, paso: string }} NoSe
 */

const CARPETAS_DE_PAGINA = ['', 'public', 'dist', 'build', 'src'];
const EJEMPLO = 'fragua config set abrir.orden "node servidor.js"';

/** Texto de un archivo del proyecto listo para enseñar en una terminal. @param {unknown} t */
export const visible = (t) => String(t).replace(/[\p{Cc}\p{Cf}]+/gu, ' ').trim();

/** Una dirección de este equipo que se puede abrir sin riesgo, o null. @param {string} texto */
export function direccionLocal(texto) {
  const m = /^(https?):\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(?::(\d{1,5}))?(\/[\w\-./~]*)?$/i.exec(texto.trim());
  if (!m || Number(m[3] ?? 80) > 65535 || Number(m[3] ?? 80) === 0) return null;
  const equipo = /^(0\.0\.0\.0|\[::1?\])$/.test(m[2]) ? 'localhost' : m[2].toLowerCase();
  return `${m[1].toLowerCase()}://${equipo}${m[3] ? `:${m[3]}` : ''}${m[4] ?? '/'}`;
}

/**
 * Los puertos que se prueban, siempre los mismos para un proyecto: el navegador guarda los datos de una página por dirección, y con
 * un puerto distinto cada vez parecería que se han perdido.
 * @param {string} cwd
 */
export function puertosDe(cwd) {
  const primero = 20_000 + createHash('sha256').update(resolve(cwd).toLowerCase()).digest().readUInt16BE(0) % 9_000;
  return Array.from({ length: 20 }, (_, i) => primero + i);
}

const esCarpeta = (/** @type {string} */ r) => { try { return statSync(r).isDirectory(); } catch { return false; } };
const tieneIndice = (/** @type {string} */ r) => { try { return statSync(join(r, 'index.html')).isFile(); } catch { return false; } };

/** Lo que declara el plan: «Orden para arrancar: `npm start`» y, si hace falta, «Dirección: http://localhost:3000». @param {string} md */
export function arranqueDelPlan(md) {
  const valor = (/** @type {string} */ nombre) => new RegExp(`^[ \\t]*[-*]?[ \\t]*\\**${nombre}\\**[ \\t]*:\\**[ \\t]*\`([^\`\\r\\n]+)\``, 'imu').exec(md)?.[1].trim() ?? '';
  const orden = valor('Orden para arrancar');
  if (orden === '' || /^\[.*\]$/.test(orden)) return null; // el hueco de la plantilla sin rellenar
  return { orden, direccion: direccionLocal(valor('Direcci[oó]n')) };
}

/** @param {string} cwd */
function planActivo(cwd) {
  try {
    const spec = specActiva(leerEstadoDeRuta(join(raizDeSdd(cwd), '.sdd', 'estado.json')));
    if (typeof spec !== 'string' || spec === '' || /[\\/\0]|^\.\.?$/.test(spec)) return null;
    return arranqueDelPlan(readFileSync(join(raizDeSdd(cwd), '.sdd', 'especificaciones', spec, 'plan.md'), 'utf8'));
  } catch { return null; }
}

/** @param {string} cwd @returns {{ hay: false } | { hay: true, pkg: Record<string, any>|null }} */
function manifiestoNode(cwd) {
  let texto;
  try { texto = readFileSync(join(cwd, 'package.json'), 'utf8'); } catch { return { hay: false }; }
  try {
    const pkg = JSON.parse(texto.replace(/^\uFEFF/, ''));
    return { hay: true, pkg: pkg !== null && typeof pkg === 'object' && !Array.isArray(pkg) ? pkg : null };
  } catch { return { hay: true, pkg: null }; }
}

/** `npm start`, `npm run dev`… → el nombre del script. @param {string} orden */
const scriptDe = (orden) => /^npm\s+(?:run\s+|run-script\s+)?([\w:.-]+)/i.exec(orden)?.[1] ?? null;

/** @param {string} cwd @param {string} orden @param {string} origen @param {string|null} direccion @returns {Programa} */
function programa(cwd, orden, origen, direccion) {
  const m = manifiestoNode(cwd);
  const pkg = m.hay ? m.pkg : null;
  const nombre = scriptDe(orden);
  const scripts = pkg?.scripts ?? {};
  // npm ejecuta también los scripts pre y post: se enseñan todos
  const ejecuta = nombre === null ? [] : [`pre${nombre}`, nombre, `post${nombre}`].filter((n) => typeof scripts[n] === 'string').map((n) => `${n}: ${visible(scripts[n])}`);
  const deNode = /^(npm|npx|node|pnpm|yarn)\b/i.test(orden);
  const falta = deNode && pkg && Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).length > 0 && !existsSync(join(cwd, 'node_modules'))
    ? { texto: 'Faltan las piezas que usa el programa (la carpeta node_modules).', paso: 'npm install' } : null;
  return { tipo: 'programa', orden: visible(orden), origen, direccion, ejecuta, falta };
}

/**
 * @param {string} cwd
 * @returns {Pagina|Programa|NoSe}
 */
export function comoAbrir(cwd) {
  /** @type {Record<string, string>} */ let declarado = {};
  try { declarado = leerSeccion(leerTextoDeConfig(cwd), 'abrir'); } catch (e) {
    return { tipo: 'no_se', motivo: `No se puede leer la configuración: ${e instanceof Error ? e.message : e}`, paso: 'Corrige ese archivo y repite fragua abrir.' };
  }
  if (declarado.orden) {
    const direccion = declarado.direccion ? direccionLocal(declarado.direccion) : null;
    if (declarado.direccion && direccion === null) return { tipo: 'no_se', motivo: `La dirección «${visible(declarado.direccion)}» de la configuración no es de este equipo.`, paso: 'Pon una como esta: fragua config set abrir.direccion http://localhost:3000' };
    return programa(cwd, declarado.orden, 'la configuración del proyecto (abrir.orden)', direccion);
  }
  if (declarado.carpeta) {
    const abs = resolve(cwd, declarado.carpeta);
    const rel = relative(resolve(cwd), abs);
    if (isAbsolute(rel) || rel === '..' || rel.startsWith(`..${sep}`) || !tieneIndice(abs)) {
      return { tipo: 'no_se', motivo: `La carpeta «${visible(declarado.carpeta)}» de la configuración no está en el proyecto o no tiene index.html.`, paso: 'Corrígela con fragua config set abrir.carpeta <carpeta>' };
    }
    return { tipo: 'pagina', carpeta: rel.split(sep).join('/'), origen: 'la configuración del proyecto (abrir.carpeta)' };
  }
  const plan = planActivo(cwd);
  if (plan) return programa(cwd, plan.orden, 'el plan de la especificación', plan.direccion);

  const m = manifiestoNode(cwd);
  const scripts = m.hay ? m.pkg?.scripts ?? {} : {};
  const hay = (/** @type {string} */ n) => typeof scripts[n] === 'string' && scripts[n].trim() !== '';
  // Con `build`, `start` suele necesitar una compilación previa; `dev` enseña lo que hay
  const nombre = hay('dev') && hay('build') ? 'dev' : hay('start') ? 'start' : hay('dev') ? 'dev' : null;
  if (nombre !== null) return programa(cwd, nombre === 'start' ? 'npm start' : 'npm run dev', 'package.json', null);

  const pagina = CARPETAS_DE_PAGINA.find((c) => (c === '' || esCarpeta(join(cwd, c))) && tieneIndice(join(cwd, c)));
  if (pagina !== undefined) return { tipo: 'pagina', carpeta: pagina, origen: 'index.html' };

  const NADA = 'Si es una herramienta de terminal o una biblioteca, no tiene nada que abrir en el navegador.';
  if (m.hay) {
    return m.pkg === null
      ? { tipo: 'no_se', motivo: 'El archivo package.json no se puede leer.', paso: 'Pide a tu asistente: «corrige package.json, no es un JSON válido».' }
      : { tipo: 'no_se', motivo: 'El proyecto no dice cómo se arranca: package.json no tiene «start» ni «dev».', paso: `Pide a tu asistente: «añade a package.json un script start que arranque el programa». O dilo tú: ${EJEMPLO}\n  ${NADA}` };
  }
  let nombres = /** @type {string[]} */ ([]);
  try { nombres = readdirSync(cwd); } catch { /* se trata como vacía */ }
  if (nombres.some((n) => /^(requirements\.txt|pyproject\.toml|setup\.py|manage\.py)$|\.py$/i.test(n))) {
    const orden = nombres.includes('manage.py') ? 'python manage.py runserver' : 'python app.py';
    return { tipo: 'no_se', motivo: 'El proyecto es de Python y no dice cómo se arranca.', paso: `Dilo una vez, con la orden que use tu programa. Por ejemplo: fragua config set abrir.orden "${orden}"\n  ${NADA}` };
  }
  return nombres.some((n) => !n.startsWith('.') && !/^(AGENTS|CLAUDE|README)\.md$/i.test(n))
    ? { tipo: 'no_se', motivo: 'No hay una página (index.html) ni una orden para arrancar el programa.', paso: `Di cómo se arranca, por ejemplo: ${EJEMPLO}\n  ${NADA}` }
    : { tipo: 'no_se', motivo: 'Aquí todavía no hay nada construido.', paso: 'Mira por dónde vas con: fragua' };
}

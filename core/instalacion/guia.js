// @ts-check
/**
 * instalacion/guia.js — Dónde está la guía de 15 minutos en un proyecto instalado
 * (spec 2026-11-30-camino-ligero-accesible, CA-003-01).
 *
 * `init` copia la documentación a `.sdd/docs/`; los textos que citan la guía deben citar una ruta que EXISTA en el proyecto
 * del usuario y no la del repositorio de Fragua.
 */
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export const RUTA_GUIA_EN_PROYECTO = '.sdd/docs/PRIMEROS-15-MINUTOS.md';

/**
 * @param {string} proyecto
 * @returns {string | null} la ruta relativa de la guía si existe en el proyecto; si no, null
 */
export function rutaDeLaGuia(proyecto) {
  return existsSync(join(proyecto, ...RUTA_GUIA_EN_PROYECTO.split('/'))) ? RUTA_GUIA_EN_PROYECTO : null;
}

/**
 * E2-11 (I-62): quien está en una subcarpeta de un repositorio suele querer la raíz. Sube hasta el primer `.git`.
 * @param {string} cwd
 * @returns {{ texto: string, hacer: string } | null} null en la raíz o fuera de un repositorio
 */
export function avisoDeSubcarpeta(cwd) {
  const desde = resolve(cwd);
  for (let dir = desde; ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.git'))) {
      return dir === desde ? null : {
        texto: `Estás en una subcarpeta del repositorio (${desde}): Fragua y tu herramienta trabajan desde la raíz.`,
        hacer: `abre ${dir} y repite allí.`,
      };
    }
    if (dirname(dir) === dir) return null;
  }
}

/** Líneas como máximo del resumen de `doctor`: una pantalla de terminal. */
export const MAX_LINEAS_DEL_RESUMEN = 24;
const MAX_AVISOS = 3;
const ANCHO = 160;

/**
 * ¿Resumen o todo? El resumen es para quien lo lee en un terminal; redirigido (CI, un asistente, un archivo) sale todo.
 * @param {string[]} args @param {boolean} esTerminal
 */
export function quiereResumen(args, esTerminal) {
  if (args.includes('--resumen')) return true;
  return esTerminal && !['--detalle', '--siguiente-modo', '--integraciones-red'].some((a) => args.includes(a));
}

/** @typedef {keyof typeof MODELO} EstadoDelModelo */

/** Lo que se sabe del modelo, sin adornos: solo «respondió» si de verdad se llamó y contestó. */
const MODELO = /** @type {const} */ ({
  'sin-proveedor': 'falta elegir proveedor (fragua config set llm.provider <nombre>)',
  'sin-clave': 'falta la clave del proveedor elegido',
  'sin-probar': 'proveedor elegido, sin comprobar que responda',
  respondio: 'el modelo respondió a una llamada de prueba',
  fallo: 'el proveedor no responde como debe (ver los avisos)',
});

const SIN_COLOR = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const recortar = (/** @type {string} */ t) => (t.length > ANCHO ? `${t.slice(0, ANCHO - 1)}…` : t);

/** Los avisos (y su «Qué hacer») de lo que imprimió el diagnóstico completo. @param {string[]} salida */
function avisosDe(salida) {
  const lineas = salida.join('\n').replace(SIN_COLOR, '').split('\n');
  /** @type {{ texto: string, hacer: string }[]} */ const avisos = [];
  for (const l of lineas) {
    if (l.startsWith('⚠')) avisos.push({ texto: l.replace(/^⚠\s+/, ''), hacer: '' });
    else if (/^\s+Qué hacer: /.test(l) && avisos.length) avisos[avisos.length - 1].hacer ||= l.trim();
  }
  return { lineas, avisos };
}

/**
 * El resumen de `fragua doctor`: estado por modalidad, los primeros avisos y el siguiente paso.
 * @param {{ version: string, carpeta: string, salida: string[], problemas: number, modelo: keyof typeof MODELO, docker: boolean,
 *   herramientas: string, orden: string }} d  `salida`: lo que habría impreso el diagnóstico completo
 * @returns {string[]} como mucho `MAX_LINEAS_DEL_RESUMEN`
 */
export function pantallaDeDoctor(d) {
  const { lineas, avisos } = avisosDe(d.salida);
  const probado = lineas.some((l) => /La orden registrada responde|El guardián funciona/.test(l));
  // Un anfitrión sin guardián (experimental y sin él por defecto) se dice en el resumen, no solo en el detalle
  const sinGuardian = lineas.some((l) => /guardián: (no registrado|sin adaptador)/.test(l));
  const guardian = avisos.some((a) => /guardi[aá]n|hooks?\b/i.test(a.texto)) ? 'con avisos (abajo)'
    : sinGuardian ? 'no está puesto en alguna herramienta: sus reglas se piden, no se imponen'
    : probado ? 'respondió aquí a eventos simulados; sin probar dentro de tu herramienta' : 'sin comprobar';
  const r = [
    '',
    `  Fragua ${d.version} — diagnóstico de ${d.carpeta}`,
    '',
    `  Instalación en este proyecto: ${d.problemas === 0 ? 'sin problemas detectados' : `${d.problemas} problema(s)`}`,
    `  Guardián: ${guardian}`,
    '  Comprobar lo que escribe tu asistente (fragua comprobar): no necesita proveedor ni clave',
    `  Construir con el motor (fragua run): ${MODELO[d.modelo]}`,
    `  Pruebas aisladas (Docker): ${d.docker ? 'Docker responde' : 'Docker no responde o no se comprobó'}`,
    // ADR-94: un permiso vivo se ve también aquí
    ...lineas.filter((l) => l.startsWith('· Permiso de subida')).map((l) => recortar(`  ${l.slice(2)}`)),
  ];
  if (avisos.length) {
    r.push('', `  Avisos (${avisos.length}):`);
    for (const a of avisos.slice(0, MAX_AVISOS)) {
      r.push(recortar(`  ⚠  ${a.texto}`));
      if (a.hacer) r.push(recortar(`     ${a.hacer}`));
    }
    if (avisos.length > MAX_AVISOS) r.push(`  y ${avisos.length - MAX_AVISOS} avisos más: fragua doctor --detalle`);
  }
  r.push(
    '',
    `  En el CHAT de ${d.herramientas}, con esta carpeta abierta: ${d.orden}`,
    '  En la TERMINAL: fragua status (dónde vas) · fragua doctor --detalle (todo lo comprobado)',
    '',
  );
  return r;
}

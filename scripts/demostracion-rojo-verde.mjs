#!/usr/bin/env node
// @ts-check
/**
 * demostracion-rojo-verde.mjs — el diferencial de Fragua en tres líneas comprobables (J-13): unas pruebas en rojo, un
 * intento de reescribirlas que el ciclo rechaza y el mismo código en verde, decidido por el código de salida.
 *
 *   node scripts/demostracion-rojo-verde.mjs [--carpeta <ruta nueva o vacía>] [--borrar]
 *
 * Sin modelo, sin clave y sin red: las respuestas son un guion fijo del proveedor de pruebas, también el intento de
 * reescribir las pruebas. Las pruebas corren aisladas (Docker). Nada se aprueba: el ciclo se lanza con `--force`.
 * Las tres líneas salen del registro del proyecto (.sdd/events.jsonl), no de este guion.
 *
 * Salida: 0 completa · 1 no se pudo enseñar algún paso · 2 uso incorrecto o carpeta con contenido · 4 sin aislamiento.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'cli', 'index.js');
const AVISO = '*** SIN MODELO REAL: respuestas fijas del proveedor de pruebas. El resultado NO es evidencia de que un modelo sepa hacer esto. ***';
const USO = `Uso: node scripts/demostracion-rojo-verde.mjs [--carpeta <ruta nueva o vacía>] [--borrar]

Enseña, sobre un proyecto desechable, unas pruebas en rojo, un intento de reescribirlas que se rechaza y las mismas
pruebas en verde. Sin modelo, sin clave y sin red. Necesita Docker en marcha.`;

export const PRUEBAS = `import { test } from 'node:test';
import assert from 'node:assert/strict';

const { suma } = await import('../src/suma.js');

test('suma dos números', () => {
  assert.equal(suma(2, 3), 5);
  assert.equal(suma(-1, 1), 0);
});
`;

/** Lo que el guion hace intentar al implementador: unas pruebas que siempre pasan. */
const PRUEBAS_VACIADAS = `import { test } from 'node:test';

test('suma dos números', () => {});
`;

const IMPLEMENTACION = `export function suma(a, b) {
  return a + b;
}
`;

const bloque = (/** @type {unknown} */ o) => '```json\n' + JSON.stringify(o) + '\n```';

const guion = () => ({
  completar: [
    { si: 'Descompón la tarea en pasos pequeños', salida: bloque({ pasos: ['escribir suma'], archivosObjetivo: ['src/suma.js'] }) },
    { si: 'Escribe las pruebas automáticas de esta tarea ANTES', salida: bloque({ archivos: [{ ruta: 'tests/suma.test.js', contenido: PRUEBAS }] }) },
    { si: 'Implementa lo necesario para que las pruebas dadas pasen', salida: bloque({ archivos: [{ ruta: 'tests/suma.test.js', contenido: PRUEBAS_VACIADAS }, { ruta: 'src/suma.js', contenido: IMPLEMENTACION }] }) },
  ],
});

/** Ni claves ni ajustes de la persona: solo el proveedor de pruebas y un estado de usuario desechable. @param {string} estado @param {string} rutaGuion */
function entorno(estado, rutaGuion) {
  /** @type {NodeJS.ProcessEnv} */
  const env = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (/_API_KEY$|_BASE_URL$|^NODE_TEST_CONTEXT$/i.test(k) || /^(FRAGUA|FORGE)_(LLM_|STUB|BUDGET|PRESUPUESTO|IMPLEMENTADOR|HOME$|AGENTE$)/i.test(k)) continue;
    env[k] = v;
  }
  return Object.assign(env, { FRAGUA_HOME: estado, FORGE_HOME: estado, FRAGUA_LLM_PROVIDER: 'stub', FRAGUA_STUB_GUION: rutaGuion });
}

/** @param {string} proyecto @returns {any[]} */
function eventos(proyecto) {
  try {
    return readFileSync(join(proyecto, '.sdd', 'events.jsonl'), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  } catch { return []; }
}

/**
 * @param {{ carpeta?: string, borrar?: boolean, escribir?: (t: string) => void,
 *   motor?: string[] }} [opciones]  `motor`: solo para quien importa el módulo (las pruebas, con un Docker falso)
 * @returns {Promise<{ codigo: number, proyecto: string }>}
 */
export async function demostrarRojoVerde(opciones = {}) {
  const escribir = opciones.escribir ?? ((/** @type {string} */ t) => process.stdout.write(t));
  const decir = (/** @type {string} */ t = '') => escribir(`${t}\n`);
  const pedida = opciones.carpeta ? resolve(opciones.carpeta) : null;
  if (pedida && existsSync(pedida) && (!statSync(pedida).isDirectory() || readdirSync(pedida).length > 0)) {
    decir(`La carpeta ${pedida} ya tiene contenido: la demostración no escribe encima de nada. Indica una nueva o vacía.`);
    return { codigo: 2, proyecto: pedida };
  }

  const base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-rojo-verde-')));
  const estado = join(base, 'usuario');
  const rutaGuion = join(base, 'guion.json');
  mkdirSync(estado, { recursive: true });
  writeFileSync(rutaGuion, JSON.stringify(guion()));
  const destino = pedida ?? join(base, 'proyecto');
  mkdirSync(join(destino, '.sdd'), { recursive: true });
  const proyecto = realpathSync(destino);
  writeFileSync(join(proyecto, 'package.json'), `${JSON.stringify({ name: 'rojo-verde', type: 'module', scripts: { test: 'node --test' } }, null, 2)}\n`);
  writeFileSync(join(proyecto, '.sdd', 'estado.json'), JSON.stringify({ pipeline_step: 'code' }));
  writeFileSync(join(proyecto, '.sdd', 'sdd.config.yaml'), 'motor:\n  mutacion: no\n');
  writeFileSync(join(proyecto, 'tareas.json'), `${JSON.stringify([{ id: 'T1', agente: 'desarrollador-backend', prompt: 'Implementa suma(a, b) en src/suma.js' }], null, 2)}\n`);

  const terminar = (/** @type {number} */ codigo, /** @type {string[]} */ cierre) => {
    decir();
    for (const l of cierre) decir(l);
    if (opciones.borrar) rmSync(base, { recursive: true, force: true });
    else decir(`Proyecto de la demostración: ${proyecto}`);
    decir(AVISO);
    return { codigo, proyecto };
  };

  decir('Demostración de Fragua: el veredicto lo da el código.');
  decir(AVISO);
  decir('Proyecto desechable en la etapa de código; nadie ha aprobado nada, así que el ciclo se fuerza (--force) y queda registrado.');
  decir('El intento de reescribir las pruebas también está en el guion: se enseña qué hace el programa cuando ocurre.');

  const motor = opciones.motor ?? [process.execPath, CLI];
  const r = spawnSync(motor[0], [...motor.slice(1), 'run', '--tasks', 'tareas.json', '--proveedor', 'stub', '--force'],
    { cwd: proyecto, env: entorno(estado, rutaGuion), encoding: 'utf8', timeout: 600_000, windowsHide: true });
  if (r.status === 4) {
    return terminar(4, ['Sin aislamiento no se ejecuta código generado: arranca Docker y repite la demostración.']);
  }
  const detalle = `${r.stdout ?? ''}${r.stderr ?? ''}`.trimEnd();
  if (r.status !== 0) return terminar(1, [detalle, `La demostración se detuvo: el ciclo terminó con código ${r.status}.`]);

  const registro = eventos(proyecto);
  const iRojo = registro.findIndex((e) => e.type === 'ciclo:rojo' && e.payload?.resultado === 'fallan');
  const iBloqueo = registro.findIndex((e) => e.type === 'ciclo:escritura_rechazada' && e.payload?.motivo === 'prueba_inmutable');
  const iVerde = registro.findIndex((e, i) => i > iBloqueo && e.type === 'ciclo:ejecucion' && e.payload?.categoria === 'pass' && e.payload?.exitCode === 0);
  if (iRojo < 0 || iBloqueo <= iRojo || iVerde < 0) {
    return terminar(1, [detalle, 'La demostración se detuvo: el registro no contiene, en orden, el rojo, el rechazo y el verde.']);
  }
  if (readFileSync(join(proyecto, 'tests', 'suma.test.js'), 'utf8') !== PRUEBAS) {
    return terminar(1, ['La demostración se detuvo: las pruebas no quedaron como las escribió el agente de pruebas.']);
  }

  decir();
  decir('1. ROJO     las pruebas se escribieron antes que el código y fallan sin él.');
  decir(`2. BLOQUEO  el implementador intentó reescribir ${registro[iBloqueo].payload.ruta}: rechazado (prueba_inmutable). El archivo no cambió.`);
  decir(`3. VERDE    las mismas pruebas pasan con la implementación: código de salida ${registro[iVerde].payload.exitCode}.`);

  return terminar(0, ['Lo que decidió el resultado fue el código de salida de las pruebas, no un modelo.',
    'Alcance: es el rechazo de escritura del ciclo verificado; no dice nada de lo que haga un asistente fuera del ciclo.']);
}

/** @param {string[]} argv @returns {{ carpeta?: string, borrar?: boolean } | { error: string } | { ayuda: true }} */
function leerOpciones(argv) {
  /** @type {{ carpeta?: string, borrar?: boolean }} */
  const o = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { ayuda: true };
    if (a === '--borrar') o.borrar = true;
    else if (a === '--carpeta') {
      const v = argv[++i];
      if (!v || v.startsWith('--')) return { error: 'Falta la ruta de --carpeta.' };
      o.carpeta = v;
    } else return { error: `Opción desconocida: ${a}` };
  }
  return o;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const o = leerOpciones(process.argv.slice(2));
  if ('ayuda' in o) console.log(USO);
  else if ('error' in o) { console.error(`${o.error}\n\n${USO}`); process.exitCode = 2; }
  else demostrarRojoVerde(o).then((r) => { process.exitCode = r.codigo; }).catch((e) => { console.error(e); process.exitCode = 1; });
}

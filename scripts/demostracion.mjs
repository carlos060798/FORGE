#!/usr/bin/env node
// @ts-check
/**
 * demostracion.mjs — el camino completo de Fragua sobre un proyecto desechable, con el proveedor de pruebas
 * (spec 2026-12-04-demostracion-reproducible). Sin clave, sin gasto y sin modelo: las respuestas son fijas.
 *
 * Termina con la demostración del diferencial (demostracion-rojo-verde.mjs): el rojo, el rechazo de la reescritura de las
 * pruebas y el verde, en otro proyecto desechable (J-13).
 *
 *   node scripts/demostracion.mjs [--carpeta <ruta nueva o vacía>] [--sin-preguntas] [--borrar]
 *
 * Salida: 0 completa · 1 un paso falló · 2 uso incorrecto o carpeta con contenido · 3 la aprobación no se dio
 *         · 4 sin aislamiento (Docker): el ciclo no ejecuta código fuera del entorno aislado.
 *
 * La demostración NO aprueba nada. Con un terminal, la aprobación la teclea la persona (`fragua aprobar spec`);
 * sin él, el ciclo se lanza con `--force`, que avisa y deja un evento de ejecución forzada.
 */

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { demostrarRojoVerde } from './demostracion-rojo-verde.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(RAIZ, 'cli', 'index.js');

export const SALIDA_DEMO = Object.freeze({ OK: 0, FALLO: 1, USO: 2, SIN_APROBACION: 3, SIN_AISLAMIENTO: 4 });

const AVISO = '*** SIN MODELO REAL: respuestas fijas del proveedor de pruebas. El resultado NO es evidencia de que un modelo sepa hacer esto. ***';

const USO = `Uso: node scripts/demostracion.mjs [--carpeta <ruta nueva o vacía>] [--sin-preguntas] [--borrar]

Recorre el camino completo sobre un proyecto desechable: instalar, diagnosticar, especificar, aprobar, ejecutar el ciclo
verificado y comprobar el resultado. No necesita clave de modelo ni gasta dinero. El ciclo necesita Docker en marcha.

  --carpeta <ruta>   Dónde crear el proyecto (tiene que no existir o estar vacía). Por defecto, una carpeta temporal.
  --sin-preguntas    No pide la aprobación: lanza el ciclo forzado, a la vista, y queda registrado.
  --borrar           Borra la carpeta temporal al terminar.`;

// ─── Lo que «dice el modelo»: fijo, escrito aquí ─────────────────────────────

const TAREA = 'Implementa suma(a, b) y esPar(n) en src/suma.js';

const SPEC = `# Especificación de la demostración: operaciones con números

> Estado: borrador (preparada por la demostración; nadie la ha aprobado)

## Qué y por qué

Hace falta sumar dos números y saber si un número es par.

## Criterios de aceptación

- CA-001-01 Dado 2 y 3, cuando se suman, entonces el resultado es 5.
- CA-001-02 Dado un texto en lugar de un número, cuando se suma, entonces se rechaza con un error.
- CA-001-03 Dado 4, cuando se pregunta si es par, entonces la respuesta es sí; dado 7, no.
`;

const PRUEBAS = `import { test } from 'node:test';
import assert from 'node:assert/strict';

const { suma, esPar } = await import('../src/suma.js');

test('suma dos números', () => {
  assert.equal(suma(2, 3), 5);
  assert.equal(suma(-1, 1), 0);
  assert.throws(() => suma('2', 3), TypeError);
});
test('esPar', () => {
  assert.equal(esPar(4), true);
  assert.equal(esPar(7), false);
});
`;

const IMPLEMENTACION = `export function suma(a, b) {
  if (typeof a !== 'number' || typeof b !== 'number') throw new TypeError('suma solo admite números');
  return a + b;
}

export function esPar(n) {
  return n % 2 === 0;
}
`;

const bloque = (/** @type {unknown} */ o) => '```json\n' + JSON.stringify(o) + '\n```';

/** Reglas del proveedor de pruebas: responde según qué le pide el ciclo (plan, pruebas, implementación). */
function guion() {
  return {
    completar: [
      { si: 'Descompón la tarea en pasos pequeños', salida: bloque({ pasos: ['escribir suma y esPar'], archivosObjetivo: ['src/suma.js'] }) },
      { si: 'Escribe las pruebas automáticas de esta tarea ANTES', salida: bloque({ archivos: [{ ruta: 'tests/suma.test.js', contenido: PRUEBAS }] }) },
      { si: 'Implementa lo necesario para que las pruebas dadas pasen', salida: bloque({ archivos: [{ ruta: 'src/suma.js', contenido: IMPLEMENTACION }] }) },
    ],
  };
}

// ─── Entorno: nada de la persona ni de sus claves ────────────────────────────

const CLAVES_AJENAS = /^(ANTHROPIC_API_KEY|CLAUDE_API_KEY|OPENAI_API_KEY|OPENAI_BASE_URL|GEMINI_API_KEY|GEMINI_BASE_URL|GOOGLE_API_KEY|OLLAMA_BASE_URL|NODE_TEST_CONTEXT)$/i;
const AJUSTES_AJENOS = /^(FRAGUA|FORGE)_(LLM_|STUB|BUDGET|PRESUPUESTO|IMPLEMENTADOR|HOME$|AGENTE$)/i;

/** @param {string} estadoUsuario @param {string} rutaGuion */
function entorno(estadoUsuario, rutaGuion) {
  /** @type {NodeJS.ProcessEnv} */
  const env = {};
  for (const [k, v] of Object.entries(process.env)) if (!CLAVES_AJENAS.test(k) && !AJUSTES_AJENOS.test(k)) env[k] = v;
  return Object.assign(env, { FRAGUA_HOME: estadoUsuario, FORGE_HOME: estadoUsuario, FRAGUA_LLM_PROVIDER: 'stub', FRAGUA_STUB_GUION: rutaGuion });
}

/** @param {string} ruta */
const leerJson = (ruta) => JSON.parse(readFileSync(ruta, 'utf8'));

/**
 * Lo firmado en la demostración lleva su clave temporal: sin decir dónde está, comprobarlo después desde la terminal de la
 * persona parece una alteración (spec 2026-12-05-demostracion-evidencia-comprobable).
 * @param {string} estadoUsuario
 */
function comoComprobar(estadoUsuario) {
  return [
    'Lo firmado aquí usa una clave temporal de la demostración, no la tuya: desde tu terminal normal las firmas no se pueden',
    'comprobar (o parecen no valer). Para comprobarlas, entra en el proyecto y define FRAGUA_HOME con esta carpeta:',
    `  ${estadoUsuario}`,
    'PowerShell:  $env:FRAGUA_HOME = \'<esa carpeta>\'; fragua verificar --comprobar-evidencia',
    'bash:        FRAGUA_HOME=\'<esa carpeta>\' fragua verificar --comprobar-evidencia',
  ];
}

/**
 * @typedef {{ id: string, codigo: number }} Paso
 * @typedef {Object} Opciones
 * @property {string} [carpeta]      carpeta del proyecto (nueva o vacía)
 * @property {boolean} [interactivo] hay una persona delante de un terminal
 * @property {boolean} [borrar]
 * @property {(texto: string) => void} [escribir]
 * @property {string[]} [motor]      SOLO para quien importa el módulo (las pruebas, con un Docker falso): el programa que
 *   atiende `run`. La línea de órdenes no lo recibe de ningún argumento, archivo ni variable de entorno.
 * @property {(d: { proyecto: string, env: NodeJS.ProcessEnv }) => number | Promise<number>} [aprobar]  ídem: quién pide la aprobación
 */

/**
 * @param {Opciones} [opciones]
 * @returns {Promise<{ codigo: number, pasos: Paso[], proyecto: string, estadoUsuario: string }>}
 */
export async function demostrar(opciones = {}) {
  const escribir = opciones.escribir ?? ((/** @type {string} */ t) => process.stdout.write(t));
  const decir = (/** @type {string} */ t = '') => escribir(`${t}\n`);
  /** @type {Paso[]} */
  const pasos = [];

  const pedida = opciones.carpeta ? resolve(opciones.carpeta) : null;
  if (pedida && existsSync(pedida) && (!statSync(pedida).isDirectory() || readdirSync(pedida).length > 0)) {
    decir(`La carpeta ${pedida} ya tiene contenido: la demostración no escribe encima de nada. Indica una nueva o vacía.`);
    return { codigo: SALIDA_DEMO.USO, pasos, proyecto: pedida, estadoUsuario: '' };
  }

  const base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-demo-')));
  const estadoUsuario = join(base, 'usuario');
  mkdirSync(estadoUsuario, { recursive: true });
  const rutaGuion = join(base, 'guion.json');
  writeFileSync(rutaGuion, JSON.stringify(guion()));
  const proyectoPedido = pedida ?? join(base, 'proyecto');
  mkdirSync(proyectoPedido, { recursive: true });
  const proyecto = realpathSync(proyectoPedido);
  const env = entorno(estadoUsuario, rutaGuion);

  /** Ejecuta una orden de la CLI en el proyecto y enseña su salida. @param {string[]} args @param {string[]} [programa] */
  const orden = (args, programa = [process.execPath, CLI]) => {
    decir(`\n$ fragua ${args.join(' ')}`);
    const r = spawnSync(programa[0], [...programa.slice(1), ...args], { cwd: proyecto, env, encoding: 'utf8', timeout: 600_000, windowsHide: true });
    const texto = `${r.stdout ?? ''}${r.stderr ?? ''}${r.error ? `\n${r.error.message}` : ''}`.trimEnd();
    if (texto) decir(texto.split('\n').map((l) => `    ${l}`).join('\n'));
    return r.status ?? SALIDA_DEMO.FALLO;
  };
  const paso = (/** @type {string} */ id, /** @type {string} */ titulo) => { decir(`\n── ${titulo}`); const p = { id, codigo: 0 }; pasos.push(p); return p; };
  const terminar = (/** @type {number} */ codigo, /** @type {string[]} */ cierre) => {
    decir();
    for (const l of cierre) decir(l);
    if (opciones.borrar) { rmSync(base, { recursive: true, force: true }); decir('La carpeta temporal se ha borrado.'); }
    else {
      decir(`Proyecto de la demostración: ${proyecto}`);
      if (codigo === SALIDA_DEMO.OK) for (const l of comoComprobar(estadoUsuario)) decir(l);
    }
    decir(AVISO);
    return { codigo, pasos, proyecto, estadoUsuario };
  };
  const fallo = (/** @type {Paso} */ p) => terminar(SALIDA_DEMO.FALLO, [`La demostración se detuvo: el paso «${p.id}» terminó con código ${p.codigo}.`]);

  decir('Demostración de Fragua: de una especificación a código comprobado.');
  decir(AVISO);
  decir(`Todo ocurre en una carpeta temporal (${base}); no se usa ninguna clave tuya.`);

  let p = paso('version', '1. Qué versión es');
  if ((p.codigo = orden(['--version'])) !== 0) return fallo(p);

  p = paso('instalar', '2. Instalar en un proyecto vacío (carpeta común de skills, sin herramienta concreta)');
  writeFileSync(join(proyecto, 'package.json'), `${JSON.stringify({ name: 'demostracion', type: 'module', scripts: { test: 'node --test' } }, null, 2)}\n`);
  if ((p.codigo = orden(['init', '--integracion', 'agents'])) !== 0) return fallo(p);

  p = paso('diagnostico', '3. Diagnosticar el equipo');
  if ((p.codigo = orden(['doctor'])) !== 0) return fallo(p);

  p = paso('especificacion', '4. Una especificación (aquí viene preparada; en tu proyecto la redacta tu asistente y la lees tú)');
  const idSpec = 'demostracion-suma';
  const carpetaSpec = join(proyecto, '.sdd', 'especificaciones', idSpec);
  mkdirSync(carpetaSpec, { recursive: true });
  writeFileSync(join(carpetaSpec, 'spec.md'), SPEC);
  writeFileSync(join(carpetaSpec, 'plan.md'), `# Plan\n\nUn módulo \`src/suma.js\` con las dos operaciones.\n`);
  const rutaEstado = join(proyecto, '.sdd', 'estado.json');
  writeFileSync(rutaEstado, JSON.stringify({ pipeline_step: 'spec', spec_activa: idSpec, spec_aprobado: false }, null, 2));
  writeFileSync(join(proyecto, 'tareas.json'), `${JSON.stringify([{ id: 'T1', agente: 'desarrollador-backend', prompt: TAREA }], null, 2)}\n`);
  decir(SPEC.split('\n').map((l) => `    ${l}`).join('\n'));

  p = paso('sin-aprobacion', '5. Intentar avanzar sin aprobación (tiene que negarse)');
  p.codigo = orden(['step', 'plan']);
  if (p.codigo === 0) return terminar(SALIDA_DEMO.FALLO, ['La demostración se detuvo: se avanzó sin aprobación, y no debería.']);
  decir('    Correcto: sin aprobación no se pasa a planificar.');

  const interactivo = opciones.interactivo === true;
  const run = ['run', '--tasks', 'tareas.json', '--proveedor', 'stub'];
  p = paso('aprobacion', '6. La aprobación es de una persona');
  if (interactivo) {
    decir('Lee la especificación de arriba. Si la das por buena, teclea el código que te pida la orden; si no, cancela.');
    const aprobar = opciones.aprobar ?? (() => {
      decir('\n$ fragua aprobar spec');
      return spawnSync(process.execPath, [CLI, 'aprobar', 'spec'], { cwd: proyecto, env, stdio: 'inherit' }).status ?? SALIDA_DEMO.FALLO;
    });
    p.codigo = await aprobar({ proyecto, env });
    if (p.codigo !== 0) return terminar(SALIDA_DEMO.SIN_APROBACION, ['No hubo aprobación: la demostración se detiene aquí, como haría el producto.']);
  } else {
    decir('No hay nadie delante de un terminal, así que nadie ha aprobado nada y la demostración no lo finge.');
    decir('Para poder enseñar el resto, fuerza el avance y la ejecución: queda un evento firmado en el registro. En tu proyecto, no lo hagas.');
    run.push('--force');
  }
  // La etapa de código no se abre a mano: exige una prueba en rojo registrada, y la abre el propio ciclo
  const destinos = interactivo ? ['plan', 'tasks'] : ['plan --force', 'tasks'];
  for (const destino of destinos) {
    const args = destino === 'plan --force' ? ['step', 'plan', '--force', '--motivo', 'demostración: nadie ha aprobado nada'] : ['step', destino];
    if ((p.codigo = orden(args)) !== 0) return fallo(p);
  }

  p = paso('ciclo', '7. Ciclo verificado: unas pruebas que deben fallar, el código, y el veredicto de las pruebas en aislamiento');
  p.codigo = orden(run, opciones.motor ?? [process.execPath, CLI]);
  if (p.codigo === SALIDA_DEMO.SIN_AISLAMIENTO) {
    return terminar(SALIDA_DEMO.SIN_AISLAMIENTO, [
      'Sin aislamiento no se ejecuta código generado: arranca Docker y repite la demostración.',
      'Hasta aquí se ha visto: instalación, diagnóstico, especificación y la negativa a avanzar sin aprobación.',
    ]);
  }
  if (p.codigo !== 0) return fallo(p);

  p = paso('resultado', '8. Qué quedó');
  if ((p.codigo = orden(['status'])) !== 0) return fallo(p);
  for (const archivo of ['tests/suma.test.js', 'src/suma.js']) {
    if (!existsSync(join(proyecto, archivo))) return terminar(SALIDA_DEMO.FALLO, [`La demostración se detuvo: falta ${archivo}.`]);
    decir(`    escrito: ${archivo}`);
  }

  if (!opciones.motor) {
    p = paso('verificar', '9. Veredicto aparte, sin ningún modelo: fragua verificar, con registro de evidencia');
    if ((p.codigo = orden(['verificar', '--registrar'])) !== 0) return fallo(p);
    p = paso('evidencia', '10. Comprobar la cadena de evidencia');
    if ((p.codigo = orden(['verificar', '--comprobar-evidencia'])) !== 0) return fallo(p);
  }

  p = paso('rojo-bloqueo-verde', '11. Lo que distingue al ciclo: rojo, intento de reescribir las pruebas rechazado y verde (en otro proyecto)');
  p.codigo = (await demostrarRojoVerde({ carpeta: join(base, 'rojo-verde'), escribir, borrar: opciones.borrar, motor: opciones.motor })).codigo;
  if (p.codigo !== 0) return fallo(p);

  return terminar(SALIDA_DEMO.OK, ['Camino completo recorrido. Lo que decidió el éxito fue el código de salida de las pruebas, no un modelo.']);
}

/** @param {string[]} argv @returns {Opciones | { error: string } | { ayuda: true }} */
export function leerOpciones(argv) {
  /** @type {Opciones} */
  const o = { interactivo: Boolean(process.stdin.isTTY && process.stdout.isTTY) };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--help' || a === '-h') return { ayuda: true };
    if (a === '--sin-preguntas') o.interactivo = false;
    else if (a === '--borrar') o.borrar = true;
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
  if ('ayuda' in o) { console.log(USO); }
  else if ('error' in o) { console.error(`${o.error}\n\n${USO}`); process.exitCode = SALIDA_DEMO.USO; }
  else demostrar(o).then((r) => { process.exitCode = r.codigo; }).catch((e) => { console.error(e); process.exitCode = SALIDA_DEMO.FALLO; });
}

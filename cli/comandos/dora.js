// @ts-check
/**
 * `fragua dora` — métricas DORA a partir de los despliegues anotados (spec 2026-12-05-metricas-dora-con-datos-propios).
 * Sin red ni modelo. Códigos de salida: 0 bien, 1 dato u opción no válidos.
 */

import { randomBytes } from 'node:crypto';
import { actorActual } from '../../core/actor.js';
import { calcularDora, lineasDora } from '../../core/dora/calculo.js';
import { cambiosEntre, resolverCommit } from '../../core/dora/git.js';
import { anotar, instanteDe, leerRegistro, NOMBRE_VALIDO } from '../../core/dora/registro.js';

const CON_VALOR = { informe: ['--dias', '--entorno'], registrar: ['--resultado', '--entorno', '--commit', '--fecha', '--id'], fallo: ['--fecha'], recuperado: ['--fecha'] };
const SIN_VALOR = { informe: ['--json'], registrar: ['--planificado', '--por-incidente'], fallo: [], recuperado: [] };

/** @param {keyof typeof CON_VALOR} orden @param {string[]} args */
function leerOpciones(orden, args) {
  /** @type {Record<string, string>} */
  const opciones = {};
  /** @type {string[]} */
  const sueltos = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (!a.startsWith('--')) { sueltos.push(a); continue; }
    const igual = a.indexOf('=');
    const clave = igual === -1 ? a : a.slice(0, igual);
    if (Object.hasOwn(opciones, clave)) throw new Error(`${clave} está repetida.`);
    if (SIN_VALOR[orden].includes(/** @type {never} */ (clave)) && igual === -1) { opciones[clave] = 'si'; continue; }
    if (!CON_VALOR[orden].includes(clave)) throw new Error(`opción desconocida: ${a}`);
    const valor = igual === -1 ? args[++i] : a.slice(igual + 1);
    if (valor === undefined || valor === '' || valor.startsWith('--')) throw new Error(`falta el valor de ${clave}.`);
    opciones[clave] = valor;
  }
  return { opciones, sueltos };
}

/** @param {string|undefined} texto */
function fechaDe(texto) {
  if (texto === undefined) return new Date().toISOString();
  const t = instanteDe(texto);
  if (!Number.isFinite(t)) throw new Error(`fecha no válida: "${texto}". Escríbela con hora y zona, por ejemplo 2026-12-05T14:30:00Z.`);
  if (t > Date.now() + 5 * 60_000) throw new Error(`la fecha "${texto}" es futura: solo se anota lo que ya pasó.`);
  return new Date(t).toISOString();
}

/** @param {string} cwd @param {Record<string, string>} o */
function registrar(cwd, o) {
  const resultado = o['--resultado'];
  if (resultado !== 'ok' && resultado !== 'fallo') throw new Error('indica --resultado ok o --resultado fallo.');
  if (o['--planificado'] && o['--por-incidente']) throw new Error('--planificado y --por-incidente se excluyen.');
  const id = o['--id'] ?? `d-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}`;
  const entorno = o['--entorno'] ?? 'produccion';
  if (!NOMBRE_VALIDO.test(id) || !NOMBRE_VALIDO.test(entorno)) throw new Error('--id y --entorno admiten letras, números, punto, guion y guion bajo (64 como mucho).');
  let commit;
  if (o['--commit'] !== undefined) {
    const r = resolverCommit(cwd, o['--commit']);
    if (r.ok === false) throw new Error(`${r.motivo}.`);
    commit = r.sha;
  }
  const incidente = o['--por-incidente'] ? true : o['--planificado'] ? false : undefined;
  anotar(cwd, { tipo: 'despliegue', id, fecha: fechaDe(o['--fecha']), entorno, resultado, ...(commit ? { commit } : {}), ...(incidente !== undefined ? { incidente } : {}), quien: actorActual() });
  console.log(`Anotado el despliegue ${id} (${entorno}, ${resultado}).`);
}

/** @param {string[]} args @returns {number} */
export function cmdDora(args) {
  const cwd = process.cwd();
  try {
    const primero = args[0] !== undefined && !args[0].startsWith('--') ? args[0] : null;
    if (primero !== null && !['registrar', 'fallo', 'recuperado'].includes(primero)) throw new Error(`orden desconocida: dora ${primero}. Hay: registrar, fallo, recuperado.`);
    const orden = /** @type {keyof typeof CON_VALOR} */ (primero ?? 'informe');
    const { opciones, sueltos } = leerOpciones(orden, args.slice(primero === null ? 0 : 1));
    if (orden === 'fallo' || orden === 'recuperado') {
      if (sueltos.length !== 1) throw new Error(`indica el identificador del despliegue: fragua dora ${orden} <id>.`);
      anotar(cwd, { tipo: orden, id: sueltos[0], fecha: fechaDe(opciones['--fecha']), quien: actorActual() });
      console.log(`Anotado: ${sueltos[0]} ${orden === 'fallo' ? 'falló' : 'se recuperó'}.`);
      return 0;
    }
    if (sueltos.length > 0) throw new Error(`sobra: ${sueltos.join(' ')}`);
    if (orden === 'registrar') { registrar(cwd, opciones); return 0; }
    const dias = Number(opciones['--dias'] ?? 30);
    if (!Number.isInteger(dias) || dias < 1 || dias > 3650) throw new Error('--dias debe ser un entero entre 1 y 3650.');
    const entorno = opciones['--entorno'] ?? 'produccion';
    const informe = calcularDora({ ...leerRegistro(cwd), ahora: Date.now(), dias, entorno, cambios: (a, b) => cambiosEntre(cwd, a, b) });
    if (opciones['--json']) console.log(JSON.stringify(informe, null, 2));
    else for (const l of lineasDora(informe)) console.log(l);
    return 0;
  } catch (e) {
    console.error(`No se hizo nada: ${e instanceof Error ? e.message : String(e)}`);
    return 1;
  }
}

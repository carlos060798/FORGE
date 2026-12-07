/**
 * cli/verificar.js — `fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] [--registrar]
 *                      [--mutacion (--archivos <a,b> | --desde <ref>) [--mutacion-minima <0..1>]]`
 *
 * Códigos de salida (los de `fragua run`): 0 pasa · 1 falla, cero pruebas o mutación bajo el mínimo / no
 * concluyente (solo con --mutacion-minima) · 4 sin Docker o infraestructura · 5 no verificable (sin lenguaje cubierto; no se ejecutó nada).
 * No existe ninguna opción para ejecutar sin aislamiento. No llama a ningún modelo.
 * Con --informe-entrega no se verifica nada: 0 solo si lo registrado permite entregar (pasó, con aprobación comprobable y sin el
 * proveedor de pruebas) · 4 falló el entorno de aquella verificación · 1 el resto, o el informe no se generó o no se pudo guardar.
 */

import * as fs from 'fs';
import * as path from 'path';

const CON_VALOR = new Set(['cwd', 'comando', 'archivos', 'desde', 'mutacion-minima', 'rojo-desde']);
const BOOLEANAS = new Set(['json', 'mutacion', 'registrar', 'comprobar-evidencia', 'exigir-informes', 'comprobar-aprobaciones', 'criterios', 'exigir-cobertura-de-criterios', 'informe-entrega', 'guardar']);
export const USO = 'Uso: fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] [--registrar] [--rojo-desde <ref>] [--mutacion (--archivos <a,b> | --desde <ref>) [--mutacion-minima <0..1>]]\n       fragua verificar --comprobar-evidencia [--exigir-informes] [--cwd <dir>] [--json]\n       fragua verificar --comprobar-aprobaciones [--cwd <dir>] [--json]\n       fragua verificar --informe-entrega [--guardar] [--cwd <dir>] [--json]';
const NUMERO_0_1 = /^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/;

/**
 * @typedef {{ cwd?: string, comando?: string, json: boolean, registrar: boolean, comprobarEvidencia?: boolean, exigirInformes?: boolean, comprobarAprobaciones?: boolean, rojoDesde?: string, criterios?: { exigir: boolean }, informeEntrega?: { guardar: boolean },
 *   mutacion?: { archivos?: string[], desde?: string, minima?: number } }} OpcionesCli
 */

/**
 * @param {string[]} argv
 * @returns {OpcionesCli | { error: string }}
 */
export function leerOpciones(argv) {
  /** @type {Record<string, string>} */
  const v = {};
  /** @type {Set<string>} */
  const activas = new Set();
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) return { error: `Argumento inesperado: "${a}". ${USO}` };
    const eq = a.indexOf('=');
    const nombre = a.slice(2, eq === -1 ? undefined : eq);
    if (BOOLEANAS.has(nombre)) { activas.add(nombre); continue; }
    if (!CON_VALOR.has(nombre)) return { error: `Opción desconocida: --${nombre}. ${USO}` };
    const valor = eq === -1 ? argv[++i] : a.slice(eq + 1);
    if (valor === undefined || valor === '') return { error: `La opción --${nombre} necesita un valor.` };
    v[nombre] = valor;
  }
  /** @type {OpcionesCli} */
  const o = { json: activas.has('json'), registrar: activas.has('registrar') };
  if (v.cwd !== undefined) o.cwd = v.cwd;
  if (v.comando !== undefined) o.comando = v.comando;
  if (v['rojo-desde'] !== undefined) o.rojoDesde = v['rojo-desde'];
  if (activas.has('guardar') && !activas.has('informe-entrega')) return { error: '--guardar solo tiene sentido con --informe-entrega.' };
  if (activas.has('exigir-informes') && !activas.has('comprobar-evidencia')) return { error: '--exigir-informes solo tiene sentido con --comprobar-evidencia.' };
  if (activas.has('informe-entrega')) {
    // Solo lee la cadena de evidencia: no se combina con nada que ejecute, registre u otro modo de lectura
    const otras = ['comando', 'archivos', 'desde', 'mutacion-minima', 'rojo-desde'].filter((n) => v[n] !== undefined);
    const modos = ['registrar', 'mutacion', 'comprobar-evidencia', 'comprobar-aprobaciones', 'criterios', 'exigir-cobertura-de-criterios'].filter((n) => activas.has(n));
    if (otras.length > 0 || modos.length > 0) return { error: `--informe-entrega solo lee la evidencia: no se combina con --${[...modos, ...otras][0]}.` };
    o.informeEntrega = { guardar: activas.has('guardar') };
    return o;
  }
  if (activas.has('comprobar-aprobaciones')) {
    // Solo lectura: exige un registro verificable para cada `aprobado_por_delegacion`
    const otras = ['comando', 'archivos', 'desde', 'mutacion-minima', 'rojo-desde'].filter((n) => v[n] !== undefined);
    if (activas.has('registrar') || activas.has('mutacion') || activas.has('comprobar-evidencia') || otras.length > 0) return { error: '--comprobar-aprobaciones solo lee: no se combina con --registrar, --mutacion, --comprobar-evidencia, --comando, --archivos, --desde ni --mutacion-minima.' };
    o.comprobarAprobaciones = true;
    return o;
  }
  if (activas.has('comprobar-evidencia')) {
    // Solo lectura: no se combina con nada que ejecute o registre
    const otras = ['comando', 'archivos', 'desde', 'mutacion-minima', 'rojo-desde'].filter((n) => v[n] !== undefined);
    if (activas.has('registrar') || activas.has('mutacion') || otras.length > 0) return { error: '--comprobar-evidencia solo lee: no se combina con --registrar, --mutacion, --comando, --archivos, --desde ni --mutacion-minima.' };
    o.comprobarEvidencia = true;
    if (activas.has('exigir-informes')) o.exigirInformes = true;
    return o;
  }

  if (activas.has('exigir-cobertura-de-criterios') && !activas.has('criterios')) return { error: '--exigir-cobertura-de-criterios solo tiene sentido con --criterios.' };
  if (activas.has('criterios')) {
    // Solo lectura: lee archivos y compara texto, no ejecuta nada
    const otras = ['comando', 'archivos', 'desde', 'mutacion-minima', 'rojo-desde'].filter((n) => v[n] !== undefined);
    if (activas.has('registrar') || activas.has('mutacion') || otras.length > 0) return { error: '--criterios solo lee: no se combina con --registrar, --mutacion, --comando, --archivos, --desde ni --mutacion-minima.' };
    o.criterios = { exigir: activas.has('exigir-cobertura-de-criterios') };
    return o;
  }

  const sueltas = ['archivos', 'desde', 'mutacion-minima'].filter((n) => v[n] !== undefined);
  if (!activas.has('mutacion')) {
    if (sueltas.length > 0) return { error: `--${sueltas[0]} solo tiene sentido con --mutacion.` };
    return o;
  }
  if (v.archivos === undefined && v.desde === undefined) {
    return { error: '--mutacion necesita saber qué medir: indica los archivos con --archivos <a,b> o los cambiados desde una referencia de git con --desde <ref>. No se muta el proyecto entero.' };
  }
  /** @type {{ archivos?: string[], desde?: string, minima?: number }} */
  const m = {};
  if (v.archivos !== undefined) {
    const lista = v.archivos.split(',').map((x) => x.trim()).filter(Boolean);
    if (lista.length === 0) return { error: '--archivos necesita al menos una ruta (separadas por comas).' };
    m.archivos = lista;
  }
  if (v.desde !== undefined) m.desde = v.desde;
  if (v['mutacion-minima'] !== undefined) {
    const t = v['mutacion-minima'];
    if (!NUMERO_0_1.test(t)) return { error: `--mutacion-minima no válido: "${t}". Debe ser un número entre 0 y 1 (0.6 es el 60 %).` };
    m.minima = Number(t);
  }
  o.mutacion = m;
  return o;
}

/**
 * @param {string[]} argv  argumentos tras `verificar`
 * @param {{ cli?: import('../core/sandbox/docker-cli.js').DockerCli, salida?: (t: string) => void, errores?: (t: string) => void }} [deps]
 * @returns {Promise<number>} código de salida
 */
export async function cmdVerificar(argv, deps = {}) {
  const salida = deps.salida ?? ((t) => process.stdout.write(t + '\n'));
  const errores = deps.errores ?? ((t) => process.stderr.write(t + '\n'));
  const o = leerOpciones(argv);
  if ('error' in o) { errores(`✗ ${o.error}`); return 1; }

  const cwd = path.resolve(o.cwd ?? process.cwd());
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) { errores(`✗ --cwd no es una carpeta: ${cwd}`); return 1; }

  if (o.comprobarAprobaciones) {
    const { comprobarDelegaciones } = await import('../core/aprobaciones-identidad.js');
    const c = comprobarDelegaciones(cwd);
    if (o.json) salida(JSON.stringify(c));
    else {
      salida(c.delegaciones.length === 0 ? 'Aprobaciones: no hay archivos con «aprobado_por_delegacion».' : `Aprobaciones por delegación: ${c.ok ? 'todas con registro verificable' : 'FALTA registro verificable'}.`);
      for (const d of c.delegaciones) salida(`  ${d.ok ? '✓' : '✗'} ${d.id}${d.motivo ? `: ${d.motivo}` : ''}`);
      for (const e of c.errores) salida(`  ✗ registro: ${e}`);
    }
    return c.ok ? 0 : 1;
  }

  if (o.comprobarEvidencia) {
    const { comprobarEvidencia } = await import('../core/evidencia/cadena.js');
    const c = decirSiNoHuboInformes(comprobarEvidencia(cwd), o.exigirInformes === true);
    salida(o.json ? JSON.stringify(c) : textoComprobacion(c));
    return c.ok ? 0 : 1;
  }

  if (o.informeEntrega) {
    // Carga diferida: el informe no se carga si no se pide
    const { informeDeEntrega, guardarEntrega } = await import('../core/evidencia/entrega.js');
    let r;
    try { r = informeDeEntrega(cwd); } catch (e) { r = /** @type {const} */ ({ ok: false, motivo: `No se pudo leer la evidencia: ${e instanceof Error ? e.message : String(e)}`, errores: [] }); }
    if (r.ok === false) {
      if (o.json) salida(JSON.stringify(r));
      errores(`✗ ${r.motivo}`);
      for (const x of r.errores) errores(`  ✗ [${x.tipo}]${x.id ? ` ${x.id}:` : ''} ${x.detalle}`);
      return 1;
    }
    const g = o.informeEntrega.guardar ? guardarEntrega(cwd, r) : null;
    if (g && g.ok === false) { errores(`✗ ${g.error}`); return 1; }
    const archivo = g && g.ok === true ? g.archivo : null;
    if (o.json) salida(JSON.stringify({ ...r, archivo }));
    else salida(archivo ? `${r.texto}\n\nGuardado en ${archivo}` : r.texto);
    // El informe ya salió; el código dice si lo registrado permite entregar (D8)
    if (r.codigoSalida !== 0) errores(`✗ Con este registro el trabajo no se puede dar por entregado (salida ${r.codigoSalida}): ${r.impedimentos.map((x) => x.texto).join('; ')}.`);
    return r.codigoSalida;
  }

  if (o.criterios) {
    const { matrizDelProyecto, textoMatriz } = await import('../core/evidencia/criterios.js');
    const r = matrizDelProyecto(cwd);
    if (!r.ok) { errores(`✗ ${r.motivo}`); return 1; }
    salida(o.json ? JSON.stringify({ spec: r.spec, ...r.matriz }) : textoMatriz(r.spec, r.matriz));
    // Por defecto solo informa; con la opción explícita, un criterio sin tarea o sin prueba da el código 1
    // Sin criterios con la forma CA-xxx-yy no hay nada que exigir: exigir cobertura en vacío no puede salir bien
    if (o.criterios.exigir && r.matriz.criterios.length === 0) { errores('✗ --exigir-cobertura-de-criterios: la especificación no tiene criterios CA-xxx-yy, no hay cobertura que comprobar.'); return 1; }
    return o.criterios.exigir && (r.matriz.sinTarea.length > 0 || r.matriz.sinPrueba.length > 0) ? 1 : 0;
  }

  // Carga diferida: ni el comando ni sus dependencias se cargan hasta aquí
  const { verificar } = await import('../core/verificar/index.js');
  const { textoDelResultado } = await import('../core/verificar/resultado.js');
  const r = await verificar({ cwd, comando: o.comando, cli: deps.cli, mutacion: o.mutacion, registrar: o.registrar, rojoDesde: o.rojoDesde });
  salida(o.json ? JSON.stringify(r) : textoDelResultado(r));
  return r.codigoSalida;
}

/**
 * Una cadena sin informes no tiene errores porque no hubo nada que comprobar: se dice, y quien quiera puede exigir al
 * menos uno.
 * @param {import('../core/evidencia/cadena.js').ResultadoComprobacion} c @param {boolean} exigir
 * @returns {import('../core/evidencia/cadena.js').ResultadoComprobacion}
 */
function decirSiNoHuboInformes(c, exigir) {
  if (c.informes > 0) return c;
  const sin = 'No se comprobó ningún informe: que no haya errores no significa que haya evidencia.';
  if (exigir) return { ...c, ok: false, errores: [...c.errores, { tipo: 'sin_informes', detalle: `${sin} Con --exigir-informes hace falta al menos uno.` }] };
  return { ...c, avisos: [...c.avisos, sin] };
}

/** @param {import('../core/evidencia/cadena.js').ResultadoComprobacion} c */
function textoComprobacion(c) {
  const nivel = { firmada: 'íntegra y firmada', encadenada_sin_firma: 'encadenada, NO firmada', firmas_no_verificables: 'encadenada; las firmas no se pueden comprobar aquí (sin la clave local)', rota: 'ROTA', vacia: 'sin informes encadenados' }[c.nivel];
  const l = [`Cadena de evidencia: ${nivel} (${c.informes} informe(s)).`];
  if (c.cabeza) l.push(`Cabeza: ${c.cabeza}`);
  l.push(`Cabeza guardada en tu estado de usuario: ${c.cabezaGuardada}.`);
  for (const e of c.errores) l.push(`  ✗ [${e.tipo}]${e.id ? ` ${e.id}:` : ''} ${e.detalle}`);
  for (const a of c.avisos) l.push(`  ! ${a}`);
  return l.join('\n');
}

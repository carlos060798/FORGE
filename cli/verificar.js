/**
 * cli/verificar.js — `fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] [--registrar]
 *                      [--mutacion (--archivos <a,b> | --desde <ref>) [--mutacion-minima <0..1>]]`
 * `fragua verificar --pantalla-vista [--capturas <a.png,b.png>] [--cwd <dir>]` no verifica: anota que una persona vio la
 * pantalla (CA-001-06), si quiere con dos capturas suyas (CA-001-10).
 *
 * Códigos de salida (los de `fragua run`): 0 pasa · 1 falla, cero pruebas o mutación bajo el mínimo / no
 * concluyente (solo con --mutacion-minima), o un aviso grave que una persona no aceptó (--aceptar-avisos) · 4 sin Docker o infraestructura · 5 no verificable (sin lenguaje cubierto; no se ejecutó nada).
 * `verificar` no tiene ninguna opción para ejecutar sin aislamiento; `comprobar --sin-aislar` sí, y lo decide una persona
 * (core/verificar/sin-aislar.js). No llama a ningún modelo.
 * Con --informe-entrega no se verifica nada: 0 solo si lo registrado permite entregar (pasó, con aprobación comprobable y sin el
 * proveedor de pruebas) · 4 falló el entorno de aquella verificación · 1 el resto, o el informe no se generó o no se pudo guardar.
 */

import * as fs from 'fs';
import * as path from 'path';
import { leerConfigCiclo } from '../core/ciclo/config.js';
import { rutaEscrita } from '../core/ruta-del-proyecto.js';
import { raizDeSdd } from '../core/copia/raiz.js';

const CON_VALOR = new Set(['cwd', 'comando', 'archivos', 'desde', 'mutacion-minima', 'rojo-desde', 'autor-pruebas', 'capturas', 'aceptar-avisos']);
const BOOLEANAS = new Set(['json', 'mutacion', 'registrar', 'comprobar-evidencia', 'exigir-informes', 'comprobar-aprobaciones', 'criterios', 'exigir-cobertura-de-criterios', 'informe-entrega', 'guardar', 'garantias', 'revision-estatica', 'pantalla-vista']);
export const USO = 'Uso: fragua verificar [--cwd <dir>] [--comando "<pruebas>"] [--json] [--registrar] [--rojo-desde <ref>] [--mutacion (--archivos <a,b> | --desde <ref>) [--mutacion-minima <0..1>]] [--autor-pruebas "<quién>"] [--aceptar-avisos "<por qué>"] [--garantias] [--detalle]\n       fragua verificar --criterios [--exigir-cobertura-de-criterios] [--cwd <dir>] [--json]\n       fragua verificar --comprobar-evidencia [--exigir-informes] [--cwd <dir>] [--json]\n       fragua verificar --comprobar-aprobaciones [--cwd <dir>] [--json]\n       fragua verificar --informe-entrega [--guardar] [--cwd <dir>] [--json]\n       fragua verificar --revision-estatica [--archivos <a,b> | --desde <ref>] [--cwd <dir>] [--json]\n       fragua verificar --pantalla-vista [--capturas <a.png,b.png>] [--cwd <dir>]';
export const USO_COMPROBAR = 'Uso: fragua comprobar [--desde <ref>] [--detalle] [--mutacion] [--cwd <dir>] [--comando "<pruebas>"] [--registrar] [--json] [--aceptar-avisos "<por qué>"] [--sin-aislar]\n       Juzga un cambio que ya tienes, lo haya escrito quien lo haya escrito: tus pruebas tienen que fallar sin él, pasar con él y notar un error puesto a propósito. No sale con 0 si se borró o se saltó una prueba, si ninguna ejecuta parte de lo que cambió o si notan menos de la mitad de los errores.\n       --aceptar-avisos da por bueno un caso así cuando es correcto: solo una persona, en su terminal y con un código; el motivo queda escrito.\n       Sin --desde compara con el último commit si hay cambios sin confirmar; si no, con el punto en que tu rama se separó de la principal, o con el commit anterior. --desde <ref> es una rama, etiqueta o commit de antes del cambio.\n       --sin-aislar no usa Docker: ejecuta tus pruebas en este equipo, sobre una copia temporal, con tus permisos y con acceso a tus archivos y a la red. El resultado dice SIN AISLAR. Lo decide una persona, en su terminal y con un código; un agente solo puede si la especificación aprobada dice pruebas_en: equipo. Nunca se activa sola.\n       --detalle añade cada garantía con SÍ o NO y la salida de las pruebas. Mismos códigos de salida que «fragua verificar». Sin modelo.';
const LECTURAS = ['informe-entrega', 'comprobar-aprobaciones', 'comprobar-evidencia', 'criterios', 'revision-estatica', 'pantalla-vista'];
const NUMERO_0_1 = /^(?:0(?:\.\d+)?|1(?:\.0+)?|\.\d+)$/;

/**
 * @typedef {{ cwd?: string, comando?: string, json: boolean, registrar: boolean, comprobarEvidencia?: boolean, exigirInformes?: boolean, comprobarAprobaciones?: boolean, rojoDesde?: string, autorPruebas?: string, aceptarAvisos?: string, garantias?: boolean, pantallaVista?: boolean, capturas?: string[], criterios?: { exigir: boolean }, informeEntrega?: { guardar: boolean }, revisionEstatica?: { archivos?: string[], desde?: string },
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
  if (v['aceptar-avisos'] !== undefined) {
    const lectura = LECTURAS.find((n) => activas.has(n));
    if (lectura) return { error: `--aceptar-avisos no se combina con --${lectura}.` };
    if (v['rojo-desde'] === undefined && v.desde === undefined) return { error: '--aceptar-avisos necesita un cambio que juzgar: di desde dónde con --rojo-desde <ref> (en comprobar, --desde <ref>).' };
    o.aceptarAvisos = v['aceptar-avisos'];
  }
  if (v['autor-pruebas'] !== undefined) {
    // Solo dice algo de una verificación: los modos de lectura no ejecutan nada
    const lectura = ['informe-entrega', 'comprobar-aprobaciones', 'comprobar-evidencia', 'criterios'].find((n) => activas.has(n));
    if (lectura) return { error: `--autor-pruebas no se combina con --${lectura}.` };
    o.autorPruebas = v['autor-pruebas'];
  }
  if (v.capturas !== undefined && !activas.has('pantalla-vista')) return { error: '--capturas solo tiene sentido con --pantalla-vista.' };
  if (activas.has('pantalla-vista')) {
    // Solo anota la marca de la persona: ni ejecuta, ni se combina con otra cosa
    const otra = [...[...activas].filter((n) => n !== 'pantalla-vista'), ...Object.keys(v).filter((n) => n !== 'cwd' && n !== 'capturas')][0];
    if (otra !== undefined) return { error: `--pantalla-vista solo se combina con --cwd y --capturas, no con --${otra}.` };
    o.pantallaVista = true;
    if (v.capturas !== undefined) o.capturas = v.capturas.split(',').map((a) => a.trim()).filter(Boolean);
    return o;
  }
  if (activas.has('garantias')) {
    const lectura = ['informe-entrega', 'comprobar-aprobaciones', 'comprobar-evidencia', 'criterios'].find((n) => activas.has(n));
    if (lectura) return { error: `--garantias no se combina con --${lectura}: hace falta una verificación.` };
    o.garantias = true;
  }
  if (activas.has('revision-estatica')) {
    // Solo lee archivos: ni ejecuta, ni registra, ni se combina con otro modo
    const otras = ['comando', 'mutacion-minima', 'rojo-desde', 'autor-pruebas'].filter((n) => v[n] !== undefined);
    const modos = [...activas].filter((n) => n !== 'revision-estatica' && n !== 'json');
    if (otras.length > 0 || modos.length > 0) return { error: `--revision-estatica solo lee archivos: no se combina con --${[...modos, ...otras][0]}.` };
    o.revisionEstatica = {};
    if (v.archivos !== undefined) o.revisionEstatica.archivos = v.archivos.split(',').map((a) => a.trim()).filter(Boolean);
    if (v.desde !== undefined) o.revisionEstatica.desde = v.desde;
    return o;
  }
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
 * @param {{ cli?: import('../core/sandbox/docker-cli.js').DockerCli, salida?: (t: string) => void, errores?: (t: string) => void,
 *   opcionDeRojo?: string, pantalla?: (r: any) => string, detalle?: boolean, pideSinAislar?: boolean, eleccionDeLaSpec?: (cwd: string) => ReturnType<import('../core/verificar/sin-aislar.js').EleccionDeLaSpec>, persona?: Omit<Parameters<typeof import('../core/verificar/pantalla-vista.js').marcarPantalla>[1], 'escribir'>, quienAcepta?: import('../core/verificar/graves.js').Persona }} [deps]  `persona` y `quienAcepta`: solo para pruebas; `opcionDeRojo`: el nombre con que se pidió el rojo; `pantalla`: la versión corta del resultado, y con `detalle` la larga detrás
 * @returns {Promise<number>} código de salida
 */
export async function cmdVerificar(argv, deps = {}) {
  const salida = deps.salida ?? ((t) => process.stdout.write(t + '\n'));
  const crudos = deps.errores ?? ((/** @type {string} */ t) => process.stderr.write(t + '\n'));
  const errores = (/** @type {string} */ t) => crudos(sinControles(t));
  const conDetalle = argv.includes('--detalle') || deps.detalle === true;
  const o = leerOpciones(argv.filter((a) => a !== '--detalle'));
  if ('error' in o) return rechazar(argv, o.error, 'uso_invalido', { salida, errores });

  const cwd = path.resolve(o.cwd ?? process.cwd());
  if (!fs.existsSync(cwd) || !fs.statSync(cwd).isDirectory()) return rechazar(argv, `--cwd no es una carpeta: ${cwd}`, 'uso_invalido', { salida, errores });

  if (o.pantallaVista) {
    const { marcarPantalla } = await import('../core/verificar/pantalla-vista.js');
    const m = await marcarPantalla(cwd, { ...deps.persona, capturas: o.capturas, escribir: salida });
    (m.ok ? salida : errores)(m.texto);
    return m.ok ? 0 : 1;
  }

  if (o.revisionEstatica) {
    const archivos = o.revisionEstatica.archivos ?? await archivosCambiados(cwd, o.revisionEstatica.desde);
    if (archivos === null) { errores('✗ No se pudo saber qué cambió (hace falta un repositorio de Git y una referencia que exista). Di los archivos con --archivos a,b.'); return 1; }
    const { revisarEstatico, textoDeRevision } = await import('../core/revision/estatica.js');
    const r = revisarEstatico(cwd, archivos);
    salida(o.json ? JSON.stringify({ archivos, ...r }) : `${textoDeRevision(r).trimEnd()}\n  Archivos mirados: ${archivos.length}.`);
    return r.hallazgos.some((h) => h.gravedad === 'P0' || h.gravedad === 'P1') ? 1 : 0;
  }

  if (o.comprobarAprobaciones) {
    // E1-08: con un estado ilegible no se da el proyecto por comprobado
    const { leerEstadoProyecto } = await import('../core/state-store.js');
    try { leerEstadoProyecto(cwd); } catch (e) {
      if (!(e instanceof Error) || e.name !== 'ErrorEstadoIlegible') throw e;
      if (o.json) salida(JSON.stringify({ ok: false, delegaciones: [], errores: [e.message] }));
      errores(`✗ ${e.message}`);
      return 1;
    }
    const { comprobarDelegaciones } = await import('../core/aprobaciones-registro.js');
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
    const r = matrizDelProyecto(cwd, raizDeSdd(cwd));
    if (!r.ok) { errores(`✗ ${r.motivo}`); return 1; }
    salida(o.json ? JSON.stringify({ spec: r.spec, ...r.matriz }) : textoMatriz(r.spec, r.matriz));
    // Por defecto solo informa; con la opción explícita, un criterio sin tarea o sin prueba da el código 1
    // Sin criterios con la forma CA-xxx-yy no hay nada que exigir: exigir cobertura en vacío no puede salir bien
    if (o.criterios.exigir && r.matriz.criterios.length === 0) { errores('✗ --exigir-cobertura-de-criterios: la especificación no tiene criterios CA-xxx-yy, no hay cobertura que comprobar.'); return 1; }
    return o.criterios.exigir && (r.matriz.sinTarea.length > 0 || r.matriz.sinPrueba.length > 0) ? 1 : 0;
  }

  /** @type {import('../core/verificar/sin-aislar.js').SinAislar|undefined} */ let sinAislar;
  if (deps.pideSinAislar) {
    const { autorizarSinAislar } = await import('../core/verificar/sin-aislar.js');
    const eleccion = deps.eleccionDeLaSpec;
    /** @type {Awaited<ReturnType<typeof autorizarSinAislar>>} */ let a;
    try { a = await autorizarSinAislar(cwd, { persona: deps.quienAcepta, ...(eleccion ? { eleccion: () => eleccion(cwd) } : {}) }); } catch (e) {
      return rechazar(argv, e instanceof Error ? e.message : String(e), 'configuracion_ilegible', { salida, errores });
    }
    if (a.ok === false) return rechazar(argv, a.motivo, a.motivoCodigo, { salida, errores });
    sinAislar = a.sinAislar;
    errores('Comprobando tu cambio en este equipo, SIN AISLAR: son varias ejecuciones de tus pruebas y puede tardar varios minutos.');
  }
  // Carga diferida: ni el comando ni sus dependencias se cargan hasta aquí
  const { verificar } = await import('../core/verificar/index.js');
  const { textoDelResultado } = await import('../core/verificar/resultado.js');
  let r;
  try {
    r = await verificar({ cwd, comando: o.comando, cli: deps.cli, mutacion: o.mutacion, registrar: o.registrar, rojoDesde: o.rojoDesde, autorPruebas: o.autorPruebas, sinAislar,
      ...(o.aceptarAvisos !== undefined ? { aceptarAvisos: { motivo: o.aceptarAvisos, persona: deps.quienAcepta } } : {}) });
  } catch (e) {
    // E1-08: un estado ilegible detiene la verificación con su mensaje, sin traza. Una configuración que no se puede leer, igual
    const configuracion = problemaDeConfiguracion(cwd);
    if (!(e instanceof Error) || (e.name !== 'ErrorEstadoIlegible' && configuracion !== e.message)) throw e;
    await rechazar(argv, e.message, e.name === 'ErrorEstadoIlegible' ? 'estado_ilegible' : 'configuracion_ilegible', { salida, errores });
    if (configuracion !== null) errores('  Qué hacer: corrige .sdd/sdd.config.yaml y compruébalo con fragua config validate.');
    return 1;
  }
  if (o.garantias) {
    // Carga diferida: la tabla solo se calcula si se pide. No cambia el veredicto ni el código de salida
    const { garantiasDe } = await import('../core/verificar/garantias.js');
    /** @type {any} */ (r).garantias = garantiasDe(cwd, r, { opcionDeRojo: deps.opcionDeRojo });
  }
  if (deps.opcionDeRojo) {
    // Los textos nombran la opción que la persona escribió (`comprobar --desde`), no la que `verificar` usa por dentro
    const propia = (/** @type {string} */ t) => t.replaceAll('--rojo-desde', String(deps.opcionDeRojo));
    if (typeof r.motivo === 'string') r.motivo = propia(r.motivo);
    if (typeof r.rojoVerde?.motivo === 'string') r.rojoVerde.motivo = propia(r.rojoVerde.motivo);
    if (Array.isArray(/** @type {any} */ (r).noComprobado)) /** @type {any} */ (r).noComprobado = /** @type {any} */ (r).noComprobado.map(propia);
  }
  const corta = !o.json && deps.pantalla ? deps.pantalla(r) : null;
  salida(o.json ? JSON.stringify(r) : sinControles(corta === null ? textoDelResultado(r, { claro: !conDetalle && rutaEscrita(cwd) === 'guiado' }) : deps.detalle ? `${corta.replace(/\n[^\n]*repite con --detalle[^\n]*$/, '')}\n\n${textoDelResultado(r)}` : corta));
  if (corta !== null && !deps.detalle) return r.codigoSalida;
  // E3-03: criterios sin tarea y consumos sin proveedor. Informa; no cambia el veredicto ni el contrato (en --json, por el error estándar)
  const cobertura = await coberturaDe(cwd);
  if (cobertura) (o.json ? errores : salida)(cobertura);
  // CA-001-06: pantalla sin revisar. Igual que la cobertura: informa y no cambia veredicto, código ni JSON
  const { pantallaDe } = await import('../core/verificar/pantalla-vista.js');
  const pantalla = pantallaDe(cwd);
  if (pantalla) (o.json ? errores : salida)(pantalla);
  // N5: cuánto de lo pedido está comprobado. Informa, como las dos anteriores
  const { listaDelPedido, resumenEnTexto } = await import('../core/pedido/lista.js');
  const pedido = listaDelPedido(cwd);
  if (pedido.ok) (o.json ? errores : salida)(`Lo que pediste: ${resumenEnTexto(pedido.resumen)}. La lista: fragua pedido`);
  return r.codigoSalida;
}

/** Órdenes de lectura: su JSON no es el de una verificación. */
const DE_LECTURA = ['comprobar-evidencia', 'comprobar-aprobaciones', 'criterios', 'informe-entrega', 'revision-estatica', 'pantalla-vista'];

/**
 * Un error antes de verificar. Con `--json` sale también por la salida estándar, con la forma del contrato, para que quien
 * lee el JSON no se quede sin nada (4b). El código es 1, como siempre.
 * @param {string[]} argv @param {string} motivo @param {string} motivoCodigo
 * @param {{ salida: (t: string) => void, errores: (t: string) => void }} o
 * @returns {Promise<number>}
 */
async function rechazar(argv, motivo, motivoCodigo, { salida, errores }) {
  if (argv.includes('--json')) {
    if (DE_LECTURA.some((m) => argv.includes(`--${m}`))) salida(JSON.stringify({ ok: false, motivo, motivoCodigo }));
    else {
      const { crearResultado } = await import('../core/verificar/resultado.js');
      salida(JSON.stringify(crearResultado({ veredicto: 'falla', motivoCodigo, motivo })));
    }
  }
  errores(`✗ ${motivo}`);
  return 1;
}

/** El texto de la comprobación de cobertura del proyecto; null si no hay nada que decir. @param {string} cwd */
export async function coberturaDe(cwd) {
  try {
    const { leerEstadoProyecto } = await import('../core/state-store.js');
    const estado = leerEstadoProyecto(cwd);
    const { coberturaDelProyecto, textoCobertura } = await import('../core/ciclo/cobertura.js');
    const c = coberturaDelProyecto(cwd, estado);
    return c && c.problemas.length > 0 ? textoCobertura(c) : null;
  } catch (e) {
    // CA-001-01: un estado que no se puede leer se dice; no cambia el veredicto ni el código
    return e instanceof Error && e.name === 'ErrorEstadoIlegible' ? `No se comprobó la cobertura de criterios: ${e.message}` : null;
  }
}

/** El motivo por el que no se puede leer la configuración del proyecto, o null si se lee. @param {string} cwd @returns {string|null} */
function problemaDeConfiguracion(cwd) {
  try { leerConfigCiclo(cwd); return null; } catch (e) { return e instanceof Error ? e.message : String(e); }
}

/**
 * Los archivos que cambiaron respecto de `desde` (por defecto HEAD) más los nuevos sin seguimiento. null: sin Git o sin referencia.
 * No usa `git diff`: ejecutaría en el equipo los filtros que traiga la configuración del repositorio que se revisa.
 * @param {string} cwd @param {string} [desde]
 * @returns {Promise<string[]|null>}
 */
async function archivosCambiados(cwd, desde) {
  const { archivosPresentes, cambiosDesde } = await import('../core/verificar/cambios.js');
  const c = await cambiosDesde(cwd, desde ?? 'HEAD');
  // Los demasiado grandes van también: la revisión los da por no comprobados, en vez de callarlos
  if (c.ok) return [...c.archivos, ...c.demasiadoGrandes];
  if (desde !== undefined) return null;
  // Sin ningún commit todo lo que hay es nuevo
  const p = await archivosPresentes(cwd);
  return p.ok ? p.archivos : null;
}

/** Los nombres de pruebas y archivos los pone el proyecto: que no puedan borrar ni falsear la pantalla. @param {string} t */
const sinControles = (t) => t.replace(/\r\n?/g, '\n').replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '?');

/**
 * `fragua comprobar` (E2-10): la verificación de siempre más la tabla de garantías. Para quien ya escribió el código con
 * su asistente. Mismos códigos de salida que `verificar`, y mismas opciones salvo `--desde` y `--detalle`; no llama a ningún modelo.
 * @param {string[]} pedido @param {Parameters<typeof cmdVerificar>[1]} [deps]
 */
export async function cmdComprobar(pedido, deps) {
  const detalle = pedido.includes('--detalle');
  const pideSinAislar = pedido.includes('--sin-aislar');
  const argv = pedido.filter((a) => a !== '--detalle' && a !== '--sin-aislar');
  const i = argv.findIndex((a) => a === '--desde' || a === '--desde=');
  if (i !== -1 && (argv[i] === '--desde=' || argv[i + 1] === undefined || argv[i + 1] === '' || argv[i + 1].startsWith('--'))) {
    return rechazar(argv, '--desde necesita la rama, etiqueta o commit de antes del cambio. Por ejemplo: fragua comprobar --desde main', 'uso_invalido', {
      salida: deps?.salida ?? ((t) => process.stdout.write(t + '\n')), errores: deps?.errores ?? ((t) => process.stderr.write(t + '\n')),
    });
  }
  const tiene = (/** @type {string} */ n) => argv.some((a) => a === n || a.startsWith(`${n}=`));
  const valor = (/** @type {string} */ n) => { const k = argv.findIndex((a) => a === n || a.startsWith(`${n}=`)); return k === -1 ? undefined : argv[k] === n ? argv[k + 1] : argv[k].slice(n.length + 1); };
  const escrita = tiene('--rojo-desde');
  if (pideSinAislar && DE_LECTURA.some((m) => tiene(`--${m}`))) return rechazar(argv, '--sin-aislar solo sirve para comprobar un cambio: los modos que leen no ejecutan nada.', 'uso_invalido', { salida: deps?.salida ?? ((t) => process.stdout.write(t + '\n')), errores: deps?.errores ?? ((t) => process.stderr.write(t + '\n')) });
  // Los modos que solo leen no comparan nada
  if (DE_LECTURA.some((m) => tiene(`--${m}`))) return cmdVerificar([...conRojoDesde(argv), '--garantias'], { ...deps, opcionDeRojo: '--desde' });

  /** @type {{ descripcion: string }|null} */ let base = null;
  /** @type {string|null} */ let sinBase = null;
  let completo = argv;
  const leidas = leerOpciones(conRojoDesde(tiene('--desde') || escrita ? argv : [...argv, '--desde', 'HEAD']));
  // Mal escrita: se dice con el uso de `comprobar` y antes de anunciar nada
  if ('error' in leidas) return rechazar(argv, leidas.error.replace(USO, USO_COMPROBAR).replaceAll('--rojo-desde', escrita ? '--rojo-desde' : '--desde'), 'uso_invalido', { salida: deps?.salida ?? ((t) => process.stdout.write(t + '\n')), errores: deps?.errores ?? ((t) => process.stderr.write(t + '\n')) });
  const cwd = path.resolve(('error' in leidas ? undefined : leidas.cwd) ?? process.cwd());
  if (tiene('--desde') || escrita) base = { descripcion: String(valor(escrita ? '--rojo-desde' : '--desde')) };
  else if (!('error' in leidas) && fs.existsSync(cwd) && fs.statSync(cwd).isDirectory()) {
    const { baseAutomatica } = await import('../core/verificar/cambios.js');
    const { cuentaSinConfirmar } = await import('../core/verificar/demostracion.js');
    const b = await baseAutomatica(cwd, cuentaSinConfirmar);
    if (b.base) { base = b.base; completo = [...argv, '--desde', b.base.referencia]; } else sinBase = b.porque;
  }
  const { pantallaDe } = await import('../core/verificar/pantalla.js');
  const { lenguajeCubierto } = await import('../core/sandbox/preparar-imagen.js');
  const { detectStack } = await import('../core/stack-detector.js');
  const hayQueEjecutar = tiene('--comando') || !fs.existsSync(cwd) || lenguajeCubierto(detectStack(cwd).lenguaje);
  if (!tiene('--json') && !pideSinAislar && hayQueEjecutar) (deps?.errores ?? ((/** @type {string} */ t) => process.stderr.write(t + '\n')))('Comprobando tu cambio: son varias ejecuciones de tus pruebas en Docker y puede tardar varios minutos.');
  return cmdVerificar([...conRojoDesde(completo), '--garantias'], { ...deps, detalle, pideSinAislar, pantalla: (r) => pantallaDe(r, { base, sinBase }), ...(escrita ? {} : { opcionDeRojo: '--desde' }) });
}

/**
 * En `comprobar`, `--desde <ref>` pide el rojo contra esa referencia; con --mutacion sirve además para medir. Un
 * --rojo-desde escrito a mano manda, y con --revision-estatica `--desde` conserva su sentido.
 * @param {string[]} argv @returns {string[]}
 */
function conRojoDesde(argv) {
  const i = argv.findIndex((a) => a === '--desde' || a.startsWith('--desde='));
  const tiene = (/** @type {string} */ n) => argv.some((a) => a === n || a.startsWith(`${n}=`));
  if (i === -1 || tiene('--rojo-desde') || tiene('--revision-estatica')) return argv;
  const junto = argv[i].startsWith('--desde=');
  const referencia = junto ? argv[i].slice('--desde='.length) : argv[i + 1];
  if (!referencia) return argv;   // sin valor: el error lo da el lector de opciones
  if (tiene('--mutacion')) return [...argv, '--rojo-desde', referencia];
  return [...argv.slice(0, i), '--rojo-desde', referencia, ...argv.slice(i + (junto ? 1 : 2))];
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
  const nivel = { firmada: 'íntegra y firmada', encadenada_sin_firma: 'encadenada, NO firmada', firmas_no_verificables: 'encadenada; las firmas no se pueden comprobar aquí (sin la clave local)', con_ruptura: 'encadenada CON RUPTURA anterior (no vuelve a «firmada»)', rota: 'ROTA', vacia: 'sin informes encadenados' }[c.nivel];
  const l = [`Cadena de evidencia: ${nivel} (${c.informes} informe(s)).`];
  if (c.cabeza) l.push(`Cabeza: ${c.cabeza}`);
  l.push(`Cabeza guardada en tu estado de usuario: ${c.cabezaGuardada}.`);
  for (const e of c.errores) l.push(`  ✗ [${e.tipo}]${e.id ? ` ${e.id}:` : ''} ${e.detalle}`);
  for (const a of c.avisos) l.push(`  ! ${a}`);
  return l.join('\n');
}

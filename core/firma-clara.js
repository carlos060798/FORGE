// @ts-check
/**
 * firma-clara.js — Lo que lee quien no programa antes de firmar (spec 2026-12-29-hablar-claro-y-casillas, RF-001).
 *
 * Cinco preguntas: qué se va a construir, qué no, qué tocará en tu equipo, cuánto puede gastar y qué queda sin comprobar. Se calcula
 * de la misma lectura que da la huella de la firma; no llama a ningún modelo. La firma sigue cubriendo el contenido completo, que se
 * puede leer entero antes de confirmar.
 *
 * Reglas: permisos, ejecución sin aislamiento, red y gasto salen siempre, también con los valores por defecto. Lo que no se sabe se
 * dice. Lo que no cabe se cuenta. Un ajuste que este archivo no sabe explicar se nombra tal cual: nunca se calla.
 */

import { leerConfigCiclo, leerSeccion, exigeAislamiento, POR_DEFECTO } from './ciclo/config.js';
import { pruebasEnDeTexto } from './ciclo/entorno-pruebas.js';
import { leerOrdenDeHumo } from './ciclo/humo.js';
import { leerTextoDeConfig } from './config-proyecto.js';
import { leerDatosDeTarea } from './datos-tarea.js';
import { extraerCriterios } from './evidencia/criterios.js';
import { avisoDePermiso } from './llm-providers/aviso-permiso.js';
import { leerConfigLlm, sanearConfigDelProyecto } from './llm-providers/index.js';
import { leerPuertas } from './puertas/config.js';
import { leerConfigTelemetria } from './telemetria/config.js';

/** @typedef {ReturnType<typeof import('./aprobacion-ejecucion.js').leerEjecucion>} Lectura */

/** De un archivo del proyecto al terminal: en una línea, sin controles ni invisibles, sin marcas de Markdown y acotado. @param {unknown} t */
function llano(t, max = 220) {
  const s = String(t ?? '').replace(/<!--[\s\S]*?-->/g, ' ').replace(/[\p{Cc}\p{Cf}]+/gu, ' ').replace(/\*\*|__|`/g, '').replace(/\s+/g, ' ').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

const COMO_LEERLO = 'escribe «texto» para leerlo entero';
/** Como mucho `max`; lo que falta se cuenta. @param {string[]} l @param {number} max @param {string} que */
const acotar = (l, max, que) => (l.length > max ? [...l.slice(0, max), `… y ${l.length - max} ${que} más (${COMO_LEERLO}).`] : l);

/** El texto bajo el título que casa, hasta el siguiente de su nivel. @param {string} md @param {RegExp} titulo */
function seccion(md, titulo) {
  const lineas = md.replace(/\r\n?/g, '\n').split('\n');
  const i = lineas.findIndex((l) => /^#{2,4}\s/.test(l) && titulo.test(l));
  if (i === -1) return null;
  const nivel = /^#+/.exec(lineas[i])?.[0].length ?? 2;
  const fin = lineas.findIndex((l, n) => n > i && /^#+\s/.test(l) && (/^#+/.exec(l)?.[0].length ?? 9) <= nivel);
  return lineas.slice(i + 1, fin === -1 ? undefined : fin).join('\n').replace(/<!--[\s\S]*?-->/g, '').trim();
}

/** Las viñetas de una sección, o sus párrafos si no tiene. @param {string|null} texto */
function puntos(texto) {
  if (!texto) return [];
  const lineas = texto.split('\n').filter((l) => l.trim() !== '' && !/^\s*(?:#|\||```)/.test(l));
  const conMarca = lineas.filter((l) => /^\s*(?:[-*+]|\d+[.)])\s/.test(l));
  return (conMarca.length > 0 ? conMarca : lineas).map((l) => llano(l.replace(/^\s*(?:[-*+]|\d+[.)])\s+(?:\[[ xX]\]\s*)?(?:❌\s*)?/, ''))).filter(Boolean);
}

/** Cada criterio, sin su número. @param {string} md */
function condiciones(md) {
  const lineas = md.replace(/\r\n?/g, '\n').replace(/<!--[\s\S]*?-->/g, '').split('\n');
  const limpia = (/** @type {string} */ l) => llano(l.replace(/^\s*(?:>|#+|[-*+]|\d+[.)])\s*/, '').replace(/^\[[ xX]\]\s*/, ''));
  return extraerCriterios(md).map((id) => {
    const i = lineas.findIndex((l) => l.includes(id));
    const propia = limpia(lineas[i] ?? '').replace(id, '').replace(/^[\s:.\-–—[\]()|]+/, '').trim();
    if (propia !== '') return propia;
    return limpia(lineas.slice(i + 1).find((l) => l.trim() !== '') ?? '') || 'una condición sin texto';
  });
}

/**
 * Lo que falta para construir, del mismo tipo que el primer problema y con las condiciones escritas en vez de su número.
 * @param {string} spec  texto de la especificación @param {{ codigo: string, texto: string }[]} problemas
 */
export function faltaEnClaro(spec, problemas) {
  const suyos = problemas.filter((p) => p.codigo === problemas[0].codigo);
  const ids = extraerCriterios(spec);
  const textos = condiciones(spec);
  const una = (/** @type {string} */ t) => { const i = ids.findIndex((id) => t.includes(id)); return i === -1 ? t : `«${textos[i]}»`; };
  const lista = suyos.slice(0, 5).map((p) => (p.codigo === 'COBERTURA-CA-SIN-TAREA' ? una(p.texto) : p.texto)).join(' ');
  return `${lista}${suyos.length > 5 ? ` Y ${suyos.length - 5} más.` : ''}`;
}

const PROVEEDORES = /** @type {Record<string, string>} */ ({
  anthropic: 'Anthropic (Claude)', openai: 'OpenAI', gemini: 'Google (Gemini)', ollama: 'un modelo tuyo (Ollama)',
  'suscripcion-claude': 'Anthropic, con tu suscripción de Claude', 'suscripcion-codex': 'OpenAI, con tu suscripción de Codex',
});
const DIRECCION = /** @type {Record<string, string>} */ ({ anthropic: 'ANTHROPIC_BASE_URL', openai: 'OPENAI_BASE_URL', gemini: 'GEMINI_BASE_URL', ollama: 'OLLAMA_BASE_URL' });

/** A dónde se envía el texto del proyecto. @param {string} cwd @param {string|null} proveedor @param {NodeJS.ProcessEnv} env */
function destinoDelModelo(cwd, proveedor, env) {
  if (proveedor === null) return 'Para escribir el código se enviarán partes de tu proyecto a un servicio de inteligencia artificial. TODAVÍA NO ESTÁ ELEGIDO CUÁL.';
  if (proveedor === 'stub') return 'No se envía nada a ningún servicio: está puesto el modelo de mentira para ensayos, que no escribe código de verdad.';
  let servidor = /^https?:/i.test(proveedor) ? proveedor : '';
  try { servidor = servidor || String(sanearConfigDelProyecto(leerConfigLlm(cwd), env, () => {}).base_url ?? env[DIRECCION[proveedor]] ?? ''); } catch { /* lo dirá al construir */ }
  let host = '';
  try { host = servidor ? new URL(servidor).host : ''; } catch { host = llano(servidor, 80); }
  const local = host === '' ? proveedor === 'ollama' : /^(?:localhost|127\.|\[::1\])/.test(host);
  if (local) return `Para escribir el código se usa ${PROVEEDORES[proveedor] ?? 'un modelo'}, en tu propio equipo${host ? ` (${host})` : ''}: lo que envía Fragua no sale de él.`;
  return `Para escribir el código se envían partes de tu proyecto por internet a ${PROVEEDORES[proveedor] ?? llano(proveedor, 80)}${host ? `, en el servidor ${host}` : ''}.`;
}

/** `clave: valor` de una sección, con el nombre completo. Lo que cuelga de una clave va con ella. @param {string} nombre @param {string[]} lineas */
function ajustes(nombre, lineas) {
  /** @type {{ clave: string, texto: string }[]} */ const r = [];
  const base = Math.min(...lineas.map((l) => l.length - l.trimStart().length));
  for (const l of lineas) {
    const m = l.length - l.trimStart().length === base ? /^\s*(["']?)([\w.-]+)\1\s*:\s*(.*)$/.exec(l) : null;
    if (m) r.push({ clave: `${nombre}.${m[2]}`, texto: m[3].trim() });
    else if (r.length > 0) r[r.length - 1].texto += ` ${l.trim()}`;
    else r.push({ clave: nombre, texto: l.trim() });
  }
  return r;
}

/** Ajustes que este resumen ya cuenta con palabras; los demás se nombran. */
const CONTADOS = new Set(['sandbox.requerido', 'sandbox.runtime', 'presupuesto.tope_usd', 'llm.provider', 'llm.base_url', 'motor.mutacion', 'motor.implementador', 'revision.modo', 'modo.riesgo']);

/** @param {Record<string, string[]>} secciones */
function ajustesSinContar(secciones) {
  return Object.entries(secciones).flatMap(([nombre, lineas]) => (lineas.length === 0 ? [] : ajustes(nombre, lineas)))
    .filter(({ clave, texto }) => {
      // De las puertas, los comandos ya salen entre lo que se ejecutará; quedan sus límites
      if (CONTADOS.has(clave) || /^puertas(?!\.(?:timeout|salida))/.test(clave)) return false;
      const [s, k] = clave.split('.');
      const defecto = /** @type {any} */ (POR_DEFECTO)[s]?.[k];
      return defecto === undefined || String(defecto) !== texto.replace(/^(["'])(.*)\1$/, '$2');
    })
    .map(({ clave, texto }) => `${clave}: ${llano(texto, 160)}`);
}

/**
 * @param {{ cwd: string, spec: string, lectura: Lectura, env?: NodeJS.ProcessEnv, estimacion?: string[] }} o  `spec`: el texto que se firma;
 *   `estimacion`: las líneas de core/gasto/estimacion.js. Las calcula quien llama: ese módulo arrastra el motor y este no lo carga
 * @returns {string}
 */
export function resumenParaFirmar({ cwd, spec, lectura, env = process.env, estimacion = [] }) {
  const { secciones, orden, guiones, propias, extra } = lectura.datos;
  const firma = lectura.huella.firma;
  const cuerpo = spec.replace(/^\uFEFF?---\r?\n[\s\S]*?\r?\n---/, '');
  const tareas = [...propias, ...(extra ?? [])].filter((t, i, a) => a.findIndex((x) => x?.id === t?.id) === i);
  const yaml = leerTextoDeConfig(cwd);
  const config = leerConfigCiclo(cwd);
  const requerido = exigeAislamiento(leerSeccion(yaml, 'sandbox'));
  /** @type {string[]} */ const l = [];
  const apartado = (/** @type {string} */ titulo, /** @type {string[]} */ lineas) => l.push('', titulo, ...lineas.map((x) => `  - ${x}`));

  // ── Qué se va a construir ──
  const titulo = llano(/^#\s+(.+)$/m.exec(cuerpo)?.[1] ?? '').replace(/^Especificaci[oó]n(?:\s+t[eé]cnica)?\s*[:—-]\s*/i, '') || 'la especificación no tiene título';
  // Solo el texto propio del apartado: los criterios que cuelguen de él salen aparte
  const intencion = (/** @type {RegExp} */ t) => puntos((seccion(cuerpo, t) ?? '').split(/^#/m)[0].split('\n').filter((x) => extraerCriterios(x).length === 0).join('\n'));
  const objetivo = [/objetivo/i, /contexto|motivaci/i].map(intencion).find((x) => x.length > 0) ?? [];
  const cumplir = condiciones(cuerpo);
  apartado('QUÉ SE VA A CONSTRUIR', [
    titulo,
    ...acotar(objetivo, 3, 'línea(s) del objetivo'),
    ...(cumplir.length > 0 ? acotar(cumplir.map((c) => `Tiene que cumplir: ${c}`), 12, 'condición(es)') : ['La especificación no dice ninguna condición que se pueda comprobar.']),
    ...(tareas.length > 0
      ? [`Se hará en ${tareas.length} tarea(s): ${acotar(tareas.map((t) => llano(t?.titulo ?? t?.descripcion ?? String(t?.prompt ?? '').split('\n').find((x) => x.trim() !== '') ?? t?.id, 90).replace(/^#+\s*/, '')), 8, 'tarea(s)').join('; ')}`]
      : ['Todavía no hay tareas escritas: cuando las haya, tendrás que firmar otra vez.']),
    ...(firma?.plan === null ? ['Todavía no hay plan escrito.'] : []),
  ]);

  // ── Qué no ──
  const fuera = puntos(seccion(cuerpo, /fuera de(?:l)? alcance|exclusiones|no incluye|qué no/i));
  apartado('QUÉ NO SE VA A HACER', fuera.length > 0 ? acotar(fuera, 10, 'cosa(s)') : ['La especificación no dice qué queda fuera. Si esperas algo que no ves arriba, pregúntalo antes de firmar.']);

  // ── Qué tocará en tu equipo ──
  const archivos = [...new Set(tareas.flatMap((t) => leerDatosDeTarea(t).datos.archivos ?? []))];
  const sinArchivos = tareas.filter((t) => (leerDatosDeTarea(t).datos.archivos ?? []).length === 0).length;
  const enEquipo = pruebasEnDeTexto(spec) === 'equipo';
  const contenedor = firma?.aislamiento?.modo === 'contenedor';
  /** @type {string} */ let donde;
  if (enEquipo && !requerido && !contenedor) donde = 'EL CÓDIGO SE EJECUTARÁ EN TU EQUIPO, SIN AISLAMIENTO: lo que escriba la inteligencia artificial correrá con tus mismos permisos. Podría leer, cambiar o borrar tus archivos y conectarse a internet.';
  else if (config.sandbox.runtime === 'aislado-so') donde = 'El código se ejecuta con el aislamiento de tu sistema: sin internet, pero PUEDE LEER archivos de tu equipo y no tiene límite de memoria.';
  else donde = `El código se ejecuta dentro de Docker, separado de tu equipo y sin internet. Hace falta tener Docker abierto; al prepararlo puede descargar las piezas que usa tu proyecto.${config.sandbox.runtime ? ` Con el mecanismo «${llano(config.sandbox.runtime, 40)}».` : ''}`;
  if (enEquipo && requerido) donde += ' La especificación pedía probar en tu equipo, pero el proyecto exige separarlo.';
  if (enEquipo && !requerido && contenedor) donde += ' La especificación pide probar en tu equipo y el nivel de cuidado del proyecto no lo permite: no se construirá hasta que coincidan.';
  const puertas = leerPuertas(cwd, { env });
  const humo = leerOrdenDeHumo(cwd);
  const ordenes = [orden, ...(puertas.ok ? puertas.puertas.map((p) => p.comando) : []), ...('orden' in humo ? [humo.orden] : [])].filter(Boolean).map((x) => `«${llano(x, 120)}»`);
  const telemetria = leerConfigTelemetria(env);
  const permiso = avisoDePermiso(cwd, env);
  const proveedor = firma?.proveedor ?? null;
  apartado('QUÉ TOCARÁ EN TU EQUIPO', [
    `Escribirá archivos en esta carpeta: ${llano(cwd, 300)}`,
    ...(archivos.length > 0 ? [`Archivos que piensa crear o cambiar: ${acotar(archivos.map((a) => llano(a, 100)), 12, 'archivo(s)').join(', ')}`] : []),
    ...(tareas.length === 0 ? ['Todavía no se sabe qué archivos.'] : sinArchivos > 0 ? [`${sinArchivos} tarea(s) no dicen qué archivos tocarán: podrían cambiar cualquiera de esa carpeta que no esté protegido.`] : []),
    donde,
    ...(ordenes.length > 0 ? [`Para comprobarlo ejecutará: ${ordenes.join(', ')}`] : ['No se ha encontrado ninguna orden para ejecutar las pruebas.']),
    ...(Object.keys(guiones).length > 0 ? [`Guiones del proyecto que esas órdenes pueden usar: ${acotar(Object.entries(guiones).map(([k, v]) => `${llano(k, 40)} = «${llano(v, 120)}»`), 6, 'guion(es)').join('; ')}`] : []),
    ...(puertas.ok ? [] : [`Los controles extra del proyecto no se pueden leer: ${secciones.puertas ? ajustes('puertas', secciones.puertas).map((a) => `${a.clave}: ${llano(a.texto, 120)}`).join('; ') : 'mira .sdd/sdd.config.yaml'}`]),
    `Permisos de la inteligencia artificial: leer el proyecto y escribir en él${config.motor.implementador === 'turnos' ? ', buscando, cambiando archivos y pidiendo ejecutar las pruebas por su cuenta' : '; no ejecuta órdenes'}.${secciones.perfiles ? ' Tu proyecto cambia esos permisos: míralos en «Otros ajustes».' : ''}`,
    destinoDelModelo(cwd, proveedor, env),
    ...(permiso ? ['Falta tu permiso para usar esa suscripción: sin él no se construye.'] : []),
    ...(telemetria === null ? ['No se envían datos de uso a nadie más.'] : 'url' in telemetria ? [`También se envían datos de uso a ${telemetria.url.host} (lo activaste en tu entorno).`] : ['El envío de datos de uso está mal configurado y queda apagado.']),
    ...(secciones.integraciones ? [`Hay conexiones con otros servicios configuradas: ${[...new Set(ajustes('integraciones', secciones.integraciones).map((a) => a.clave.replace('integraciones.', '')))].map((x) => llano(x, 40)).join(', ')}.`] : []),
  ]);

  // ── Cuánto puede gastar ──
  const tope = firma?.tope;
  const porSuscripcion = tope?.llamadas !== undefined;
  apartado('CUÁNTO PUEDE GASTAR', [
    porSuscripcion ? `De tu suscripción, como mucho ${tope?.llamadas} llamadas y ${tope?.tokens} tokens (trozos de texto) al día. No se cobra aparte, pero consume tu plan.`
      : typeof tope?.usd === 'number' ? `Como mucho ${tope.usd.toFixed(2)} USD cada vez que se construye. Al llegar se para y te pregunta.` : 'NO SE SABE: el tope de gasto no se puede leer.',
    ...estimacion,
    ...(proveedor === null ? ['Con el servicio sin elegir no se puede saber cuánto costará.'] : proveedor === 'ollama' ? ['Con un modelo en tu equipo no se paga por uso.'] : []),
    ...(secciones.precios ? ['El gasto se calcula con precios escritos en el proyecto: comprueba que sean los reales.'] : []),
    'Es un cálculo de Fragua: el importe exacto es el de la factura del servicio.',
  ]);

  // ── Qué queda sin comprobar ──
  const cubiertas = new Set(tareas.flatMap((t) => (Array.isArray(t?.cubre_cas) ? t.cubre_cas : [])));
  const sinTarea = extraerCriterios(cuerpo).filter((id) => !cubiertas.has(id)).length;
  const exentas = tareas.filter((t) => t?.parte_de_codigo_existente === true).length;
  apartado('QUÉ QUEDA SIN COMPROBAR', [
    'Que el resultado sea lo que imaginabas: eso solo lo sabes probándolo tú.',
    ...(tareas.length > 0 && sinTarea > 0 ? [`${sinTarea} condición(es) no tienen una tarea que diga que se encarga de ellas.`] : []),
    ...(exentas > 0 ? [`En ${exentas} tarea(s) no se exigirá que las pruebas fallen antes del cambio.`] : []),
    ...(config.motor.mutacion === 'exigir' ? [] : [config.motor.mutacion === 'no' ? 'No se medirá si las pruebas notan los errores.' : 'Se medirá si las pruebas notan los errores, pero un mal resultado no detiene nada.']),
    ...(config.revision.modo === 'exigir' ? [] : [config.revision.modo === 'no' ? 'Nadie revisará el código ni su seguridad: solo se ejecutan las pruebas.' : 'Se revisará el código, pero lo que encuentre no detiene nada.']),
    ...(puertas.ok && puertas.puertas.length === 0 ? ['No hay controles extra (estilo, tipos, seguridad…).'] : []),
    ...('orden' in humo ? ['La comprobación de arranque no la cubre tu firma: puede cambiar sin que vuelvas a firmar.'] : ['No hay una comprobación de que la aplicación entera arranque.']),
    'Tu firma no cubre los programas ya instalados ni los ajustes de tu equipo.',
  ]);

  const otros = [...(secciones.modo ? [`Nivel de cuidado del proyecto: ${llano(ajustes('modo', secciones.modo).find((a) => a.clave === 'modo.riesgo')?.texto || 'sin decir', 40)}`] : []), ...ajustesSinContar(secciones)];
  if (otros.length > 0) apartado('OTROS AJUSTES DE TU PROYECTO (nombres técnicos; pregunta a tu asistente por los que no conozcas)', otros);

  return ['Lee esto antes de firmar. Si algo no es lo que querías, pulsa Intro sin escribir nada: no se firma.', ...l, '', 'Este resumen lo calcula Fragua con tus archivos; no lo escribe ninguna inteligencia artificial.',
    'Tu firma cubre el texto completo, no solo este resumen. Para leerlo entero antes de decidir, escribe «texto» en lugar del código.'].join('\n');
}

// @ts-check
/**
 * sitio/informe.js — Informe del camino ligero (spec 2026-11-29-camino-ligero-sitio-estatico, RF-003).
 *
 * Nivel `manual-local` (ADR-41, propuesta): el código LEYÓ el sitio y aplicó reglas fijas; lo que miró una persona va aparte.
 * Reglas del informe:
 *  - El veredicto automático lo da el código (`pasa` solo sin errores y con la lectura completa); nunca un modelo.
 *  - Siempre dice «sin aprobación verificable» y NO entra en la cadena de evidencia de las verificaciones aisladas.
 *  - Separa tres bloques: comprobado automáticamente, revisado por la persona y pendiente.
 *  - Nunca llama «verificada» a una casilla manual: dice «confirmada por la persona (sin firma)».
 *  - Una respuesta dada en el chat del asistente (ADR-45, propuesta) es una DECLARACIÓN: va en su propio bloque, sin comprobar y sin
 *    firma, y nunca sube a «confirmada» ni hace que el estado sea «listo».
 *  - Todo texto pasa por la redacción de secretos y se acota; la huella del informe no es una firma de persona.
 */

import { createHash, randomBytes } from 'node:crypto';
import * as path from 'node:path';
import { redactar } from '../ciclo/redactar.js';
import { codigoDeSalida } from '../verificar/resultado.js';
import { crearArchivo, crearDirectorio } from '../escritura-segura.js';
import { comoArreglarlo } from './arreglos.js';

export const FORMATO_INFORME_SITIO = 1;
export const NIVEL = 'manual-local';
export const DIRECTORIO_INFORMES_SITIO = '.sdd/sitio/informes';
const TEXTO_SIN_APROBACION = 'sin aprobación verificable: este informe no lo firma ni lo aprueba ninguna persona';
const MAX_HALLAZGOS = 200;

/**
 * Copia con todo texto redactado (rutas, motivos, mensajes): lo que sale hacia fuera pasa siempre por aquí.
 * @template T @param {T} v @returns {T}
 */
function sanear(v) {
  if (typeof v === 'string') return /** @type {any} */ (redactar(v).slice(0, 2000));
  if (Array.isArray(v)) return /** @type {any} */ (v.map(sanear));
  if (v && typeof v === 'object') return /** @type {any} */ (Object.fromEntries(Object.entries(v).map(([k, x]) => [k, sanear(x)])));
  return v;
}

/**
 * @param {{ comprobado: import('./comprobar.js').Comprobado,
 *   manuales: { casillas: import('./manuales.js').CasillaLeida[], aviso: string|null }, ahora?: () => Date }} o
 */
export function construirInforme(o) {
  const c = o.comprobado;
  const veredicto = c.errores.length === 0 && c.incompleto !== true ? 'pasa' : 'falla';
  const cuenta = (/** @type {string} */ e) => o.manuales.casillas.filter((x) => x.estado === e).length;
  const revision = { confirmadas: cuenta('confirmada'), declaradas: cuenta('declarada'), rechazadas: cuenta('rechazada'), caducadas: cuenta('caducada'), pendientes: cuenta('pendiente') };
  const estadoGlobal = veredicto !== 'pasa' ? 'con_errores'
    : revision.rechazadas > 0 ? 'revision_humana_rechazada'
      : revision.pendientes + revision.caducadas > 0 ? 'pendiente_de_revision_humana'
        : revision.declaradas > 0 ? 'declarado_en_chat'
          : 'listo';
  const recorte = (/** @type {import('./comprobar.js').Hallazgo[]} */ l) => l.slice(0, MAX_HALLAZGOS).map((h) => ({ ...h, comoArreglarlo: comoArreglarlo(h.codigo) }));
  return sanear({
    formato: FORMATO_INFORME_SITIO,
    tipo: 'sitio',
    nivel: NIVEL,
    aislamiento: 'ninguno: se leyó el sitio, no se ejecutó nada',
    aprobacion: TEXTO_SIN_APROBACION,
    generado: (o.ahora ?? (() => new Date()))().toISOString(),
    veredicto,
    codigoSalida: codigoDeSalida(veredicto),
    motivo: veredicto === 'pasa' ? null : (c.incompleto ? 'la comprobación es incompleta' : `${c.errores.length} error(es)`),
    comprobado: {
      alcance: 'comprobación básica: no valida estándares ni abre el sitio en un navegador',
      sitio: c.sitio, paginas: c.paginas, archivos: c.archivos, bytes: c.bytes, incompleto: c.incompleto === true,
      errores: recorte(c.errores), avisos: recorte(c.avisos),
      excluido: (c.excluido ?? []).slice(0, MAX_HALLAZGOS),
      omitidos: Math.max(0, c.errores.length - MAX_HALLAZGOS) + Math.max(0, c.avisos.length - MAX_HALLAZGOS),
      ...(c.estandares ? { estandares: c.estandares } : {}),
    },
    revisionHumana: { ...revision, aviso: o.manuales.aviso, casillas: o.manuales.casillas },
    estadoGlobal,
    huellaDelSitio: c.huella,
  });
}

const ESTADO_GLOBAL_TEXTO = /** @type {Record<string, string>} */ ({
  con_errores: 'CON ERRORES: corrige los errores antes de publicar.',
  revision_humana_rechazada: 'REVISIÓN RECHAZADA: una persona marcó que algo no está bien.',
  pendiente_de_revision_humana: 'PENDIENTE DE REVISIÓN HUMANA: lo automático pasa, pero falta que una persona mire lo que el código no puede mirar.',
  declarado_en_chat: 'DECLARADO EN EL CHAT, SIN COMPROBAR: lo automático pasa y la persona declaró en el chat que revisó, pero nada de eso se comprobó ni se firmó.',
  listo: 'LISTO según las comprobaciones: todo lo automático pasa y las casillas están confirmadas por la persona (sin firma).',
});

const MOTIVOS_DE_EXCLUSION = /** @type {const} */ ([
  ['herramienta', 'Carpetas y archivos donde escribe la instalación de la herramienta (solo se buscaron secretos y credenciales)'],
  ['no_es_del_sitio', 'Estado del proyecto, historial de versiones o dependencias instaladas (no se miró dentro)'],
]);

/**
 * Texto para una persona. No decide nada: solo muestra el informe.
 * @param {ReturnType<typeof construirInforme>} inf
 */
export function textoDelInforme(inf) {
  const c = inf.comprobado;
  const l = [
    `Sitio «${c.sitio}» — nivel ${inf.nivel}: el código leyó el sitio; no ejecutó nada ni lo abrió en un navegador.`,
    `Aprobación: ${inf.aprobacion}.`,
    '',
    'COMPROBADO AUTOMÁTICAMENTE (comprobación básica, no valida estándares)',
    `  Resultado: ${inf.veredicto === 'pasa' ? 'PASA' : 'FALLA'} · ${c.paginas} página(s), ${c.archivos} archivo(s)${c.incompleto ? ' · COMPROBACIÓN INCOMPLETA (no cuenta como éxito)' : ''}`,
  ];
  const lista = (/** @type {string} */ titulo, /** @type {any[]} */ items) => {
    if (items.length === 0) return;
    l.push(`  ${titulo} (${items.length}):`);
    for (const h of items) {
      l.push(`    - ${h.archivo ?? '(sitio)'}${h.linea ? `:${h.linea}` : ''} — ${h.mensaje}`);
      if (h.comoArreglarlo) l.push(`      Cómo arreglarlo: ${h.comoArreglarlo}`);
    }
  };
  if (c.estandares) l.push(`  Frente a DESIGN.md, sin fallos detectables leyendo el código: ${c.estandares.pasan} de ${c.estandares.total}; ${c.estandares.humana} quedan para revisión humana.`);
  lista('Errores', c.errores);
  lista('Avisos', c.avisos);
  if (c.omitidos > 0) l.push(`  (${c.omitidos} hallazgo(s) más no se muestran)`);
  if (c.excluido.length > 0) {
    l.push('', 'NO SE CONTÓ COMO PARTE DE TU SITIO');
    for (const [motivo, titulo] of MOTIVOS_DE_EXCLUSION) {
      const de = c.excluido.filter((x) => x.motivo === motivo);
      if (de.length === 0) continue;
      l.push(`  ${titulo}:`);
      for (const x of de) l.push(`    - ${x.ruta} — ${x.completo ? '' : 'al menos '}${x.archivos} archivo(s), ${x.programas} de programa o página`);
    }
    l.push('  Si subes la carpeta entera a internet, esos archivos también se suben. Sube solo tu página y sus archivos; si pusiste ahí algo tuyo, muévelo a otra carpeta.');
  }
  const r = inf.revisionHumana;
  const confirmadas = r.casillas.filter((x) => x.estado === 'confirmada');
  const declaradas = r.casillas.filter((x) => x.estado === 'declarada');
  const rechazadas = r.casillas.filter((x) => x.estado === 'rechazada');
  const faltan = r.casillas.filter((x) => x.estado === 'pendiente' || x.estado === 'caducada');
  const vio = (/** @type {import('./manuales.js').CasillaLeida} */ x) => (x.visto ? `. Vio: «${x.visto}»` : '');
  l.push('', 'REVISADO POR LA PERSONA');
  if (confirmadas.length === 0 && rechazadas.length === 0) l.push('  Nada todavía.');
  for (const x of confirmadas) l.push(`  - ${x.pregunta} → confirmada por la persona (sin firma): ${x.quien}, ${x.cuando}${vio(x)}`);
  for (const x of rechazadas) l.push(`  - ${x.pregunta} → la persona respondió que NO${x.origen === 'chat' ? ' en el chat' : ''}: ${x.quien}, ${x.cuando}${vio(x)}`);
  if (r.aviso) l.push(`  Aviso: ${r.aviso}`);
  if (declaradas.length > 0) {
    l.push('', 'DECLARADO POR LA PERSONA EN EL CHAT (sin comprobar, sin firma)');
    for (const x of declaradas) l.push(`  - ${x.pregunta} → declarada por la persona en el chat (sin comprobar, sin firma): ${x.quien}, ${x.cuando}. Dijo: «${x.literal ?? ''}»`);
    l.push('  El código no puede saber quién escribió esas respuestas: valen tanto como el asistente que las transcribió. No son una revisión comprobada ni una aprobación.');
  }
  l.push('', 'PENDIENTE');
  if (faltan.length === 0) l.push('  Nada pendiente.');
  for (const x of faltan) l.push(`  - [${x.id}] ${x.pregunta}${x.estado === 'caducada' ? ' (caducó: el sitio cambió desde que se respondió)' : x.dicho === 'no_hecha' ? ' (respondiste que aún no lo has comprobado)' : x.dicho === 'no_se' ? ' (respondiste que no lo sabes)' : ''}`);
  if (faltan.length > 0) {
    l.push('  Para responderlas todas seguidas, tú y en tu terminal: fragua comprobar-sitio --responder');
    l.push('  Para responder solo una en un terminal: fragua comprobar-sitio --marcar <casilla> --si|--no --quien "<tu nombre>".');
    l.push('  Sin terminal, tu asistente puede anotar tu respuesta con --declarar, pero solo después de preguntártelo y copiando lo que tú dijiste; queda marcada como declarada, sin comprobar.');
  }
  l.push('', `Estado: ${ESTADO_GLOBAL_TEXTO[inf.estadoGlobal] ?? inf.estadoGlobal}`);
  return l.join('\n');
}

/**
 * Guarda el informe en `.sdd/sitio/informes/` (carpeta propia, fuera de la cadena de evidencia de las verificaciones
 * aisladas). Crea el archivo en exclusiva, sin sobrescribir y sin seguir enlaces.
 * @param {string} raiz @param {ReturnType<typeof construirInforme>} inf
 * @returns {{ ok: true, archivo: string, sha256: string } | { ok: false, error: string }}
 */
export function registrarInforme(raiz, inf) {
  try {
    const sha256 = createHash('sha256').update(JSON.stringify(inf)).digest('hex');
    const guardado = { ...inf, huellaDelInforme: { algoritmo: 'sha256', sha256, nota: 'Huella del contenido del informe; no es una firma de ninguna persona.' } };
    const sello = String(inf.generado).replace(/[-:.]/g, '').replace('T', '-').slice(0, 15);
    crearDirectorio(raiz, path.join(raiz, ...DIRECTORIO_INFORMES_SITIO.split('/')));
    for (let intento = 0; intento < 3; intento++) {
      const archivo = `${DIRECTORIO_INFORMES_SITIO}/${sello}-${randomBytes(4).toString('hex')}.json`;
      if (crearArchivo(raiz, path.join(raiz, ...archivo.split('/')), JSON.stringify(guardado, null, 2) + '\n')) return { ok: true, archivo, sha256 };
    }
    return { ok: false, error: 'No se pudo crear un archivo de informe nuevo.' };
  } catch (e) {
    return { ok: false, error: `No se pudo guardar el informe: ${e instanceof Error ? e.message : String(e)}` };
  }
}

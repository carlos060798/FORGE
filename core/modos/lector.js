// @ts-check
/**
 * modos/lector.js — Lector ESTRICTO de la sección `modo:` de .sdd/sdd.config.yaml (spec 2026-11-27-modos-de-riesgo-y-persona).
 *
 * Recibe el TEXTO del archivo (no lee disco): admite solo `riesgo` y `datos` bajo `modo:`, con exactamente dos
 * espacios de sangría. Cualquier otra cosa es un error con su código (CA-001-03, CA-004-01): una clave mal
 * escrita no se ignora, porque el archivo puede venir de un repositorio ajeno.
 *
 * La persona NO se declara en el repositorio: `modo.persona` o una clave `persona:` de primer nivel es un error
 * propio (CA-001-01). La persona vive en el estado del usuario (core/modos/estado.js).
 */

import { ARCHIVO_CONFIG, ErrorConfig, comprobarEstructura, normalizarYaml } from '../config-proyecto.js';
import { RIESGOS, DATOS, RIESGO_POR_DEFECTO, CODIGOS_SALIDA_MODO } from './tabla.js';

export { ARCHIVO_CONFIG };
const CLAVES = Object.freeze(['riesgo', 'datos']);

export class ErrorModo extends Error {
  /** @param {string} codigo @param {string} mensaje @param {number} [salida] */
  constructor(codigo, mensaje, salida = CODIGOS_SALIDA_MODO.CONFIGURACION) {
    super(mensaje);
    this.name = 'ErrorModo';
    this.codigo = codigo;
    this.salida = salida;
  }
}

/** El valor sin su comentario; null si detrás de unas comillas hay algo más que un comentario. @param {string} crudo */
function sinComentario(crudo) {
  const v = crudo.trim();
  const q = v[0];
  if (q === '"' || q === "'") {
    const fin = v.indexOf(q, 1);
    if (fin !== -1) return /^(?:\s+#.*)?$/.test(v.slice(fin + 1)) ? v.slice(1, fin) : null;
  }
  return v.replace(/\s+#.*$/, '').trim();
}

/** Lo que detiene a cualquier lector del archivo, dicho con el código de este. @template T @param {() => T} f */
function comoErrorDeModo(f) {
  try { return f(); } catch (e) {
    if (e instanceof ErrorConfig) throw new ErrorModo('formato', e.message);
    throw e;
  }
}

/**
 * @param {string} yaml
 * @returns {{ riesgo: import('./tabla.js').Riesgo, datos: import('./tabla.js').Dato[], declarado: boolean }}
 */
export function leerModoDeYaml(yaml) {
  const texto = comoErrorDeModo(() => normalizarYaml(yaml));
  const lineas = texto.split('\n');
  const en = (/** @type {number} */ i, /** @type {string} */ m) => `${ARCHIVO_CONFIG}, línea ${i + 1}: ${m}`;
  /** @type {string|null} */ let riesgo = null;
  /** @type {string[]|null} */ let datos = null;
  let dentro = false;
  let secciones = 0;

  for (let i = 0; i < lineas.length; i++) {
    const linea = lineas[i];
    if (/^["']?persona["']?\s*:/.test(linea)) {
      throw new ErrorModo('persona_en_repo', en(i, 'la persona no se declara en el proyecto: es tuya, no del repositorio. Quita «persona:»; tu persona se guarda en tu estado de usuario y solo cambia la guía y los comandos visibles, nunca las exigencias.'));
    }
    const cabecera = /^modo\s*:(.*)$/.exec(linea);
    if (cabecera) {
      secciones++;
      if (secciones > 1) throw new ErrorModo('seccion_repetida', en(i, 'la sección «modo:» aparece más de una vez.'));
      const resto = cabecera[1].trim();
      if (resto !== '' && !resto.startsWith('#')) throw new ErrorModo('valor_en_cabecera', en(i, `«modo:» no admite un valor en la misma línea; usa «modo:» y debajo «  riesgo: <${RIESGOS.join('|')}>».`));
      dentro = true;
      continue;
    }
    if (!dentro) continue;
    if (/^\S/.test(linea) && !linea.startsWith('#')) { dentro = false; continue; }
    if (linea.trim() === '' || /^\s*#/.test(linea)) continue;

    const m = /^([ \t]*)([\w.-]+)\s*:(.*)$/.exec(linea);
    if (!m) throw new ErrorModo('linea_no_valida', en(i, `línea no válida dentro de «modo:» («${linea.trim().slice(0, 60)}»).`));
    if (m[1] !== '  ') throw new ErrorModo('sangria', en(i, `la clave «modo.${m[2]}» tiene una sangría que no se admite: usa exactamente 2 espacios (con otra se ignoraría sin avisar).`));
    const clave = m[2];
    if (clave === 'persona') throw new ErrorModo('persona_en_repo', en(i, '«modo.persona» no se admite: la persona es tuya, no del repositorio (se guarda en tu estado de usuario y nunca baja exigencias).'));
    if (!CLAVES.includes(clave)) throw new ErrorModo('clave_desconocida', en(i, `clave desconocida «modo.${clave}». Admitidas: ${CLAVES.join(', ')}. modo.riesgo: ${RIESGOS.join(' | ')}; modo.datos: ${DATOS.join(' | ')}.`));
    const valor = sinComentario(m[3]);
    if (valor === null) throw new ErrorModo('linea_no_valida', en(i, `«modo.${clave}» lleva texto detrás de las comillas. Escribe el valor solo: «  riesgo: mvp» o «  datos: [personales, pagos]».`));
    if (clave === 'riesgo') {
      if (riesgo !== null) throw new ErrorModo('clave_repetida', en(i, '«modo.riesgo» aparece dos veces.'));
      if (!RIESGOS.includes(/** @type {any} */ (valor))) {
        throw new ErrorModo('riesgo_no_valido', en(i, `modo.riesgo = «${valor.slice(0, 40)}» no es válido. Valores válidos: ${RIESGOS.join(', ')}.`));
      }
      riesgo = valor;
    } else {
      if (datos !== null) throw new ErrorModo('clave_repetida', en(i, '«modo.datos» aparece dos veces.'));
      const lista = /^\[(.*)\]$/.exec(valor);
      const items = (lista ? lista[1] : valor).split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).filter((x) => x !== '');
      const malos = items.filter((x) => !DATOS.includes(/** @type {any} */ (x)));
      if (malos.length > 0) throw new ErrorModo('dato_no_valido', en(i, `modo.datos contiene «${malos.join(', ').slice(0, 80)}», que no es válido. Valores válidos: ${DATOS.join(', ')}.`));
      datos = [...new Set(items)];
    }
  }
  // Al final, para que lo anterior conserve su código: una sección que no se llame así, o fuera de la primera columna
  comoErrorDeModo(() => comprobarEstructura(texto));
  return {
    riesgo: /** @type {any} */ (riesgo ?? RIESGO_POR_DEFECTO),
    datos: /** @type {any} */ (datos ?? []),
    declarado: riesgo !== null,
  };
}

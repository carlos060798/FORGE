// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — CA-007-01 y CA-007-02, RF-011.
 * Toda clave de presets/*.yaml tiene un lector conocido (que contiene el nombre de la clave) o está bajo una
 * sección precedida por un bloque de comentarios con una línea `# declarativa: ...`, o lleva `# declarativa` en su propia línea.
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { leerModoDeYaml } from '../core/modos/lector.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PRESETS = readdirSync(join(RAIZ, 'presets')).filter((f) => f.endsWith('.yaml'));

/** Clave (ruta con puntos) → archivo que la lee. */
const LECTORES = /** @type {Record<string, string>} */ ({
  'modo.riesgo': 'core/modos/lector.js',
  'calidad.longitud_funcion_maxima': 'guardian/post-write-conventions.js',
});

/** @param {string} texto @returns {{ clave: string, declarativa: boolean }[]} */
function claves(texto) {
  const lineas = texto.split(/\r?\n/);
  /** @type {{ clave: string, declarativa: boolean }[]} */ const r = [];
  /** @type {{ nivel: number, nombre: string, declarativa: boolean }[]} */ const pila = [];
  for (let i = 0; i < lineas.length; i++) {
    const m = /^( *)([\w.-]+)\s*:(.*)$/.exec(lineas[i]);
    if (!m) continue;
    const nivel = m[1].length;
    while (pila.length && pila[pila.length - 1].nivel >= nivel) pila.pop();
    // El bloque de comentarios contiguo justo encima de la clave
    let enComentario = false;
    for (let j = i - 1; j >= 0 && /^\s*#/.test(lineas[j]); j--) if (/^\s*#\s*declarativa\b/.test(lineas[j])) enComentario = true;
    const propia = /#\s*declarativa\b/.test(m[3]) || enComentario;
    const heredada = pila.some((p) => p.declarativa);
    const nombre = [...pila.map((p) => p.nombre), m[2]].join('.');
    const valor = m[3].replace(/\s+#.*$/, '').trim();
    if (valor === '') pila.push({ nivel, nombre: m[2], declarativa: propia || heredada });
    else r.push({ clave: nombre, declarativa: propia || heredada });
  }
  return r;
}

describe('plantillas: toda clave tiene lector o es declarativa (CA-007-01)', () => {
  for (const f of PRESETS) {
    test(f, () => {
      const t = readFileSync(join(RAIZ, 'presets', f), 'utf8');
      const sinLector = claves(t).filter((k) => !k.declarativa && !LECTORES[k.clave]);
      assert.deepEqual(sinLector.map((k) => k.clave), []);
    });
  }
  test('cada lector citado contiene de verdad el nombre de su clave', () => {
    for (const [clave, archivo] of Object.entries(LECTORES)) {
      assert.ok(readFileSync(join(RAIZ, archivo), 'utf8').includes(clave.split('.').pop() ?? ''), `${archivo} no lee ${clave}`);
    }
  });
  test('el detector de claves sin lector funciona (control)', () => {
    assert.deepEqual(claves('calidad:\n  permitir_x: true\n').filter((k) => !k.declarativa).map((k) => k.clave), ['calidad.permitir_x']);
    assert.deepEqual(claves('# declarativa: no hace nada\nagentes:\n  a:\n    activo: true\n').filter((k) => !k.declarativa), []);
  });
});

describe('familias de claves sin lector (CA-007-02) y modo.riesgo en las plantillas (RF-011)', () => {
  const ESPERADO = { 'lean.yaml': 'personal', 'startup.yaml': 'mvp', 'enterprise.yaml': 'producto' };
  for (const [f, riesgo] of Object.entries(ESPERADO)) {
    test(`${f} escribe modo.riesgo: ${riesgo}, legible por el lector estricto`, () => {
      const t = readFileSync(join(RAIZ, 'presets', f), 'utf8');
      const m = leerModoDeYaml(t);
      assert.equal(m.declarado, true);
      assert.equal(m.riesgo, riesgo);
    });
  }
  for (const f of PRESETS) {
    test(`${f}: sin sesion.modo, perfil, comportamiento.* sin lector ni calidad.permitir_*/longitud_archivo_maxima`, () => {
      const ks = claves(readFileSync(join(RAIZ, 'presets', f), 'utf8')).map((k) => k.clave);
      const prohibidas = ks.filter((k) => /^(sesion\.|perfil$|persona$|modo\.persona$|calidad\.permitir_|calidad\.longitud_archivo_maxima$|comportamiento\.(deteccion_tamano_automatica|ruta_rapida_micro|requerir_aprobacion_plan|requerir_aprobacion_tareas|flujo_minimo|requiere_analizar|requiere_verificar)$)/.test(k));
      assert.deepEqual(prohibidas, []);
    });
  }
  test('enterprise.yaml ya no menciona SOC2, HIPAA ni GDPR', () => {
    assert.doesNotMatch(readFileSync(join(RAIZ, 'presets', 'enterprise.yaml'), 'utf8'), /SOC2|HIPAA|GDPR/);
  });
});

/*
 * CA-001-15 (J-04): la configuración de ejemplo. Cada clave tiene un lector en el código, la lee el texto de una orden
 * o es una excepción escrita aquí; en los dos últimos casos el ejemplo tiene que decirlo con la palabra «declarativa».
 */

/** Rutas de las claves de un YAML sencillo (una clave con lista cuenta como clave) y si el ejemplo la marca declarativa. */
function clavesDeEjemplo(/** @type {string} */ texto) {
  const lineas = texto.split(/\r?\n/);
  /** @type {Map<string, boolean>} */ const r = new Map();
  /** @type {{ nivel: number, nombre: string, declarativa: boolean }[]} */ const pila = [];
  for (let i = 0; i < lineas.length; i++) {
    const m = /^( *)([^\s#"'-][^:#]*?)\s*:(.*)$/.exec(lineas[i]);
    if (!m) continue;
    const nivel = m[1].length;
    while (pila.length && pila[pila.length - 1].nivel >= nivel) pila.pop();
    let declarativa = /#.*\bdeclarativa\b/i.test(m[3]) || pila.some((p) => p.declarativa);
    for (let j = i - 1; j >= 0 && /^\s*#/.test(lineas[j]); j--) if (/\bdeclarativa\b/i.test(lineas[j])) declarativa = true;
    const sigue = lineas.slice(i + 1).find((l) => !/^\s*(#.*)?$/.test(l)) ?? '';
    const esSeccion = m[3].replace(/(^|\s)#.*$/, '').trim() === '' && !/^\s*-/.test(sigue) && /^ */.exec(sigue)?.[0].length > nivel;
    if (esSeccion) { pila.push({ nivel, nombre: m[2], declarativa }); continue; }
    const ruta = [...pila.map((p) => p.nombre), m[2]];
    if (ruta[0] === 'agentes' && ruta.length > 1) ruta[1] = '*';
    const clave = ruta.join('.');
    r.set(clave, declarativa && (r.get(clave) ?? true));
  }
  return r;
}

const CICLO = 'core/ciclo/config.js';
const de = (/** @type {string} */ archivo, /** @type {string} */ seccion, /** @type {string} */ claves) =>
  Object.fromEntries(claves.split(' ').map((c) => [`${seccion}.${c}`, archivo]));

/** Clave → archivo de código que la lee. */
const CODIGO = /** @type {Record<string, string>} */ ({
  perfil: 'core/estado-local.js',
  'llm.cache': 'core/llm-providers/index.js',
  'agentes.*.activo': 'core/instalacion/perfiles.js',
  'comportamiento.marcador_clarificacion': 'core/aclaraciones.js',
  'calidad.longitud_funcion_maxima': 'guardian/post-write-conventions.js',
  'protecciones.no_tocar_archivos': CICLO,
  'memoria.umbral_bytes': 'guardian/shared/config.js',
  'memoria.recuperacion_por_defecto': 'guardian/shared/config.js',
  'memoria.backend': 'guardian/agent-memory.js',
  ...de(CICLO, 'motor', 'modo grafo recuperador embeddings embeddings_modelo trabajar_en nivel_maximo max_iteraciones sin_progreso mutacion mutacion_minima mutacion_max mutacion_timeout_s contexto_max_bytes implementador turnos_max turnos_pruebas_max'),
  ...de(CICLO, 'sandbox', 'cpus memoria pids timeout_s salida_max_bytes'),
  ...de(CICLO, 'presupuesto', 'tope_usd umbral_degradacion_usd degradar_a'),
});

/** Clave → orden del asistente cuyo texto la lee. El código no la aplica: el ejemplo tiene que decirlo. */
const TEXTO_DE_ORDEN = /** @type {Record<string, string>} */ ({
  'comportamiento.numeracion_especificaciones': 'commands/sdd.especificar.md',
  'comportamiento.requerir_aprobacion_plan': 'commands/sdd.planificar.md',
  'sesion.modo': 'commands/sdd.modo.md',
});

/** Sin lector. Se conservan como convención del ejemplo (quitarlas es decisión aparte); «x.*» vale para toda la sección. */
const SIN_LECTOR = /** @type {Record<string, string>} */ ({
  idioma: 'los artefactos salen en el idioma de las órdenes y de la conversación; nada lee la clave',
  'llm.model': 'el nivel de cada agente sale de la cabecera de agents/*.md y de «modelos:»',
  'agentes.*.modelo': 'doctor y config validate solo miran que el valor exista; el nivel sale de agents/*.md y de «modelos:»',
  'agentes.*.descripcion': 'las descripciones que se usan son las de agents/*.md',
  'rutas.*': 'el código usa esas rutas fijas; cambiarlas no mueve nada',
  'comportamiento.deteccion_tamano_automatica': 'sin lector',
  'comportamiento.ruta_rapida_micro': 'sin lector',
  'comportamiento.marcador_pendiente': 'sin lector',
  'comportamiento.marcador_decidir': 'sin lector',
  'comportamiento.requerir_aprobacion_tareas': 'sin lector',
  'comportamiento.versionado_constitucion': 'sin lector',
  'control_versiones.*': 'para los hooks propios de cada persona',
  'calidad.cobertura_tests_minima': 'para exigirla: puertas.cobertura',
  'calidad.permitir_warnings_lint': 'sin lector',
  'calidad.permitir_codigo_comentado': 'sin lector',
  'calidad.longitud_archivo_maxima': 'sin lector',
  'protecciones.comandos_prohibidos': 'el guardián y el hook de ejemplo llevan sus listas dentro',
  'protecciones.requerir_confirmacion': 'igual que comandos_prohibidos',
  'protecciones.ramas_protegidas': 'igual que comandos_prohibidos',
  'figma.*': 'la integración se retiró',
  'mapeos.*': 'sin lector',
  'sesion.omitir_pasos': 'sin lector: no omite ningún paso',
  'compresion.*': '/sdd.comprimir no la lee',
});

describe('configuración de ejemplo: ninguna clave promete lo que nadie aplica (CA-001-15)', () => {
  const EJEMPLOS = ['sdd.config.yaml', 'sdd.config.esencial.yaml'];
  const leer = (/** @type {string} */ f) => readFileSync(join(RAIZ, f), 'utf8');
  for (const f of EJEMPLOS) {
    test(`${f}: toda clave tiene lector o excepción razonada y marcada «declarativa»`, () => {
      const problemas = [...clavesDeEjemplo(leer(`configuracion-ejemplo/${f}`))].flatMap(([clave, declarativa]) => {
        if (CODIGO[clave]) return [];
        const conocida = TEXTO_DE_ORDEN[clave] ?? SIN_LECTOR[clave] ?? SIN_LECTOR[`${clave.split('.')[0]}.*`];
        if (!conocida) return [`${clave}: sin lector y sin excepción escrita`];
        return declarativa ? [] : [`${clave}: el ejemplo no dice que es declarativa`];
      });
      assert.deepEqual(problemas, []);
    });
  }
  test('cada lector citado nombra de verdad su clave', () => {
    for (const [clave, archivo] of Object.entries({ ...CODIGO, ...TEXTO_DE_ORDEN })) {
      assert.match(leer(archivo), new RegExp(`\\b${clave.split('.').pop()}\\b`), `${archivo} no lee ${clave}`);
    }
  });
  test('no quedan excepciones de claves que ya no están en los ejemplos', () => {
    const todas = EJEMPLOS.flatMap((f) => [...clavesDeEjemplo(leer(`configuracion-ejemplo/${f}`)).keys()]);
    const sobran = Object.keys({ ...CODIGO, ...TEXTO_DE_ORDEN, ...SIN_LECTOR }).filter((k) => !todas.some((c) => c === k || (k.endsWith('.*') && c.startsWith(k.slice(0, -1)))));
    assert.deepEqual(sobran, []);
  });
  test('el ejemplo no promete que «rapido» o «prototipo» ahorren o quiten comprobaciones', () => {
    for (const f of EJEMPLOS) assert.doesNotMatch(leer(`configuracion-ejemplo/${f}`), /ahorra ~\d|^\s*# "(rapido|prototipo)"\s+→ omite/m, f);
  });
});

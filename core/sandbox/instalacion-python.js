// @ts-check
/**
 * instalacion-python.js — Instalar las versiones de uv.lock o poetry.lock con las mismas restricciones que requirements.txt
 *
 * El bloqueo se convierte en una lista de requisitos con versión exacta y huella, y la instala pip: solo paquetes ya construidos
 * (`--only-binary=:all:`), sin resolver nada (`--no-deps`) y comprobando cada huella (`--require-hashes`). El proyecto no se
 * construye ni se instala: su `build-backend` no se ejecuta. Para que sus módulos se encuentren, `src/` y la raíz van en PYTHONPATH.
 *
 *  - uv.lock lo convierte `uv export --frozen`, sin red, con la versión de uv fijada y su huella comprobada por pip.
 *  - poetry.lock lo convierte este módulo: es una lista plana, y así no se instalan Poetry ni los complementos que pida el proyecto.
 */

import { leerTexto } from './manifiestos.js';

/** La versión de Python de la imagen base (preparar-imagen.js, IMAGENES_BASE); el parche no se conoce. */
export const PYTHON = [3, 12];

/** Huellas de PyPI del 2026-12-29: las ruedas de Linux con glibc para x86_64 y aarch64. */
export const UV = { version: '0.14.0', sha256: ['db600d1278ae358b79cad74f956e1e147a9d234303dbf67c2749bb9f0446bb66', '8e0f49f43a6b8dffa1101e53543e751f8ef2b89e2554b820dfd556bc4a4ae3c3'] };

/** Extras que se instalan además de los grupos: los que suelen llevar las pruebas. Los demás pueden pesar gigas. */
const EXTRAS_DE_PRUEBAS = new Set(['test', 'tests', 'testing', 'dev']);

const PIP = 'pip install --no-cache-dir --disable-pip-version-check --no-deps --only-binary=:all: --require-hashes';

/**
 * ¿Vale el Python de la imagen para esta restricción? Ante una forma que no se conoce, sí: lo dirá la instalación.
 * @param {string} texto  «>=3.10», «^3.11», «>=3.9,<4»…
 */
export function admitePython(texto) {
  const imagen = [...PYTHON, 50];
  const comparar = (/** @type {number[]} */ v) => { for (let i = 0; i < v.length; i++) if (imagen[i] !== v[i]) return imagen[i] - v[i]; return 0; };
  return texto.split('||').some((parte) => parte.split(',').map((c) => c.trim()).filter(Boolean).every((c) => {
    const m = /^(>=|<=|==|!=|~=|>|<|\^|~)?\s*(\d+(?:\.\d+){0,2})(\.\*)?$/.exec(c);
    if (!m) return true;
    const v = m[2].split('.').map(Number);
    const d = comparar(v);
    switch (m[1]) {
      case '>=': return d >= 0;
      case '>': return d > 0;
      case '<=': return d <= 0;
      case '<': return d < 0;
      case '!=': return d !== 0;
      case '^': return d >= 0 && imagen[0] === v[0];
      case '~=': case '~': return d >= 0 && v.slice(0, Math.max(1, m[1] === '~' ? Math.min(2, v.length) : v.length - 1)).every((n, i) => imagen[i] === n);
      default: return d === 0;
    }
  }));
}

const otroPython = (/** @type {string} */ pide) => `el proyecto pide Python ${pide} y el entorno aislado usa ${PYTHON.join('.')}`;

/** El valor de una cadena de TOML de una línea. @param {string} t */
function cadena(t) {
  if (t.startsWith("'")) return t.slice(1, -1);
  try { return String(JSON.parse(t)); } catch { return ''; }
}
const CADENA = `"(?:[^"\\\\]|\\\\.)*"|'[^']*'`;

/** Los bloques `[[package]]`: su parte propia y si llevan `[package.source]`. @param {string} lock */
function paquetesDe(lock) {
  return lock.split(/^\[\[package\]\]$/m).slice(1).map((b) => {
    const fin = b.search(/^\[/m);
    const propio = fin === -1 ? b : b.slice(0, fin);
    const campo = (/** @type {string} */ n) => { const m = new RegExp(`^${n} = (${CADENA})$`, 'm').exec(propio); return m ? cadena(m[1]) : null; };
    return { propio, entero: b, nombre: campo('name') ?? '', version: campo('version') ?? '', campo };
  });
}

const nombreNormal = (/** @type {string} */ n) => n.toLowerCase().replace(/[-_.]+/g, '-');

/** ¿Trae el bloqueo este paquete? @param {string} raiz @param {string} archivo @param {string} nombre */
export function bloqueoTrae(raiz, archivo, nombre) {
  return paquetesDe(leerTexto(raiz, archivo) ?? '').some((p) => nombreNormal(p.nombre) === nombre);
}

// ── uv ───────────────────────────────────────────────────────────────────────

/** @param {string} raiz @returns {string|null} */
export function problemaDeUv(raiz) {
  const lock = leerTexto(raiz, 'uv.lock') ?? '';
  if (leerTexto(raiz, 'pyproject.toml') === null) return 'falta pyproject.toml';
  if (!/^version = 1$/m.test(lock)) return 'está en un formato de uv que Fragua no admite';
  if (/^members = \[/m.test(lock)) return 'es de un repositorio con varios paquetes de Python, que Fragua no cubre';
  const pide = /^requires-python = "([^"]*)"$/m.exec(lock)?.[1] ?? '';
  if (!admitePython(pide)) return otroPython(pide);
  for (const p of paquetesDe(lock)) {
    const origen = /^source = \{ (.*) \}$/m.exec(p.propio)?.[1] ?? '';
    if (!/^registry = "https:\/\/pypi\.org\/simple\/?"$/.test(origen) && !/^(?:virtual|editable) = "\."$/.test(origen)) return `${p.nombre || 'una dependencia'} no viene de PyPI`;
  }
  return null;
}

/** @param {string} raiz @param {string} base */
function instalacionDeUv(raiz, base) {
  const lock = leerTexto(raiz, 'uv.lock') ?? '';
  const extras = [...(/^provides-extras = \[(.*)\]$/m.exec(lock)?.[1] ?? '').matchAll(/"([\w.-]+)"/g)].map((m) => m[1]).filter((e) => EXTRAS_DE_PRUEBAS.has(e));
  // Con grupos que se excluyen entre sí no se pueden pedir todos: van los que uv instala por defecto
  const grupos = /^conflicts = \[/m.test(lock) ? '' : ' --all-groups';
  const opciones = `${grupos}${extras.map((e) => ` --extra ${e}`).join('')}`;
  return {
    archivos: [{ ruta: 'proyecto/pyproject.toml', contenido: leerTexto(raiz, 'pyproject.toml') ?? '' }, { ruta: 'proyecto/uv.lock', contenido: lock }],
    dockerfile: [
      `FROM ${base}`,
      `RUN echo 'uv==${UV.version} ${UV.sha256.map((h) => `--hash=sha256:${h}`).join(' ')}' > /tmp/uv.txt && ${PIP} --target /opt/uv -r /tmp/uv.txt && rm /tmp/uv.txt`,
      // El proyecto está en su propia carpeta y se quita: en la copia de trabajo ya va el actual
      'COPY proyecto/ /tmp/proyecto/',
      'ENV PYTHONPATH=/deps/work/src:/deps/work',
      `RUN cd /tmp/proyecto && UV_NO_CONFIG=1 UV_OFFLINE=1 UV_NO_CACHE=1 UV_PYTHON_DOWNLOADS=never /opt/uv/bin/uv export --quiet --frozen --no-emit-project${opciones} --format requirements-txt -o /tmp/requisitos.txt && ${PIP} -r /tmp/requisitos.txt && rm -rf /tmp/proyecto /tmp/requisitos.txt /opt/uv`,
      'WORKDIR /deps',
    ].join('\n') + '\n',
    vacia: !/^source = \{ registry = /m.test(lock),
  };
}

// ── Poetry ───────────────────────────────────────────────────────────────────

/**
 * @param {string} lock  contenido de poetry.lock
 * @returns {{ requisitos: string } | { motivo: string }}
 */
export function requisitosDePoetry(lock) {
  const formato = /^lock-version = "(\d+)\.(\d+)"$/m.exec(lock);
  if (formato?.[1] !== '2') return { motivo: 'está en un formato de Poetry que Fragua no admite (se admite el 2.x): ejecuta «poetry lock» con una versión reciente' };
  const conMarcas = Number(formato[2]) >= 1;
  const pide = /^python-versions = "([^"]*)"$/m.exec(lock.slice(lock.search(/^\[metadata\]$/m)))?.[1] ?? '';
  if (!admitePython(pide)) return { motivo: otroPython(pide) };
  // En el formato 2.0 los extras del proyecto solo están en la tabla [extras]
  const tabla = /^\[extras\]\n((?:.+\n)*)/m.exec(lock)?.[1] ?? '';
  const deExtras = new Set([...tabla.matchAll(/^"?([\w.-]+)"? = \[(.*)\]$/gm)].filter((m) => EXTRAS_DE_PRUEBAS.has(m[1])).flatMap((m) => [...m[2].matchAll(/"([\w.-]+)/g)].map((x) => nombreNormal(x[1]))));
  /** @type {string[]} */ const lineas = [];
  /** @type {Set<string>} */ const vistos = new Set();
  for (const p of paquetesDe(lock)) {
    if (/^\[package\.source\]$/m.test(p.entero)) return { motivo: `${p.nombre} no viene de PyPI` };
    if (!/^[A-Za-z0-9][\w.-]*$/.test(p.nombre) || !/^[A-Za-z0-9][\w.!+-]*$/.test(p.version)) return { motivo: 'tiene una entrada que Fragua no reconoce' };
    const archivos = [...p.propio.matchAll(/\{file = "([^"]+)", hash = "(sha256:[0-9a-f]{64})"\}/g)];
    if (archivos.length === 0) return { motivo: `no trae las huellas de ${p.nombre}` };
    const marca = conMarcas ? marcaDe(p.propio) : null;
    if (marca === undefined) return { motivo: `tiene una condición de ${p.nombre} que Fragua no reconoce` };
    if (!conMarcas) {
      // Sin condiciones en el bloqueo: lo que solo existe para otros sistemas no hace falta, y con dos versiones no se sabe cuál toca
      if (/^optional = true$/m.test(p.propio) && !deExtras.has(nombreNormal(p.nombre))) continue;
      if (!archivos.some((a) => !a[1].endsWith('.whl') || /-any\.whl$|linux/.test(a[1]))) continue;
      if (vistos.has(nombreNormal(p.nombre))) return { motivo: `tiene dos versiones de ${p.nombre} sin decir cuándo va cada una: ejecuta «poetry lock» con Poetry 2` };
      vistos.add(nombreNormal(p.nombre));
    }
    lineas.push(`${p.nombre}==${p.version}${marca ? ` ; ${marca}` : ''} ${archivos.map((a) => `--hash=${a[2]}`).join(' ')}\n`);
  }
  return { requisitos: lineas.join('') };
}

/** La condición de un paquete, unidas las de sus grupos; null: siempre; undefined: no se entiende. @param {string} propio @returns {string|null|undefined} */
function marcaDe(propio) {
  const m = new RegExp(`^markers = (${CADENA}|\\{.*\\})$`, 'm').exec(propio);
  if (!m) return /^markers = /m.test(propio) ? undefined : null;
  let partes = [m[1]];
  if (m[1].startsWith('{')) {
    const porGrupo = [...m[1].matchAll(new RegExp(`([\\w.-]+|"[^"]+") = (${CADENA})`, 'g'))];
    const grupos = [...(/^groups = \[([^\]]*)\]/m.exec(propio)?.[1] ?? '').matchAll(/"([^"]+)"/g)].map((g) => g[1]);
    if (porGrupo.length === 0) return undefined;
    // Un grupo sin condición lo necesita siempre
    if (grupos.some((g) => !porGrupo.some((x) => x[1].replace(/"/g, '') === g))) return null;
    partes = porGrupo.map((x) => x[2]);
  }
  // `extra` no existe para pip fuera de un paquete: se decide aquí
  const textos = partes.map((t) => cadena(t).replace(/\bextra == (["'])([\w.-]+)\1/g, (_t, _c, e) => `python_version ${EXTRAS_DE_PRUEBAS.has(e) ? '>=' : '<'} "3"`));
  if (textos.some((t) => t.trim() === '' || !/^[\w\s.'"<>=!~(),*+-]+$/.test(t) || /--|[\r\n]|\bextra\b/.test(t))) return undefined;
  return textos.length === 1 ? textos[0] : textos.map((t) => `(${t})`).join(' or ');
}

/** @param {string} raiz @returns {string|null} */
export function problemaDePoetry(raiz) {
  const r = requisitosDePoetry(leerTexto(raiz, 'poetry.lock') ?? '');
  return 'motivo' in r ? r.motivo : null;
}

/** @param {string} raiz @param {string} base */
function instalacionDePoetry(raiz, base) {
  const r = requisitosDePoetry(leerTexto(raiz, 'poetry.lock') ?? '');
  const requisitos = 'requisitos' in r ? r.requisitos : '';
  return {
    archivos: [{ ruta: 'proyecto/requisitos.txt', contenido: requisitos }],
    dockerfile: [`FROM ${base}`, 'WORKDIR /deps', 'COPY proyecto/requisitos.txt /tmp/requisitos.txt', 'ENV PYTHONPATH=/deps/work/src:/deps/work', `RUN ${PIP} -r /tmp/requisitos.txt && rm /tmp/requisitos.txt`].join('\n') + '\n',
    vacia: requisitos === '',
  };
}

/**
 * @param {string} raiz @param {string} base @param {{ gestor: string }} bloqueo  uv o Poetry, y que se puede respetar
 * @returns {{ archivos: { ruta: string, contenido: string }[], dockerfile: string, vacia: boolean }}
 */
export function instalacionDePython(raiz, base, bloqueo) {
  return bloqueo.gestor === 'uv' ? instalacionDeUv(raiz, base) : instalacionDePoetry(raiz, base);
}

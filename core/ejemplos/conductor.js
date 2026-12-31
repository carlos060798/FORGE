// @ts-check
/**
 * ejemplos/conductor.js — Lo que entra en el contenedor y cómo se lee lo que sale
 *
 * Entran las entradas y un conductor que ejecuta cada ejemplo en su propio proceso. NO entran la salida acordada, la descripción ni el
 * archivo del ejemplo: el código probado puede inventar lo que dice que da, y no le sirve de nada, porque no sabe qué valor le
 * convendría. La comparación la hace quien llama, fuera (./comprobar.js).
 *
 * Solo hay resultado si el conductor lo cuenta entero: una línea por ejemplo, ni una más, y la de cierre, todas con una marca al azar.
 * Un proceso cerrado antes de tiempo, dos resultados para el mismo ejemplo o una línea que no se entiende dejan el ejemplo sin resultado.
 */

/** Tiempo de cada ejemplo dentro del contenedor. */
export const TIEMPO_POR_EJEMPLO_MS = 10_000;
const MAX_VALOR = 48 * 1024;

/** @typedef {{ tipo: 'valor', valor: any } | { tipo: 'programa', salida: string, codigo: number } | { tipo: 'nada', motivo: string, falta?: boolean } | { tipo: 'error', motivo: string }} Dado
 *   `nada`: no hubo resultado, y `falta` si es porque el código no existe; `error`: la función falló con esa entrada */

const NODE = `// Fragua: ejecuta cada ejemplo en su proceso y cuenta lo que dio. No sabe lo que tiene que salir
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, writeSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const yo = fileURLToPath(import.meta.url);
const { marca, tsx, ejemplos } = JSON.parse(readFileSync(new URL('./entradas.json', import.meta.url), 'utf8'));
const texto = JSON.stringify;
const corto = (x) => String(x && x.message || x).split('\\n')[0].slice(0, 300);
if (process.argv[2] === 'uno') {
  const salir = process.reallyExit.bind(process);
  const e = ejemplos[Number(process.argv[3])];
  const contar = (r) => { writeSync(3, texto(r)); salir(0); };
  const plano = (v, n) => {
    if (n > 12) throw new Error('un dato demasiado anidado');
    if (v === null || typeof v === 'string' || typeof v === 'boolean') return v;
    if (typeof v === 'number') { if (Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER) return v; throw new Error('el número ' + v); }
    if (Array.isArray(v)) return Array.from(v, (x) => plano(x, n + 1));
    const p = typeof v === 'object' ? Object.getPrototypeOf(v) : undefined;
    if (p === null || (p !== undefined && Object.getPrototypeOf(p) === null)) return Object.fromEntries(Object.entries(v).filter(([, x]) => x !== undefined).map(([k, x]) => [k, plano(x, n + 1)]));
    throw new Error(v === undefined ? 'nada (undefined)' : 'un valor de tipo ' + (typeof v === 'object' ? v.constructor && v.constructor.name || 'objeto' : typeof v));
  };
  (async () => {
    let f;
    try {
      const m = await import(pathToFileURL(resolve(e.codigo)).href);
      f = m[e.funcion] ?? m.default?.[e.funcion] ?? (typeof m.default === 'function' && m.default.name === e.funcion ? m.default : undefined);
    } catch (x) { return contar({ tipo: 'nada', motivo: 'el archivo no se pudo cargar: ' + corto(x) }); }
    if (typeof f !== 'function') return contar({ tipo: 'nada', falta: true, motivo: 'el archivo no exporta esa función' });
    let v;
    try { v = await f(...e.entrada); } catch (x) { return contar({ tipo: 'error', motivo: corto(x) }); }
    let r;
    try { r = { tipo: 'valor', valor: plano(v, 0) }; } catch (x) { return contar({ tipo: 'nada', motivo: 'devolvió ' + corto(x) + ', que no es un dato sencillo' }); }
    contar(texto(r).length > ${MAX_VALOR} ? { tipo: 'nada', motivo: 'devolvió un dato demasiado grande' } : r);
  })();
} else {
  ejemplos.forEach((e, i) => {
    let r;
    if (!existsSync(e.codigo)) r = { tipo: 'nada', falta: true, motivo: 'ese archivo no existe' };
    else {
      const cargador = tsx ? ['--import', 'tsx'] : [];
      const esFuncion = e.funcion !== null;
      const p = spawnSync(process.execPath, esFuncion ? [...cargador, yo, 'uno', String(i)] : [...cargador, e.codigo, ...e.entrada],
        { input: e.teclado, timeout: ${TIEMPO_POR_EJEMPLO_MS}, killSignal: 'SIGKILL', maxBuffer: 1048576, stdio: ['pipe', 'pipe', 'pipe', ...(esFuncion ? ['pipe'] : [])] });
      if (p.error) r = { tipo: 'nada', motivo: p.error.code === 'ETIMEDOUT' ? 'no terminó a tiempo' : p.error.code === 'ENOBUFS' ? 'escribió demasiado' : corto(p.error) };
      else if (esFuncion) { try { r = JSON.parse(String(p.output[3])); } catch { r = { tipo: 'nada', motivo: 'el proceso se cerró antes de dar un resultado' }; } }
      else if (p.status === null) r = { tipo: 'nada', motivo: 'el sistema lo cortó' };
      else if (p.stdout.length > ${MAX_VALOR}) r = { tipo: 'nada', motivo: 'escribió demasiado' };
      else r = { tipo: 'programa', salida: p.stdout.toString('utf8'), codigo: p.status };
    }
    writeSync(1, '\\n' + marca + ' ' + i + ' ' + texto(r) + '\\n');
  });
  writeSync(1, '\\n' + marca + ' fin ' + ejemplos.length + '\\n');
}
`;

const PYTHON = `# Fragua: ejecuta cada ejemplo en su proceso y cuenta lo que dio. No sabe lo que tiene que salir
import json, math, os, subprocess, sys
AQUI = os.path.dirname(os.path.abspath(__file__))
with open(os.path.join(AQUI, 'entradas.json'), encoding='utf-8') as f:
    DATOS = json.load(f)
EJEMPLOS = DATOS['ejemplos']

def corto(x):
    return (type(x).__name__ + ': ' + (str(x).splitlines() or [''])[0])[:300]

def plano(v, n=0):
    if n > 12:
        raise ValueError('un dato demasiado anidado')
    if v is None or type(v) in (bool, str):
        return v
    if type(v) in (int, float):
        if (type(v) is int or math.isfinite(v)) and abs(v) <= 9007199254740991:
            return v
        raise ValueError('el número ' + str(v)[:40])
    if type(v) in (list, tuple):
        return [plano(x, n + 1) for x in v]
    if isinstance(v, dict) and all(type(k) is str for k in v):
        return {k: plano(x, n + 1) for k, x in v.items()}
    raise ValueError('un valor de tipo ' + type(v).__name__)

def cargar(ruta):
    import importlib, importlib.util
    destino = os.path.realpath(ruta)
    base, nombre = os.path.split(destino)
    partes = [os.path.splitext(nombre)[0]]
    while os.path.exists(os.path.join(base, '__init__.py')) and os.path.dirname(base) != base:
        base, n = os.path.split(base)
        partes.insert(0, n)
    sys.path[:] = [base, os.getcwd()] + [p for p in sys.path if os.path.realpath(p or '.') != os.path.realpath(AQUI)]
    completo = '.'.join(partes)
    try:
        if completo not in sys.modules:
            m = importlib.import_module(completo)
            if os.path.realpath(getattr(m, '__file__', None) or '') == destino:
                return m
    except ModuleNotFoundError as e:
        if e.name != completo:
            raise
    espec = importlib.util.spec_from_file_location('fragua_ejemplo_codigo', destino)
    m = importlib.util.module_from_spec(espec)
    sys.modules['fragua_ejemplo_codigo'] = m
    espec.loader.exec_module(m)
    return m

def uno(e, canal):
    def contar(r):
        t = json.dumps(r).encode('utf-8')
        if len(t) > ${MAX_VALOR}:
            t = json.dumps({'tipo': 'nada', 'motivo': 'devolvió un dato demasiado grande'}).encode('utf-8')
        os.write(canal, t)
        os._exit(0)
    try:
        m = cargar(e['codigo'])
    except Exception as x:
        contar({'tipo': 'nada', 'motivo': 'el archivo no se pudo cargar: ' + corto(x)})
    f = getattr(m, e['funcion'], None)
    if not callable(f):
        contar({'tipo': 'nada', 'falta': True, 'motivo': 'el archivo no tiene esa función'})
    try:
        v = f(*e['entrada'])
        if hasattr(v, '__await__'):
            import asyncio
            async def esperar():
                return await v
            v = asyncio.run(esperar())
    except Exception as x:
        contar({'tipo': 'error', 'motivo': corto(x)})
    try:
        r = {'tipo': 'valor', 'valor': plano(v)}
    except Exception as x:
        contar({'tipo': 'nada', 'motivo': 'devolvió ' + str(x)[:200] + ', que no es un dato sencillo'})
    contar(r)

def lanzar(e, i):
    if not os.path.isfile(e['codigo']):
        return {'tipo': 'nada', 'falta': True, 'motivo': 'ese archivo no existe'}
    es_funcion = e['funcion'] is not None
    lee = escribe = None
    if es_funcion:
        lee, escribe = os.pipe()
        orden = [sys.executable, os.path.abspath(__file__), 'uno', str(i), str(escribe)]
    else:
        orden = [sys.executable, e['codigo']] + e['entrada']
    try:
        p = subprocess.run(orden, input=e['teclado'].encode('utf-8'), capture_output=True, timeout=${TIEMPO_POR_EJEMPLO_MS / 1000}, pass_fds=[escribe] if es_funcion else [])
        if not es_funcion:
            if p.returncode < 0:
                return {'tipo': 'nada', 'motivo': 'el sistema lo cortó'}
            if len(p.stdout) > ${MAX_VALOR}:
                return {'tipo': 'nada', 'motivo': 'escribió demasiado'}
            return {'tipo': 'programa', 'salida': p.stdout.decode('utf-8', 'replace'), 'codigo': p.returncode}
        os.close(escribe)
        escribe = None
        os.set_blocking(lee, False)
        try:
            return json.loads(os.read(lee, 65536).decode('utf-8'))
        except Exception:
            return {'tipo': 'nada', 'motivo': 'el proceso se cerró antes de dar un resultado'}
    except subprocess.TimeoutExpired:
        return {'tipo': 'nada', 'motivo': 'no terminó a tiempo'}
    except Exception as x:
        return {'tipo': 'nada', 'motivo': corto(x)}
    finally:
        for d in (lee, escribe):
            if d is not None:
                os.close(d)

if len(sys.argv) > 2 and sys.argv[1] == 'uno':
    uno(EJEMPLOS[int(sys.argv[2])], int(sys.argv[3]))
else:
    for i, e in enumerate(EJEMPLOS):
        os.write(1, ('\\n' + DATOS['marca'] + ' ' + str(i) + ' ' + json.dumps(lanzar(e, i)) + '\\n').encode('utf-8'))
    os.write(1, ('\\n' + DATOS['marca'] + ' fin ' + str(len(EJEMPLOS)) + '\\n').encode('utf-8'))
`;

/**
 * Los archivos que hay que dejar en la copia y la orden que los ejecuta.
 * @param {import('./formato.js').Ejemplo[]} ejemplos  todos del mismo intérprete
 * @param {{ carpeta: string, marca: string, tsx?: boolean }} o
 * @returns {{ archivos: { ruta: string, contenido: string }[], comando: string }}
 */
export function prepararConductor(ejemplos, { carpeta, marca, tsx = false }) {
  const python = ejemplos[0].interprete === 'python';
  const programa = python ? 'conductor.py' : 'conductor.mjs';
  // Lista cerrada: lo esperado, la descripción y el nombre del archivo no pueden colarse aquí
  const entradas = ejemplos.map((e) => ({ codigo: e.codigo, funcion: e.funcion, entrada: e.entrada, teclado: e.teclado }));
  return {
    archivos: [{ ruta: `${carpeta}/${programa}`, contenido: python ? PYTHON : NODE }, { ruta: `${carpeta}/entradas.json`, contenido: JSON.stringify({ marca, tsx, ejemplos: entradas }) }],
    comando: `${python ? 'python' : 'node'} ${carpeta}/${programa}`,
  };
}

/** @param {any} d @returns {Dado|null} */
function dado(d) {
  if (d === null || typeof d !== 'object') return null;
  const motivo = typeof d.motivo === 'string' ? d.motivo.slice(0, 400) : '';
  if (d.tipo === 'valor' && 'valor' in d) return { tipo: 'valor', valor: d.valor };
  if (d.tipo === 'programa' && typeof d.salida === 'string' && Number.isInteger(d.codigo)) return { tipo: 'programa', salida: d.salida, codigo: d.codigo };
  if (d.tipo === 'error') return { tipo: 'error', motivo };
  return d.tipo === 'nada' ? { tipo: 'nada', motivo, ...(d.falta === true ? { falta: true } : {}) } : null;
}

/**
 * Lo que dio cada ejemplo, según la salida del conductor.
 * @param {string} stdout @param {string} marca @param {number} n @returns {Dado[]}
 */
export function leerConductor(stdout, marca, n) {
  const lineas = stdout.split('\n').filter((l) => l.startsWith(`${marca} `)).map((l) => l.slice(marca.length + 1).trimEnd());
  const nada = (/** @type {string} */ motivo) => /** @type {Dado} */ ({ tipo: 'nada', motivo });
  if (lineas.filter((l) => l === `fin ${n}`).length !== 1) return Array.from({ length: n }, () => nada('la ejecución se cortó antes de terminar'));
  return Array.from({ length: n }, (_, i) => {
    const suyas = lineas.filter((l) => l.startsWith(`${i} `));
    if (suyas.length !== 1) return nada(suyas.length === 0 ? 'no dio ningún resultado' : 'dio más de un resultado y no se sabe cuál es el suyo');
    try { return dado(JSON.parse(suyas[0].slice(`${i} `.length))) ?? nada('su resultado no se entiende'); } catch { return nada('su resultado no se entiende'); }
  });
}

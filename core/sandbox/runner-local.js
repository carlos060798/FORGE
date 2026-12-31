// @ts-check
/**
 * runner-local.js — Ejecuta las pruebas del ciclo en el equipo, SIN aislamiento (ADR-65)
 *
 * Solo se construye cuando la persona lo eligió en su especificación aprobada (core/ciclo/entorno-pruebas.js).
 * Misma interfaz que SandboxRunner, para que el ciclo (rojo, verde, puertas, regresión, mutación) sea el mismo.
 * Lo que hace: copia del proyecto dentro de `.sdd/motor/<sesión>/staging/` (las dependencias de la raíz se
 * encuentran subiendo carpetas; las de subcarpetas y los entornos propios se enlazan), entorno sin variables con
 * credenciales, tiempo y salida acotados, y cierre de los procesos al agotar el tiempo o interrumpirse.
 * Lo que NO hace: aislar. Una prueba puede leer y escribir fuera de la copia y usar la red.
 * Límites del cierre: si un proceso intermedio ya terminó (o la prueba acabó con normalidad), en Windows lo que dejó
 * suelto no se puede localizar; en Linux se cierra lo que siga en su grupo, pero no lo que además se puso en otro
 * grupo; y nada lo cierra si el programa principal se mata de golpe.
 * No registra imagen (`ultimaImagen` queda en null): su veredicto nunca cuenta como aislado.
 *
 * `fragua comprobar --sin-aislar` lo usa con `proyecto`: la sesión vive en el temporal, fuera del proyecto; las dependencias se
 * enlazan una a una (las carpetas de caché no, y los paquetes del mismo repositorio llevan a la copia); y con `maxProcesos` hay
 * un tope y un cierre que alcanza también a lo que quedó suelto (guardia-procesos.js).
 */

import { spawn, spawnSync } from 'node:child_process';
import { ENTORNO_DE_BUSQUEDA, buscarPrograma, rutaDeSistema } from '../programas.js';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { randomBytes } from 'node:crypto';
import { SandboxRunner, dividirComando } from './sandbox-runner.js';
import { crearCopia, eliminarCopia } from './staging.js';
import { fileURLToPath } from 'node:url';
import { guardiaDeWindows, vigilarGrupo } from './guardia-procesos.js';

const LANZADOR = fileURLToPath(new URL('./lanzador-local.js', import.meta.url));

/**
 * Nombres de variable que suelen llevar una credencial, o decir dónde está o qué programa la entrega. Es una lista por nombre:
 * INCOMPLETA por naturaleza. HOME, USERPROFILE y APPDATA no se quitan: sin ellas no arrancan las herramientas de pruebas.
 */
const CON_CREDENCIAL = new RegExp([
  'KEY|TOKEN|SECRET|PASSWORD|PASSWD|PASSPHRASE|CREDENTIAL|COOKIE|_AUTH|AUTH_|(?:^|_)(?:PAT|PWD)$|_PASS$',
  'DSN|CONNECTION_STRING|^CONNECTIONSTRINGS__|WEBHOOK|DATABASE_UR[LI]|REDIS_URL|MONGO_URL|JDBC_URL',
  '^(?:KUBECONFIG|NETRC|PGPASSFILE|GIT_ASKPASS)$|^OTEL_EXPORTER_OTLP\\w*HEADERS$',
].join('|'), 'i');
/** Una URL con usuario y clave dentro (proxys, bases de datos). */
const URL_CON_CLAVE = /:\/\/[^/\s:@]*:[^/\s@]+@/;

/**
 * El entorno del usuario sin lo que parece una credencial. Reduce el daño; no impide leer archivos del equipo.
 * @param {NodeJS.ProcessEnv} env @param {string} binarios  carpeta `node_modules/.bin` del proyecto
 */
export function entornoSinCredenciales(env, binarios) {
  /** @type {Record<string, string>} */
  const limpio = {};
  for (const [clave, valor] of Object.entries(env)) {
    if (valor === undefined || CON_CREDENCIAL.test(clave) || URL_CON_CLAVE.test(valor) || clave === 'NODE_TEST_CONTEXT') continue;
    limpio[clave] = valor;
  }
  const rutas = Object.keys(limpio).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  limpio[rutas] = [binarios, limpio[rutas]].filter(Boolean).join(path.delimiter);
  limpio.CI = 'true';
  limpio.PYTHONDONTWRITEBYTECODE = '1';
  return limpio;
}

/**
 * En Windows `npm` y compañía son archivos `.cmd`: hay que localizarlos y pasarlos por el intérprete.
 * @param {string} orden @param {Record<string, string>} env @param {string} cwd
 * @returns {string|null}
 */
function localizarEnWindows(orden, env, cwd) {
  const extensiones = ['.exe', '.cmd', '.bat', '.com'];
  // Un punto en el nombre no es siempre una extensión (`pytest-3.12`, `correr.todo`, `.probar.todo`): solo se toma el
  // nombre tal cual si ya termina en una extensión ejecutable; si no, se prueban las extensiones y, por último, tal cual
  const candidatas = extensiones.includes(path.extname(orden).toLowerCase()) ? [''] : [...extensiones, ''];
  const clave = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  const carpetas = /[\\/]/.test(orden) ? [cwd] : String(env[clave] ?? '').split(path.delimiter).filter(Boolean);
  for (const carpeta of carpetas) {
    for (const ext of candidatas) {
      const ruta = path.resolve(carpeta, orden + ext);
      try { if (fs.statSync(ruta).isFile()) return ruta; } catch { /* no está ahí */ }
    }
  }
  return null;
}

/**
 * Todos los procesos que descienden de `raiz` según una tabla [pid, pid del padre].
 * @param {[number, number][]} tabla @param {number} raiz
 * @returns {number[]}
 */
export function descendientes(tabla, raiz) {
  /** @type {Map<number, number[]>} */
  const hijos = new Map();
  for (const [pid, padre] of tabla) hijos.set(padre, [...(hijos.get(padre) ?? []), pid]);
  /** @type {Set<number>} */
  const vistos = new Set();
  const pendientes = [raiz];
  while (pendientes.length > 0) {
    for (const h of hijos.get(/** @type {number} */ (pendientes.pop())) ?? []) {
      if (h === raiz || vistos.has(h)) continue;
      vistos.add(h);
      pendientes.push(h);
    }
  }
  return [...vistos];
}

/** La tabla de procesos en POSIX: `ps` o, si no está, `/proc`. Vacía si no se puede leer. @param {string} [proyecto] @returns {[number, number][]} */
function tablaDeProcesos(proyecto) {
  const ps = buscarPrograma('ps', { proyecto });
  const r = ps === null ? null : spawnSync(ps, ['-A', '-o', 'pid=,ppid='], { encoding: 'utf8', timeout: 5000 });
  if (r?.status === 0) {
    return r.stdout.split('\n').map((l) => l.trim().split(/\s+/).map(Number)).filter((f) => f.length === 2 && f.every(Number.isInteger)).map((f) => [f[0], f[1]]);
  }
  /** @type {[number, number][]} */
  const tabla = [];
  try {
    for (const n of fs.readdirSync('/proc')) {
      if (!/^\d+$/.test(n)) continue;
      try {
        const stat = fs.readFileSync(`/proc/${n}/stat`, 'utf8');
        // «pid (nombre) estado ppid …»: el nombre puede llevar espacios y paréntesis
        tabla.push([Number(n), Number(stat.slice(stat.lastIndexOf(')') + 2).split(' ')[1])]);
      } catch { /* terminó mientras se leía */ }
    }
  } catch { /* sin /proc */ }
  return tabla;
}

/** @param {number} pid @param {NodeJS.Signals} senal */
function senalar(pid, senal) {
  try { process.kill(pid, senal); } catch { /* ya no está */ }
}

/**
 * Termina el proceso y todos los que lanzó, mientras el proceso aún existe.
 * Windows: `taskkill /t` recorre el árbol por el padre. POSIX: el proceso encabeza su propio grupo, pero un descendiente
 * puede haberse puesto en otro; antes de matar se detiene el grupo (para que no nazcan más) y se buscan por el padre.
 * @param {number} pid @param {string} [proyecto]
 */
export function terminarArbol(pid, proyecto) {
  if (process.platform === 'win32') {
    spawnSync(rutaDeSistema('taskkill.exe'), ['/pid', String(pid), '/t', '/f'], { windowsHide: true, stdio: 'ignore' });
    return;
  }
  senalar(-pid, 'SIGSTOP');
  const otros = descendientes(tablaDeProcesos(proyecto), pid);
  for (const otro of otros) senalar(otro, 'SIGSTOP');
  senalar(-pid, 'SIGKILL');
  for (const otro of otros) senalar(otro, 'SIGKILL');
}

// ── Interrupciones ──────────────────────────────────────────────────────────
// El proceso de las pruebas no recibe las señales de la terminal (tiene grupo o consola propios): si el programa se
// interrumpe o termina mientras corre, hay que cerrarlo desde aquí.

/** @type {Set<{ pid: number, cortado: boolean }>} */
const enMarcha = new Set();
const CODIGO_DE_SENAL = { SIGHUP: 129, SIGINT: 130, SIGTERM: 143, SIGBREAK: 149 };
const SENALES = /** @type {(keyof typeof CODIGO_DE_SENAL)[]} */ (process.platform === 'win32' ? ['SIGHUP', 'SIGINT', 'SIGTERM', 'SIGBREAK'] : ['SIGHUP', 'SIGINT', 'SIGTERM']);

export function cerrarTodo() {
  for (const p of enMarcha) {
    if (p.cortado) continue;
    p.cortado = true;
    terminarArbol(p.pid);
  }
}

const manejadores = SENALES.map((senal) => ({
  senal,
  atender: () => {
    cerrarTodo();
    // Si nadie más la atiende, el programa termina, como habría terminado sin este manejador
    if (process.listenerCount(senal) > 1) return;
    dejarDeVigilar();
    if (process.platform === 'win32') process.exit(CODIGO_DE_SENAL[senal]);
    else process.kill(process.pid, senal);
  },
}));

function vigilar() {
  // Delante de los demás: así se cuentan también los que se registraron con `once`, antes de que se retiren
  for (const m of manejadores) process.prependListener(m.senal, m.atender);
  process.on('exit', cerrarTodo);
}

function dejarDeVigilar() {
  for (const m of manejadores) process.removeListener(m.senal, m.atender);
  process.removeListener('exit', cerrarTodo);
}

/** @param {number} pid @returns {{ proceso: { pid: number, cortado: boolean }, soltar: () => void }} */
export function anotarEnMarcha(pid) {
  const proceso = { pid, cortado: false };
  if (enMarcha.size === 0) vigilar();
  enMarcha.add(proceso);
  return { proceso, soltar: () => { enMarcha.delete(proceso); if (enMarcha.size === 0) dejarDeVigilar(); } };
}

// ── Dependencias del proyecto ───────────────────────────────────────────────

/** Carpetas con las que se llama el entorno propio de dependencias; cuentan solo si llevan su `pyvenv.cfg`. */
const ENTORNOS_PROPIOS = ['.venv', 'venv'];

const esCarpeta = (/** @type {string} */ ruta) => { try { return fs.statSync(ruta).isDirectory(); } catch { return false; } };

/**
 * La copia no lleva dependencias instaladas. Las de la raíz se encuentran subiendo carpetas; las de subcarpetas
 * (`node_modules`) y los entornos propios (`.venv`, `venv`) se enlazan desde el proyecto en la misma posición.
 * Son las del proyecto: lo que la prueba cambie en ellas queda cambiado (en el equipo ya podía hacerlo).
 * @param {string} proyecto  proyecto real @param {string} copia
 * @returns {string|null}  el entorno propio de la raíz del proyecto, si lo hay
 */
function enlazarDependencias(proyecto, copia) {
  /** @type {string|null} */
  let entorno = null;
  const recorrer = (/** @type {string} */ rel) => {
    const aqui = path.join(copia, rel);
    const carpetas = fs.readdirSync(aqui, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    for (const nombre of [...(rel === '' ? [] : ['node_modules']), ...ENTORNOS_PROPIOS]) {
      const origen = path.join(proyecto, rel, nombre);
      if (carpetas.includes(nombre) || !esCarpeta(origen)) continue;
      const esEntorno = nombre !== 'node_modules';
      if (esEntorno && !fs.existsSync(path.join(origen, 'pyvenv.cfg'))) continue;
      fs.symlinkSync(origen, path.join(aqui, nombre), process.platform === 'win32' ? 'junction' : 'dir');
      if (esEntorno && rel === '') entorno ??= origen;
    }
    for (const nombre of carpetas) recorrer(path.join(rel, nombre));
  };
  recorrer('');
  return entorno;
}

/** Lo que las herramientas escriben dentro de `node_modules`: en la copia empieza vacío, para no cambiar el del proyecto. */
const DE_CACHE = /^\.(?:cache|vite|vite-temp|vitest|tmp|temp)$/;

/**
 * Las dependencias del proyecto para una copia que está fuera de él. Cada `node_modules` de la copia es una carpeta propia con un
 * enlace por paquete; un paquete del mismo repositorio lleva a su carpeta en la COPIA, no a la de la persona.
 * @param {string} proyecto  raíz del proyecto (o del repositorio, con varios paquetes) @param {string} copia
 * @returns {string|null}  el entorno propio de Python de la raíz, si lo hay
 */
function traerDependencias(proyecto, copia) {
  const tipo = process.platform === 'win32' ? 'junction' : 'dir';
  const real = fs.realpathSync.native(proyecto);
  const enlazar = (/** @type {string} */ origen, /** @type {string} */ destino) => {
    let destinoReal;
    try { destinoReal = fs.realpathSync.native(origen); if (!fs.statSync(destinoReal).isDirectory()) return; } catch { return; }
    const rel = path.relative(real, destinoReal);
    const delRepositorio = rel !== '' && !rel.startsWith('..') && !path.isAbsolute(rel) && !rel.split(path.sep).includes('node_modules');
    const a = delRepositorio ? path.join(copia, rel) : destinoReal;
    if (esCarpeta(a)) fs.symlinkSync(a, destino, tipo);
  };
  const recorrer = (/** @type {string} */ rel) => {
    const aqui = path.join(copia, rel);
    const carpetas = fs.readdirSync(aqui, { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
    const modulos = path.join(proyecto, rel, 'node_modules');
    if (!carpetas.includes('node_modules') && esCarpeta(modulos)) {
      const destino = path.join(aqui, 'node_modules');
      fs.mkdirSync(destino);
      for (const nombre of fs.readdirSync(modulos)) {
        if (DE_CACHE.test(nombre)) continue;
        if (!nombre.startsWith('@')) { enlazar(path.join(modulos, nombre), path.join(destino, nombre)); continue; }
        fs.mkdirSync(path.join(destino, nombre));
        for (const n of fs.readdirSync(path.join(modulos, nombre))) enlazar(path.join(modulos, nombre, n), path.join(destino, nombre, n));
      }
    }
    for (const nombre of carpetas) if (nombre !== 'node_modules') recorrer(path.join(rel, nombre));
  };
  recorrer('');
  return ENTORNOS_PROPIOS.map((n) => path.join(proyecto, n)).find((e) => fs.existsSync(path.join(e, 'pyvenv.cfg'))) ?? null;
}

/**
 * El entorno de las pruebas con el entorno propio del proyecto activado: sus programas van delante en el PATH.
 * @param {Record<string, string>} env @param {string} entorno
 */
export function activarEntorno(env, entorno) {
  const rutas = Object.keys(env).find((k) => k.toUpperCase() === 'PATH') ?? 'PATH';
  const { PYTHONHOME: _otro, ...resto } = env;
  return { ...resto, VIRTUAL_ENV: entorno, [rutas]: [path.join(entorno, process.platform === 'win32' ? 'Scripts' : 'bin'), env[rutas]].filter(Boolean).join(path.delimiter) };
}

/**
 * Cómo se lanza una orden en Windows: el archivo exacto y, si es un `.cmd` o `.bat`, la línea para el intérprete.
 * @param {string[]} partes @param {Record<string, string>} env @param {string} cwd
 * @returns {{ ok: true, ejecutable: string, argumentos: string[], literal: boolean } | { ok: false, causa: 'no_esta'|'caracteres' }}
 */
export function lineaDeWindows(partes, env, cwd) {
  const ruta = localizarEnWindows(partes[0], env, cwd);
  if (ruta === null) return { ok: false, causa: 'no_esta' };
  const argumentos = partes.slice(1);
  if (!/\.(cmd|bat)$/i.test(ruta)) return { ok: true, ejecutable: ruta, argumentos, literal: false };
  // El intérprete de Windows reinterpreta estos caracteres incluso entre comillas: se rechazan
  if ([ruta, ...argumentos].some((a) => /["%\r\n]/.test(a))) return { ok: false, causa: 'caracteres' };
  const linea = [ruta, ...argumentos].map((a) => `"${a.replace(/\\+$/, '$&$&')}"`).join(' ');
  return { ok: true, ejecutable: process.env.ComSpec ?? rutaDeSistema('cmd.exe'), argumentos: ['/d', '/s', '/c', `"${linea}"`], literal: true };
}

/**
 * @param {string[]} partes  ejecutable y argumentos
 * @param {{ cwd: string, env: Record<string, string>, timeoutMs: number, salidaMaxBytes: number, proyecto?: string, maxProcesos?: number }} o
 *   `maxProcesos`: tope de procesos a la vez; sin él, como siempre
 * @returns {Promise<{ sinTope?: boolean, exitCode: number|null, stdout: string, stderr: string, timedOut: boolean, infraError: boolean }>}
 */
async function ejecutarEnEquipo(partes, o) {
  const sinOrden = () => Promise.resolve({ exitCode: null, stdout: '', stderr: `No se encuentra «${partes[0]}» en tu equipo. Instálalo o corrige el comando de pruebas.`, timedOut: false, infraError: true });
  let ejecutable = partes[0];
  let argumentos = partes.slice(1);
  let literal = false;
  if (process.platform === 'win32') {
    const l = lineaDeWindows(partes, o.env, o.cwd);
    if (l.ok === false) {
      return l.causa === 'no_esta' ? sinOrden()
        : Promise.resolve({ exitCode: null, stdout: '', stderr: 'El comando de pruebas tiene comillas, % o saltos de línea que no se pueden pasar con seguridad en Windows.', timedOut: false, infraError: true });
    }
    ({ ejecutable, argumentos, literal } = l);
  }
  const guardia = o.maxProcesos !== undefined && process.platform === 'win32' ? await guardiaDeWindows() : null;
  if (guardia) {
    argumentos = [LANZADOR, Buffer.from(JSON.stringify({ ejecutable, argumentos, literal }), 'utf8').toString('base64')];
    ejecutable = process.execPath;
    literal = false;
  }
  const tanda = randomBytes(6).toString('hex');
  return new Promise((resolver) => {
    const hijo = /** @type {import('node:child_process').ChildProcessByStdio<import('node:stream').Writable|null, import('node:stream').Readable, import('node:stream').Readable>} */ (
      spawn(ejecutable, argumentos, { cwd: o.cwd, env: o.env, stdio: [guardia ? 'pipe' : 'ignore', 'pipe', 'pipe'], windowsHide: true, windowsVerbatimArguments: literal, detached: process.platform !== 'win32' }));
    const marcha = hijo.pid ? anotarEnMarcha(hijo.pid) : null;
    const salidas = { stdout: Buffer.alloc(0), stderr: Buffer.alloc(0) };
    for (const nombre of /** @type {const} */ (['stdout', 'stderr'])) {
      hijo[nombre].on('data', (d) => {
        const junto = Buffer.concat([salidas[nombre], d]);
        salidas[nombre] = junto.length > o.salidaMaxBytes ? junto.subarray(junto.length - o.salidaMaxBytes) : junto;
      });
    }
    let agotado = false;
    let terminado = false;
    let demasiados = false;
    let sinTope = o.maxProcesos !== undefined;
    /** @type {(() => void)|null} */ let soltarGrupo = null;
    /** @type {NodeJS.Timeout|undefined} */ let recuento;
    if (guardia && hijo.pid) {
      hijo.stdin?.on('error', () => {});
      // Uno más: el lanzador también cuenta. Si no se pudo poner el tope, las pruebas corren y se dice
      guardia.meter(tanda, hijo.pid, Number(o.maxProcesos) + 1).then((bien) => { sinTope = !bien; hijo.stdin?.end('ya\n'); });
    } else if (o.maxProcesos !== undefined && hijo.pid && process.platform !== 'win32') {
      const { pid } = hijo;
      soltarGrupo = vigilarGrupo(pid, o.proyecto ?? o.cwd);
      sinTope = tablaDeProcesos(o.proyecto ?? o.cwd).length === 0;
      recuento = setInterval(() => {
        if (descendientes(tablaDeProcesos(o.proyecto ?? o.cwd), pid).length <= Number(o.maxProcesos)) return;
        demasiados = true;
        clearInterval(recuento);
        terminarArbol(pid, o.proyecto ?? o.cwd);
      }, 1000);
    }
    /** @type {NodeJS.Timeout|undefined} */ let gracia;
    const reloj = setTimeout(() => { if (marcha?.proceso.cortado) return; agotado = true; if (hijo.pid) terminarArbol(hijo.pid, o.proyecto ?? o.cwd); }, o.timeoutMs);
    const fin = (/** @type {number|null} */ codigo, /** @type {string} */ error = '') => {
      if (terminado) return;
      terminado = true;
      clearTimeout(reloj);
      clearTimeout(gracia);
      clearInterval(recuento);
      // Una prueba cortada desde fuera no dice nada del código: ni roja ni verde
      const cortado = marcha?.proceso.cortado ?? false;
      const fallo = cortado ? 'Las pruebas se interrumpieron antes de terminar.' : demasiados ? `Las pruebas crearon más de ${o.maxProcesos} procesos a la vez y se cortaron.` : error;
      // Lo que la prueba dejó en el grupo no debe seguir vivo (en Windows el árbol ya no se puede recorrer sin el padre)
      if (hijo.pid && process.platform !== 'win32') senalar(-hijo.pid, 'SIGKILL');
      soltarGrupo?.();
      marcha?.soltar();
      hijo.stdout.destroy();
      hijo.stderr.destroy();
      const resultado = { exitCode: agotado || fallo !== '' ? null : codigo, stdout: salidas.stdout.toString('utf8'), stderr: salidas.stderr.toString('utf8') + fallo, timedOut: agotado, infraError: fallo !== '', sinTope };
      // Cierra lo que las pruebas dejaran suelto antes de borrar la copia
      if (guardia) guardia.cerrar(tanda).then(() => resolver(resultado)); else resolver(resultado);
    };
    hijo.on('error', (e) => fin(null, `No se pudo ejecutar «${partes[0]}»: ${e.message}`));
    // Un nieto que conserve las tuberías retrasaría `close` sin límite
    hijo.on('exit', (codigo) => { gracia = setTimeout(() => fin(codigo ?? 1), 3000); });
    hijo.on('close', (codigo) => fin(codigo ?? 1));
  });
}

export class RunnerLocal extends SandboxRunner {
  /**
   * @param {ConstructorParameters<typeof SandboxRunner>[0] & { vigilar?: () => string|null, proyecto?: string, maxProcesos?: number }} opciones
   *   `vigilar`: se pregunta antes de cada tanda; si devuelve un motivo, no se ejecuta nada (ADR-66);
   *   `proyecto`: de dónde salen las dependencias si la sesión no está dentro del proyecto; `maxProcesos`: tope de procesos a la vez
   */
  constructor(opciones) {
    // No hay Docker: un `cli` vacío evita crear el real y hace fallar cualquier intento de usarlo
    super({ ...opciones, cli: opciones.cli ?? /** @type {any} */ ({}) });
    this.local = true;
    /** No se pudo poner el tope de procesos en alguna tanda */
    this.sinTope = false;
  }

  /** @param {string} cwd  proyecto (o una copia suya): las pruebas corren sobre otra copia */
  async test(cwd) {
    const t0 = Date.now();
    const devolver = (/** @type {any} */ r) => ({
      ok: r.exitCode === 0 && !r.timedOut && !r.infraError, exitCode: r.exitCode, stdout: r.stdout ?? '', stderr: r.stderr ?? '',
      timedOut: r.timedOut ?? false, infraError: r.infraError ?? false, oomKilled: false, durationMs: Date.now() - t0,
    });
    // Lo que la persona aprobó tiene que seguir siendo lo que se ejecuta (ADR-66)
    const cambio = /** @type {{ vigilar?: () => string|null }} */ (/** @type {unknown} */ (this.o)).vigilar?.() ?? null;
    if (cambio !== null) return devolver({ exitCode: null, stderr: cambio, infraError: true });
    const propias = /** @type {{ proyecto?: string, maxProcesos?: number }} */ (/** @type {unknown} */ (this.o));
    const fuera = propias.proyecto !== undefined;
    const espacio = fuera ? this.o.espacio ?? null : null;
    const proyecto = fuera ? path.resolve(espacio?.raiz ?? String(propias.proyecto)) : path.resolve(this.o.dirMotor, '..', '..', '..');
    const copia = path.resolve(this.o.dirMotor, 'staging', `${process.pid}-${Date.now().toString(36)}-${randomBytes(3).toString('hex')}-${++this.n}`);
    const trabajo = espacio ? path.join(copia, espacio.rel) : copia;
    try {
      let partes;
      /** @type {Record<string, string>} */ let env;
      try {
        if (espacio) crearCopia(espacio.raiz, copia, { excluir: this.o.excluir, privada: true });
        crearCopia(cwd, trabajo, { excluir: this.o.excluir, privada: true });
        const propio = fuera ? traerDependencias(proyecto, copia) : enlazarDependencias(proyecto, copia);
        const binarios = fuera ? [...new Set([trabajo, copia])].map((d) => path.join(d, 'node_modules', '.bin')) : [path.join(proyecto, 'node_modules', '.bin')];
        env = { ...entornoSinCredenciales(process.env, binarios.join(path.delimiter)), ...ENTORNO_DE_BUSQUEDA };
        // Como en el contenedor: los módulos de la copia van antes que un proyecto instalado en modo editable
        if (fuera && this.o.lenguaje === 'python') env.PYTHONPATH = [path.join(trabajo, 'src'), trabajo].join(path.delimiter);
        if (propio) env = activarEntorno(env, propio);
        partes = dividirComando(this.o.testCmd);
        if (partes.length === 0) throw new Error('No hay comando de pruebas');
      } catch (e) {
        return devolver({ exitCode: null, stderr: `No se pudieron preparar las pruebas: ${e instanceof Error ? e.message : e}`, infraError: true });
      }
      const r = await ejecutarEnEquipo(partes, {
        cwd: trabajo, proyecto: cwd,
        env, maxProcesos: propias.maxProcesos,
        timeoutMs: this.o.timeoutMs ?? 120_000,
        salidaMaxBytes: this.o.salidaMaxBytes ?? 1_048_576,
      });
      if (r.sinTope) this.sinTope = true;
      return devolver(r);
    } finally {
      if (!eliminarCopia(copia)) this.copiasSinBorrar.push(copia);
    }
  }

  /** No hay contenedores que barrer. */
  barrerHuerfanos() {
    return Promise.resolve(0);
  }
}

// @ts-check
/**
 * proceso.js — ¿El proceso con este número es el que dejó el candado, u otro que heredó el número?
 *
 * El sistema reutiliza los números de proceso (en Windows, casi de inmediato). Que exista uno con el número del dueño no
 * basta: se compara cuándo empezó. Ante la duda se responde que es el mismo: es peor quitarle el candado a quien trabaja
 * que esperar de más.
 */
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { rutaDePrograma, rutaDeSistema } from '../programas.js';

/** Margen entre el arranque que anota el sistema y el que calcula el propio proceso. */
const MARGEN_MS = 2000;
/** Preguntar al sistema cuesta (en Windows y macOS lanza un programa): la respuesta sirve unos segundos. */
const VALE_MS = 5000;

/** @returns {boolean} */
export function procesoVivo(/** @type {number} */ pid) {
  try { process.kill(pid, 0); return true; } catch (e) { return /** @type {any} */ (e).code === 'EPERM'; }
}

/** Linux: el instante de arranque que da el núcleo, en su propia unidad. No cambia aunque se ajuste el reloj. @param {number|'self'} pid @returns {string|null} */
function marcaDeLinux(pid) {
  if (process.platform !== 'linux') return null;
  try {
    // El nombre del programa va entre paréntesis y puede llevar espacios: se cuenta desde el último «)»
    const t = readFileSync(`/proc/${pid}/stat`, 'utf8');
    return t.slice(t.lastIndexOf(')') + 2).split(' ')[19] ?? null;
  } catch { return null; }
}

const INICIO_PROPIO = Math.round(Date.now() - process.uptime() * 1000);

/** Lo que un candado anota de su dueño para poder reconocerlo después. */
export function identidadPropia() {
  const marca = marcaDeLinux('self');
  return { inicio: INICIO_PROPIO, ...(marca ? { marca } : {}) };
}

/** @type {Map<number, { inicio: number|null, visto: number }>} */
const vistos = new Map();

/** Cuándo empezó un proceso, en milisegundos; null si el sistema no lo dice. @param {number} pid @returns {number|null} */
export function inicioDeProceso(pid) {
  if (pid === process.pid) return INICIO_PROPIO;
  const previo = vistos.get(pid);
  if (previo && Date.now() - previo.visto < VALE_MS) return previo.inicio;
  let inicio = null;
  try { inicio = preguntarInicio(pid); } catch { /* no se sabe */ }
  if (inicio !== null && !(Number.isFinite(inicio) && inicio > 0)) inicio = null;
  vistos.set(pid, { inicio, visto: Date.now() });
  return inicio;
}

/** @param {number} pid @returns {number|null} */
function preguntarInicio(pid) {
  if (process.platform === 'linux') {
    const marca = marcaDeLinux(pid);
    const arranque = /^btime (\d+)$/m.exec(readFileSync('/proc/stat', 'utf8'))?.[1];
    return marca && arranque ? Number(arranque) * 1000 + Number(marca) * 10 : null;
  }
  /** @type {import('node:child_process').SpawnSyncOptionsWithStringEncoding} */
  const opciones = { encoding: 'utf8', timeout: 10_000, windowsHide: true, env: { ...process.env, LC_ALL: 'C' }, stdio: ['ignore', 'pipe', 'ignore'] };
  const r = process.platform === 'win32'
    ? spawnSync(rutaDeSistema('WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', `$p = Get-CimInstance Win32_Process -Filter 'ProcessId=${pid}'; if ($p) { ([DateTimeOffset]$p.CreationDate).ToUnixTimeMilliseconds() }`], opciones)
    : spawnSync(rutaDePrograma('/bin/ps'), ['-o', 'lstart=', '-p', String(pid)], opciones);
  const texto = String(r.stdout ?? '').trim();
  if (r.status !== 0 || texto === '') return null;
  return process.platform === 'win32' ? Number(texto) : Date.parse(texto);
}

/**
 * ¿Sigue en marcha el dueño de un candado? No, si su número no existe o si lo tiene ahora un proceso que empezó después.
 * @param {{ pid: number, ts: number, inicio?: number, marca?: string }} dueno
 */
export function duenoVivo(dueno) {
  if (!procesoVivo(dueno.pid)) return false;
  if (dueno.marca) {
    const ahora = marcaDeLinux(dueno.pid);
    if (ahora !== null) return ahora === dueno.marca;
  }
  const inicio = inicioDeProceso(dueno.pid);
  if (inicio === null) return true;
  // Un candado de una versión anterior no anota el arranque: su dueño ya existía cuando lo escribió
  return inicio <= (dueno.inicio ?? dueno.ts) + MARGEN_MS;
}

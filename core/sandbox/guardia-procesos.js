// @ts-check
/**
 * guardia-procesos.js — Tope de procesos y cierre seguro para las pruebas que corren sin aislar
 *
 * Windows: un objeto de trabajo por tanda, que crea guardia-procesos.ps1. El tope lo impone el sistema y, si este programa muere de
 * golpe, su entrada se cierra y el sistema termina todo lo que quedara dentro, también lo que se soltó de su padre.
 * Linux y macOS: las pruebas encabezan su grupo. Se cuentan sus procesos cada segundo (un estallido más corto no se ve) y un `sh`
 * aparte termina el grupo si este programa muere; no alcanza a un proceso que se puso en otro grupo.
 * No es un aislamiento: no limita archivos, red ni memoria.
 */
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { buscarPrograma, rutaDeSistema } from '../programas.js';

const GUION = fileURLToPath(new URL('./guardia-procesos.ps1', import.meta.url));
/** Preparar la guardia incluye arrancar PowerShell: en un equipo cargado tarda. */
const ARRANQUE_MS = 60_000;

/** @typedef {{ meter: (tanda: string, pid: number, tope: number) => Promise<boolean>, cerrar: (tanda: string) => Promise<boolean> }} Guardia */

/** @type {Promise<Guardia|null>|null} */
let deWindows = null;

/** Una por programa. null: no se pudo (PowerShell ausente o restringido) y quien llama lo dice. @returns {Promise<Guardia|null>} */
export function guardiaDeWindows() {
  deWindows ??= arrancar();
  return deWindows;
}

/** @returns {Promise<Guardia|null>} */
function arrancar() {
  return new Promise((resolver) => {
    let ps;
    try {
      ps = spawn(rutaDeSistema('WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', GUION], { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
    } catch { resolver(null); return; }
    /** @type {Map<string, (bien: boolean) => void>} */ const esperan = new Map();
    let viva = true;
    let texto = '';
    const caer = () => { viva = false; clearTimeout(reloj); for (const f of esperan.values()) f(false); esperan.clear(); resolver(null); };
    const reloj = setTimeout(() => { ps.kill(); caer(); }, ARRANQUE_MS);
    const pedir = (/** @type {string} */ tanda, /** @type {string} */ linea) => new Promise((/** @type {(b: boolean) => void} */ r) => {
      if (!viva) { r(false); return; }
      const limite = setTimeout(() => { esperan.delete(tanda); r(false); }, ARRANQUE_MS);
      esperan.set(tanda, (b) => { clearTimeout(limite); r(b); });
      ps.stdin.write(`${linea}\n`);
    });
    ps.on('error', caer);
    ps.on('exit', caer);
    ps.stdin.on('error', caer);
    ps.stdout.setEncoding('utf8');
    ps.stdout.on('data', (d) => {
      texto += d;
      for (let i = texto.indexOf('\n'); i !== -1; i = texto.indexOf('\n')) {
        const l = texto.slice(0, i).trim();
        texto = texto.slice(i + 1);
        if (l === 'listo') {
          clearTimeout(reloj);
          resolver({ meter: (t, pid, tope) => pedir(t, `A ${t} ${pid} ${tope}`), cerrar: (t) => pedir(t, `C ${t}`) });
          continue;
        }
        const [tanda, bien] = l.split(' ');
        const f = esperan.get(tanda);
        esperan.delete(tanda);
        f?.(bien === 'si');
      }
    });
    // Que la guardia no mantenga vivo el programa: al terminar este, su entrada se cierra y ella también acaba
    ps.unref();
    for (const s of /** @type {any[]} */ ([ps.stdin, ps.stdout])) s.unref?.();
  });
}

/**
 * Linux y macOS: termina el grupo `pid` si este programa muere sin avisar.
 * @param {number} pid @param {string} [proyecto]
 * @returns {(() => void)|null}  para soltarlo cuando las pruebas acaban; null: no se pudo poner
 */
export function vigilarGrupo(pid, proyecto) {
  const sh = buscarPrograma('sh', { proyecto });
  if (sh === null) return null;
  try {
    // `-s KILL`: con `-KILL --`, el sh de Debian y Ubuntu toma `--` por un número y no mata nada
    const h = spawn(sh, ['-c', 'read -r x || kill -s KILL -- "-$1"', 'fragua', String(pid)], { stdio: ['pipe', 'ignore', 'ignore'], detached: true });
    h.on('error', () => {});
    h.stdin.on('error', () => {});
    h.unref();
    /** @type {any} */ (h.stdin).unref?.();
    return () => { h.stdin.end('fin\n'); };
  } catch { return null; }
}

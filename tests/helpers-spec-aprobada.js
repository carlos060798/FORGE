// @ts-check
/**
 * Aprobación legítima de la spec en proyectos temporales de prueba.
 *
 * `forge run`/`resume` exigen, desde la spec aprobacion-verificable-en-todos-los-caminos, el registro FIRMADO y
 * vigente de la spec en `.sdd/aprobaciones.jsonl` cuando el proyecto está en `plan` o más allá. Las pruebas que
 * montan un proyecto en `plan`/`tasks`/`code` usan esto para dejar lo mismo que dejaría `forge aprobar spec` en un
 * terminal: no hay atajo ni variable que salte la comprobación.
 *
 * La clave local de firma vive en el estado del usuario (FORGE_HOME): `usarHomeDePrueba()` lo apunta a una carpeta
 * temporal para no tocar nunca el perfil real, y el proceso hijo de la CLI la hereda de `process.env`.
 */
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, sep } from 'node:path';
import { leerEjecucion } from '../core/aprobacion-ejecucion.js';
import { hashDeArchivo, registrarAprobacion, specDeEstado } from '../core/aprobaciones-identidad.js';

const QUIEN = { email: 'dueno@ejemplo.test', nombre: 'Dueño', usuarioSO: 'dueno' };

/**
 * Apunta FORGE_HOME (de este proceso y de sus hijos) a una carpeta temporal que se borra al salir.
 * @returns {string} la carpeta
 */
export function usarHomeDePrueba() {
  const home = realpathSync(mkdtempSync(join(tmpdir(), 'forge-home-prueba-')));
  // Las dos formas con el mismo valor: una FRAGUA_HOME heredada distinta sería un conflicto
  process.env.FORGE_HOME = home;
  process.env.FRAGUA_HOME = home;
  process.on('exit', () => { try { rmSync(home, { recursive: true, force: true }); } catch { /* ya no está */ } });
  return home;
}

/**
 * Deja la spec del proyecto aprobada con el registro firmado. Si estado.json no nombra spec, usa `s1` y la crea.
 * Como la aprobación real, lleva la huella de lo que se ejecutaría; si el proyecto tiene `tareas.json`, la persona lo
 * aprobó con `--tasks tareas.json`.
 * @param {string} dir  raíz del proyecto (con `.sdd/estado.json`)
 * @param {NodeJS.ProcessEnv} [env]  el mismo entorno (FORGE_HOME) con el que se lanzará la CLI
 * @param {{ archivoTareas?: string|null }} [o]  `null`: sin archivo de tareas
 */
export function aprobarSpecDePrueba(dir, env = process.env, o = {}) {
  const rutaEstado = join(dir, '.sdd', 'estado.json');
  const estado = existsSync(rutaEstado) ? JSON.parse(readFileSync(rutaEstado, 'utf8')) : {};
  if (!estado.spec_activa && !estado.spec_draft_path) {
    estado.spec_activa = 's1';
    estado.spec_aprobado = true;
    writeFileSync(rutaEstado, JSON.stringify(estado));
  }
  const { ruta, id } = specDeEstado(dir, estado);
  if (!existsSync(ruta)) { mkdirSync(dirname(ruta), { recursive: true }); writeFileSync(ruta, '# spec de prueba\n'); }
  const artefacto = relative(dir, ruta).split(sep).join('/');
  const archivoTareas = o.archivoTareas === undefined ? (existsSync(join(dir, 'tareas.json')) ? 'tareas.json' : null) : o.archivoTareas;
  let ejecucion;
  // Algunas pruebas dejan a propósito algo ilegible: la aprobación queda sin huella, como la de una versión anterior
  try { ejecucion = leerEjecucion(dir, archivoTareas === null ? {} : { archivoTareas }).huella; } catch { ejecucion = undefined; }
  return registrarAprobacion(dir, { tipo: 'spec', id, artefacto, sha256: hashDeArchivo(dir, ruta) ?? '', quien: QUIEN, ...(ejecucion ? { ejecucion } : {}) }, { env });
}

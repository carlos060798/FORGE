// @ts-check
/**
 * calificar.js — Monta la copia desechable de un intento y la juzga por código de salida
 * (spec 2026-12-04-evals-propias: CA-001-02, CA-003-03, CA-003-04)
 *
 * Dos clases de calificador:
 *   estatico   un programa del repositorio LEE los archivos del intento; nunca importa ni ejecuta nada de ellos
 *   ejecucion  un archivo de pruebas ejecuta el código del intento. Con la salida de un modelo, SOLO dentro del
 *              entorno aislado (`fragua verificar`). La ejecución directa en este equipo existe únicamente para la
 *              autocomprobación, con las soluciones que vienen en el propio repositorio (`enAnfitrion`).
 *
 * Límite: el calificador no es una barrera contra un modelo adversario (su código y el de las pruebas comparten
 * proceso). La barrera de seguridad es el entorno aislado.
 */

import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { aplicarArchivos, extraerBloque } from "../../core/ciclo/protocolo-archivos.js";
import { cola } from "../../core/ciclo/redactar.js";
import { ARCHIVO_DE_CALIFICADOR } from "./conjunto.js";

export const COMANDO_DE_EJECUCION = `node --test ${ARCHIVO_DE_CALIFICADOR}`;
const TIEMPO_CALIFICADOR_MS = 60_000;
const BYTES_DE_DETALLE = 2000;
const PAQUETE = JSON.stringify({ name: "tarea-de-eval", private: true, type: "module", scripts: { test: "node --test" } }, null, 2) + "\n";

/** @param {string} raiz @param {{ ruta: string, contenido: string }[]} archivos archivos DEL REPOSITORIO (nunca de un modelo) */
function escribirPropios(raiz, archivos) {
  for (const a of archivos) {
    const destino = join(raiz, a.ruta);
    mkdirSync(dirname(destino), { recursive: true });
    writeFileSync(destino, a.contenido, "utf8");
  }
}

/**
 * Los archivos de partida de una tarea, con el manifiesto mínimo si es de ejecución y no trae uno.
 * @param {import('./conjunto.js').Tarea} t
 */
export function archivosDePartida(t) {
  const archivos = [...t.proyecto];
  if (t.calificador.tipo === "ejecucion" && !archivos.some((a) => a.ruta === "package.json")) archivos.unshift({ ruta: "package.json", contenido: PAQUETE });
  return archivos;
}

/** Copia desechable de un intento: `{ base, proyecto }`. Todo lo del intento queda dentro de `base`. */
export function prepararCopia(/** @type {import('./conjunto.js').Tarea} */ t) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-eval-")));
  const proyecto = join(base, "proyecto");
  mkdirSync(proyecto);
  escribirPropios(proyecto, archivosDePartida(t));
  return { base, proyecto };
}

/**
 * Aplica la salida de un agente con las mismas reglas que el ciclo verificado (rutas, contenido, rol).
 * @param {string} proyecto @param {string} salida @param {import('./conjunto.js').Tarea} t
 * @returns {{ ok: boolean, motivo: string|null, escritos: string[], rechazados: { ruta: string, motivo: string }[] }}
 */
export function aplicarSalida(proyecto, salida, t) {
  const bloque = extraerBloque(String(salida ?? ""));
  if (bloque.ok === false) return { ok: false, motivo: "salida_invalida", escritos: [], rechazados: [] };
  const pruebas = t.proyecto.map((a) => a.ruta).filter((r) => r.startsWith("tests/"));
  const r = aplicarArchivos(proyecto, bloque.archivos, { rol: t.rol, pruebas, politicaDestinos: [] });
  const escritos = r.escritos.map((e) => e.ruta);
  const rechazados = r.rechazados.map((x) => ({ ruta: x.ruta, motivo: x.motivo }));
  if (rechazados.length > 0) return { ok: false, motivo: "escritura_rechazada", escritos, rechazados };
  if (escritos.length === 0) return { ok: false, motivo: "sin_archivos", escritos, rechazados };
  return { ok: true, motivo: null, escritos, rechazados };
}

/**
 * Entorno mínimo para un proceso calificador: sin claves ni variables del anfitrión que no hagan falta, y con la zona
 * temporal dentro de la copia desechable (lo que el código del intento cree como temporal se borra con ella).
 * @param {string} temporal
 */
function entornoLimpio(temporal) {
  /** @type {Record<string, string>} */
  const env = { TEMP: temporal, TMP: temporal, TMPDIR: temporal };
  for (const n of ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "HOME", "USERPROFILE", "COMSPEC"]) {
    const v = process.env[n];
    if (v !== undefined) env[n] = v;
  }
  return env;
}

/**
 * @param {string[]} args @param {string} cwd @param {string} base la copia desechable del intento
 * @returns {{ estado: 'pasa'|'falla'|'sin_calificar', codigo: number|null, detalle: string }}
 */
function ejecutarNode(args, cwd, base) {
  const temporal = join(base, "tmp");
  mkdirSync(temporal, { recursive: true });
  const r = spawnSync(process.execPath, args, { cwd, env: entornoLimpio(temporal), encoding: "utf8", timeout: TIEMPO_CALIFICADOR_MS, windowsHide: true, maxBuffer: 4 * 1024 * 1024 });
  const detalle = cola([r.stdout, r.stderr].filter(Boolean).join("\n"), BYTES_DE_DETALLE);
  // Un calificador que no termina porque el código del intento se cuelga es un fallo del intento; que no arranque, no
  if (r.error && /** @type {any} */ (r.error).code === "ETIMEDOUT") return { estado: "falla", codigo: null, detalle: `se agotó el tiempo del calificador\n${detalle}` };
  if (r.error || r.status === null) return { estado: "sin_calificar", codigo: null, detalle: r.error?.message ?? `terminado por ${r.signal}` };
  return { estado: r.status === 0 ? "pasa" : "falla", codigo: r.status, detalle };
}

/**
 * @typedef {{
 *   disponible: (proyecto: string) => Promise<{ ok: boolean, error?: string }>,
 *   verificar: (o: { cwd: string, comando: string }) => Promise<{ veredicto: string, codigoPruebas: number|null, motivo: string|null, salida: string }>
 * }} Aislamiento
 */

/** El entorno aislado de siempre: `fragua verificar` y su comprobación previa. @returns {Aislamiento} */
export function aislamientoReal() {
  return {
    async disponible(proyecto) {
      const { comprobarEntorno } = await import("../../core/sandbox/crear-sandbox.js");
      const r = await comprobarEntorno({ cwd: proyecto, lenguaje: "javascript", testCmd: COMANDO_DE_EJECUCION });
      return r.ok === false ? { ok: false, error: r.error } : { ok: true };
    },
    async verificar(o) {
      const { verificar } = await import("../../core/verificar/index.js");
      return verificar(o);
    },
  };
}

/**
 * Juzga una copia ya preparada y con los archivos del intento aplicados.
 * @param {import('./conjunto.js').Tarea} t
 * @param {{ base: string, proyecto: string }} copia
 * @param {ReturnType<typeof aplicarSalida>} aplicacion
 * @param {{ aislamiento: Aislamiento, enAnfitrion?: boolean }} opciones  `enAnfitrion`: SOLO autocomprobación
 * @returns {Promise<{ estado: 'pasa'|'falla'|'sin_calificar', codigo: number|null, detalle: string, infraestructura?: boolean }>}
 */
export async function calificar(t, copia, aplicacion, opciones) {
  if (t.calificador.tipo === "estatico") {
    // El calificador vive fuera del proyecto: lee, no importa
    const dir = join(copia.base, "juez");
    escribirPropios(dir, t.calificador.archivos);
    const informe = join(dir, "aplicacion.json");
    writeFileSync(informe, JSON.stringify({ escritos: aplicacion.escritos, rechazados: aplicacion.rechazados }), "utf8");
    return ejecutarNode([join(dir, ARCHIVO_DE_CALIFICADOR), copia.proyecto, informe], dir, copia.base);
  }
  // Los archivos del calificador se escriben DESPUÉS de la salida del intento y sobre ella: no se pueden sustituir
  rmSync(join(copia.proyecto, "calificador"), { recursive: true, force: true });
  escribirPropios(copia.proyecto, t.calificador.archivos);
  if (opciones.enAnfitrion === true) return ejecutarNode(["--test", ARCHIVO_DE_CALIFICADOR], copia.proyecto, copia.base);
  const r = await opciones.aislamiento.verificar({ cwd: copia.proyecto, comando: COMANDO_DE_EJECUCION });
  const detalle = cola([r.motivo ?? "", r.salida ?? ""].filter(Boolean).join("\n"), BYTES_DE_DETALLE);
  if (r.veredicto === "infraestructura") return { estado: "sin_calificar", codigo: r.codigoPruebas, detalle, infraestructura: true };
  return { estado: r.veredicto === "pasa" ? "pasa" : "falla", codigo: r.codigoPruebas, detalle };
}

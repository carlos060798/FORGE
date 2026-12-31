#!/usr/bin/env node
// @ts-check
/**
 * verificar-en-gitlab.mjs — Prepara un trabajo de GitLab CI para pedir el veredicto (spec
 * 2026-12-05-integraciones-gitlab-jira-historias; ADR-72). Lo lanza `templates/veredicto-fragua.yml`.
 *
 * No decide nada: dispone carpetas y permisos y lanza `verificar-en-ci.mjs`.
 *   - El servicio de contenedores del trabajo solo ve lo que está bajo la carpeta del proyecto: los temporales
 *     (las copias que monta el contenedor) van en `.fragua-ci/`, y el proyecto se verifica desde una copia hecha
 *     fuera de él, para que la copia no se contenga a sí misma.
 *   - El proceso que verifica recibe solo las variables de una lista: ninguna otra del trabajo, tampoco sus
 *     credenciales.
 *   - Si el trabajo corre como root, el verificador corre como 1000:1000, con copias suyas.
 *   - Si el proyecto ya trae `.fragua-ci` o `fragua-veredicto`, no se verifica: no se escribe sobre algo suyo.
 *
 * Variables: VEREDICTO_PROYECTO (obligatoria, la carpeta del proyecto) y las de entrada de `verificar-en-ci.mjs`.
 */

import { spawnSync } from "node:child_process";
import { copyFileSync, cpSync, existsSync, lchownSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const GUION = join(dirname(fileURLToPath(import.meta.url)), "verificar-en-ci.mjs");

export const CARPETA_TEMPORAL = ".fragua-ci";
export const CARPETA_RESULTADOS = "fragua-veredicto";

/** Lo único del trabajo que llega al proceso que verifica. */
const VARIABLES_QUE_PASAN = Object.freeze([
  "PATH", "LANG", "LC_ALL",
  "DOCKER_HOST", "DOCKER_TLS_VERIFY", "DOCKER_API_VERSION", "FRAGUA_DOCKER_TIMEOUT_S",
  "VEREDICTO_DIRECTORIO", "VEREDICTO_COMANDO", "VEREDICTO_MUTACION_MINIMA", "VEREDICTO_BASE", "VEREDICTO_CABEZA", "VEREDICTO_DEMOSTRAR",
]);
const CERTIFICADOS = Object.freeze(["ca.pem", "cert.pem", "key.pem"]);

/**
 * @typedef {{ uid: number, gid: number }} Usuario
 * @typedef {{ env: Record<string, string|undefined>, usuario: Usuario|null }} Lanzamiento
 * @typedef {{ lanzar?: (l: Lanzamiento) => Promise<number>|number, usuario?: Usuario|null, escribir?: (texto: string) => void }} Dependencias
 * @typedef {{ area: string, copia: string, casa: string, temporal: string, resultados: string, certificados: string|null }} Carpetas
 */

/**
 * Solo como root en Linux se puede, y se debe, cambiar de usuario.
 * @param {{ plataforma?: string, uid?: number }} [o]
 * @returns {Usuario|null}
 */
export function usuarioDelVerificador({ plataforma = process.platform, uid = process.getuid?.() } = {}) {
  return plataforma === "linux" && uid === 0 ? { uid: 1000, gid: 1000 } : null;
}

/** Existe algo con ese nombre, aunque sea un enlace que no lleva a ninguna parte. @param {string} ruta */
function ocupada(ruta) {
  try { lstatSync(ruta); return true; } catch { return false; }
}

/** Entrega un árbol a otro usuario sin seguir enlaces. @param {string} ruta @param {Usuario} u */
function entregar(ruta, u) {
  lchownSync(ruta, u.uid, u.gid);
  if (!lstatSync(ruta).isDirectory()) return;
  for (const nombre of readdirSync(ruta)) entregar(join(ruta, nombre), u);
}

/**
 * Copia los certificados con los que se habla con el servicio de contenedores: la clave solo la lee root.
 * @param {string|undefined} origen @param {string} destino
 * @returns {string|null}
 */
function copiarCertificados(origen, destino) {
  if (!origen || !existsSync(origen)) return null;
  mkdirSync(destino, { mode: 0o700 });
  for (const nombre of CERTIFICADOS) if (existsSync(join(origen, nombre))) copyFileSync(join(origen, nombre), join(destino, nombre));
  return destino;
}

/**
 * La copia se hace antes de crear nada en el proyecto. `carpetas` se va rellenando para poder limpiar tras un fallo.
 * @param {string} proyecto @param {Record<string, string|undefined>} env @param {Usuario|null} usuario @param {Partial<Carpetas>} carpetas
 * @returns {Carpetas}
 */
function disponer(proyecto, env, usuario, carpetas) {
  if (!lstatSync(proyecto).isDirectory()) throw new Error("no es una carpeta");
  const area = (carpetas.area = mkdtempSync(join(tmpdir(), "fragua-gitlab-")));
  const copia = join(area, "proyecto");
  cpSync(proyecto, copia, { recursive: true, verbatimSymlinks: true });
  const casa = join(area, "casa");
  mkdirSync(casa);
  const certificados = copiarCertificados(env.DOCKER_CERT_PATH, join(area, "certs"));
  const raizTemporal = join(proyecto, CARPETA_TEMPORAL);
  mkdirSync(raizTemporal);
  carpetas.temporal = raizTemporal;
  const temporal = join(raizTemporal, "tmp");
  mkdirSync(temporal);
  const resultados = join(proyecto, CARPETA_RESULTADOS);
  mkdirSync(resultados);
  if (usuario) for (const ruta of [area, raizTemporal, resultados]) entregar(ruta, usuario);
  return { area, copia, casa, temporal, resultados, certificados };
}

/** @param {Record<string, string|undefined>} env @param {Carpetas} c */
function entornoDelVerificador(env, c) {
  // Solo pasan las variables de la lista: se filtra el entorno recibido en vez de pedirlas una a una
  const salida = /** @type {Record<string, string>} */ (Object.fromEntries(
    Object.entries(env).filter(([nombre, valor]) => valor !== undefined && VARIABLES_QUE_PASAN.includes(nombre)),
  ));
  return {
    ...salida,
    HOME: c.casa,
    TMPDIR: c.temporal,
    ...(c.certificados ? { DOCKER_CERT_PATH: c.certificados } : {}),
    VEREDICTO_PLATAFORMA: "gitlab",
    VEREDICTO_PROYECTO: c.copia,
    VEREDICTO_INFORME: join(c.resultados, "informe.json"),
    VEREDICTO_RESUMEN: join(c.resultados, "resumen.md"),
    VEREDICTO_DOTENV: join(c.resultados, "veredicto.env"),
  };
}

/** @param {Lanzamiento} l */
function lanzarGuion({ env, usuario }) {
  const r = spawnSync(process.execPath, [GUION], { env, stdio: "inherit", ...(usuario ?? {}) });
  if (r.error) process.stderr.write(`No se pudo lanzar el verificador: ${r.error.message}\n`);
  return r.status ?? 1;
}

/**
 * @param {Record<string, string|undefined>} env
 * @param {Dependencias} [deps]
 * @returns {Promise<number>} código de salida del trabajo
 */
export async function principal(env, deps = {}) {
  const escribir = deps.escribir ?? ((t) => process.stdout.write(t + "\n"));
  const lanzar = deps.lanzar ?? lanzarGuion;
  const usuario = deps.usuario === undefined ? usuarioDelVerificador() : deps.usuario;
  if (!env.VEREDICTO_PROYECTO) {
    escribir("Veredicto de Fragua: falta VEREDICTO_PROYECTO; no se sabe qué carpeta verificar.");
    return 1;
  }
  const proyecto = resolve(env.VEREDICTO_PROYECTO);
  const reservadas = [CARPETA_TEMPORAL, CARPETA_RESULTADOS].filter((n) => ocupada(join(proyecto, n)));
  if (reservadas.length > 0) {
    escribir(`Veredicto de Fragua: el proyecto ya trae «${reservadas.join("» y «")}», un nombre reservado para el veredicto. No se verifica.`);
    return 1;
  }
  /** @type {Partial<Carpetas>} */
  const creadas = {};
  try {
    let carpetas;
    try {
      carpetas = disponer(proyecto, env, usuario, creadas);
    } catch (e) {
      escribir(`Veredicto de Fragua: no se pudo preparar la verificación (${/** @type {any} */ (e)?.code ?? "error"}). No se verifica.`);
      return 1;
    }
    return await lanzar({ env: entornoDelVerificador(env, carpetas), usuario });
  } finally {
    // Solo lo que creó este guion; los resultados se quedan para guardarlos como artefactos
    for (const ruta of [creadas.temporal, creadas.area]) {
      if (!ruta) continue;
      try { rmSync(ruta, { recursive: true, force: true }); } catch { escribir(`No se pudo borrar un temporal del veredicto: ${ruta}`); }
    }
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  principal(process.env).then(
    (c) => { process.exitCode = c; },
    (e) => { console.error(e); process.exitCode = 1; },
  );
}

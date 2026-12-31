// @ts-check
/**
 * `fragua permitir subir` — permiso estrecho para que el asistente suba una rama de trabajo sin preguntar (ADR-94).
 * Lo concede una persona: terminal real, fuera de integración continua y un código tecleado. Se guarda en su estado de
 * usuario, atado a este proyecto; el guardián lo lee (guardian/shared/permiso-subir.js).
 */
import { createHmac } from "node:crypto";
import { existsSync, realpathSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { confirmarConCodigo, ErrorIdentidad, leerLineaDeTerminal } from "../../core/aprobaciones-identidad.js";
import { claveLocal, directorioDeEstado } from "../../core/estado-usuario.js";
import { patronValido } from "../../core/evidencia/guardian-reglas.js";
import { DIAS_MAXIMOS, identidadDelProyecto, leerPermiso, remotosDe, rutaDelPermiso, textoAFirmar } from "../../guardian/shared/permiso-subir.js";

export const USO = `Uso:
  fragua permitir subir --rama "agente/*" [--dias N]
                          El asistente podrá hacer «git push <remoto> <rama>» de ramas que encajen, sin preguntarte.
                          Lo concedes tú en tu terminal tecleando un código. Dura 24 horas (--dias, ${DIAS_MAXIMOS} como máximo).
                          Nunca cubre main, master, trunk, develop, release*, production ni gh-pages; ni publicar ni desplegar.
  fragua permitir --quitar    Retira el permiso
  fragua permitir             Enseña el permiso que hay`;

/** Como el guardián: con la ruta larga, aunque la carpeta se haya abierto por su nombre corto de Windows. @param {string} p */
const rutaLarga = (p) => { try { return realpathSync.native(resolve(p)); } catch { return resolve(p); } };

/** La línea que enseñan `status`, `doctor` y esta orden; null si no hay permiso. @param {string} proyecto @param {Record<string, string|undefined>} [env] */
export function lineaDelPermiso(proyecto, env = process.env) {
  const l = leerPermiso(rutaLarga(proyecto), { env });
  if (l.estado === "ninguno") return null;
  if (l.estado === "ilegible") return "Permiso de subida: hay un archivo de permiso que no se puede leer o no es de este proyecto: no vale (fragua permitir --quitar).";
  if (!("permiso" in l)) return null;
  const { patron, caduca, remotos } = l.permiso;
  return l.estado === "vigente"
    ? `Permiso de subida: ramas «${patron}» a ${Object.keys(remotos).join(", ")}; caduca el ${caduca} (fragua permitir --quitar).`
    : `Permiso de subida: caducado el ${caduca}; ya no vale.`;
}

/** Sin la contraseña que pueda llevar una dirección. @param {string} url */
const sinCredenciales = (url) => url.replace(/(\/\/)[^/@\s]*@/, "$1…@");

/**
 * @typedef {Object} Opciones
 * @property {string} [cwd]
 * @property {Record<string, string|undefined>} [env]
 * @property {{ isTTY?: boolean }} [stdin]
 * @property {{ isTTY?: boolean }} [stdout]
 * @property {(pregunta: string) => Promise<string>} [leerLinea]
 * @property {string} [codigo]  solo para pruebas
 * @property {Date} [ahora]     solo para pruebas
 */

const fallo = (/** @type {string} */ que, /** @type {string} */ hacer) => { console.error(`✗ ${que}\n  Qué hacer: ${hacer}`); return 1; };

/**
 * @param {string[]} args @param {Opciones} [o]
 * @returns {Promise<number>} código de salida
 */
export async function cmdPermitir(args, o = {}) {
  const proyecto = rutaLarga(o.cwd ?? process.cwd());
  const env = o.env ?? process.env;
  try {
    if (args.length === 0) {
      console.log(lineaDelPermiso(proyecto, env) ?? "No hay ningún permiso de subida en este proyecto.");
      return 0;
    }
    if (args.length === 1 && args[0] === "--quitar") {
      const ruta = rutaDelPermiso(proyecto, env);
      const habia = existsSync(ruta);
      rmSync(ruta, { force: true });
      console.log(habia ? "Permiso de subida retirado." : "No había ningún permiso de subida.");
      return 0;
    }
    return await conceder(args, proyecto, env, o);
  } catch (e) {
    return fallo(`No se ha concedido ni cambiado nada: ${e instanceof Error ? e.message : e}`, "corrige lo que dice y repite.");
  }
}

/** @param {string[]} args @param {string} proyecto @param {Record<string, string|undefined>} env @param {Opciones} o */
async function conceder(args, proyecto, env, o) {
  const uso = "fragua permitir subir --rama \"agente/*\" [--dias N]";
  /** @type {string|null} */ let patron = null;
  let dias = "1";
  let mal = args[0] !== "subir";
  for (let i = 1; i < args.length; i += 2) {
    if (args[i] === "--rama" && args[i + 1] !== undefined) patron = args[i + 1];
    else if (args[i] === "--dias" && args[i + 1] !== undefined) dias = args[i + 1];
    else mal = true;
  }
  if (mal || patron === null) return fallo("No se entiende la orden; no se ha cambiado nada.", uso);
  if (!patronValido(patron)) return fallo(`«${patron}» no sirve de patrón: necesita un prefijo propio acabado en «/» y no puede cubrir main, master, trunk, develop, release*, production ni gh-pages.`, uso);
  if (!/^\d+$/.test(dias) || Number(dias) < 1 || Number(dias) > DIAS_MAXIMOS) return fallo(`--dias es un número entero de 1 a ${DIAS_MAXIMOS}.`, uso);
  if (!existsSync(join(proyecto, ".sdd"))) return fallo("Aquí no hay .sdd/: el permiso es de un proyecto con Fragua.", "ejecútalo en la raíz del proyecto.");

  const stdin = o.stdin ?? process.stdin;
  const stdout = o.stdout ?? process.stdout;
  if (stdin.isTTY !== true || stdout.isTTY !== true || env.CI) {
    return fallo("El permiso lo concede una persona en un terminal real (no un asistente, una tubería ni integración continua).", `abre un terminal en esta carpeta y ejecútalo tú: ${uso}`);
  }
  const ruta = rutaDelPermiso(proyecto, env);
  directorioDeEstado(proyecto, env);
  const { nombres, direcciones } = remotosDe(proyecto, dirname(ruta));
  if (Object.keys(nombres).length === 0) return fallo("Este repositorio no tiene ningún remoto configurado.", "añádelo (git remote add) y repite.");

  const ahora = o.ahora ?? new Date();
  const caduca = new Date(ahora.getTime() + Number(dias) * 86_400_000);
  console.log(`\nVas a permitir que el asistente suba SIN preguntarte las ramas «${patron}» de este proyecto a:`);
  for (const [n, urls] of Object.entries(direcciones)) console.log(`  ${n}: ${urls.map(sinCredenciales).join(", ")}`);
  console.log(`Solo con «git push <remoto> <rama>», hasta el ${caduca.toISOString()}.`);
  try {
    await confirmarConCodigo({
      escribir: (t) => console.log(t), codigo: o.codigo,
      leerLinea: o.leerLinea ?? ((q) => leerLineaDeTerminal(process.stdin, process.stdout, q)),
    });
  } catch (e) {
    if (!(e instanceof ErrorIdentidad)) throw e;
    return fallo("El código no coincide o no hubo respuesta; no se ha concedido nada.", "repite la orden (el código cambia en cada intento).");
  }

  const permiso = { proyecto: identidadDelProyecto(proyecto), patron, remotos: nombres, concedido: ahora.toISOString(), caduca: caduca.toISOString() };
  const firma = createHmac("sha256", claveLocal(dirname(ruta))).update(textoAFirmar(permiso)).digest("hex");
  const temporal = `${ruta}.${process.pid}.tmp`;
  writeFileSync(temporal, `${JSON.stringify({ ...permiso, firma })}\n`, { mode: 0o600 });
  renameSync(temporal, ruta);
  console.log("Permiso concedido en este equipo.");
  return 0;
}

// @ts-check
/**
 * `fragua desinstalar` — quita Fragua de ESTE proyecto en dos pasos (spec 2026-12-06-quitar-fragua-del-proyecto, apartado 3.2):
 * sin `--confirmar` solo enseña lo que borraría y lo que dejaría; con él borra solo lo que Fragua escribió y reconoce como suyo.
 * Nunca toca `.sdd/`, la configuración personal, los permisos de ninguna herramienta ni la clave local de aprobaciones.
 * Borrar lo confirma una persona (E1-12, ADR-81): terminal real, fuera de integración continua y un código tecleado.
 */
import { resolve } from "node:path";
import { confirmarConCodigo, ErrorIdentidad, leerLineaDeTerminal } from "../../core/aprobaciones-identidad.js";
import { aplicar, borrarReferencia, planificar, prepararReferencia } from "../../core/instalacion/desinstalar.js";
import { registradoEn, leerPermiso } from "../../core/instalacion/al-terminar.js";
import { quitarTodo } from "./al-terminar.js";
import { contenidosEsperadosDeAgentsMd, herramientasDelProyecto, seccionExistente } from "./instalar.js";

export const USO = `Uso:
  fragua desinstalar [--confirmar]    Quita Fragua de este proyecto (sin --confirmar solo enseña qué quitaría)
                                     --confirmar pide teclear un código en tu terminal: lo hace una persona
                                     Borra solo lo que Fragua escribió y reconoce como suyo; nunca toca .sdd/ ni tus archivos`;

/** Agrupa por carpeta (dos tramos) para que la lista de un proyecto con muchas herramientas se lea. @param {string[]} rutas */
function agrupar(rutas) {
  /** @type {Map<string, number>} */ const grupos = new Map();
  for (const r of rutas) {
    const partes = r.split("/");
    const clave = partes.length > 2 ? `${partes.slice(0, 2).join("/")}/` : r;
    grupos.set(clave, (grupos.get(clave) ?? 0) + 1);
  }
  return [...grupos].map(([k, n]) => (k.endsWith("/") ? `${k}  (${n} archivo${n === 1 ? "" : "s"})` : k));
}

/**
 * @typedef {Object} Opciones
 * @property {string} [cwd]
 * @property {() => string} [referencia]  solo para pruebas (una sola, en lugar de las tres)
 * @property {{ isTTY?: boolean }} [stdin]
 * @property {{ isTTY?: boolean }} [stdout]
 * @property {Record<string, string|undefined>} [env]
 * @property {(pregunta: string) => Promise<string>} [leerLinea]
 * @property {string} [codigo]  solo para pruebas
 */

/**
 * @param {string[]} args
 * @param {Opciones} [o]
 * @returns {Promise<number>} código de salida
 */
export async function cmdDesinstalar(args, o = {}) {
  const desconocido = args.find((a) => a !== "--confirmar");
  if (desconocido !== undefined) {
    console.error(`✗ fragua desinstalar no conoce «${desconocido}». No se ha cambiado nada.\n  Qué hacer: la única opción es --confirmar (fragua desinstalar --help).`);
    return 1;
  }
  const confirmar = args.includes("--confirmar");
  const proyecto = resolve(o.cwd ?? process.cwd());
  const claves = herramientasDelProyecto();

  /** @type {string[]} */ const referencias = [];
  try {
    if (o.referencia) referencias.push(o.referencia());
    else for (const modo of /** @type {const} */ (["con", "defecto", "sin"])) referencias.push(prepararReferencia({ claves, modo }));
    const plan = planificar({
      proyecto, referencias, agentsMd: contenidosEsperadosDeAgentsMd(proyecto, claves), seccionDeInstrucciones: seccionExistente,
    });
    return await mostrarYAplicar(proyecto, claves, plan, confirmar, o);
  } catch (e) {
    console.error(`✗ No se puede reconocer lo de Fragua, así que no se ha borrado nada: ${e instanceof Error ? e.message : e}\n  Qué hacer: repite la orden; si sigue igual, quita a mano lo que lista fragua doctor.`);
    return 1;
  } finally {
    if (!o.referencia) for (const r of referencias) borrarReferencia(r);
  }
}

/**
 * ¿Hay una persona delante? Devuelve por qué no, o null si tecleó el código.
 * @param {Opciones} o @returns {Promise<string|null>}
 */
async function sinPersona(o) {
  const stdin = o.stdin ?? process.stdin;
  const stdout = o.stdout ?? process.stdout;
  const env = o.env ?? process.env;
  if (stdin.isTTY !== true || stdout.isTTY !== true || env.CI) {
    return "quitar Fragua lo confirma una persona en un terminal real (no desde un asistente, una tubería ni integración continua).";
  }
  try {
    await confirmarConCodigo({
      escribir: (t) => console.log(t), codigo: o.codigo,
      leerLinea: o.leerLinea ?? ((q) => leerLineaDeTerminal(process.stdin, process.stdout, q)),
    });
    return null;
  } catch (e) {
    if (!(e instanceof ErrorIdentidad)) throw e;
    return e.codigo === "codigo_incorrecto" ? "el código no coincide (cambia en cada intento)." : "no se recibió ninguna respuesta.";
  }
}

/** @param {string} proyecto @param {string[]} claves @param {import("../../core/instalacion/desinstalar.js").Plan} plan @param {boolean} confirmar @param {Opciones} o */
async function mostrarYAplicar(proyecto, claves, plan, confirmar, o) {
  const alTerminar = registradoEn(proyecto).length > 0 || leerPermiso(proyecto) !== null;
  const nada = plan.borrar.length === 0 && plan.editar.length === 0 && !alTerminar;
  console.log("");
  console.log(`Fragua — quitar del proyecto (herramientas: ${claves.join(", ")})`);
  if (nada && plan.dejar.length === 0) {
    console.log("  No queda nada de Fragua que quitar en este proyecto. No se ha cambiado nada.");
    console.log("  .sdd/ (especificaciones, memoria, decisiones) no se toca nunca.");
    return 0;
  }
  const titulo = confirmar ? "Se borra" : "Borraría";
  if (plan.borrar.length) {
    console.log(`\n  ${titulo} (${plan.borrar.length} archivos que escribió Fragua):`);
    for (const l of agrupar(plan.borrar.map((x) => x.ruta))) console.log(`    - ${l}`);
  }
  if (plan.editar.length) {
    console.log(`\n  ${confirmar ? "Se edita" : "Editaría"} (se quita solo lo de Fragua; lo tuyo se queda):`);
    for (const e of plan.editar) console.log(`    - ${e.ruta}: ${e.quita.join(", ")}`);
  }
  if (alTerminar) console.log(`\n  ${confirmar ? "Se quita" : "Quitaría"} comprobar cuando el asistente termina: su gancho y el permiso que diste en este equipo.`);
  if (plan.dejar.length) {
    console.log(`\n  ${confirmar ? "Se deja" : "Dejaría"} (no es de Fragua o no se puede asegurar):`);
    for (const d of plan.dejar) console.log(`    - ${d.ruta}: ${d.motivo}`);
  }
  console.log("\n  Nunca se toca: .sdd/ (especificaciones, memoria, decisiones, configuración), tu configuración personal ni los permisos de ninguna herramienta.");
  if (nada) {
    console.log("  Nada que borrar. No se ha cambiado nada.");
    return 0;
  }
  if (!confirmar) {
    console.log("\n  No se ha cambiado nada. Para quitarlo: fragua desinstalar --confirmar");
    return 0;
  }
  const motivo = await sinPersona(o);
  if (motivo) {
    console.error(`✗ No se ha borrado nada: ${motivo}\n  Qué hacer: abre un terminal en esta carpeta y ejecuta tú: fragua desinstalar --confirmar`);
    return 1;
  }
  const r = aplicar(proyecto, plan);
  if (alTerminar) for (const f of quitarTodo(proyecto).fallos) r.fallos.push({ ruta: "comprobar al terminar", motivo: f });
  console.log(`\n  Hecho: ${r.borrados.length} archivos borrados, ${r.editados.length} editados, ${r.carpetas.length} carpetas vacías quitadas. .sdd/ se conserva.`);
  if (r.fallos.length) {
    console.log("  No se pudo con:");
    for (const f of r.fallos) console.log(`    - ${f.ruta}: ${f.motivo}`);
    return 1;
  }
  return 0;
}

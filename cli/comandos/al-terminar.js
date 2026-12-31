// @ts-check
/**
 * Comprobar cuando el asistente dice que ha terminado: la orden que lanza el gancho, y activarlo, quitarlo y enseñarlo.
 * Apagado por defecto. Lo activa una persona en su terminal, con un código; un asistente no puede activarlo ni quitarlo.
 */
import { resolve } from "node:path";
import { actorActual, deQuien } from "../../core/actor.js";
import { leerEjecucion } from "../../core/aprobacion-ejecucion.js";
import { proyectoExigeAislamiento } from "../../core/ciclo/config.js";
import { eleccionDeLaSpec } from "./eleccion-de-la-spec.js";
import { confirmarConCodigo, leerLineaDeTerminal } from "../../core/confirmacion-persona.js";
import { PERFILES } from "../../core/enrutador/perfiles.js";
import { HERRAMIENTAS_AL_TERMINAR, guardarMarcha, guardarPermiso, leerMarcha, leerPermiso, registradoEn, registrarAlTerminar, retirarPermiso } from "../../core/instalacion/al-terminar.js";
// Lo de core/verificar se carga al usarlo: arrastra la medición, y `doctor` tiene que funcionar aunque falten las dependencias

export const PONER = "--comprobar-al-terminar";
export const QUITAR = "--sin-comprobar-al-terminar";
const nombre = (/** @type {string} */ c) => PERFILES[c].nombre;
const gancho = (/** @type {string} */ c) => /** @type {import("../../core/enrutador/perfiles.js").GanchoAlTerminar} */ (PERFILES[c].hooks?.alTerminar);

/** Lo que llega por la entrada, con un tope de tamaño y de espera. @param {NodeJS.ReadableStream} entrada @returns {Promise<string>} */
function leerEntrada(entrada) {
  return new Promise((listo, no) => {
    let t = "";
    const reloj = setTimeout(() => no(new Error("no llegó el aviso de la herramienta")), 10_000);
    entrada.setEncoding("utf8");
    entrada.on("data", (d) => { t += d; if (t.length > 16 * 1024 * 1024) no(new Error("el aviso de la herramienta es demasiado grande")); });
    entrada.on("end", () => { clearTimeout(reloj); listo(t); });
    entrada.on("error", no);
  });
}

/**
 * La orden del gancho: `fragua comprobar --al-terminar --anfitrion <claude|codex>`. Contesta siempre un JSON y sale con 0: ningún fallo
 * suyo detiene ni alarga el turno. Sin el permiso de la persona no ejecuta nada.
 * @param {string[]} args
 */
export async function cmdAlTerminar(args) {
  const anfitrion = args[args.indexOf("--anfitrion") + 1] ?? "";
  let contestado = false;
  const contestar = (/** @type {object} */ r) => new Promise((/** @type {(x?: unknown) => void} */ listo) => {
    if (contestado) return listo();
    contestado = true;
    process.stdout.write(`${JSON.stringify(r)}\n`, () => listo());
  });
  const noPudo = (/** @type {string} */ porque) => ({ systemMessage: `Fragua no ha podido comprobar este cambio, así que no está ni bien ni mal: ${porque}` });
  // Lo que no obedezca el plazo de dentro (una imagen que no termina de prepararse) no puede retener el turno
  const limite = PERFILES[anfitrion]?.hooks?.alTerminar?.limite_s ?? 60;
  const tope = setTimeout(async () => { await contestar(noPudo("se agotó el tiempo.")); process.exit(0); }, limite * 1000 - 25_000);
  try {
    const texto = (await leerEntrada(process.stdin)).replace(/^\uFEFF/, "");
    const { alTerminar } = await import("../../core/verificar/al-terminar.js");
    await contestar(await alTerminar({ anfitrion, evento: JSON.parse(texto), eleccion: eleccionDeLaSpec }));
  } catch (e) {
    await contestar(noPudo(String(e instanceof Error ? e.message : e).slice(0, 500)));
  } finally { clearTimeout(tope); process.stdin.destroy(); }   // si la herramienta no cierra la entrada, no se espera por ella
  return 0;
}

/**
 * @typedef {{ stdin?: { isTTY?: boolean }, stdout?: { isTTY?: boolean }, env?: Record<string, string|undefined>, codigo?: string,
 *   leerLinea?: (pregunta: string) => Promise<string>, escribir?: (t: string) => void }} Persona  solo la dan las pruebas
 */

/** Por qué quien ejecuta no puede decidirlo; null: es una persona. @param {Persona} o @param {boolean} terminal */
function impedimento(o, terminal) {
  const quien = actorActual(o.env ?? process.env);
  if (quien.tipo !== "persona") return `lo decide una persona y esto lo ejecuta ${deQuien(quien)}.`;
  if (terminal && [o.stdin ?? process.stdin, o.stdout ?? process.stdout].some((s) => s.isTTY !== true)) return "exige un terminal interactivo y teclear un código.";
  return null;
}

/**
 * En cada turno no hay una persona delante: probar en su equipo exige que lo diga la especificación que aprobó.
 * @param {string} cwd @returns {string|null}
 */
function sinEspecificacion(cwd) {
  let porque = "";
  try { if (eleccionDeLaSpec(cwd).nivel === "local") return null; } catch (e) { porque = ` ${e instanceof Error ? e.message : e}`; }
  return `en cada turno, --sin-aislar solo vale con una especificación aprobada que diga «pruebas_en: equipo».${porque} Sin --sin-aislar se prueba en Docker.`;
}

/**
 * Explica qué se va a activar y pide el código, ANTES de tocar nada.
 * @param {{ sinAislar: boolean, cwd?: string }} que @param {Persona} [o]
 * @returns {Promise<string|null>} por qué no, o null si la persona lo confirmó
 */
export async function pedirActivacion({ sinAislar, cwd = process.cwd() }, o = {}) {
  const escribir = o.escribir ?? ((/** @type {string} */ t) => console.log(t));
  if (sinAislar && proyectoExigeAislamiento(cwd)) return "este proyecto exige aislamiento (sandbox.requerido: true): sin --sin-aislar sí se puede.";
  const no = impedimento(o, true) ?? (sinAislar ? sinEspecificacion(cwd) : null);
  if (no) return no;
  escribir(["", "Comprobar cuando el asistente dice que ha terminado",
    "  - Cada vez que termine un turno con cambios en el código, Fragua ejecuta tus pruebas varias veces. Puede tardar varios minutos.",
    "  - Si fallan o no demuestran el cambio, le devuelve el trabajo, tres veces seguidas como mucho. Cada devolución gasta uso de tu asistente.",
    sinAislar ? "" : "  - Las pruebas corren en Docker. Si Docker no está, te lo dice; nunca las ejecuta fuera de él.",
    "  - Solo vale en este equipo y en este proyecto. Para quitarlo: fragua update --sin-comprobar-al-terminar",
    ...(sinAislar ? [(await import("../../core/verificar/sin-aislar.js")).ADVERTENCIA, "  Al activarlo lo autorizas para todos los turnos: el código que escriba el asistente se ejecutará en tu equipo sin preguntarte cada vez."] : [])].filter((l, i) => i === 0 || l !== "").join("\n"));
  try {
    await confirmarConCodigo({ escribir, codigo: o.codigo, leerLinea: o.leerLinea ?? ((q) => leerLineaDeTerminal(process.stdin, process.stdout, q)) });
  } catch (e) {
    if (e instanceof Error && e.name === "ErrorIdentidad") return "el código no coincide o no hubo respuesta.";
    throw e;
  }
  return null;
}

/**
 * Guarda el permiso y registra el gancho en las herramientas del proyecto que lo tienen.
 * @param {{ sinAislar: boolean, claves: string[], cwd?: string }} que @param {Persona} [o] @returns {Promise<number>} código de salida
 */
export async function activar({ sinAislar, claves, cwd = process.cwd() }, o = {}) {
  const escribir = o.escribir ?? ((/** @type {string} */ t) => console.log(t));
  const env = o.env ?? process.env;
  const proyecto = resolve(cwd);
  const herramientas = claves.filter((c) => HERRAMIENTAS_AL_TERMINAR.includes(c));
  if (herramientas.length === 0) {
    escribir(`✗ No se ha activado: solo se puede en ${HERRAMIENTAS_AL_TERMINAR.map(nombre).join(" y ")}, y este proyecto no las usa.\n  Qué hacer: añádela con fragua init --integracion ${HERRAMIENTAS_AL_TERMINAR.join(" (o ")}) y repite.`);
    return 1;
  }
  /** @type {string[]} */ const puestos = [];
  try {
    const { marchaInicial } = await import("../../core/verificar/al-terminar.js");
    guardarMarcha(proyecto, await marchaInicial(proyecto), env);
    guardarPermiso(proyecto, { herramientas, modo: sinAislar ? "equipo" : "docker", quien: actorActual(env).id, cuando: new Date().toISOString(), ejecucion: leerEjecucion(proyecto).huella }, env);
    for (const c of herramientas) { registrarAlTerminar(proyecto, c, true); puestos.push(c); }
  } catch (e) {
    // Todo o nada: sin permiso, un registro que quedara no haría nada
    retirarPermiso(proyecto, env);
    for (const c of puestos) try { registrarAlTerminar(proyecto, c, false); } catch { /* sin permiso no hace nada */ }
    escribir(`✗ No se ha activado: ${e instanceof Error ? e.message : e}`);
    return 1;
  }
  for (const c of HERRAMIENTAS_AL_TERMINAR) if (!herramientas.includes(c)) try { registrarAlTerminar(proyecto, c, false); } catch { /* no está en el permiso: no hace nada */ }
  escribir(`✓ Activado en ${herramientas.map((c) => `${nombre(c)} (${gancho(c).archivo})`).join(" y ")}. Lo que ya hay en el proyecto no se comprueba; lo próximo que cambie, sí.`);
  for (const c of herramientas) if (gancho(c).aprobacion) escribir(`  ${gancho(c).aprobacion}`);
  for (const c of herramientas) if (gancho(c).registro === "node") escribir(`  ${gancho(c).archivo} lleva una ruta de este equipo: no lo subas al repositorio.`);
  escribir("  Empieza una sesión nueva del asistente para que lo cargue. Estado: fragua doctor");
  return 0;
}

/** @param {{ cwd?: string }} [que] @param {Persona} [o] @returns {number} código de salida */
export function desactivar({ cwd = process.cwd() } = {}, o = {}) {
  const escribir = o.escribir ?? ((/** @type {string} */ t) => console.log(t));
  const no = impedimento(o, false);
  if (no) { escribir(`✗ No se ha quitado: ${no}\n  Qué hacer: ejecútalo tú en tu terminal: fragua update ${QUITAR}`); return 1; }
  const { quitados, fallos, habia } = quitarTodo(resolve(cwd), o.env);
  for (const f of fallos) escribir(`⚠  ${f} Ya no hace nada, porque se ha retirado el permiso; quítalo a mano si quieres.`);
  escribir(habia || quitados.length > 0 ? "✓ Quitado: Fragua ya no comprueba cuando el asistente termina." : "No estaba activado. No se ha cambiado nada.");
  return fallos.length > 0 ? 1 : 0;
}

/** Retira el permiso y los registros; lo demás de esos archivos se queda. @param {string} proyecto @param {Record<string, string|undefined>} [env] */
export function quitarTodo(proyecto, env = process.env) {
  const habia = retirarPermiso(proyecto, env);
  /** @type {string[]} */ const quitados = [];
  /** @type {string[]} */ const fallos = [];
  for (const c of HERRAMIENTAS_AL_TERMINAR) {
    try { const r = registrarAlTerminar(proyecto, c, false); if (r.cambiado) quitados.push(r.archivo); } catch (e) { fallos.push(e instanceof Error ? e.message : String(e)); }
  }
  return { habia, quitados, fallos };
}

/** Lo que `doctor` dice. Vacío si nadie lo activó ni hay registro. @param {string} proyecto @returns {{ bien: boolean, texto: string, hacer?: string }[]} */
export function estadoParaDoctor(proyecto, env = process.env) {
  const permiso = leerPermiso(proyecto, env);
  const registradas = registradoEn(proyecto);
  if (!permiso) {
    return registradas.map((c) => ({ bien: true, texto: `Comprobar al terminar: ${gancho(c).archivo} lo registra, pero aquí nadie lo ha activado: no ejecuta nada.` }));
  }
  /** @type {{ bien: boolean, texto: string, hacer?: string }[]} */ const l = [];
  const donde = permiso.modo === "equipo" ? "SIN AISLAR, en tu equipo" : "en Docker";
  for (const c of permiso.herramientas) {
    l.push(registradas.includes(c)
      ? { bien: true, texto: `Comprobar al terminar: activado en ${nombre(c)}, ${donde}, por ${permiso.quien} el ${permiso.cuando.slice(0, 10)}.${gancho(c).aprobacion ? ` ${gancho(c).aprobacion}` : ""}` }
      : { bien: false, texto: `Comprobar al terminar está activado, pero falta el gancho de ${nombre(c)} en ${gancho(c).archivo}: no se lanza.`, hacer: `ejecuta fragua update ${PONER}${permiso.modo === "equipo" ? " --sin-aislar" : ""}, o quítalo con ${QUITAR}.` });
  }
  const visto = leerMarcha(proyecto, env)?.visto;
  l.push({ bien: true, texto: visto ? `Última vez que se ejecutó: ${visto}` : "Todavía no se ha ejecutado aquí: estar registrado no prueba que la herramienta lo lance." });
  return l;
}

// @ts-check
/**
 * Lo que el panel enseña del ciclo verificado (spec 2026-12-05-panel-marca-y-guiado): sale de la sesión actual del motor,
 * `.sdd/motor/<sesión>/`, con el mismo sello de la persona que exige `fragua status`. Solo lee, y no afirma más que lo que
 * anotó el motor: «pasó» quiere decir que las pruebas de cada tarea terminaron en verde.
 */

import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { CicloVerificado, sesionActual } from "../core/ciclo/index.js";

/** @typedef {"pending"|"unfinished"|"waiting"|"done"|"accepted"|"failed"} Situacion */

/** @param {string} ruta */
function definicionesDe(ruta) {
  try {
    const d = JSON.parse(readFileSync(ruta, "utf8"));
    return Array.isArray(d) ? d.filter((t) => t !== null && typeof t === "object" && typeof t.id === "string") : [];
  } catch { return []; }
}

/** @param {{ resultado: string, revision: any } | undefined} t @returns {Situacion} */
function situacionDe(t) {
  if (!t) return "pending";
  if (t.resultado === "exito") return "done";
  if (t.resultado === "aceptada_por_humano") return "accepted";
  if (t.resultado === "abortada") return "failed";
  return t.revision && !t.revision.decision ? "waiting" : "unfinished";
}

/** Cuándo se guardó el último punto de la sesión. @param {string} dir @param {string[]} hilos */
function ultimoGuardado(dir, hilos) {
  let ms = 0;
  for (const h of hilos) { try { ms = Math.max(ms, statSync(join(dir, h)).mtimeMs); } catch { /* ya no está */ } }
  return ms > 0 ? new Date(ms).toISOString() : null;
}

/**
 * La sesión actual del ciclo, o null si no hay ninguna que se pueda mostrar.
 * @param {string} cwd
 */
export function leerCiclo(cwd) {
  const sesion = sesionActual(cwd);
  if (!sesion) return null;
  const ciclo = new CicloVerificado(/** @type {any} */ ({ cwd, runId: sesion.runId }));
  const resumen = ciclo.resumen();
  const definiciones = definicionesDe(join(ciclo.dirMotor, "tareas.json"));
  /** @type {string[]} */ let hilos = [];
  try { hilos = readdirSync(ciclo.guardador.dir); } catch { /* aún no hay puntos de guardado */ }
  if (definiciones.length === 0 && hilos.length === 0) return null;

  const anotadas = new Map(resumen.map((t) => [t.taskId, t]));
  const ids = [...new Set([...definiciones.map((d) => String(d.id)), ...anotadas.keys()])];
  const tareas = ids.map((id) => {
    const definicion = definiciones.find((d) => d.id === id);
    const enunciado = typeof definicion?.prompt === "string" ? definicion.prompt.split("\n")[0].slice(0, 200) : id;
    return { id, status: situacionDe(anotadas.get(id)), description: enunciado };
  });
  return {
    sesion: sesion.runId,
    tareas,
    resumen,
    // Una carpeta de tarea sin ningún punto válido está dañada: no se sabe en qué quedó
    danadas: Math.max(0, hilos.length - resumen.length),
    guardado: ultimoGuardado(ciclo.guardador.dir, hilos),
  };
}

/** @param {NonNullable<ReturnType<typeof leerCiclo>>} c */
export function verificacionDelCiclo(c) {
  const con = (/** @type {Situacion} */ s) => c.tareas.filter((t) => t.status === s).map((t) => t.id);
  const motivo = (/** @type {string} */ id) => {
    const m = c.resumen.find((t) => t.taskId === id)?.revision?.motivo;
    return typeof m === "string" ? ` (${m})` : "";
  };
  const abandonadas = con("failed");
  const total = c.tareas.length + c.danadas;
  const cuenta = `${con("done").length} de ${total}`;
  const pendientes = [
    ...con("waiting").map((id) => `${id} espera tu decisión${motivo(id)}: fragua resume`),
    ...con("unfinished").map((id) => `${id} está sin terminar`),
    ...con("pending").map((id) => `${id} está sin empezar`),
    ...con("accepted").map((id) => `${id} la aceptaste sin que cumpliera${motivo(id)}`),
  ];
  const fallos = [
    ...abandonadas.map((id) => `${id}: abandonada${motivo(id)}`),
    ...(c.danadas > 0 ? [`${c.danadas} tarea(s) con el punto de guardado dañado: no se sabe en qué quedaron`] : []),
  ];
  const exentas = c.resumen.filter((t) => t.exentaDelRojo).map((t) => t.taskId);
  const aviso = exentas.length > 0 ? ` Exentas del rojo obligatorio: ${exentas.join(", ")} (sus pruebas pudieron pasar antes de implementar).` : "";
  const base = { origen: "ciclo", sesion: c.sesion, timestamp: c.guardado };
  if (fallos.length > 0) {
    return { ...base, estado: "fallo", resumen: `${cuenta} tareas terminaron con sus pruebas en verde.${aviso}`, criterios_fallidos: [...fallos, ...pendientes] };
  }
  if (pendientes.length > 0) {
    return { ...base, estado: "pendiente", resumen: `${cuenta} tareas terminaron con sus pruebas en verde. ${pendientes.join(". ")}.${aviso}` };
  }
  return { ...base, estado: "ok", resumen: `${cuenta} tareas terminaron con sus pruebas en verde en el ciclo verificado. Eso es lo comprobado: las pruebas de cada tarea. No es una revisión de la aplicación entera ni de una persona.${aviso}` };
}

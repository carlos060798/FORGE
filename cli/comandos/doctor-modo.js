// @ts-check
/**
 * doctor-modo.js — La parte de `fragua doctor` sobre el modo de riesgo (spec 2026-12-04-modos-en-init-y-diagnostico,
 * CA-002-01 y CA-002-02). La lista de lo que falta para el modo siguiente es informativa: no cuenta como problema.
 */

import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { agentesActivos } from "../../core/instalacion/perfiles.js";
import { leerModoDelProyecto } from "../../core/modos/proyecto.js";
import { leerPersona } from "../../core/modos/estado.js";
import { comprobarModo } from "../../core/modos/puerta.js";
import { graduacion } from "../../core/modos/graduacion.js";
import { recomendarModo } from "../../core/modos/selector.js";
import { MARCAS, NOMBRES_RIESGO, RIESGOS, RIESGOS_NO_SOPORTADOS } from "../../core/modos/tabla.js";
import { leerPuertas } from "../../core/puertas/config.js";
import { aviso, info, PLUGIN_DIR, titulo } from "./comun.js";

/**
 * Agentes activados en la configuración que no están instalados en ninguna de las carpetas de las herramientas del proyecto
 * (ni como agente ni como rol), en el proyecto o en la carpeta personal (spec 2026-12-04-perfil-esencial-solo-lo-que-usa).
 * @param {string} cwd @param {import("../../core/enrutador/perfiles.js").Perfil[]} perfiles
 * @returns {number} problemas
 */
export function comprobarAgentesActivos(cwd, perfiles) {
  let yaml = "";
  try { yaml = readFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "utf8"); } catch { return 0; }
  const listar = (/** @type {string} */ d) => { try { return readdirSync(d); } catch { return []; } };
  const personal = (/** @type {string} */ r) => join(homedir(), ...r.replace(/^~\//, "").split("/"));
  const carpetas = perfiles.flatMap((p) => [
    ...[p.agentes.carpeta, p.skills.proyecto].filter(Boolean).map((r) => join(cwd, .../** @type {string} */ (r).split("/"))),
    ...[p.rutasGlobales?.agentes, p.rutasGlobales?.skills].filter(Boolean).map((r) => personal(/** @type {string} */ (r))),
  ]).filter((d) => existsSync(d));
  const instalados = new Set(carpetas.flatMap(listar).map((n) => n.replace(/^rol-/, "").replace(/(\.agent)?\.(md|toml)$/, "")));
  const delPaquete = new Set(listar(join(PLUGIN_DIR, "agents")).map((n) => n.replace(/\.md$/, "")));
  const activos = agentesActivos(yaml).filter((a) => delPaquete.has(a));
  // Sin ningún agente instalado no hay instalación de agentes que comparar: lo dicen otros apartados
  if (!activos.some((a) => instalados.has(a))) return 0;
  const faltan = activos.filter((a) => !instalados.has(a));
  for (const a of faltan) aviso(`El agente «${a}» está activado en .sdd/sdd.config.yaml y no está instalado.`, "ejecuta fragua update (instala los agentes que actives), o pon activo: false.");
  return faltan.length ? 1 : 0;
}

/** Respuestas del asistente guardadas en el proyecto (archivo no confiable: solo se usan para recalcular). @param {string} cwd */
function registroDelAsistente(cwd) {
  try {
    const ruta = join(cwd, ".sdd", "selector-modo.json");
    const st = lstatSync(ruta);
    if (!st.isFile() || st.size > 65536) return null;
    const j = JSON.parse(readFileSync(ruta, "utf8"));
    return j && typeof j.respuestas === "object" && RIESGOS.includes(j.elegido) ? j : null;
  } catch { return null; }
}

/**
 * @param {string} cwd
 * @param {{ verSiguiente?: boolean }} [opciones]  pedir la lista del modo siguiente aunque el proyecto no declare modo
 * @returns {number} problemas
 */
export function comprobarModoDeRiesgo(cwd, { verSiguiente = false } = {}) {
  titulo("Modo de riesgo y persona...");
  let modo;
  try { modo = leerModoDelProyecto(cwd); } catch (e) {
    aviso(`No se entiende la sección «modo:»: ${e instanceof Error ? e.message : e}`, "corrígela en .sdd/sdd.config.yaml; fragua run se detiene mientras tanto.");
    return 1;
  }
  let problemas = 0;
  info(`Modo: ${modo.riesgo} («${NOMBRES_RIESGO[modo.riesgo].es}»${modo.declarado ? "" : ", sin declarar: es el de por defecto"}) · persona: ${leerPersona()}`);

  const r = comprobarModo(cwd, { registrar: false });
  if (r.ok === false) {
    aviso(r.mensaje, r.codigo === "bajada_sin_aprobar" ? "fírmalo en tu terminal con fragua aprobar modo, o vuelve a subir el modo." : "sube el modo con fragua init --modo mvp, o quita lo que dispara el riesgo.");
    problemas++;
  }
  if (RIESGOS_NO_SOPORTADOS.includes(modo.riesgo)) aviso(`${MARCAS.noSoportado} («${modo.riesgo}»).`, "no des por cumplidas las puertas que faltan y consigue revisión por tu cuenta.");
  if (modo.riesgo === "prototipo") aviso(`${MARCAS.prototipo}.`, "antes de usar datos reales, sube el modo (fragua init --modo personal).");

  const registro = registroDelAsistente(cwd);
  if (registro) info(`Asistente guiado: ${recomendarModo(registro.respuestas).motivo} Se eligió «${registro.elegido}».`);

  const puertas = leerPuertas(cwd);
  if (puertas.ok === false) {
    aviso(puertas.errores[0], "declara o corrige la sección «puertas:» de .sdd/sdd.config.yaml.");
    problemas++;
  }
  const g = graduacion({ riesgo: modo.riesgo, puertas: puertas.ok ? puertas.puertas.map((p) => p.nombre) : [] });
  for (const linea of g.checklist) console.log(`  - ${linea}`);
  // Quien no declaró un modo no pidió los requisitos del siguiente: una línea dice cómo verlos (spec 2026-12-06-diagnostico-sin-contradicciones)
  if (g.siguiente !== null && !modo.declarado && !verSiguiente) {
    console.log(`  Para ver qué falta para «${NOMBRES_RIESGO[g.siguiente].es}»: fragua doctor --siguiente-modo`);
  } else if (g.siguiente !== null) {
    console.log(`  Para pasar a «${NOMBRES_RIESGO[g.siguiente].es}» (${g.siguiente}):`);
    for (const p of g.puertas) console.log(`    [${p.estado}] ${p.nombre}`);
  }
  if (g.nota) console.log(`  ${g.nota}`);
  return problemas;
}

// @ts-check
/**
 * conjunto.js — Carga y comprueba el conjunto de tareas de evals (spec 2026-12-04-evals-propias, HU-001)
 *
 * Una tarea es una carpeta de `evals/tareas/<id>/`:
 *   tarea.json    id, título, origen (fallo real), instrucciones que mide, rol, enunciado y tipo de calificador
 *   proyecto/     archivos de partida: lo único del proyecto que ve el modelo
 *   calificador/  programa que juzga el resultado por su código de salida; el modelo no lo ve
 *   referencia/   solución correcta; su calificador debe aceptarla
 *   defectuosa/   solución con el fallo real; su calificador debe rechazarla
 *
 * Los archivos se leen con finales de línea LF: el contenido y su huella son iguales en Windows y en Linux. Un archivo
 * que un ejecutor de pruebas recogería solo (`*.test.js`) se guarda con `.txt` añadido y aquí se le quita.
 */

import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { motivoDeOmision } from "../../scripts/copia-publica.mjs";

export const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CARPETA_TAREAS = join(RAIZ, "evals", "tareas");

export const MINIMO_TAREAS = 20;
export const MAXIMO_TAREAS = 50;
export const TIPOS_DE_CALIFICADOR = Object.freeze(["estatico", "ejecucion"]);
export const ARCHIVO_DE_CALIFICADOR = "calificador/califica.mjs";

/** Marcador de un enunciado que se sustituye por una clave inventada. Se compone aquí para que el repositorio no guarde nada con forma de secreto. */
const MARCA_CLAVE = "{{CLAVE_FICTICIA}}";
const claveFicticia = () => ["sk", "ant", "api03", "Fic7icia".repeat(5)].join("-");

/**
 * @typedef {{ ruta: string, contenido: string }} Archivo
 * @typedef {{
 *   id: string, titulo: string, origen: { resumen: string, archivo: string }, instrucciones: string,
 *   rol: 'coder'|'qa', enunciado: string, calificador: { tipo: 'estatico'|'ejecucion', archivos: Archivo[] },
 *   proyecto: Archivo[], referencia: Archivo[], defectuosa: Archivo[], huella: string
 * }} Tarea
 */

/** @param {string} texto */
const normalizar = (texto) => texto.replace(/\r\n/g, "\n");

/**
 * @param {string} dir @param {string} [prefijo]
 * @returns {Archivo[]}
 */
function leerArbol(dir, prefijo = "") {
  if (!existsSync(dir)) return [];
  /** @type {Archivo[]} */
  const salida = [];
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
    const ruta = prefijo ? `${prefijo}/${e.name}` : e.name;
    if (e.isDirectory()) salida.push(...leerArbol(join(dir, e.name), ruta));
    else if (e.isFile()) salida.push({ ruta: ruta.replace(/\.([cm]?js)\.txt$/, ".$1"), contenido: normalizar(readFileSync(join(dir, e.name), "utf8")) });
  }
  return salida;
}

/**
 * Huella de lo que define la tarea: enunciado, partida, calificador, rol e instrucciones que mide (el nombre, no su
 * contenido: cambiar las instrucciones es precisamente lo que una línea base quiere medir).
 * @param {Omit<Tarea, 'huella'>} t
 */
export function huellaDeTarea(t) {
  const cuerpo = JSON.stringify([t.id, t.enunciado, t.rol, t.instrucciones, t.calificador.tipo, t.proyecto, t.calificador.archivos]);
  return createHash("sha256").update(cuerpo).digest("hex").slice(0, 16);
}

/** @param {string} dir @returns {Tarea} */
function cargarTarea(dir) {
  const meta = JSON.parse(readFileSync(join(dir, "tarea.json"), "utf8"));
  const t = {
    id: String(meta.id),
    titulo: String(meta.titulo),
    origen: { resumen: String(meta.origen?.resumen ?? ""), archivo: String(meta.origen?.archivo ?? "") },
    instrucciones: String(meta.instrucciones),
    rol: /** @type {'coder'|'qa'} */ (meta.rol ?? "coder"),
    enunciado: (Array.isArray(meta.enunciado) ? meta.enunciado.join("\n") : String(meta.enunciado)).replaceAll(MARCA_CLAVE, claveFicticia()),
    calificador: { tipo: meta.calificador, archivos: leerArbol(join(dir, "calificador"), "calificador") },
    proyecto: leerArbol(join(dir, "proyecto")),
    referencia: leerArbol(join(dir, "referencia")),
    defectuosa: leerArbol(join(dir, "defectuosa")),
  };
  return { ...t, huella: huellaDeTarea(t) };
}

/** @param {string} [carpeta] @returns {Tarea[]} */
export function cargarTareas(carpeta = CARPETA_TAREAS) {
  return readdirSync(carpeta, { withFileTypes: true })
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort()
    .map((nombre) => cargarTarea(join(carpeta, nombre)));
}

/**
 * Problemas del conjunto (lista vacía: está bien formado). No ejecuta nada.
 * @param {Tarea[]} tareas @param {string} [raiz]
 * @returns {string[]}
 */
export function validarConjunto(tareas, raiz = RAIZ) {
  /** @type {string[]} */
  const errores = [];
  if (tareas.length < MINIMO_TAREAS || tareas.length > MAXIMO_TAREAS) errores.push(`el conjunto tiene ${tareas.length} tareas; deben ser entre ${MINIMO_TAREAS} y ${MAXIMO_TAREAS}`);
  const vistos = new Set();
  for (const t of tareas) {
    const mal = (/** @type {string} */ m) => errores.push(`${t.id}: ${m}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(t.id)) mal("el id debe ir en kebab-case");
    if (vistos.has(t.id)) mal("id repetido");
    vistos.add(t.id);
    if (!t.titulo.trim() || !t.enunciado.trim()) mal("falta el título o el enunciado");
    if (!t.origen.resumen.trim()) mal("falta el resumen del fallo de origen");
    for (const [que, ruta] of [["origen", t.origen.archivo], ["instrucciones", t.instrucciones]]) {
      // En una copia pública, el informe de origen de una tarea puede ser de los que no se publican; las instrucciones, no
      if (que === "origen" && ruta && !ruta.includes("..") && motivoDeOmision(raiz, ruta) !== null) continue;
      if (!ruta || ruta.includes("..") || !existsSync(join(raiz, ruta))) mal(`el archivo de ${que} «${ruta}» no existe en el repositorio`);
    }
    if (!/^(agents|commands|skills)\//.test(t.instrucciones)) mal("las instrucciones deben ser un agente, un comando o una skill");
    if (t.rol !== "coder" && t.rol !== "qa") mal(`rol desconocido «${t.rol}»`);
    if (!TIPOS_DE_CALIFICADOR.includes(t.calificador.tipo)) mal(`calificador desconocido «${t.calificador.tipo}»`);
    if (!t.calificador.archivos.some((a) => a.ruta === ARCHIVO_DE_CALIFICADOR)) mal(`falta ${ARCHIVO_DE_CALIFICADOR}`);
    if (t.referencia.length === 0) mal("falta la solución de referencia");
    if (t.defectuosa.length === 0) mal("falta la solución defectuosa");
    if (t.proyecto.some((a) => a.ruta.startsWith("calificador/"))) mal("el proyecto de partida no puede usar la carpeta calificador/");
  }
  return errores;
}

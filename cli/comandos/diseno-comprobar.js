// @ts-check
/**
 * cli/comandos/diseno-comprobar.js — `fragua diseno comprobar <direcciones|pantallas|microtexto|todo>` (estudio de
 * diseño 340 §5.2, ficha D2-B7).
 *
 * Comprobaciones M1–M11 sin modelo, sin red y sin ejecutar nada del proyecto; solo lee `.sdd/diseno/` (y `src/` para
 * el microtexto). No escribe nada. Códigos de salida: 0 sin errores · 1 hay errores · 2 uso incorrecto o sin .sdd/diseno.
 */

import { existsSync, lstatSync, readdirSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { comprobarDiseno, OBJETIVOS } from "../../core/diseno/comprobar.js";
import { TAMANO_MAXIMO } from "../../core/diseno/comun.js";
import { paginaParaEnsenar } from "../../core/diseno/pagina-ensenar.js";
import { escribirArchivo } from "../../core/escritura-segura.js";
import { leerRuta, normalizarRuta } from "../../core/estado-local.js";

export const USO = `Uso: fragua diseno comprobar <direcciones|pantallas|microtexto|todo> [--json] [--ruta guiado|tecnico] [--intento N] [--cwd <proyecto>]
     fragua diseno pagina [--cwd <proyecto>]    Monta .sdd/diseno/index.html para enseñar el diseño antes de construir

Comprueba sin modelo, sin red y sin ejecutar nada los archivos de .sdd/diseno/ (M1–M11 del estudio de diseño):
ficha completa, contraste de los pares legibles, composición y ejes distintos entre direcciones, rasgos de plantilla,
estados vacío y error, microtexto, recursos de red y movimiento sin alternativa reducida. El desborde a 360 y 390 px
necesita un navegador: sin él queda «sin comprobar». Lo que no se pudo comprobar va a revisión humana, nunca se aprueba.

  Sin --ruta se usa la del proyecto (fragua config set ruta; guiado por defecto).
  --ruta guiado     una dirección con fallos de M1, M2, M5, M7, M9 o M10 no se presenta: «regenerar» y, a partir de
                    --intento 2, «no supera».
  --ruta tecnico    lo mismo, pero M5 (rasgos de plantilla) es aviso y M8 (microtexto) es error.
  --intento N       regeneraciones ya hechas (0 por defecto).
  --json            salida JSON: hallazgos {id, codigo, archivo, detalle, gravedad}.

Salida: 0 sin errores · 1 hay errores · 2 uso incorrecto o no hay .sdd/diseno/.`;

/** El nombre que cada ruta tiene en el comprobador (core/diseno). */
const DEL_MOTOR = /** @type {const} */ ({ guiado: "facil", tecnico: "tecnica" });

/**
 * @param {string[]} argv
 * `ruta` sale con los nombres que usa el motor ('facil'|'tecnica'); sin --ruta, indefinida. Los antiguos se aceptan.
 * @returns {{ error: string } | { objetivo: string, json: boolean, ruta: 'facil'|'tecnica'|undefined, intento: number, cwd?: string, ayuda: boolean }}
 */
export function leerOpciones(argv) {
  let objetivo = "", json = false, ruta, intento = 0, cwd, ayuda = false;
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") ayuda = true;
    else if (a === "--json") json = true;
    else if (a === "--ruta" || a === "--intento" || a === "--cwd") {
      const v = argv[++i];
      if (v === undefined) return { error: `Falta el valor de ${a}.` };
      if (a === "--ruta") {
        // «facil» y «tecnica» son los nombres antiguos: se siguen aceptando
        const r = normalizarRuta(v === "facil" || v === "fácil" ? "guiado" : v === "tecnica" || v === "técnica" ? "tecnico" : v);
        if (r === null) return { error: `--ruta es guiado o tecnico, no «${v}».` };
        ruta = DEL_MOTOR[r];
      }
      else if (a === "--intento") { if (!/^\d{1,2}$/.test(v)) return { error: "--intento es un número entero." }; intento = Number(v); }
      else cwd = v;
    } else if (a.startsWith("-")) return { error: `Opción desconocida: ${a}` };
    else if (!objetivo) objetivo = a;
    else return { error: `Sobra «${a}».` };
  }
  if (ayuda) return { objetivo, json, ruta: /** @type {'facil'|'tecnica'|undefined} */ (ruta), intento, cwd, ayuda };
  if (!OBJETIVOS.includes(objetivo)) return { error: objetivo ? `Objetivo desconocido: «${objetivo}» (${OBJETIVOS.join(", ")}).` : `Falta qué comprobar (${OBJETIVOS.join(", ")}).` };
  return { objetivo, json, ruta: /** @type {'facil'|'tecnica'|undefined} */ (ruta), intento, cwd, ayuda };
}

const ETIQUETA = { error: "ERROR", aviso: "aviso", "sin-comprobar": "sin comprobar" };

/** @param {Awaited<ReturnType<typeof comprobarDiseno>>} r */
export function textoDelInforme(r) {
  const l = [`Comprobación de diseño (${r.objetivo}, ruta ${r.ruta === "tecnica" ? "técnica" : "guiada"}). Sin modelo y sin red.`];
  for (const h of r.hallazgos) l.push(`  [${ETIQUETA[h.gravedad] ?? h.gravedad}] ${h.codigo} ${h.archivo}: ${h.detalle}`);
  const letras = Object.keys(r.direcciones);
  if (letras.length) {
    l.push("Direcciones:");
    for (const k of letras) {
      const d = r.direcciones[k];
      l.push(`  ${k.toUpperCase()}: ${d.estado === "presentable" ? "se puede enseñar" : d.estado === "regenerar" ? `no se enseña todavía; regenerar (${d.motivos.join(", ")})` : `no supera (${d.motivos.join(", ")}); si se enseña, va marcada así`}`);
    }
  }
  l.push(`Pasa ${r.resumen.pasan} de ${r.resumen.total} comprobaciones automáticas; ${r.resumen.revisionHumana} para revisión humana.`);
  l.push("Pasar estas comprobaciones no dice que el diseño sea bueno: la elección y la prueba de los 5 segundos son de la persona.");
  return `${l.join("\n")}\n`;
}

/**
 * @param {string[]} argv
 * @param {{ escribir?: (s: string) => void, escribirError?: (s: string) => void, medir?: import('../../core/diseno/desborde.js').Medidor }} [io]
 * @returns {Promise<number>}
 */
export async function cmdDisenoComprobar(argv, io = {}) {
  const escribir = io.escribir ?? ((s) => process.stdout.write(s));
  const escribirError = io.escribirError ?? ((s) => process.stderr.write(s));
  const o = leerOpciones(argv);
  if ("error" in o) { escribirError(`${o.error}\n\n${USO}\n`); return 2; }
  if (o.ayuda) { escribir(`${USO}\n`); return 0; }
  const raiz = resolve(o.cwd ?? process.cwd());
  if (!existsSync(join(raiz, ".sdd", "diseno"))) { escribirError(`No hay .sdd/diseno/ en ${raiz}. Nada que comprobar.\n`); return 2; }
  const r = await comprobarDiseno({ raiz, objetivo: o.objetivo, ruta: o.ruta ?? DEL_MOTOR[leerRuta(raiz)], intento: o.intento, medir: io.medir });
  if (o.json) {
    const hallazgos = r.hallazgos.map((h) => ({ id: h.id, codigo: h.codigo, archivo: h.archivo, detalle: h.detalle, gravedad: h.gravedad }));
    escribir(`${JSON.stringify({ ...r, ruta: r.ruta === "tecnica" ? "tecnico" : "guiado", hallazgos }, null, 2)}\n`);
  } else escribir(textoDelInforme(r));
  return r.resumen.errores > 0 ? 1 : 0;
}

/** Texto de un archivo normal de diseño (sin enlaces, con tope); "" si no está o no vale. */
function textoDe(/** @type {string} */ ruta) {
  try {
    const st = lstatSync(ruta);
    return st.isFile() && st.size <= TAMANO_MAXIMO ? readFileSync(ruta, "utf8") : "";
  } catch { return ""; }
}

/** Los HTML de una carpeta de diseño cuyo nombre casa con el patrón. @returns {Record<string, string>} */
function htmlDe(/** @type {string} */ carpeta, /** @type {RegExp} */ patron) {
  let nombres;
  try { nombres = lstatSync(carpeta).isDirectory() ? readdirSync(carpeta).filter((n) => patron.test(n)).sort().slice(0, 40) : []; } catch { nombres = []; }
  return Object.fromEntries(nombres.map((n) => [n, textoDe(join(carpeta, n))]).filter(([, t]) => t !== ""));
}

const MARCA_DE_PAGINA = "<h1>Diseño para revisar antes de construir</h1>";

/**
 * `fragua diseno pagina` (330 D2-07): monta la página para enseñar. Solo escribe .sdd/diseno/index.html, y no pisa uno
 * que no haya montado esta orden.
 * @param {string[]} argv
 */
function cmdDisenoPagina(argv) {
  if (argv.includes("--help") || argv.includes("-h")) { process.stdout.write(`${USO}\n`); return 0; }
  const i = argv.indexOf("--cwd");
  if (argv.length > 0 && !(i === 0 && argv.length === 2)) { process.stderr.write(`${USO}\n`); return 2; }
  const raiz = resolve(i === 0 ? argv[1] : process.cwd());
  const base = join(raiz, ".sdd", "diseno");
  if (!existsSync(base)) { process.stderr.write(`No hay .sdd/diseno/ en ${raiz}. Primero se diseña (/sdd.diseñar).\n`); return 2; }
  const destino = join(base, "index.html");
  if (existsSync(destino) && !textoDe(destino).includes(MARCA_DE_PAGINA)) { process.stderr.write("Ya hay un .sdd/diseno/index.html que no montó esta orden: no se pisa. Muévelo y repite.\n"); return 1; }
  const html = paginaParaEnsenar({
    brief: textoDe(join(base, "brief.md")),
    flujos: textoDe(join(base, "flujos.md")),
    pantallas: htmlDe(join(base, "pantallas"), /\.html$/i),
    direcciones: htmlDe(join(base, "direcciones"), /^[a-z]\.html$/),
  });
  try { escribirArchivo(raiz, destino, html); } catch (e) { process.stderr.write(`No se pudo escribir la página: ${e instanceof Error ? e.message : e}\n`); return 1; }
  process.stdout.write("Página montada en .sdd/diseno/index.html. Ábrela con tu navegador (no necesita red) antes de aprobar.\n");
  return 0;
}

/**
 * `fragua diseno <comprobar|pagina>`.
 * @param {string[]} argv
 */
export async function cmdDiseno(argv) {
  const [sub, ...resto] = argv;
  if (sub === "comprobar") return cmdDisenoComprobar(resto);
  if (sub === "pagina") return cmdDisenoPagina(resto);
  process.stderr.write(`${sub ? `Subcomando desconocido: ${sub}\n\n` : ""}${USO}\n`);
  return sub === "--help" || sub === "-h" ? 0 : 2;
}

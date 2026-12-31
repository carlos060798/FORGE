// @ts-check
/**
 * `fragua pedido`: lo que pediste frente a lo que se comprobó, criterio a criterio (spec 2026-12-29-lo-pedido-frente-a-lo-comprobado).
 *
 * Sin opciones solo lee. Con --probar usa la aplicación en un navegador ya instalado, sin ventana, con los pasos preparados. Si la
 * aplicación es un programa, lo arranca igual que `fragua abrir`: enseña la orden y la confirma la persona con un código.
 */
import { statSync } from "node:fs";
import { join, resolve } from "node:path";
import { aviso } from "./comun.js";
import { arrancarConPermiso, esperarCierre, problemaDePagina } from "./abrir.js";
import { comoAbrir, puertosDe } from "../../core/abrir/como-abrir.js";
import { listaDelPedido, textoDeLista } from "../../core/pedido/lista.js";

export const USO = `Uso: fragua pedido [--probar] [--detalle] [--json] [--cwd <carpeta>]

Enseña cada cosa que pediste y si se ha comprobado:
  ✓ COMPROBADO     y con qué
  ✗ NO CUMPLE      se probó y no hace lo que pediste
  ? MÍRALO TÚ      hace falta que lo mires tú
  · SIN COMPROBAR  no hay prueba, o no consta que haya pasado

  --probar         usa la aplicación en tu Chrome, Edge o Chromium, sin ventana, y mira si cumple lo que se ve en la pantalla
  --detalle        añade el identificador de cada criterio y todas las capturas
  --json           la lista para otro programa
  --cwd <carpeta>  el proyecto, si no es la carpeta actual

Los pasos de cada criterio están en tests/navegador/CA-001-01.json y los escribe quien hace las pruebas, no quien programa.
El navegador usa un perfil vacío que se borra al acabar: ni tus sesiones ni tus contraseñas. No puede salir de tu equipo.
Las capturas se quedan en tu equipo, fuera del proyecto, y pueden enseñar datos de la aplicación.
Sale con 1 si algo no cumple o si no se pudo hacer lo que pediste; si no, con 0.`;

const ORDEN = "fragua pedido --probar";

/**
 * @param {string[]} args
 * @param {{ confirmar?: (escribir: (t: string) => void) => Promise<boolean>, navegador?: { nombre: string, ruta: string }|null, esperaMs?: number, cierre?: ReturnType<typeof esperarCierre> }} [o]  solo para pruebas
 * @returns {Promise<number>} código de salida
 */
export async function cmdPedido(args, o = {}) {
  const json = args.includes("--json");
  // Con --json, por la salida normal solo va la lista
  const normal = console.log;
  if (json) console.log = console.error;
  try {
    const { codigo, lista } = await pedido(args, o);
    if (json && lista) normal(JSON.stringify(lista));
    return codigo;
  } finally { console.log = normal; }
}

/** @param {string[]} args @param {NonNullable<Parameters<typeof cmdPedido>[1]>} o @returns {Promise<{ codigo: number, lista: import("../../core/pedido/lista.js").Lista|null }>} */
async function pedido(args, o) {
  const json = args.includes("--json");
  const no = (/** @type {string} */ que, /** @type {string} */ hacer) => { console.log(""); aviso(que, hacer); return 1; };
  const mal = (/** @type {string} */ que, /** @type {string} */ hacer) => ({ codigo: no(que, hacer), lista: /** @type {const} */ ({ ok: false, motivo: que }) });
  /** @type {string|null} */ let dir = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (["--probar", "--detalle", "--json"].includes(a)) continue;
    if (a === "--cwd" || a.startsWith("--cwd=")) { dir = a === "--cwd" ? args[++i] ?? "" : a.slice(6); continue; }
    return mal(`Opción desconocida: ${a.replace(/\p{Cc}/gu, " ").slice(0, 60)}.`, "mira las que hay con: fragua pedido --help");
  }
  const cwd = resolve(dir ?? process.cwd());
  let hay = false;
  try { hay = statSync(cwd).isDirectory(); } catch { /* no existe */ }
  if (!hay || dir === "") return mal(`No existe la carpeta ${cwd}.`, "revisa lo que pusiste en --cwd.");

  let fallo = 0;
  if (args.includes("--probar")) fallo = await probar(cwd, { ...o, no });
  const lista = listaDelPedido(cwd);
  if (lista.ok === false) return mal(lista.motivo, "si todavía no has pedido nada, empieza con: fragua");
  if (!json) {
    console.log(`\n${textoDeLista(lista, { detalle: args.includes("--detalle") })}`);
    if (lista.filas.some((f) => f.capturas.length > 0)) console.log("\n  Las capturas están solo en tu equipo. Pueden enseñar datos de la aplicación: míralas antes de compartirlas.");
  }
  return { codigo: fallo !== 0 || lista.resumen.no_cumple > 0 ? 1 : 0, lista };
}

/** @param {string} carpeta @param {any} o @returns {Promise<number>} 0 si se probó o no había nada que probar */
async function probar(carpeta, o) {
  const { criteriosActivos, guionesDe, lugaresDe } = await import("../../core/pedido/lista.js");
  const { huellaDeContenido } = await import("../../core/evidencia/contenido.js");
  const { fotoDelProyecto } = await import("../../core/pedido/resultado.js");
  const { anotarSinNavegador, probarEnNavegador } = await import("../../core/pedido/probar.js");
  const { buscarNavegadorInstalado } = await import("../../core/pedido/navegador.js");
  let c, cwd, proyecto;   // `cwd`: donde está lo construido
  try { ({ codigo: cwd, proyecto } = lugaresDe(carpeta)); c = criteriosActivos(carpeta); } catch (e) { return o.no(e instanceof Error ? e.message : String(e), "corrige ese archivo y repite."); }
  if (c.ok === false) return 1; // la lista dirá el motivo
  const { criterios, spec } = c;
  const preparados = [...guionesDe(cwd, criterios).values()].flatMap((g) => ("error" in g || g.debilidad !== null ? [] : [{ criterio: g.criterio, bloque: criterios.get(g.criterio)?.bloque ?? "", pasos: g.pasos }]));
  if (preparados.length === 0) { console.log("\nNo hay pasos que hacer en el navegador. Los prepara quien escribe las pruebas, en tests/navegador/."); return 0; }

  const navegador = o.navegador === undefined ? buscarNavegadorInstalado(cwd) : o.navegador;
  if (navegador === null) {
    console.log("\nEn este equipo no se encuentra Chrome, Edge ni Chromium: lo de la pantalla lo tienes que mirar tú.");
    anotarSinNavegador({ cwd, proyecto, spec, preparados, motivo: "No hay un navegador con el que probarlo (Chrome, Edge o Chromium)." });
    return 0;
  }
  const modo = comoAbrir(cwd);
  if (modo.tipo === "no_se") return o.no(modo.motivo, modo.paso);
  const antes = fotoDelProyecto(cwd);
  if (antes === null) return o.no("El proyecto es demasiado grande para saber si cambia después: no se prueba.", "mira tú la aplicación con: fragua abrir");
  const huella = huellaDeContenido(cwd);
  const seguir = async (/** @type {string} */ url, /** @type {Promise<unknown>} */ parar) => {
    console.log(`\nProbando ${preparados.length} criterio(s) en ${navegador.nombre}, sin ventana. Puede tardar un par de minutos.`);
    const r = await probarEnNavegador({ cwd, proyecto, spec, preparados, url, programa: modo.tipo === "programa", navegador, antes, contenidoAntes: huella.ok ? huella.contenido : null, parar, avisar: (id) => console.log(`  ${criterios.get(id)?.texto || id}`) });
    if (r.ok === false) return o.no(r.motivo, `repite ${ORDEN} cuando quieras.`);
    if (!r.limpio) aviso("No se pudo comprobar que el navegador de pruebas quedara cerrado y su carpeta temporal borrada.", "reinicia el equipo si notas que va lento; la carpeta empieza por «fragua-navegador-» en la de temporales.");
    return 0;
  };

  if (modo.tipo === "pagina") {
    const problema = await problemaDePagina(cwd, modo);
    if (problema) return o.no(...problema);
    const { servirCarpeta } = await import("../../core/abrir/servidor-estatico.js");
    const cierre = o.cierre ?? esperarCierre();
    const s = await servirCarpeta({ raiz: join(cwd, modo.carpeta), puertos: [0], prefijo: modo.carpeta });
    try { return await seguir(s.url, cierre.llega); } finally { cierre.soltar(); await s.cerrar(); }
  }
  const a = await arrancarConPermiso(cwd, modo, puertosDe(cwd), { ...o, orden: ORDEN, ademas: "Fragua la usará como la usaría una persona: lo que escriba al probar se queda en los datos de la aplicación." });
  if (typeof a === "number") return a || 1;
  try { return await seguir(a.url, a.cierre.llega); } finally { a.p.cerrar(); await a.p.fin; a.cierre.soltar(); }
}

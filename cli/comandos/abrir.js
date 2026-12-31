// @ts-check
/**
 * `fragua abrir`: enseña lo construido en el navegador (spec 2026-12-29-abrir-y-avisar-antes, HU-001).
 *
 * Una página la sirve Fragua, sin ejecutar nada. Un programa del proyecto se ejecuta en el equipo de la persona: se enseña la
 * orden y solo se lanza si ella teclea el código en su terminal; un agente o una sesión sin terminal no pueden.
 */
import { existsSync, realpathSync, statSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { aviso, titulo } from "./comun.js";
import { abrirNavegador } from "./navegador.js";
import { comoAbrir, puertosDe } from "../../core/abrir/como-abrir.js";
import { codigoOProyecto } from "../../core/copia/raiz.js";

export const USO = `Uso: fragua abrir [--no-navegador] [--port N] [--cwd <carpeta>]

Enseña en el navegador lo que has construido. Ctrl+C lo cierra.

  --no-navegador   solo da la dirección; no abre el navegador
  --port N         puerto que se usa (por defecto, siempre el mismo para cada proyecto)
  --cwd <carpeta>  el proyecto, si no es la carpeta actual

Una página (index.html) la enseña Fragua, solo a este equipo y sin ejecutar nada en él.
Un programa se arranca con la orden que declara el proyecto: Fragua te la enseña y pide que la confirmes tú.
De dónde sale la orden, por este orden: la configuración, el plan y package.json (start o dev).
Para decirla tú:   fragua config set abrir.orden "npm start"
Y si no la halla:  fragua config set abrir.direccion http://localhost:3000`;

/** Se resuelve con la primera señal de cierre. */
export function esperarCierre() {
  const senales = /** @type {NodeJS.Signals[]} */ (process.platform === "win32" ? ["SIGINT", "SIGTERM", "SIGHUP", "SIGBREAK"] : ["SIGINT", "SIGTERM", "SIGHUP"]);
  /** @type {() => void} */ let atender = () => {};
  const llega = /** @type {Promise<"cierre">} */ (new Promise((r) => { atender = () => r("cierre"); }));
  for (const s of senales) process.on(s, atender);
  return { llega, soltar: () => { for (const s of senales) process.off(s, atender); } };
}

/**
 * @param {string[]} args
 * @param {{ navegador?: typeof abrirNavegador, confirmar?: (escribir: (t: string) => void) => Promise<boolean>, esperaMs?: number,
 *   cierre?: ReturnType<typeof esperarCierre> }} [o]  solo para pruebas
 * @returns {Promise<number>} código de salida
 */
export async function cmdAbrir(args, o = {}) {
  const valor = (/** @type {string} */ n) => { const i = args.findIndex((a) => a === n || a.startsWith(`${n}=`)); return i === -1 ? null : args[i].includes("=") ? args[i].slice(n.length + 1) : args[i + 1] ?? ""; };
  const no = (/** @type {string} */ que, /** @type {string} */ hacer) => { console.log(""); aviso(que, hacer); return 1; };

  const textoPuerto = valor("--port");
  if (textoPuerto !== null && (!/^\d{1,5}$/.test(textoPuerto) || Number(textoPuerto) < 1 || Number(textoPuerto) > 65535)) return no(`Puerto no válido: ${textoPuerto || "(vacío)"}.`, "usa --port con un número entre 1 y 65535, o quítalo.");
  const proyecto = resolve(valor("--cwd") ?? process.cwd());
  const cwd = codigoOProyecto(proyecto);   // con una copia de trabajo, lo construido está en ella (ADR-100)
  let hay = false;
  try { hay = statSync(cwd).isDirectory(); } catch { /* no existe */ }
  if (!hay || valor("--cwd") === "") return no(`No existe la carpeta ${cwd}.`, "revisa lo que pusiste en --cwd.");
  const puertos = textoPuerto === null ? puertosDe(cwd) : [Number(textoPuerto)];

  const modo = comoAbrir(cwd);
  if (cwd !== proyecto) {
    console.log("\n  Esto es lo construido en la copia de trabajo; tu carpeta sigue igual (fragua copia).");
    if (modo.tipo === "programa" && existsSync(join(proyecto, "node_modules")) && !existsSync(join(cwd, "node_modules"))) {
      return no("Para arrancar el programa hacen falta sus dependencias, y en la copia no están: solo se usan al ejecutar las pruebas.", `tráelo a tu carpeta (fragua copia traer) y ábrelo allí, o instálalas en la copia (${cwd}).`);
    }
  }
  if (modo.tipo === "no_se") return no(modo.motivo, modo.paso);
  const mostrar = (/** @type {string} */ url) => {
    titulo(`Ábrelo en: ${url}`);
    console.log("  Solo se ve desde este equipo. Para cerrarlo: Ctrl+C en esta ventana.\n");
    const falla = () => aviso("No se pudo abrir el navegador.", `copia esta dirección en él: ${url}`);
    if (!args.includes("--no-navegador")) (o.navegador ?? abrirNavegador)(url, falla);
  };
  return modo.tipo === "pagina" ? abrirPagina(cwd, modo, puertos, { ...o, mostrar, no }) : abrirPrograma(cwd, modo, puertos, { ...o, mostrar, no });
}

/** Por qué no se puede enseñar la página principal, o null. @param {string} cwd @param {import("../../core/abrir/como-abrir.js").Pagina} modo */
export async function problemaDePagina(cwd, modo) {
  const { resolverPeticion } = await import("../../core/abrir/servidor-estatico.js");
  // index.html puede ser un enlace hacia fuera: mejor decirlo que enseñar un «no está»
  return resolverPeticion(realpathSync.native(join(cwd, modo.carpeta)), "/", modo.carpeta) === null
    ? /** @type {[string, string]} */ (["La página principal (index.html) no se puede enseñar: es un enlace a otro sitio.", "pon el archivo de verdad en la carpeta del proyecto."]) : null;
}

/** @param {string} cwd @param {import("../../core/abrir/como-abrir.js").Pagina} modo @param {number[]} puertos @param {any} o */
async function abrirPagina(cwd, modo, puertos, o) {
  const { servirCarpeta } = await import("../../core/abrir/servidor-estatico.js");
  const raiz = join(cwd, modo.carpeta);
  const problema = await problemaDePagina(cwd, modo);
  if (problema) return o.no(...problema);
  const cierre = o.cierre ?? esperarCierre();
  let servidor;
  try { servidor = await servirCarpeta({ raiz, puertos, prefijo: modo.carpeta }); } catch (e) {
    cierre.soltar();
    return o.no(`No se pudo usar el puerto ${puertos[0]}: ${/** @type {any} */ (e).code === "EADDRINUSE" ? "ya lo usa otro programa" : e instanceof Error ? e.message : e}.`, "prueba con otro: fragua abrir --port 8123");
  }
  console.log(`\nEnseñando la página de ${modo.carpeta || basename(cwd)}. No se ejecuta nada en tu equipo.`);
  if (servidor.puerto !== puertos[0]) aviso("La dirección de siempre está ocupada y se usa otra: lo que la página guardara en el navegador no se verá aquí.", "si ya la tenías abierta en otra ventana, usa esa.");
  o.mostrar(servidor.url);
  await cierre.llega;
  cierre.soltar();
  await servidor.cerrar();
  console.log("Cerrado.");
  return 0;
}

/**
 * Enseña la orden, pide el código a la persona y arranca el programa. Lo usan `fragua abrir` y `fragua pedido --probar`: no hay otra
 * forma de arrancarlo. Si devuelve un número, ya está dicho por qué no y nada queda en marcha.
 * @param {string} cwd @param {import("../../core/abrir/como-abrir.js").Programa} modo @param {number[]} puertos
 * @param {any} o  `orden`: la que tiene que repetir la persona; `ademas`: lo que hay que saber además antes de confirmar
 * @returns {Promise<number | { p: ReturnType<typeof import("../../core/abrir/lanzar.js").lanzarPrograma>, url: string, codigo: number, cierre: ReturnType<typeof esperarCierre> }>}
 */
export async function arrancarConPermiso(cwd, modo, puertos, o) {
  const orden = o.orden ?? "fragua abrir";
  const { lanzarPrograma, preguntar, prepararOrden, puertoLibre } = await import("../../core/abrir/lanzar.js");
  if (modo.falta) return o.no(modo.falta.texto, `ejecuta aquí  ${modo.falta.paso}  y después  ${orden}`);
  const preparada = prepararOrden(modo.orden, cwd);
  if (preparada.ok === false) return o.no(`${preparada.motivo} La orden es «${modo.orden}» y sale de ${modo.origen}.`, "instala lo que falte o corrígela con: fragua config set abrir.orden \"npm start\"");
  if (modo.direccion && await preguntar(modo.direccion) !== null) return o.no(`Ya hay algo funcionando en ${modo.direccion}: no se arranca otra vez.`, orden === "fragua abrir" ? "ábrelo en el navegador o cierra ese programa y repite fragua abrir." : `cierra ese programa y repite ${orden}.`);

  console.log("\nPara enseñártelo hay que arrancar el programa de este proyecto EN TU EQUIPO, sin aislamiento.");
  console.log(`  Se ejecutará:  ${modo.orden}`);
  for (const l of modo.ejecuta) console.log(`                 ${l}`);
  console.log(`  En la carpeta: ${cwd}`);
  if (preparada.entorno) console.log(`  Con el Python: ${preparada.entorno}`);
  console.log(`  Lo dice:       ${modo.origen}`);
  console.log("  Podrá leer y cambiar tus archivos y usar internet, como cualquier programa que abras. Confírmalo solo si te fías.");
  if (o.ademas) console.log(`  ${o.ademas}`);

  if (o.confirmar === undefined) {
    const { actorActual, deQuien } = await import("../../core/actor.js");
    const { exigirTerminal } = await import("../../core/confirmacion-persona.js");
    const quien = actorActual();
    const tu = `ejecuta tú, en tu propia terminal: ${orden}`;
    if (quien.tipo === "agente") return o.no(`Lo tiene que confirmar una persona y esto lo ejecuta ${deQuien(quien)}: no se ha arrancado nada.`, tu);
    try { exigirTerminal(process.stdin, process.stdout); } catch { return o.no("Hace falta una terminal donde confirmarlo: no se ha arrancado nada.", tu); }
  }
  const confirmar = o.confirmar ?? (await import("./confirmar-persona.js")).confirmarEnTerminal;
  if (!(await confirmar((/** @type {string} */ t) => console.log(t)))) return o.no("El código no coincide o no hubo respuesta: no se ha arrancado nada.", `repite ${orden} si quieres arrancarlo.`);

  // Lo que se enseñó tiene que seguir siendo lo que se ejecuta
  if (JSON.stringify(comoAbrir(cwd)) !== JSON.stringify(modo)) return o.no("La orden cambió mientras la confirmabas: no se ha arrancado nada.", `repite ${orden} y revisa la nueva.`);

  const declarado = modo.direccion ? Number(new URL(modo.direccion).port || (modo.direccion.startsWith("https:") ? 443 : 80)) : null;
  const puerto = declarado ?? await puertoLibre(puertos);
  if (puerto === null) return o.no("El puerto está ocupado por otro programa.", orden === "fragua abrir" ? "prueba con otro: fragua abrir --port 8123" : `cierra ese programa y repite ${orden}.`);
  const cierre = o.cierre ?? esperarCierre();
  console.log("\nArrancando… (lo que sigue lo escribe el programa)");
  const p = lanzarPrograma({ cwd, preparada, puerto, direccion: modo.direccion, escribir: (l) => console.log(`  │ ${l}`), esperaMs: o.esperaMs });
  let sigue = false;
  try {
    const r = await Promise.race([p.listo, cierre.llega]);
    if (r === "cierre") { p.cerrar(); await p.fin; console.log("Cerrado."); return 0; }
    if (r.ok === false) {
      p.cerrar();
      await p.fin;
      if (r.causa === "tiempo") return o.no("El programa arrancó, pero no contestó en ninguna dirección. Se ha cerrado.", "si arriba dice su dirección, guárdala: fragua config set abrir.direccion http://localhost:3000. Si no es una página ni un servicio web, no tiene nada que abrir aquí.");
      if (r.causa === "no_arranca") return o.no(`No se pudo arrancar «${modo.orden}»: ${r.detalle}.`, "corrige la orden con: fragua config set abrir.orden \"npm start\"");
      return o.no(`El programa terminó antes de contestar${r.codigo ? ` (código ${r.codigo})` : ""}.`, "copia a tu asistente lo que escribió arriba y pídele que lo arregle. Si no es una página ni un servicio web, no tiene nada que abrir aquí.");
    }
    sigue = true;
    return { p, url: r.url, codigo: r.codigo, cierre };
  } finally {
    if (!sigue) { p.cerrar(); cierre.soltar(); }
  }
}

/** @param {string} cwd @param {import("../../core/abrir/como-abrir.js").Programa} modo @param {number[]} puertos @param {any} o */
async function abrirPrograma(cwd, modo, puertos, o) {
  const a = await arrancarConPermiso(cwd, modo, puertos, o);
  if (typeof a === "number") return a;
  const { p, cierre } = a;
  try {
    o.mostrar(a.url);
    if (a.codigo >= 400) aviso(`El programa contesta, pero con un error (${a.codigo}).`, a.codigo === 404 ? "puede que no tenga portada: prueba otra dirección del plan, o cuéntaselo a tu asistente." : "copia a tu asistente lo que escribió arriba.");
    const fin = await Promise.race([p.fin.then((c) => ({ c })), cierre.llega]);
    if (fin === "cierre") { p.cerrar(); await p.fin; console.log("Cerrado."); return 0; }
    return o.no(`El programa se ha cerrado solo${fin.c ? ` (código ${fin.c})` : ""}.`, "si no lo esperabas, copia a tu asistente lo que escribió arriba.");
  } finally {
    p.cerrar();
    cierre.soltar();
  }
}

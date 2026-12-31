// @ts-check
/** `fragua defecto`: arreglar un fallo con un documento corto, una prueba que lo reproduce y una firma (spec 2026-12-30-defectos-y-lo-vigente). */
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { ErrorIdentidad, aprobarConIdentidad, leerLineaDeTerminal } from "../../core/aprobaciones-identidad.js";
import { escribirDefecto, frase, leerDefecto, listarDefectos } from "../../core/defecto/documento.js";
import { cerrarDefecto, faltaEnElDocumento, firmado, huellaDelDocumento, rutaDe, situaciones } from "../../core/defecto/cierre.js";
import { guardarDemostrado, leerDemostrado, olvidarDemostrado } from "../../core/defecto/pendiente.js";
import { porQueNoEsUnDefecto } from "../../core/defecto/tamano.js";
import { huellaDeContenido } from "../../core/evidencia/contenido.js";
import { cambiosDesde } from "../../core/verificar/cambios.js";
import { planDeRojo } from "../../core/verificar/demostracion.js";
import { impedimentoParaAceptar } from "../../core/verificar/graves.js";
import { pantallaDe } from "../../core/verificar/pantalla.js";
import { ARCHIVO, actualizarVigente, resumenDeVigente } from "../../core/vigente/index.js";
import { cmdVerificar } from "../verificar.js";

export const USO = `Uso: fragua defecto                              los defectos y en qué está cada uno
     fragua defecto nuevo "<qué pasa>" [--esperado "<qué debería pasar>"] [--area "<área>"] [--desde <ref>]
     fragua defecto cerrar [<defecto>] [--desde <ref>] [--sin-aislar] [--aceptar-avisos "<por qué>"] [--detalle]
     fragua defecto firmar [<defecto>]

Arregla un fallo sin plan ni tareas. Primero descríbelo; después escribe una prueba que falle por él y corrígelo. Se cierra solo si
la prueba falla con el código de antes y pasa con el tuyo, y si lo firma una persona en su terminal, con un código.
Al cerrar queda una constancia corta y se actualiza lo que el sistema hace hoy (fragua vigente).

  --desde <ref>      el commit de antes del arreglo; si no lo dices, el último que haya al crear el defecto
  --sin-aislar       ejecuta las pruebas en tu equipo, sin contenedor; lo decide una persona
  --aceptar-avisos   da por buenos los avisos graves, con su motivo; solo una persona
  --detalle          el resultado entero de la comprobación
  --json             el resultado para otro programa
  --cwd <carpeta>    el proyecto, si no es la carpeta actual

Sale con 0 si quedó hecho, 3 si solo falta la firma, 4 si no se pudieron ejecutar las pruebas y 1 en lo demás.`;

const OPCIONES = /** @type {Record<string, { valor: string[], si: string[] }>} */ ({
  lista: { valor: [], si: [] },
  nuevo: { valor: ["esperado", "area", "desde"], si: [] },
  cerrar: { valor: ["desde", "aceptar-avisos"], si: ["sin-aislar", "detalle"] },
  firmar: { valor: [], si: [] },
});
const ESTADOS = { abierto: "ABIERTO", falta_firma: "FALTA TU FIRMA", cerrado: "CERRADO" };
const visible = (/** @type {unknown} */ t) => String(t ?? "").replace(/[\p{Cc}\p{Cf}]/gu, " ").slice(0, 160);

/** Se dice y se sale con ese código. */
class Parar extends Error {
  /** @param {string} motivo @param {string} hacer @param {string} estado @param {number} [codigo] @param {Record<string, any>} [datos]  lo que lleva además el JSON */
  constructor(motivo, hacer, estado, codigo = 1, datos = {}) { super(motivo); this.hacer = hacer; this.estado = estado; this.codigo = codigo; this.datos = datos; }
}

/** @param {string[]} args */
function leer(args) {
  const orden = args.length === 0 || args[0].startsWith("--") ? "lista" : args[0];
  const admite = Object.hasOwn(OPCIONES, orden) ? OPCIONES[orden] : null;
  if (!admite) throw new Parar(`No conozco «fragua defecto ${visible(orden)}».`, "mira cómo se usa con: fragua defecto --help", "uso");
  /** @type {Record<string, string>} */ const v = {};
  /** @type {Set<string>} */ const si = new Set();
  /** @type {string[]} */ const sueltos = [];
  for (let i = orden === "lista" ? 0 : 1; i < args.length; i++) {
    const m = /^--([a-z-]+)(?:=(.*))?$/s.exec(args[i]);
    if (!m) {
      if (args[i].startsWith("--") || orden === "lista" || sueltos.length > 0) throw new Parar(`No entiendo «${visible(args[i])}».`, orden === "nuevo" ? "escribe entre comillas qué pasa, en una sola frase." : "mira cómo se usa con: fragua defecto --help", "uso");
      sueltos.push(args[i]);
    } else if (m[2] === undefined && ["json", ...admite.si].includes(m[1])) si.add(m[1]);
    else if (["cwd", ...admite.valor].includes(m[1])) {
      const valor = m[2] ?? args[++i];
      if (!valor?.trim() || (m[2] === undefined && valor.startsWith("--"))) throw new Parar(`La opción --${m[1]} necesita un valor.`, "mira cómo se usa con: fragua defecto --help", "uso");
      v[m[1]] = valor;
    } else throw new Parar(`Opción desconocida: --${m[1]}.`, "mira las que hay con: fragua defecto --help", "uso");
  }
  return { orden, v, si, suelto: sueltos[0] };
}

/** El commit de una referencia, sin ejecutar nada del repositorio. @param {string} cwd @param {string} ref */
async function commitDe(cwd, ref) {
  const c = await cambiosDesde(cwd, ref, { esValida: () => false });
  if (c.ok === true) return c.commit;
  throw new Parar(c.error, ref === "HEAD" ? "para comparar hace falta git con el código de antes guardado: git init, git add y git commit." : "di el commit, la rama o la etiqueta de antes del arreglo.", "sin_referencia");
}

/** El defecto que se nombra o, si no se nombra, el único abierto. @param {string} cwd @param {string|undefined} pedido */
function elegir(cwd, pedido) {
  const enQue = situaciones(cwd);
  if (pedido !== undefined) {
    const d = /[\\/\0]|^\.\.?$/.test(pedido) ? null : leerDefecto(cwd, pedido);
    if (!d) throw new Parar(`No hay ningún defecto «${visible(pedido)}».`, "mira los que hay con: fragua defecto", "no_existe");
    return { d, estado: enQue(d) };
  }
  const abiertos = listarDefectos(cwd).map((d) => ({ d, estado: enQue(d) })).filter((x) => x.estado !== "cerrado");
  if (abiertos.length === 0) throw new Parar("No hay ningún defecto abierto.", 'descríbelo con: fragua defecto nuevo "<qué pasa>"', "no_existe");
  if (abiertos.length > 1) throw new Parar(`Hay varios defectos abiertos: ${abiertos.map((x) => x.d.id).join(", ")}.`, "di cuál: fragua defecto cerrar <defecto>", "varios");
  return abiertos[0];
}

/**
 * @param {string[]} args
 * @param {{ cli?: import("../../core/sandbox/docker-cli.js").DockerCli, persona?: import("../../core/verificar/graves.js").Persona, eleccionDeLaSpec?: (cwd: string) => any }} [deps]
 *   `persona`: solo para pruebas; el CLI usa el terminal de verdad
 * @returns {Promise<number>} código de salida
 */
export async function cmdDefecto(args, deps = {}) {
  const json = args.includes("--json");
  // Con --json la salida estándar lleva solo el resultado
  const decir = (/** @type {string} */ t) => { (json ? process.stderr : process.stdout).write(`${t}\n`); };
  const fin = (/** @type {any} */ resultado, codigo = 0) => { if (json) console.log(JSON.stringify(resultado)); return codigo; };
  try {
    const { orden, v, si, suelto } = leer(args);
    const cwd = resolve(v.cwd ?? process.cwd());
    let hay = false;
    try { hay = statSync(cwd).isDirectory(); } catch { /* no existe */ }
    if (!hay) throw new Parar(`No existe la carpeta ${cwd}.`, "revisa lo que pusiste en --cwd.", "uso");
    if (orden === "lista") {
      const enQue = situaciones(cwd);
      const todos = listarDefectos(cwd).map((d) => ({ id: d.id, titulo: d.titulo, estado: enQue(d) }));
      if (json) return fin(todos);
      if (todos.length === 0) decir('No hay defectos. Para anotar uno: fragua defecto nuevo "<qué pasa>"');
      for (const d of todos) decir(`${ESTADOS[d.estado]}  ${d.id}\n  ${d.titulo}`);
      return 0;
    }
    if (orden === "nuevo") {
      if (!frase(suelto)) throw new Parar("Falta decir qué pasa.", 'fragua defecto nuevo "Al guardar sin conexión se pierde el texto" --esperado "Se conserva y se guarda al volver"', "uso");
      const id = escribirDefecto(cwd, { pasa: String(suelto), esperado: v.esperado, area: v.area, antes: await commitDe(cwd, v.desde ?? "HEAD") });
      decir(`Defecto anotado: ${rutaDe(id)}${v.esperado ? "" : "\nFalta decir qué debería pasar: complétalo en ese archivo antes de cerrar."}\nAhora:\n  1. Escribe una prueba que falle por este defecto.\n  2. Corrígelo.\n  3. fragua defecto cerrar`);
      return fin({ ok: true, estado: "abierto", id, archivo: rutaDe(id) });
    }
    return fin(...await conDefecto({ cwd, orden, v, si, ...elegir(cwd, suelto), decir, json, deps }));
  } catch (e) {
    if (!(e instanceof Error)) throw e;
    const { hacer, estado, codigo, datos } = e instanceof Parar ? e : { datos: {}, hacer: "no se ha cerrado nada; arréglalo y repite.", estado: "error", codigo: 1 };
    process.stderr.write(`✗ ${e.message}\n  Qué hacer: ${hacer}\n`);
    return fin({ ok: false, estado, motivo: e.message, ...datos }, codigo);
  }
}

/** @typedef {{ cwd: string, orden: string, v: Record<string, string>, si: Set<string>, d: import("../../core/defecto/documento.js").Defecto, estado: string, decir: (t: string) => void, json: boolean, deps: NonNullable<Parameters<typeof cmdDefecto>[1]> }} Pedido */

/** Cerrar o firmar. @param {Pedido} o @returns {Promise<[any, number]>} */
async function conDefecto(o) {
  const { cwd, d, decir } = o;
  if (o.estado === "cerrado") { decir(`«${d.id}» ya está cerrado. Si vuelve a fallar, anota otro defecto.`); return [{ ok: true, estado: "cerrado", id: d.id }, 0]; }
  const sha = huellaDelDocumento(cwd, d.id);
  if (sha === null) throw new Parar(`No se puede leer ${rutaDe(d.id)}.`, "mira que exista y repite.", "error");
  const falta = faltaEnElDocumento(cwd, d, sha);
  if (falta) throw new Parar(falta, `complétalo en ${rutaDe(d.id)}, quita la marca y repite.`, "sin_aclarar");
  if (o.orden === "firmar") {
    if (!firmado(cwd, d.id, sha)) await firmar(o, sha, null);
    decir(`Firmado. Para cerrarlo, cuando esté corregido: fragua defecto cerrar ${d.id}`);
    return [{ ok: true, estado: "firmado", id: d.id }, 0];
  }

  const desde = o.v.desde ?? d.antes;
  if (!desde) throw new Parar(`${rutaDe(d.id)} no dice con qué commit comparar.`, "dilo con --desde <commit de antes del arreglo>.", "sin_referencia");
  const plan = await planDeRojo(cwd, desde);
  if (plan.ok === false) throw new Parar(plan.error.replaceAll("--rojo-desde", "--desde"), "di el commit de antes del arreglo con --desde <ref>.", "sin_referencia");
  const motivos = porQueNoEsUnDefecto(cwd, d, plan);
  if (motivos.length > 0) {
    throw new Parar(`Esto ya no es solo un defecto: ${motivos.join("; ")}. No se ha comprobado ni cerrado nada.`,
      `hazlo por la ruta normal, con /sdd.especificar en el chat; ${rutaDe(d.id)} sirve de punto de partida. Si se han mezclado cambios que no son del arreglo, sepáralos o compara desde otro punto con --desde <ref>.`, "no_es_un_defecto");
  }
  const p = await demostrado(o, plan.commit);
  if (Array.isArray(p)) return p;
  if (!firmado(cwd, d.id, sha)) await firmar(o, sha, p);
  // Lo que se cierra es lo que se comprobó y se firmó
  const ahora = huellaDeContenido(cwd);
  if (!ahora.ok || ahora.contenido !== p.contenido || huellaDelDocumento(cwd, d.id) !== sha || !firmado(cwd, d.id, sha)) throw new Parar("Algo cambió mientras se cerraba. No se ha cerrado.", "repite la orden.", "abierto");
  const hecho = cerrarDefecto(cwd, d, p, sha);
  olvidarDemostrado(cwd, d.id);
  decir(`CERRADO: ${d.titulo}\nConstancia: ${hecho.constancia}`);
  /** @type {string|null} */ let vigente = null;
  try { vigente = resumenDeVigente(actualizarVigente(cwd)); decir(`Lo que el sistema hace hoy, en ${ARCHIVO}: ${vigente}.`); } catch (e) {
    decir(`El defecto quedó cerrado, pero no se pudo actualizar ${ARCHIVO}: ${e instanceof Error ? e.message : e} Qué hacer: arréglalo y ejecuta fragua vigente.`);
  }
  return [{ ok: true, estado: "cerrado", id: d.id, pruebas: p.pruebas, archivos: p.archivos, ...hecho, vigente }, 0];
}

/**
 * Lo demostrado: lo guardado si nada cambió, o el examen de `comprobar`. Una pareja es un final: no quedó demostrado.
 * @param {Pedido} o @param {string} commit
 * @returns {Promise<import("../../core/defecto/pendiente.js").Demostrado | [any, number]>}
 */
async function demostrado(o, commit) {
  const { cwd, d, decir, deps } = o;
  const antes = huellaDeContenido(cwd);
  if (!antes.ok) throw new Parar(antes.motivo, "sin esa huella no se sabe si lo comprobado es lo que se cierra.", "error");
  const guardado = leerDemostrado(cwd, d.id);
  if (guardado && guardado.contenido === antes.contenido && guardado.commit === commit) {
    decir("La comprobación ya estaba hecha y nada ha cambiado desde entonces: no se repite.");
    return guardado;
  }
  if (!o.si.has("sin-aislar")) process.stderr.write("Comprobando el arreglo: son varias ejecuciones de tus pruebas en Docker y puede tardar varios minutos.\n");
  /** @type {any} */ let r = null;
  const codigo = await cmdVerificar(["--rojo-desde", commit, "--garantias", "--registrar", "--cwd", cwd, ...(o.v["aceptar-avisos"] === undefined ? [] : ["--aceptar-avisos", o.v["aceptar-avisos"]])], {
    ...(deps.cli ? { cli: deps.cli } : {}), quienAcepta: deps.persona, pideSinAislar: o.si.has("sin-aislar"), eleccionDeLaSpec: deps.eleccionDeLaSpec,
    detalle: o.si.has("detalle"), opcionDeRojo: "--desde", salida: decir,
    pantalla: (x) => { r = x; return pantallaDe(x, { base: { descripcion: `el commit ${commit.slice(0, 12)}, el de antes del arreglo` } }); },
  });
  if (codigo !== 0 || r?.rojoVerde?.comprobado !== true || !r.registro?.archivo) {
    decir(`\nEl defecto «${d.id}» sigue abierto.`);
    return [{ ok: false, estado: "abierto", id: d.id, motivo: r?.motivo ?? "No se pudo comprobar.", ...(r ? { motivoCodigo: r.motivoCodigo } : {}) }, codigo || 1];
  }
  const despues = huellaDeContenido(cwd);
  if (!despues.ok || despues.contenido !== antes.contenido) throw new Parar("El proyecto cambió mientras se comprobaba.", "repite la orden sin tocar los archivos.", "abierto");
  const p = {
    id: d.id, contenido: antes.contenido, commit, pruebas: r.rojoVerde.pruebas ?? [], archivos: [...r.rojoVerde.revertidos, ...r.rojoVerde.quitados],
    verificacion: r.registro.archivo, garantia: r.registro.garantia ?? "", aislada: !r.sinAislar, avisosAceptados: r.aceptacion?.motivo ?? null, cuando: new Date().toISOString(),
  };
  guardarDemostrado(cwd, p);
  return p;
}

/** @param {Pedido} o @param {string} sha @param {import("../../core/defecto/pendiente.js").Demostrado|null} p  null: se firma antes de corregir */
async function firmar(o, sha, p) {
  const { cwd, d } = o;
  const persona = o.deps.persona ?? {};
  const orden = `fragua defecto ${p ? "cerrar" : "firmar"} ${d.id}`;
  if (impedimentoParaAceptar(persona) !== null) {
    throw new Parar(p ? "El arreglo está demostrado, pero falta tu firma: el defecto sigue abierto." : "Falta tu firma: solo puede firmar una persona, en su terminal.",
      `abre tu terminal en la carpeta del proyecto y ejecuta: ${orden}${p ? "\n  Si no cambias nada, las pruebas no se repiten." : ""}`, "falta_firma", 3, { id: d.id, ...(p ? { pruebas: p.pruebas, archivos: p.archivos } : {}) });
  }
  const stderr = persona.stderr ?? process.stderr;
  const corta = (/** @type {string[]} */ l) => l.slice(0, 5).map(visible).join(", ") + (l.length > 5 ? ` y ${l.length - 5} más` : "");
  const pide = d.texto.split("\n").filter((l) => /CA-\d{3}-\d{2}/.test(l)).map((l) => `    ${visible(l.replace(/^[\s*-]+|\*\*/g, ""))}`);
  try {
    await aprobarConIdentidad({
      cwd, entornoDeQuien: persona.env, tipo: "spec", id: d.id, artefacto: rutaDe(d.id), sha256: sha,
      suelta: [`  Defecto: ${visible(d.titulo)}`, "  Debería pasar:", ...pide,
        ...(p ? [`  Pruebas que lo demuestran: ${corta(p.pruebas)}`, `  Código cambiado: ${corta(p.archivos)}`, ...(p.aislada ? [] : ["  Las pruebas corrieron sin aislar, en un equipo."]), ...(p.avisosAceptados ? [`  Avisos graves aceptados: ${visible(p.avisosAceptados)}`] : []), "  Mira tú que esas pruebas midan este defecto: Fragua no lo sabe."] : ["  Todavía no hay arreglo que ver."]),
        "  Esta firma vale para este defecto. No autoriza a construir nada."].join("\n"),
      stdin: persona.stdin ?? process.stdin, stdout: persona.stdout ?? process.stdout,
      leerLinea: persona.leerLinea ?? ((t) => leerLineaDeTerminal(process.stdin, stderr, t)), escribir: (t) => { stderr.write(t); }, codigo: persona.codigo,
    });
  } catch (e) {
    if (e instanceof ErrorIdentidad) throw new Parar(`${e.message} El defecto sigue abierto.`, `repite: ${orden}`, p ? "falta_firma" : "abierto");
    throw e;
  }
}

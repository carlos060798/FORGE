// @ts-check
/**
 * `fragua ejemplos`: lo que tiene que salir, acordado por una persona antes del cambio (spec 2026-12-29-ejemplos-acordados).
 *
 * Sin nada más, enseña los que hay y si están firmados. `anadir` guarda uno, preguntando lo que falte; `firmar` los da por acordados
 * con un código tecleado en un terminal. Los comprueba `fragua comprobar`: aquí no se ejecuta nada del proyecto.
 */
import { statSync } from "node:fs";
import { relative, resolve } from "node:path";
import { aviso } from "./comun.js";
import { actorActual, deQuien } from "../../core/actor.js";
import { leerLineaDeTerminal } from "../../core/confirmacion-persona.js";
import { anadirEjemplo, valorDe } from "../../core/ejemplos/anadir.js";
import { estadoDeEjemplos } from "../../core/ejemplos/estado.js";
import { firmarEjemplos, impedimentoParaFirmar } from "../../core/ejemplos/firma.js";

export const USO = `Uso: fragua ejemplos [--json] [--cwd <carpeta>]
     fragua ejemplos anadir [opciones]
     fragua ejemplos firmar

Acuerdas qué tiene que salir ANTES de que se programe: «descuento(100) tiene que dar 90». Después, fragua comprobar lo mira:
si no sale eso, el cambio se rechaza aunque sus propias pruebas pasen.

  fragua ejemplos          los que hay y si están firmados
  fragua ejemplos anadir   te pregunta y guarda uno; al acabar te lo da a firmar
  fragua ejemplos firmar   los lees y tecleas un código. Hazlo antes del cambio: después cuentan como posteriores

Para no contestar preguntas, con anadir:
  --que "<la regla, con tus palabras>"      "El descuento es del 10 %"
  --archivo <a> --funcion <f>               una función: --archivo src/descuento.js --funcion descuento
  --programa <a>                            o un programa: --programa src/tienda.py
  --entrada <dato>                          una vez por dato, en orden: --entrada 100 --entrada "ORO"
  --salida <dato>                           lo que tiene que salir: --salida 90
  --margen <n>                              diferencia admitida en los números de una función: --margen 0.01
  --teclado <texto>  --codigo <n>           lo que se le teclea a un programa y su código de salida, si no es 0

Los archivos están en .sdd/ejemplos/ y se leen sin saber programar: guárdalos en git. La firma se queda en tu equipo.
Vale para JavaScript, TypeScript y Python. No cubre Go, fechas ni lo que se guarda o se envía.
Para lo que se ve en la pantalla: fragua pedido --probar.
Sale con 1 si hay ejemplos que no se entienden o que cambiaron después de firmarlos, o si no se pudo guardar o firmar.`;

const CON_VALOR = ["cwd", "que", "archivo", "funcion", "programa", "entrada", "salida", "margen", "teclado", "codigo"];

/** @param {string[]} args @returns {{ accion: string, json: boolean, v: Record<string, string>, entrada: string[] } | { error: string }} */
function leer(args) {
  let accion = "ver"; let json = false;
  /** @type {Record<string, string>} */ const v = {};
  /** @type {string[]} */ const entrada = [];
  for (let i = 0; i < args.length; i++) {
    const a = args[i].normalize("NFC");
    if (i === 0 && ["ver", "firmar", "anadir", "añadir"].includes(a)) { accion = a === "añadir" ? "anadir" : a; continue; }
    if (a === "--json") { json = true; continue; }
    const m = /^--([a-z]+)(?:=([\s\S]*))?$/.exec(a);
    if (!m || !CON_VALOR.includes(m[1])) return { error: `Opción desconocida: ${a.replace(/\p{Cc}/gu, " ").slice(0, 60)}.` };
    const dato = m[2] ?? args[++i];
    if (dato === undefined) return { error: `Falta el valor de --${m[1]}.` };
    if (m[1] === "entrada") entrada.push(dato); else v[m[1]] = dato;
  }
  if (accion !== "anadir" && (entrada.length > 0 || Object.keys(v).some((k) => k !== "cwd"))) return { error: "Esas opciones son de fragua ejemplos anadir." };
  if (json && accion !== "ver") return { error: "--json solo vale para ver los ejemplos." };
  return { accion, json, v, entrada };
}

/**
 * @param {string[]} args
 * @param {{ persona?: import("../../core/verificar/graves.js").Persona }} [o]  solo para pruebas
 * @returns {Promise<number>} código de salida
 */
export async function cmdEjemplos(args, { persona = {} } = {}) {
  const no = (/** @type {string} */ que, /** @type {string} */ hacer) => { console.log(""); aviso(que, hacer); return 1; };
  const p = leer(args);
  if ("error" in p) return no(p.error, "mira las que hay con: fragua ejemplos --help");
  const cwd = resolve(p.v.cwd ?? process.cwd());
  let hay = false;
  try { hay = statSync(cwd).isDirectory(); } catch { /* no existe */ }
  if (!hay || p.v.cwd === "") return no(`No existe la carpeta ${cwd}.`, "revisa lo que pusiste en --cwd.");

  if (p.accion === "ver") return ver(cwd, p.json);
  if (p.accion === "firmar") return firmar(cwd, persona);

  const quien = actorActual(persona.env ?? process.env);
  if (quien.tipo !== "persona") return no(`Los ejemplos los acuerda una persona y esto lo ejecuta ${deQuien(quien)}. No se ha guardado nada.`, "que la persona abra su terminal en esta carpeta y ejecute ella: fragua ejemplos anadir");
  let en;
  try {
    const nuevo = await preguntar(cwd, p, persona);
    if (typeof nuevo === "string") return no(nuevo, "mira cómo se dice con: fragua ejemplos --help");
    en = anadirEjemplo(cwd, nuevo);
  } catch (e) {
    if (e instanceof Error && e.name === "ErrorIdentidad") return no("No hubo respuesta: no se ha guardado nada.", "repite cuando quieras: fragua ejemplos anadir");
    return no(`No se ha guardado: ${e instanceof Error ? e.message : String(e)}.`, "corrígelo y repite. Ayuda: fragua ejemplos --help");
  }
  console.log(`\nGuardado en ${en}.`);
  if (impedimentoParaFirmar(persona) !== null) { console.log("Falta firmarlo, en tu terminal y antes del cambio: fragua ejemplos firmar"); return 0; }
  return firmar(cwd, persona);
}

/** @param {string} cwd @param {boolean} json */
function ver(cwd, json) {
  const s = estadoDeEjemplos(cwd);
  const mal = s.errores.length + s.cambiados.length > 0 ? 1 : 0;
  if (json) { console.log(JSON.stringify(s)); return mal; }
  if (s.total + mal === 0) {
    console.log("\nNo hay ejemplos acordados.\n  Di qué tiene que salir antes de pedir el cambio, y no dependerás solo de las pruebas de quien lo programa.\n  Qué hacer: fragua ejemplos anadir");
    return 0;
  }
  console.log(`\nEjemplos acordados: ${s.total} (${s.firmados} con tu firma).`);
  for (const e of s.ejemplos) console.log(`  ${e.firmado ? "✓ firmado    " : "· sin firmar "} ${e.texto}`);
  for (const t of s.cambiados) console.log(`  ✗ cambiado o borrado después de firmarlo: ${t}`);
  for (const e of s.errores) console.log(`  ✗ no se entiende ${e.en}: ${e.motivo}`);
  if (s.comprobacion) console.log(`  Última comprobación (${s.comprobacion.cuando.slice(0, 10)})${s.comprobacion.vigente ? "" : ", y algo ha cambiado desde entonces"}: ${s.comprobacion.detalle}`);
  if (s.errores.length > 0) console.log("  Qué hacer: corrige o borra ese archivo.");
  else if (s.cambiados.length > 0) console.log("  Qué hacer: recupéralos con git o, si el cambio es tuyo, fírmalos otra vez: fragua ejemplos firmar");
  else if (s.firmados < s.total) console.log("  Qué hacer: léelos y fírmalos antes del cambio: fragua ejemplos firmar");
  else if (!s.comprobacion?.vigente) console.log("  Qué hacer: cuando el cambio esté, fragua comprobar");
  return mal;
}

/** @param {string} cwd @param {import("../../core/verificar/graves.js").Persona} persona */
async function firmar(cwd, persona) {
  const r = await firmarEjemplos(cwd, { escribir: (t) => console.log(t), persona });
  if (r.ok) console.log(`${r.texto}\n  Guárdalos en git con el resto del proyecto. Después del cambio: fragua comprobar`); else console.error(r.texto);
  return r.ok ? 0 : 1;
}

/** Lo que falte se pregunta, si hay terminal. @param {string} cwd @param {any} p @param {import("../../core/verificar/graves.js").Persona} persona @returns {Promise<import("../../core/ejemplos/anadir.js").Nuevo|string>} */
async function preguntar(cwd, { v, entrada }, persona) {
  const [stdin, stdout] = [persona.stdin ?? process.stdin, persona.stdout ?? process.stdout];
  const terminal = stdin?.isTTY === true && stdout?.isTTY === true;
  const linea = persona.leerLinea ?? ((/** @type {string} */ q) => leerLineaDeTerminal(stdin, stdout, q));
  const pide = async (/** @type {string} */ k, /** @type {string} */ q) => v[k] ?? (terminal ? (await linea(`${q}\n> `)).trim() : "");
  // Quien está en una subcarpeta o arrastra el archivo da la ruta entera
  const ruta = (/** @type {string} */ r) => { const limpia = r.replace(/^["']|["']$/g, ""); const abs = resolve(cwd, limpia); return /^(?:[a-z]:|[\\/])/i.test(limpia) ? relative(cwd, abs).replace(/\\/g, "/") : limpia.replace(/\\/g, "/"); };

  const que = await pide("que", "¿Qué regla quieres acordar? Con tus palabras, por ejemplo: El descuento es del 10 %");
  if (!que) return "Falta --que: la regla, con tus palabras.";
  let programa = v.programa; let archivo = v.archivo;
  if (programa !== undefined && archivo !== undefined) return "Elige una cosa: --archivo con --funcion, o --programa.";
  if (programa === undefined && archivo === undefined) archivo = await pide("archivo", "¿En qué archivo está, o va a estar? Si no lo sabes, pregúntaselo a tu asistente. Por ejemplo: src/descuento.js");
  if (programa === undefined && !archivo) return "Falta --archivo (con --funcion) o --programa: qué hay que ejecutar.";
  const funcion = programa === undefined ? await pide("funcion", "¿Cómo se llama la función? Por ejemplo: descuento. Si es un programa que se ejecuta entero, deja esto en blanco") : "";
  if (programa === undefined && !funcion) { if (!terminal) return "Falta --funcion."; programa = archivo; }
  const datos = [...entrada];
  if (datos.length === 0 && terminal) for (;;) {
    const d = await linea(`${datos.length === 0 ? "¿Con qué dato lo pruebas? Un número, o un texto" : "¿Otro dato? En blanco si no hay más"}\n> `);
    if (d.trim() === "") break;
    datos.push(d.trim());
  }
  const salida = await pide("salida", "¿Qué tiene que salir exactamente?");
  if (salida === "" && v.salida === undefined) return "Falta --salida: lo que tiene que salir.";
  const numero = (/** @type {string} */ k) => { const n = Number(v[k]); if (v[k].trim() === "" || !Number.isFinite(n)) throw new Error(`--${k} tiene que ser un número`); return n; };
  if (programa !== undefined) {
    if (v.margen !== undefined) return "--margen solo vale con una función.";
    return { que, programa: ruta(programa), entrada: datos, salida, ...(v.teclado !== undefined ? { teclado: v.teclado } : {}), ...(v.codigo !== undefined ? { codigo: numero("codigo") } : {}) };
  }
  if (v.teclado !== undefined || v.codigo !== undefined) return "--teclado y --codigo solo valen con un programa.";
  return { que, archivo: ruta(archivo), funcion, entrada: datos.map(valorDe), salida: valorDe(salida), ...(v.margen !== undefined ? { margen: numero("margen") } : {}) };
}

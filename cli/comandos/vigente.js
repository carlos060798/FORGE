// @ts-check
/** `fragua vigente`: lo que el sistema hace hoy, compuesto con las especificaciones cerradas y firmadas (spec 2026-12-30-defectos-y-lo-vigente). */
import { statSync } from "node:fs";
import { resolve } from "node:path";
import { aviso } from "./comun.js";
import { ARCHIVO, actualizarVigente, escrito, loVigente, resumenDeVigente } from "../../core/vigente/index.js";

export const USO = `Uso: fragua vigente [--comprobar [--exigir-sin-conflictos]] [--con <especificación>] [--detalle] [--json] [--cwd <carpeta>]

Escribe en .sdd/VIGENTE.md lo que el sistema hace hoy, por áreas, y de qué especificación viene cada cosa. Solo entran las
especificaciones cerradas y firmadas. Si dos se contradicen, enseña las dos y no elige. Se actualiza sola al cerrar una.

  --comprobar      no escribe: sale con 1 si el archivo no está al día (sirve en integración continua)
  --exigir-sin-conflictos   con --comprobar, sale también con 1 si queda algún conflicto
  --con <id>       cómo quedaría si se cerrara esa especificación; no escribe nada
  --detalle        qué quedó fuera y por qué
  --json           el resultado para otro programa
  --cwd <carpeta>  el proyecto, si no es la carpeta actual

En la especificación:
  Área: cuentas
  ## Cambios en lo vigente
  - Cambia el criterio 001-02 de \`2026-12-01-pagos\` por CA-001-01
  - Retira el criterio 001-03 de \`2026-12-01-pagos\``;

/** @param {string[]} args @returns {number} código de salida */
export function cmdVigente(args) {
  const json = args.includes("--json");
  const no = (/** @type {string} */ que, /** @type {string} */ hacer) => {
    if (json) console.log(JSON.stringify({ ok: false, motivo: que }));
    else aviso(que, hacer);
    return 1;
  };
  /** @type {Record<string, string>} */ const valores = {};
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (["--comprobar", "--exigir-sin-conflictos", "--detalle", "--json"].includes(a)) continue;
    const m = /^--(con|cwd)(?:=(.*))?$/s.exec(a);
    const valor = m ? m[2] ?? args[++i] : undefined;
    if (!m) return no(`Opción desconocida: ${a.replace(/\p{Cc}/gu, " ").slice(0, 60)}.`, "mira las que hay con: fragua vigente --help");
    if (!valor || valor.startsWith("--")) return no(`La opción --${m[1]} necesita un valor.`, "mira cómo se usa con: fragua vigente --help");
    valores[m[1]] = valor;
  }
  const comprobar = args.includes("--comprobar");
  if (comprobar && valores.con !== undefined) return no("--con no se combina con --comprobar.", "usa una de las dos.");
  if (args.includes("--exigir-sin-conflictos") && !comprobar) return no("--exigir-sin-conflictos acompaña a --comprobar.", "fragua vigente --comprobar --exigir-sin-conflictos");
  const cwd = resolve(valores.cwd ?? process.cwd());
  let hay = false;
  try { hay = statSync(cwd).isDirectory(); } catch { /* no existe */ }
  if (!hay) return no(`No existe la carpeta ${cwd}.`, "revisa lo que pusiste en --cwd.");

  let v; let alDia = true;
  try {
    v = comprobar || valores.con !== undefined ? loVigente(cwd, { con: valores.con }) : actualizarVigente(cwd);
    if (comprobar) { const hoy = escrito(cwd); alDia = hoy === v.texto || (hoy === null && v.cierres.length === 0); }
  } catch (e) { return no(e instanceof Error ? e.message : String(e), "no se ha escrito nada; arréglalo y repite."); }
  const codigo = !alDia || (args.includes("--exigir-sin-conflictos") && v.conflictos.length > 0) ? 1 : 0;
  if (json) {
    console.log(JSON.stringify({ ok: codigo === 0, ...(comprobar ? { alDia } : {}), requisitos: v.requisitos, conflictos: v.conflictos, parecidos: v.parecidos, fuera: v.fuera, avisos: v.avisos, firmas: v.firmas }));
    return codigo;
  }
  if (valores.con !== undefined) console.log(`Así quedaría con «${valores.con}» cerrada (no se ha escrito nada):\n\n${v.texto}`);
  else if (!comprobar) console.log(`${ARCHIVO}: ${resumenDeVigente(v)}.`);
  else if (alDia) console.log(`${ARCHIVO} está al día: ${resumenDeVigente(v)}.`);
  else aviso(`${ARCHIVO} no está al día.`, "ejecuta fragua vigente y guarda el archivo con tu cambio.");
  if (valores.con === undefined) for (const k of v.conflictos) console.log(`  Conflicto en ${k.spec}: ${k.detalle}`);
  const { comprobadas, total } = v.firmas;
  if (comprobadas < total) console.log(`  ${total - comprobadas} de ${total} firma(s) no se puede(n) comprobar aquí: las hizo otra persona u otro equipo.`);
  for (const a of v.avisos) console.log(`  ${a.spec}: ${a.motivo}.`);
  if (args.includes("--detalle")) { if (v.fuera.length > 0) console.log("  No se incorpora:"); for (const f of v.fuera) console.log(`  ${f.spec}: ${f.motivo}.`); }
  else if (v.fuera.length > 0) console.log(`  ${v.fuera.length} especificación(es) o cierre(s) fuera. Cuáles y por qué: fragua vigente --detalle`);
  return codigo;
}

// @ts-check
/**
 * core/revision/estatica.js — Revisión sin modelo (330 D2-09): secretos, valores por defecto inseguros y, solo si ya
 * están instaladas, qué herramientas de dependencias hay. No instala ni ejecuta nada, no abre red y no llama a ningún
 * modelo. Lo que no se miró se dice: «no comprobado» nunca cuenta como limpio.
 */

import { existsSync, readFileSync, realpathSync, statSync } from "node:fs";
import { delimiter, isAbsolute, join, relative } from "node:path";
import { redactarFormatos } from "../ciclo/redactar.js";

const MAX_ARCHIVO = 512 * 1024;
const HERRAMIENTAS = Object.freeze(["npm", "pip-audit", "osv-scanner", "gitleaks"]);

/** @type {{ codigo: string, gravedad: 'P1'|'P2'|'P3', re: RegExp, mensaje: string }[]} */
const REGLAS = [
  { codigo: "REV-cors", gravedad: "P2", re: /Access-Control-Allow-Origin["']?\s*[:,]\s*["']\*|\bcors\b.{0,40}\borigin\s*:\s*["']\*|\bcors\s*[:=]\s*["']\*/i, mensaje: "CORS abierto a cualquier origen." },
  { codigo: "REV-eval", gravedad: "P1", re: /(?<![\w.])eval\s*\(|\bnew\s+Function\s*\(/, mensaje: "Se evalúa texto como código." },
  { codigo: "REV-innerhtml", gravedad: "P1", re: /\.(?:inner|outer)HTML\s*\+?=(?!=)(?!\s*(?:""|''|``|"[^"\\]*"|'[^'\\]*')\s*;?\s*$)/, mensaje: "innerHTML recibe un valor que no es un texto fijo." },
  { codigo: "REV-clave-ejemplo", gravedad: "P2", re: /\b(?:password|passwd|contrase(?:ñ|n)a|secret)\b["']?\s*[:=]\s*["'](?:admin\w*|123456\w*|password\w*|changeme|secret|qwerty)["']/i, mensaje: "Contraseña de ejemplo en el código." },
  { codigo: "REV-debug", gravedad: "P3", re: /^\s*(?:DEBUG\s*=\s*True\b|["']?debug["']?\s*:\s*true\b)/, mensaje: "Modo de depuración activado por defecto." },
  { codigo: "REV-http", gravedad: "P3", re: /["'`]http:\/\/(?!localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\]|www\.w3\.org)[\w.-]+\.[a-z]{2,}/i, mensaje: "Enlace sin cifrar (http) en el código." },
];

/** ¿Está la herramienta en el PATH? Solo mira nombres de archivo. @param {string} nombre */
function enElPath(nombre) {
  const ext = process.platform === "win32" ? [".exe", ".cmd", ".bat"] : [""];
  return String(process.env.PATH ?? "").split(delimiter).some((d) => d && ext.some((e) => existsSync(join(d, nombre + e))));
}

/**
 * @param {string} raiz carpeta del proyecto
 * @param {string[]} archivos rutas relativas a revisar (las del cambio)
 * @param {{ existeHerramienta?: (nombre: string) => boolean }} [o]
 */
export function revisarEstatico(raiz, archivos, o = {}) {
  const existe = o.existeHerramienta ?? enElPath;
  /** @type {{ codigo: string, gravedad: 'P0'|'P1'|'P2'|'P3', archivo: string, linea: number, mensaje: string }[]} */ const hallazgos = [];
  /** @type {string[]} */ const noComprobado = [];
  const base = realpathSync(raiz);
  for (const archivo of archivos) {
    let texto;
    try {
      const real = realpathSync(join(base, archivo));
      const r = relative(base, real);
      if (r.startsWith("..") || isAbsolute(r) || statSync(real).size > MAX_ARCHIVO) throw new Error("fuera o grande");
      texto = readFileSync(real, "utf8");
    } catch { noComprobado.push(archivo); continue; }
    texto.split("\n").forEach((cruda, i) => {
      const linea = cruda.slice(0, 2000).replace(/\r$/, "");
      if (redactarFormatos(linea) !== linea) hallazgos.push({ codigo: "REV-secreto", gravedad: "P0", archivo, linea: i + 1, mensaje: "Parece haber un secreto. No se muestra su valor." });
      for (const regla of REGLAS) if (regla.re.test(linea)) hallazgos.push({ codigo: regla.codigo, gravedad: regla.gravedad, archivo, linea: i + 1, mensaje: regla.mensaje });
    });
  }
  const herramientas = HERRAMIENTAS.filter((h) => existe(h));
  // Detectarlas no es haberlas ejecutado: las dependencias quedan sin comprobar aquí.
  noComprobado.push("dependencias");
  return { hallazgos, noComprobado, herramientas };
}

/** @param {ReturnType<typeof revisarEstatico>} r */
export function textoDeRevision(r) {
  const l = [`Revisión sin modelo: ${r.hallazgos.length} hallazgo(s) en lo leído.`];
  for (const h of r.hallazgos) l.push(`  [${h.gravedad}] ${h.codigo} ${h.archivo}:${h.linea} ${h.mensaje}`);
  for (const n of r.noComprobado) l.push(`  no comprobado: ${n}`);
  if (r.herramientas.length) l.push(`  Herramientas instaladas que puedes ejecutar tú: ${r.herramientas.join(", ")}.`);
  l.push("Son reglas fijas sobre el texto: no ver nada no demuestra que no haya fallos.");
  return `${l.join("\n")}\n`;
}

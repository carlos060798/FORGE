// @ts-check
/**
 * Regla I1 (CA-001-07): ¿cambió algo más que la forma? Dos versiones de un archivo de JavaScript son iguales si sus árboles
 * de acorn, sin posiciones ni comentarios, son idénticos. Lo que no sea JavaScript o no se pueda analizar no cuenta como igual.
 */
import { spawnSync } from "node:child_process";
import { parse } from "acorn";

/** Árbol en texto, sin posiciones; `null` si no es JavaScript o no se analiza. @param {string} ruta @param {string} codigo */
function arbol(ruta, codigo) {
  if (!/\.[cm]?js$/.test(ruta)) return null;
  try {
    const ast = parse(codigo, { ecmaVersion: "latest", sourceType: ruta.endsWith(".cjs") ? "script" : "module" });
    return JSON.stringify(ast, (clave, valor) => (clave === "start" || clave === "end" ? undefined : typeof valor === "bigint" ? `${valor}n` : valor));
  } catch { return null; }
}

/** @param {string} ruta @param {string|null} antes @param {string|null} despues `null`: el archivo no existía o ya no existe */
export function mismoArbol(ruta, antes, despues) {
  if (antes === null || despues === null) return false;
  const a = arbol(ruta, antes);
  return a !== null && a === arbol(ruta, despues);
}

const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: 60_000, maxBuffer: 64 * 1024 * 1024 });
const version = (/** @type {string} */ cwd, /** @type {string} */ objeto) => {
  const r = git(cwd, "show", objeto);
  return r.status === 0 ? r.stdout : null;
};

/** Archivos que toca un commit; un cambio de nombre cuenta como borrado y alta. @param {string} cwd @param {string} commit */
export function tocados(cwd, commit) {
  const r = git(cwd, "show", "--name-only", "--no-renames", "-z", "--format=", commit);
  if (r.status !== 0) throw new Error(`git show ${commit}: ${r.stderr}`);
  return r.stdout.split("\0").map((f) => f.replace(/^\n+/, "")).filter(Boolean);
}

/**
 * ¿Pasa I1 el commit sin dispensa? O no toca código del producto, o toca `tests/`, o cada archivo del producto que toca
 * tiene el mismo árbol antes y después.
 * @param {string} cwd @param {string} commit
 */
export function pasaSinDispensa(cwd, commit) {
  const archivos = tocados(cwd, commit);
  const producto = archivos.filter((f) => /^(core|cli|guardian|ui)\//.test(f));
  if (producto.length === 0 || archivos.some((f) => f.startsWith("tests/"))) return true;
  return producto.every((f) => mismoArbol(f, version(cwd, `${commit}^:${f}`), version(cwd, `${commit}:${f}`)));
}

/**
 * Las dispensas que eximen: con firma y fecha (las pone la persona) y con una prueba que existe.
 * @param {{ commit: string, prueba: string, firma?: string, fecha?: string }} dispensa @param {(ruta: string) => boolean} existe
 */
export function dispensaVale(dispensa, existe) {
  const escrito = (/** @type {unknown} */ v) => typeof v === "string" && v.trim() !== "";
  return escrito(dispensa.firma) && /^\d{4}-\d{2}-\d{2}$/.test(dispensa.fecha ?? "") && /^tests\/[\w.-]+\.test\.js$/.test(dispensa.prueba) && existe(dispensa.prueba);
}

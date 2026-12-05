// @ts-check
/**
 * plantillas-config.js — Una plantilla de `init --template` no es una configuración entera: es lo que cambia sobre la que ya
 * tiene el proyecto (la del perfil elegido o la propia). Spec 2026-12-05-plantillas-de-inicio-validas.
 *
 * Combina por claves y sangría, sin intérprete del formato (cero dependencias): una clave con hijos en los dos lados se combina
 * hijo a hijo; cualquier otra la sustituye la plantilla; lo que la plantilla no nombra queda como estaba, comentarios incluidos.
 *
 * Funciones puras: no leen ni escriben archivos.
 */

/** Una clave con todo lo que cuelga de ella. @typedef {{ clave: string, cabecera: string, cuerpo: string[] }} Entrada */

const CLAVE = /^( *)([A-Za-z_][\w.-]*)[ \t]*:(?=\s|$)/;
const sangriaDe = (/** @type {string} */ l) => l.length - l.trimStart().length;
const esRelleno = (/** @type {string} */ l) => l.trim() === "" || l.trimStart().startsWith("#");

/**
 * Parte unas líneas en el preámbulo y las claves que están a la sangría dada. Los comentarios y las líneas en blanco del final de
 * una clave que no cuelgan de ella se devuelven aparte, delante de la siguiente.
 * @param {string[]} lineas
 * @param {number} sangria
 * @returns {{ antes: string[], entradas: (Entrada & { despues: string[] })[] }}
 */
function partir(lineas, sangria) {
  /** @type {string[]} */ const antes = [];
  /** @type {(Entrada & { despues: string[] })[]} */ const entradas = [];
  for (const l of lineas) {
    const m = CLAVE.exec(l);
    if (m && m[1].length === sangria) { entradas.push({ clave: m[2], cabecera: l, cuerpo: [], despues: [] }); continue; }
    const ultima = entradas.at(-1);
    if (ultima) ultima.cuerpo.push(l); else antes.push(l);
  }
  for (const e of entradas) {
    let fin = e.cuerpo.length;
    while (fin > 0 && esRelleno(e.cuerpo[fin - 1]) && (e.cuerpo[fin - 1].trim() === "" || sangriaDe(e.cuerpo[fin - 1]) <= sangria)) fin--;
    e.despues = e.cuerpo.splice(fin);
  }
  return { antes, entradas };
}

/** La sangría de las claves hijas, o null si el cuerpo no es un grupo de claves (valor suelto, lista). */
function sangriaHija(/** @type {Entrada} */ e) {
  const primera = e.cuerpo.find((l) => !esRelleno(l));
  const m = primera ? CLAVE.exec(primera) : null;
  return m && m[1].length > sangriaDe(e.cabecera) ? m[1].length : null;
}

/** ¿La cabecera no lleva valor en su línea? */
const sinValor = (/** @type {string} */ cabecera) => /:[ \t]*(#.*)?$/.test(cabecera);

/**
 * @param {string[]} base
 * @param {string[]} cambios
 * @param {number} sangria
 * @returns {string[]}
 */
function combinarNivel(base, cambios, sangria) {
  const b = partir(base, sangria);
  const nuevas = [];
  for (const c of partir(cambios, sangria).entradas) {
    const propia = b.entradas.find((e) => e.clave === c.clave);
    if (!propia) { nuevas.push(c); continue; }
    const hija = sangriaHija(propia);
    if (hija !== null && hija === sangriaHija(c) && sinValor(propia.cabecera) && sinValor(c.cabecera)) {
      propia.cuerpo = combinarNivel(propia.cuerpo, c.cuerpo, hija);
    } else {
      propia.cabecera = c.cabecera;
      propia.cuerpo = c.cuerpo;
    }
  }
  const salida = [...b.antes, ...b.entradas.flatMap((e) => [e.cabecera, ...e.cuerpo, ...e.despues])];
  if (nuevas.length === 0) return salida;
  let fin = salida.length;
  while (fin > 0 && salida[fin - 1].trim() === "") fin--;
  const separar = sangria === 0;
  const anadidas = nuevas.flatMap((e) => [...(separar ? [""] : []), e.cabecera, ...e.cuerpo]);
  return [...salida.slice(0, fin), ...anadidas, ...salida.slice(fin)];
}

/**
 * La configuración `base` con lo que cambia la plantilla. Conserva el fin de línea de la base.
 * @param {string} base
 * @param {string} plantilla
 * @returns {string}
 */
export function combinarConfig(base, plantilla) {
  const eol = base.includes("\r\n") ? "\r\n" : "\n";
  const lineas = (/** @type {string} */ t) => t.replace(/\r\n/g, "\n").replace(/\n+$/, "").split("\n");
  return `${combinarNivel(lineas(base), lineas(plantilla), 0).join(eol)}${eol}`;
}

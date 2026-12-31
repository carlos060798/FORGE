// @ts-check
/**
 * Lo que `fragua init` admite en su línea de órdenes. Una opción mal escrita no puede ignorarse: la instalación saldría
 * distinta de la pedida sin que nadie se enterara (spec 2026-12-05-recorrido-de-usuario-nuevo, CA-005).
 */

const SIN_VALOR = Object.freeze(["--global", "-g", "--guided", "--ui", "--con-hooks", "--sin-hooks", "--con-mcp", "--comprobar-al-terminar", "--sin-comprobar-al-terminar", "--sin-aislar", "--help", "-h"]);
const CON_VALOR = Object.freeze(["--preset", "--template", "--integracion", "--perfil", "--carpeta-skills", "--modo", "--persona", "--ruta"]);

const DE_ACTUALIZAR = Object.freeze({ sin: SIN_VALOR, con: CON_VALOR });
/** Las demás órdenes que comprueban sus opciones aquí: una mal escrita se ignoraba y la orden hacía otra cosa. */
const POR_ORDEN = /** @type {Record<string, { sin: readonly string[], con: readonly string[] }>} */ (Object.freeze({
  init: { sin: [...SIN_VALOR, "--detalle"], con: CON_VALOR }, update: DE_ACTUALIZAR,
  logs: { sin: [], con: ["--last"] },
  ui: { sin: ["--no-open"], con: ["--port"] },
  abrir: { sin: ["--no-navegador"], con: ["--port", "--cwd"] },
  status: { sin: ["--json", "--detalle"], con: [] },
  mantenimiento: { sin: ["--escribir", "--json"], con: [] },
}));

/** ¿Se comprueban aquí las opciones de esta orden? @param {string} orden */
export const compruebaOpciones = (orden) => Object.hasOwn(POR_ORDEN, orden);

/**
 * La orden conocida que más se parece a la escrita (dos letras de diferencia como mucho), o null.
 * @param {string} escrita @param {string[]} conocidas @returns {string|null}
 */
export function ordenParecida(escrita, conocidas) {
  const distancia = (/** @type {string} */ a, /** @type {string} */ b) => {
    let fila = Array.from({ length: b.length + 1 }, (_, j) => j);
    for (let i = 1; i <= a.length; i++) {
      const nueva = [i];
      for (let j = 1; j <= b.length; j++) nueva[j] = Math.min(fila[j] + 1, nueva[j - 1] + 1, fila[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      fila = nueva;
    }
    return fila[b.length];
  };
  const [mejor] = conocidas.map((o) => ({ o, d: distancia(escrita.toLowerCase(), o) })).filter((x) => x.d <= Math.min(2, Math.floor(x.o.length / 2))).sort((a, b) => a.d - b.d);
  return mejor?.o ?? null;
}

/**
 * El primer argumento que la orden no conoce, o null. El valor de una opción puede ir pegado (`--perfil=completo`) o
 * detrás; si falta o no vale, lo dice quien lee esa opción.
 * @param {string[]} args  lo que sigue a `init`
 * @param {string} [orden]  otra de las de POR_ORDEN
 * @returns {string|null}
 */
export function argumentoDesconocido(args, orden = "init") {
  const { sin, con } = POR_ORDEN[orden];
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (sin.includes(a)) continue;
    const [nombre, ...pegado] = a.split("=");
    if (!con.includes(nombre)) return a;
    if (pegado.length === 0 && args[i + 1] !== undefined && !args[i + 1].startsWith("-")) i++;
  }
  return null;
}

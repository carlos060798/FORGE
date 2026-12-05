// @ts-check
/**
 * Spec 2026-12-04-pruebas-sin-residuos, CA-003-01. Se importa ANTES que nada en los archivos de prueba que muchas
 * carpetas dejan: desde ese momento la zona temporal del archivo (y la de los procesos que lance con su entorno) es una
 * carpeta propia, que se borra al terminar. Mismo borrado que `scripts/pruebas.mjs`: solo esa carpeta, sin seguir
 * enlaces. Si el proceso se mata a la fuerza, la carpeta queda.
 */
import { tmpdir } from "node:os";
import { borrarCarpetaDeEjecucion, crearCarpetaDeEjecucion, entornoDeEjecucion } from "../scripts/pruebas.mjs";

const base = tmpdir();
const propia = crearCarpetaDeEjecucion(base);
// El borrado se registra antes de nada: si lo que sigue fallara, la carpeta no se quedaría
process.on("exit", () => {
  const { restos } = borrarCarpetaDeEjecucion(propia, base);
  if (restos.length > 0) process.stderr.write(`[pruebas] quedó sin borrar parte de ${propia} (${restos.length})\n`);
});

// Se quita antes de poner: alguna prueba envuelve el entorno del proceso y no admite redefinir una variable que ya está
for (const [k, v] of Object.entries(entornoDeEjecucion({}, propia))) { delete process.env[k]; process.env[k] = v; }

// @ts-check
/**
 * opciones-generador.mjs — Línea de órdenes común de los guiones `generar-*.mjs`: sin argumentos escriben, con `--verificar` solo
 * comprueban y cualquier otra cosa termina sin escribir nada (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-006-01).
 * Una opción mal tecleada no puede acabar reescribiendo carpetas generadas.
 */

/**
 * @param {string} guion  nombre del archivo, para la ayuda
 * @param {readonly string[]} [argv]
 * @returns {{ verificar: boolean }}  con `--help` o una opción desconocida el proceso termina aquí
 */
export function leerOpcionesDeGenerador(guion, argv = process.argv.slice(2)) {
  const uso = `Uso: node scripts/${guion} [--verificar]\n  sin opciones   escribe lo generado\n  --verificar    no escribe; sale con 1 si lo que hay en disco no es lo que se generaría`;
  if (argv.length === 1 && (argv[0] === '--help' || argv[0] === '-h')) {
    console.log(uso);
    process.exit(0);
  }
  const desconocidas = argv.filter((a) => a !== '--verificar');
  if (desconocidas.length) {
    console.error(`Opción desconocida: ${desconocidas.join(' ')}. No se escribió nada.\n${uso}`);
    process.exit(2);
  }
  return { verificar: argv.includes('--verificar') };
}

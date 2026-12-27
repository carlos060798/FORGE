// Solo pruebas (E1-12): `desinstalar --confirmar` con una persona simulada por inyección, la misma que usan las pruebas de
// aprobación. Se ejecuta como proceso aparte en la carpeta del proyecto. Argumento: la ruta de cli/comandos/desinstalar.js.
import { pathToFileURL } from "node:url";

const { cmdDesinstalar } = await import(pathToFileURL(process.argv[2]).href);
process.exitCode = await cmdDesinstalar(["--confirmar"], {
  stdin: { isTTY: true }, stdout: { isTTY: true }, env: {}, codigo: "QX7K", leerLinea: async () => "QX7K",
});

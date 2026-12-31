/**
 * `fragua comprobar` en un proceso propio con una persona simulada (terminal y código). SOLO para pruebas: la orden real no
 * tiene forma de saltarse la confirmación. PERSONA=no quita el terminal; PERSONA=mal teclea otro código.
 */
import { cmdComprobar } from "../../cli/verificar.js";
import { DockerCli } from "../../core/sandbox/docker-cli.js";

const modo = process.env.PERSONA ?? "si";
const tty = { isTTY: modo !== "no" };
const env = { FRAGUA_AGENTE: process.env.FRAGUA_AGENTE, CI: process.env.EN_CI };
const eleccion = process.env.ELECCION;
const real = eleccion === "real" ? (await import("../../cli/comandos/eleccion-de-la-spec.js")).eleccionDeLaSpec : null;
const sinDocker = new DockerCli({ ejecutar: async () => ({ code: null, stdout: "", stderr: "", timedOut: false, error: "spawn docker ENOENT" }) });
process.exitCode = await cmdComprobar(process.argv.slice(2), {
  cli: sinDocker,
  quienAcepta: { stdin: tty, stdout: tty, stderr: { ...tty, write: (t) => process.stderr.write(t) }, env, codigo: "ABCDEF", leerLinea: async () => (modo === "mal" ? "ZZZZZZ" : "ABCDEF") },
  ...(eleccion ? { eleccionDeLaSpec: real ?? (() => { if (eleccion === "lanza") throw new Error("la aprobación no es vigente"); return { nivel: eleccion }; }) } : {}),
});

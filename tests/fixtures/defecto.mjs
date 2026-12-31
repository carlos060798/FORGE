/**
 * `fragua defecto` en un proceso propio con una persona simulada (terminal y código) y sin Docker. SOLO para pruebas: la orden real
 * no tiene forma de saltarse la confirmación. PERSONA=no quita el terminal; PERSONA=mal teclea otro código.
 */
import { cmdDefecto } from "../../cli/comandos/defecto.js";
import { DockerCli } from "../../core/sandbox/docker-cli.js";

const modo = process.env.PERSONA ?? "si";
const tty = { isTTY: modo !== "no" };
process.exitCode = await cmdDefecto(process.argv.slice(2), {
  cli: new DockerCli({ ejecutar: async () => ({ code: null, stdout: "", stderr: "", timedOut: false, error: "spawn docker ENOENT" }) }),
  persona: { stdin: tty, stdout: tty, stderr: { ...tty, write: (t) => process.stderr.write(t) }, env: { FRAGUA_AGENTE: process.env.FRAGUA_AGENTE }, codigo: "ABCDEF", leerLinea: async () => (modo === "mal" ? "ZZZZZZ" : "ABCDEF") },
  ...(process.env.ELECCION ? { eleccionDeLaSpec: () => ({ nivel: process.env.ELECCION }) } : {}),
});

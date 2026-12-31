// @ts-check
/**
 * `forge verificar` con un Docker falso: el mismo código de cli/verificar.js y core/verificar, y el mismo
 * SandboxRunner. Lo único que cambia es el proceso `docker`: «el contenedor» es `node --test` en la copia.
 * Solo sirve con proyectos de prueba cuyo código escribe el propio test.
 *
 * Variables:
 *   FALSO_REGISTRO       archivo JSONL donde se anota cada llamada a «docker»
 *   FALSO_ORDEN=comprobar   ejecuta `fragua comprobar` en lugar de `fragua verificar`
 *   FALSO_SIN_DOCKER=1   `docker version` falla (Docker no disponible)
 *   FALSO_CODIGO         el contenedor termina con este código sin ejecutar nada (p. ej. 5)
 *   FALSO_SALIDA         texto que el contenedor escribe en la salida estándar con FALSO_CODIGO
 *   FALSO_PERSONA=1      quien ejecuta tiene un terminal y teclea bien el código (FALSO_PERSONA=mal: lo teclea mal)
 *   FALSO_AGENTE         con FALSO_PERSONA, el agente que se declara en el entorno
 *   FALSO_AGOTAR         texto: una ejecución cuyo comando lo contenga termina por tiempo agotado
 */

import { appendFileSync, existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { cmdComprobar, cmdVerificar } from "../../cli/verificar.js";
import { DockerCli } from "../../core/sandbox/docker-cli.js";

const registro = process.env.FALSO_REGISTRO;
const anotar = (/** @type {Record<string, unknown>} */ e) => { if (registro) appendFileSync(registro, JSON.stringify({ pid: process.pid, ...e }) + "\n", "utf8"); };

/** Lo que haría `npm test`: los archivos y opciones de un script «node --test …», si los tiene. @param {string} copia */
function delScript(copia) {
  let partes = [];
  try { partes = String(JSON.parse(readFileSync(join(copia, "package.json"), "utf8")).scripts.test).split(" "); } catch { /* sin script */ }
  const [node, prueba, ...resto] = partes;
  return node === "node" && prueba === "--test" && resto.every((p) => p.startsWith("--test-") || (/\.[cm]?js$/.test(p) && existsSync(join(copia, p)))) ? ["--test", ...resto] : ["--test"];
}

/** @type {import("../../core/sandbox/docker-cli.js").Ejecutor} */
const ejecutar = (args) => new Promise((resolver) => {
  const base = { code: 0, stdout: "", stderr: "", timedOut: false };
  if (args[0] !== "run") {
    anotar({ orden: args[0], args });
    if (args[0] === "version" && process.env.FALSO_SIN_DOCKER === "1") return resolver({ ...base, code: 1, stderr: "Cannot connect to the Docker daemon" });
    return resolver({ ...base, stdout: args[0] === "version" ? "0.0.0-falso\n" : "" });
  }
  // La sonda de lectura de la copia (E-03) no es una ejecución de pruebas: aquí la copia siempre se lee
  const nombre = String(args[args.indexOf("--name") + 1]);
  if (nombre.endsWith("-sonda")) { anotar({ orden: "sonda", nombre }); return resolver({ ...base }); }
  const montaje = String(args[args.indexOf("--mount") + 1]);
  const copia = /source=(.*),target=/.exec(montaje)?.[1] ?? "";
  anotar({ orden: "run", copia, nombre: args[args.indexOf("--name") + 1] });
  // FALSO_AGOTAR: si el comando contiene este texto, «el contenedor» no termina a tiempo (timedOut)
  if (process.env.FALSO_AGOTAR && args.slice(args.indexOf("--entrypoint")).some((a) => String(a).includes(process.env.FALSO_AGOTAR ?? ""))) {
    return resolver({ ...base, code: null, timedOut: true });
  }
  if (process.env.FALSO_CODIGO !== undefined) {
    return resolver({ ...base, code: Number(process.env.FALSO_CODIGO), stdout: process.env.FALSO_SALIDA ?? "" });
  }
  const { NODE_TEST_CONTEXT: _omitida, ...env } = process.env;
  const ie = args.indexOf("--entrypoint");
  // Repositorio con varios paquetes: el guion de arranque recibe el paquete y la orden
  const ia = args.indexOf("/opt/fragua/arranque.sh");
  const cwd = ia === -1 ? copia : join(copia, args[ia + 1]);
  const [programa, ...suyos] = ia === -1 ? [args[ie + 1], ...args.slice(ie + 3)] : args.slice(ia + 2);
  const restoNode = ie !== -1 && programa === "node" ? suyos : delScript(cwd);
  const p = spawn(process.execPath, restoNode, { cwd, env, stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  let stdout = "";
  let stderr = "";
  p.stdout.on("data", (d) => { stdout += d; });
  p.stderr.on("data", (d) => { stderr += d; });
  p.on("error", (e) => resolver({ ...base, code: null, error: e.message }));
  p.on("close", (code) => resolver({ ...base, code, stdout, stderr }));
});

const tty = { isTTY: true, write: (/** @type {string} */ t) => process.stderr.write(t) };
const quienAcepta = process.env.FALSO_PERSONA ? { stdin: tty, stdout: tty, stderr: tty, env: { FRAGUA_AGENTE: process.env.FALSO_AGENTE }, codigo: "ABC234", leerLinea: async () => (process.env.FALSO_PERSONA === "mal" ? "NADA" : "abc234") } : undefined;

(process.env.FALSO_ORDEN === "comprobar" ? cmdComprobar : cmdVerificar)(process.argv.slice(2), { cli: new DockerCli({ ejecutar }), quienAcepta })
  .then((codigo) => { process.exitCode = codigo; })
  .catch((e) => { console.error(e); process.exitCode = 70; });

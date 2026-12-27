// @ts-check
import { existsSync } from "node:fs";
import { once } from "node:events";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PLUGIN_DIR, c, aviso, titulo } from "./comun.js";
import { instalado } from "./instalar.js";

export async function cmdUi(args) {
  const portArg  = args.find(a => a === "--port" || a.startsWith("--port="));
  const noOpen   = args.includes("--no-open");
  const textoPuerto = portArg ? portArg.split("=")[1] ?? args[args.indexOf(portArg) + 1] : "3001";
  const port     = Number(textoPuerto);
  if (!/^\d+$/.test(textoPuerto ?? "") || port > 65535) {
    console.log("");
    aviso(`Puerto no válido: ${textoPuerto ?? "(vacío)"}.`, "usa --port con un número entre 0 y 65535 (0 elige uno libre).");
    console.log("");
    process.exit(1);
  }

  // Se arranca siempre el panel del paquete: abrirlo no ejecuta nada que venga con el proyecto. La copia que
  // `init --ui` dejaba en .forge-ui/ no se usa (además no arrancaba: le falta el resto del motor).
  const serverJs = join(PLUGIN_DIR, "ui", "server.js");

  if (!existsSync(serverJs)) {
    console.log("");
    aviso("Esta instalación de Fragua no trae el dashboard.", "reinstala el paquete.");
    console.log("");
    process.exit(1);
  }

  console.log("");
  if (existsSync(join(process.cwd(), ".forge-ui"))) {
    aviso("La copia del panel en .forge-ui/ no se usa: se abre el del paquete instalado.", "puedes borrar esa carpeta.");
  }
  // Importa y arranca el servidor (solo en 127.0.0.1); la dirección se anuncia cuando ya escucha
  const { startServer } = await import(pathToFileURL(serverJs).href);
  const server = startServer(port);
  await once(server, "listening");
  const direccion = server.address();
  const url = `http://127.0.0.1:${typeof direccion === "object" && direccion ? direccion.port : port}`;
  titulo(`Panel abierto en ${url}`);
  console.log("  Presiona Ctrl+C para detener.");
  console.log("");

  if (!noOpen) {
    // Abrir navegador multiplataforma
    const { platform } = await import("node:os");
    const { spawn }    = await import("node:child_process");
    const { buscarPrograma, entornoDeFiar, rutaDeSistema } = await import("../../core/programas.js");
    const cmds = { win32: [rutaDeSistema("cmd.exe"), ["/c", "start", url]], darwin: [buscarPrograma("open"), [url]], linux: [buscarPrograma("xdg-open"), [url]] };
    const [cmd, cmdArgs] = cmds[platform()] ?? cmds.linux;
    const navegador = cmd ? spawn(cmd, cmdArgs, { env: entornoDeFiar(), stdio: "ignore", detached: true }) : null;
    if (navegador === null) aviso("No se pudo abrir el navegador.", `abre ${url} a mano.`);
    navegador?.on("error", () => aviso("No se pudo abrir el navegador.", `abre ${url} a mano.`));
    navegador?.unref();
  }
}

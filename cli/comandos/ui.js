// @ts-check
import { existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { PLUGIN_DIR, c, aviso, titulo } from "./comun.js";
import { instalado } from "./instalar.js";

export async function cmdUi(args) {
  const portArg  = args.find(a => a.startsWith("--port"));
  const noOpen   = args.includes("--no-open");
  const port     = portArg
    ? parseInt(portArg.split("=")[1] ?? args[args.indexOf(portArg) + 1] ?? "3001", 10)
    : 3001;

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
  titulo(`Iniciando Fragua Dashboard en http://localhost:${port}`);
  console.log("  Presiona Ctrl+C para detener.");
  console.log("");

  // Importa y arranca el servidor
  const { startServer } = await import(pathToFileURL(serverJs).href);
  startServer(port);

  if (!noOpen) {
    const url = `http://localhost:${port}`;
    // Abrir navegador multiplataforma
    const { platform } = await import("node:os");
    const { spawn }    = await import("node:child_process");
    const cmds = { win32: ["cmd", ["/c", "start", url]], darwin: ["open", [url]], linux: ["xdg-open", [url]] };
    const [cmd, cmdArgs] = cmds[platform()] ?? cmds.linux;
    spawn(cmd, cmdArgs, { stdio: "ignore", detached: true }).unref();
  }
}

// @ts-check
import { spawn } from "node:child_process";
import { buscarPrograma, entornoDeFiar, rutaDeSistema } from "../../core/programas.js";

/**
 * Abre una dirección de este equipo en el navegador de la persona. No espera a que se cierre.
 * @param {string} url  ya comprobada: `http(s)://` de este equipo, sin caracteres que el intérprete de Windows entienda
 * @param {(e: unknown) => void} siFalla
 */
export function abrirNavegador(url, siFalla) {
  if (!/^https?:\/\/[\w.-]+(:\d+)?(\/[\w\-./~]*)?$/.test(url)) return siFalla(new Error("dirección no admitida"));
  const cmds = { win32: [rutaDeSistema("cmd.exe"), ["/c", "start", url]], darwin: [buscarPrograma("open"), [url]], linux: [buscarPrograma("xdg-open"), [url]] };
  const [cmd, args] = /** @type {[string|null, string[]]} */ (cmds[/** @type {keyof typeof cmds} */ (process.platform)] ?? cmds.linux);
  if (!cmd) return siFalla(new Error("no hay con qué abrirlo"));
  const navegador = spawn(cmd, args, { env: entornoDeFiar(), stdio: "ignore", detached: true, windowsHide: true });
  navegador.on("error", siFalla);
  navegador.unref();
}

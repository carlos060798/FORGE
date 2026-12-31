/**
 * suscripcion-provider.js — Construir con la suscripción de la herramienta de código (experimental; ADR-80)
 *
 * Fragua no toca credenciales ni habla con la API: lanza el programa OFICIAL de la herramienta, ya instalado y con la sesión que la
 * persona abrió, le manda el texto por la entrada estándar y lee su respuesta. Solo se usa si la persona lo elige; nunca se detecta solo.
 *
 * El programa lanzado es un agente, así que aquí se le quita todo lo que no sea responder: sin herramientas, sin extensiones, sin los
 * ajustes del proyecto, en una carpeta temporal vacía y solo con las variables de entorno que necesita para arrancar y hallar su sesión
 * (ni claves de API, con las que cobraría por uso, ni credenciales de otros servicios).
 *
 * El consumo no se mide en dinero. Se cuenta en llamadas y tokens, con un tope por proyecto y día que se comprueba aquí, antes de cada
 * llamada, y se anota fuera del proyecto (consumo-suscripcion.js).
 */

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { LlmProvider } from './provider-interface.js';
import { modeloDeNivel } from './niveles.js';
import { ErrorProgramaAusente, ErrorSuscripcionSinPermiso } from './errores.js';
import { suscripcionPermitida, topesConcedidos } from './permiso-suscripcion.js';
import { usarTopesConcedidos } from '../libro-costos.js';
import { apartarLlamada, anotarTokens } from './consumo-suscripcion.js';
import { leerVariable } from '../entorno.js';
import { MAX_TOKENS_DE_SALIDA } from '../gasto/reservas.js';
import { esRecuentoValido } from '../precio-llamada.js';
import { carpetaDeFiar, entornoDeFiar, rutaDeSistema } from '../programas.js';

const MAX_SALIDA = 20 * 1024 * 1024;
/** Lo que un programa necesita para arrancar y hallar su sesión. Todo lo demás se queda fuera. */
const HEREDABLES = new Set(['PATH', 'PATHEXT', 'SYSTEMROOT', 'SYSTEMDRIVE', 'WINDIR', 'COMSPEC', 'TEMP', 'TMP', 'TMPDIR', 'HOME', 'USERPROFILE',
  'HOMEDRIVE', 'HOMEPATH', 'APPDATA', 'LOCALAPPDATA', 'PROGRAMDATA', 'PROGRAMFILES', 'PROGRAMFILES(X86)', 'LANG', 'LC_ALL', 'LC_CTYPE', 'TERM',
  'SHELL', 'USER', 'USERNAME', 'LOGNAME', 'XDG_CONFIG_HOME', 'XDG_CACHE_HOME', 'XDG_DATA_HOME', 'XDG_STATE_HOME', 'XDG_RUNTIME_DIR',
  'SSL_CERT_FILE', 'NODE_EXTRA_CA_CERTS', 'HTTP_PROXY', 'HTTPS_PROXY', 'NO_PROXY',
  // E1-16 (121 R6): las que faltaban para que el programa arranque y halle su sesión en Windows y el llavero en Linux.
  // Riesgo aceptado y escrito (ADR-80): los intermediarios de red y NODE_EXTRA_CA_CERTS pasan, y quien fije el entorno puede desviar la sesión
  'PROGRAMW6432', 'COMMONPROGRAMFILES', 'COMMONPROGRAMFILES(X86)', 'PROCESSOR_ARCHITECTURE', 'USERDOMAIN', 'DBUS_SESSION_BUS_ADDRESS']);
/** E1-16 (121 R7): tiempo máximo propio de una llamada, aunque quien llama no pase señal. */
export const TIEMPO_MAX_MS = 15 * 60 * 1000;
/** Margen sobre lo que espera quien llama: corta primero su señal. */
const GRACIA_MS = 5_000;
/** Tokens aproximados de lo enviado, para contar una llamada cortada de la que no llega el consumo. */
const estimados = (/** @type {{ systemPrompt?: string, userPrompt: string }} */ p) => Math.ceil((String(p.systemPrompt ?? '').length + String(p.userPrompt ?? '').length) / 3);
/** Nombre de modelo que significa «el que la herramienta use por defecto». */
const PREDETERMINADO = 'predeterminado';

/** Un guion de Node se ejecuta con este mismo Node; lo demás, tal cual (sin intérprete de órdenes). */
const comoOrden = (/** @type {string} */ ruta) => (/\.(c|m)?js$/i.test(ruta) ? { orden: process.execPath, previos: [ruta] } : { orden: ruta, previos: [] });

const esArchivo = (/** @type {string} */ ruta) => { try { return fs.statSync(ruta).isFile(); } catch { return false; } };

/**
 * Busca el programa en el PATH del usuario. No cuentan una entrada relativa, node_modules/.bin ni nada del proyecto o del
 * repositorio que lo contiene (core/programas.js), tampoco por un enlace: el proyecto puede ser ajeno y no debe poder poner su propio
 * «programa». En Windows, la envoltura `.cmd` de npm se sustituye por el guion que envuelve.
 * @param {string} nombre @param {string} guionDelPaquete @param {Record<string, string|undefined>} env @param {string} cwd
 */
function enElPath(nombre, guionDelPaquete, env, cwd) {
  const deFiar = carpetaDeFiar(cwd);
  const entradas = String(env.PATH ?? env.Path ?? '').split(path.delimiter).filter((d) => d && deFiar(d));
  // El propio archivo puede ser un enlace: también cuenta dónde está de verdad
  const vale = (/** @type {string} */ ruta) => { try { return esArchivo(ruta) && deFiar(path.dirname(fs.realpathSync.native(ruta))); } catch { return false; } };
  for (const dir of entradas) {
    if (process.platform !== 'win32') {
      if (vale(path.join(dir, nombre))) return path.join(dir, nombre);
      continue;
    }
    if (vale(path.join(dir, `${nombre}.exe`))) return path.join(dir, `${nombre}.exe`);
    if (esArchivo(path.join(dir, `${nombre}.cmd`))) {
      const guion = path.join(dir, 'node_modules', ...guionDelPaquete.split('/'));
      if (vale(guion)) return guion;
    }
  }
  return null;
}

/** El programa que trae la extensión de Claude Code para el editor (no queda en el PATH). @param {string} casa */
function deLaExtension(casa) {
  const base = path.join(casa, '.vscode', 'extensions');
  let carpetas;
  try { carpetas = fs.readdirSync(base).filter((d) => d.startsWith('anthropic.claude-code-')); } catch { return null; }
  carpetas.sort((a, b) => b.localeCompare(a, 'en', { numeric: true }));
  for (const d of carpetas) {
    const ruta = path.join(base, d, 'resources', 'native-binary', process.platform === 'win32' ? 'claude.exe' : 'claude');
    if (esArchivo(ruta)) return ruta;
  }
  return null;
}

class ProveedorPorSuscripcion extends LlmProvider {
  /** Nombre del programa oficial. @returns {string} */
  get orden() { return ''; }
  /** @returns {string} */
  get guionDelPaquete() { return ''; }
  /** Variable del usuario, sin prefijo. @returns {string} */
  get variableDelPrograma() { return ''; }
  /** @returns {Record<string, string>} */
  get alias() { return {}; }
  /** Variables propias del programa (su carpeta de ajustes, su sesión). @returns {string[]} */
  get variablesPropias() { return []; }

  /** @param {{ modelos?: Record<string, string>, env?: Record<string, string|undefined>, cwd?: string, casa?: string, tiempoMaxMs?: number }} [config] */
  constructor(config = {}) {
    super();
    this.modelos = config.modelos ?? {};
    this.env = config.env ?? process.env;
    this.cwd = config.cwd ?? process.cwd();
    this.casa = config.casa ?? os.homedir();
    this.tiempoMaxMs = Number.isFinite(config.tiempoMaxMs) && /** @type {number} */ (config.tiempoMaxMs) > 0 ? /** @type {number} */ (config.tiempoMaxMs) : TIEMPO_MAX_MS;
  }

  get esSuscripcion() { return true; }

  /** Ruta del programa oficial, o `null`. Manda la variable; nunca un archivo de dentro del proyecto ni un `.cmd`/`.bat`. */
  programa() {
    const fijado = leerVariable(this.variableDelPrograma, this.env);
    if (fijado) {
      const sirve = esArchivo(fijado) && !/\.(cmd|bat)$/i.test(fijado) && carpetaDeFiar(this.cwd)(path.dirname(path.resolve(fijado)));
      return sirve ? fijado : null;
    }
    return enElPath(this.orden, this.guionDelPaquete, this.env, this.cwd);
  }

  /** Lo usa la puerta de `fragua run`: falta el programa antes de empezar, no a mitad de una tarea. */
  async clienteConClave() {
    if (!suscripcionPermitida(this.cwd, this.nombre, this.env)) throw new ErrorSuscripcionSinPermiso(this.nombre);
    // E1-12: los topes que la persona fijó en su terminal para este proyecto son la base; una variable solo los baja
    usarTopesConcedidos(topesConcedidos(this.cwd, this.env));
    const ruta = this.programa();
    if (!ruta) throw new ErrorProgramaAusente(this.nombre, this.orden, `FRAGUA_${this.variableDelPrograma}`);
    return ruta;
  }

  /** @param {string} alias */
  resolveModelId(alias) { return modeloDeNivel(alias, this.modelos, this.alias); }

  /** El PATH, sin las carpetas del proyecto ni node_modules/.bin: el programa y lo que él lance buscan ahí. Solo lo de la lista: nada de claves de otros servicios, ni lo que cambia la vía de cobro o delata una sesión exterior. */
  entornoLimpio() {
    const propias = new Set(this.variablesPropias);
    return Object.fromEntries(Object.entries(entornoDeFiar(this.cwd, this.env)).filter(([k]) => HEREDABLES.has(k.toUpperCase()) || propias.has(k.toUpperCase())));
  }

  /** @param {{ model: string, systemPrompt?: string, userPrompt: string, signal?: AbortSignal, tiempoMs?: number }} peticion */
  async complete(peticion) {
    await this.clienteConClave();
    const enviados = estimados(peticion);
    const apartado = apartarLlamada(this.cwd, this.nombre, this.env, enviados + MAX_TOKENS_DE_SALIDA);
    let r;
    try { r = await this.responder(peticion); } catch (e) {
      // Cortada o fallida: la llamada ya se contó; también lo que se envió, que pudo gastar cupo. Si el programa no llegó a
      // arrancar no se envió nada
      const sinArrancar = typeof /** @type {any} */ (e)?.syscall === 'string' && /** @type {any} */ (e).syscall.startsWith('spawn');
      try { anotarTokens(this.cwd, this.env, sinArrancar ? 0 : enviados, apartado); } catch { /* no tapa el motivo del corte */ }
      throw e;
    }
    // Sin el consumo del proveedor se cuenta lo estimado, nunca cero
    const entrada = esRecuentoValido(r.inputTokens) ? r.inputTokens : enviados;
    const salida = esRecuentoValido(r.outputTokens) ? r.outputTokens : estimados({ userPrompt: r.output });
    anotarTokens(this.cwd, this.env, entrada + salida + (r.cacheCreationTokens ?? 0) + (r.cacheReadTokens ?? 0), apartado);
    return r;
  }

  /** @param {{ model: string, systemPrompt?: string, userPrompt: string, signal?: AbortSignal, tiempoMs?: number }} _peticion @returns {Promise<{ output: string, inputTokens?: number, outputTokens?: number, cacheCreationTokens?: number, cacheReadTokens?: number }>} */
  async responder(_peticion) { throw new Error('Sin implementar'); }

  /** @param {string[]} args @param {string} entrada @param {string} dir @param {AbortSignal} [signal] @param {number} [tiempoMs] @returns {Promise<{ codigo: number|null, salida: string, errores: string }>} */
  async ejecutar(args, entrada, dir, signal, tiempoMs) {
    const corte = Math.max(this.tiempoMaxMs, tiempoMs ? tiempoMs + GRACIA_MS : 0);
    const ruta = await this.clienteConClave();
    const { orden, previos } = comoOrden(ruta);
    return new Promise((resolve, reject) => {
      const abortada = () => Object.assign(new Error('The operation was aborted'), { name: 'AbortError', code: 'ABORT_ERR', cause: signal?.reason });
      if (signal?.aborted) { reject(abortada()); return; }
      const hijo = spawn(orden, [...previos, ...args], { cwd: dir, env: this.entornoLimpio(), windowsHide: true });
      let salida = '';
      let errores = '';
      hijo.stdout.setEncoding('utf8').on('data', (d) => { salida += d; if (salida.length > MAX_SALIDA) hijo.kill(); });
      hijo.stderr.setEncoding('utf8').on('data', (d) => { errores = (errores + d).slice(-2000); });
      // Tiempo máximo propio: se mata el programa y, en Windows, todo su árbol (los nietos no mueren con kill)
      let cortado = false;
      const matar = () => {
        if (process.platform === 'win32' && hijo.pid) { try { spawn(rutaDeSistema('taskkill.exe'), ['/T', '/F', '/PID', String(hijo.pid)], { windowsHide: true, stdio: 'ignore' }); } catch { hijo.kill(); } }
        else hijo.kill('SIGKILL');
      };
      const reloj = setTimeout(() => { cortado = true; matar(); }, corte);
      // Con la señal de quien llama también se mata el árbol, y no se contesta hasta que el programa ha salido: en Windows
      // la carpeta de la llamada no se puede borrar mientras sea la suya
      signal?.addEventListener('abort', matar, { once: true });
      const fin = () => { clearTimeout(reloj); signal?.removeEventListener('abort', matar); };
      hijo.on('error', (e) => { fin(); reject(e); });
      hijo.on('close', (codigo) => {
        fin();
        if (signal?.aborted) reject(abortada());
        else if (cortado) reject(Object.assign(new Error(`«${this.orden}» no respondió en ${Math.round(corte / 1000)} s: se detuvo el programa. La llamada cuenta para el tope del día. El tiempo se cambia con llm.timeout_s en .sdd/sdd.config.yaml.`), { porTiempo: true }));
        else resolve({ codigo, salida, errores });
      });
      hijo.stdin.on('error', () => { /* el programa salió sin leer: lo cuenta el código de salida */ });
      hijo.stdin.end(entrada);
    });
  }

  /** Carpeta vacía para cada llamada, borrada al terminar. @template T @param {(dir: string) => Promise<T>} trabajo @returns {Promise<T>} */
  async enCarpetaVacia(trabajo) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fragua-suscripcion-'));
    // Si aún queda un proceso dentro, una carpeta temporal sin borrar no debe tapar el resultado de la llamada
    try { return await trabajo(dir); } finally { try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 100 }); } catch { /* queda en la zona temporal */ } }
  }
}

export class SuscripcionClaudeProvider extends ProveedorPorSuscripcion {
  get nombre() { return 'suscripcion-claude'; }
  get orden() { return 'claude'; }
  get guionDelPaquete() { return '@anthropic-ai/claude-code/cli.js'; }
  get variableDelPrograma() { return 'CLAUDE_BIN'; }
  get alias() { return { opus: 'opus', sonnet: 'sonnet', haiku: 'haiku' }; }
  get variablesPropias() { return ['CLAUDE_CONFIG_DIR', 'CLAUDE_CODE_OAUTH_TOKEN', 'CLAUDE_CODE_GIT_BASH_PATH']; }

  programa() {
    if (leerVariable(this.variableDelPrograma, this.env)) return super.programa();
    return super.programa() ?? deLaExtension(this.casa);
  }

  /** @param {{ model: string, systemPrompt?: string, userPrompt: string, signal?: AbortSignal, tiempoMs?: number }} peticion */
  async responder({ model, systemPrompt, userPrompt, signal, tiempoMs }) {
    const modelo = this.resolveModelId(model);
    return this.enCarpetaVacia(async (dir) => {
      const sistema = path.join(dir, 'sistema.txt');
      fs.writeFileSync(sistema, systemPrompt ?? '');
      const { codigo, salida, errores } = await this.ejecutar([
        '-p', '--output-format', 'json', '--model', modelo, '--system-prompt-file', sistema,
        '--tools', '', '--strict-mcp-config', '--safe-mode', '--disable-slash-commands', '--no-session-persistence',
      ], userPrompt, dir, signal, tiempoMs);
      let r;
      try { r = JSON.parse(salida); } catch { throw new Error(`Claude Code salió con código ${codigo} sin una respuesta legible: ${(errores || salida).slice(0, 300)}`); }
      if (codigo !== 0 || r.is_error || typeof r.result !== 'string') throw new Error(`Claude Code no respondió: ${String(r.result ?? errores).slice(0, 300)}`);
      const u = r.usage ?? {};
      return {
        output: r.result,
        inputTokens: u.input_tokens,
        outputTokens: u.output_tokens,
        cacheCreationTokens: u.cache_creation_input_tokens ?? 0,
        cacheReadTokens: u.cache_read_input_tokens ?? 0,
      };
    });
  }
}

export class SuscripcionCodexProvider extends ProveedorPorSuscripcion {
  get nombre() { return 'suscripcion-codex'; }
  get orden() { return 'codex'; }
  get guionDelPaquete() { return '@openai/codex/bin/codex.js'; }
  get variableDelPrograma() { return 'CODEX_BIN'; }
  get alias() { return { opus: PREDETERMINADO, sonnet: PREDETERMINADO, haiku: PREDETERMINADO }; }
  get variablesPropias() { return ['CODEX_HOME']; }

  /** @param {{ model: string, systemPrompt?: string, userPrompt: string, signal?: AbortSignal, tiempoMs?: number }} peticion */
  async responder({ model, systemPrompt, userPrompt, signal, tiempoMs }) {
    const modelo = this.resolveModelId(model);
    // Si una versión del programa no conoce alguno de estos nombres, falla y se dice: no se sigue con herramientas activas
    const sinHerramientas = ['shell_tool', 'unified_exec', 'apps', 'plugins', 'browser_use', 'in_app_browser', 'computer_use', 'view_image', 'image_generation', 'multi_agent']
      .flatMap((f) => ['--disable', f]);
    return this.enCarpetaVacia(async (dir) => {
      const { codigo, salida, errores } = await this.ejecutar([
        'exec', '--json', '--sandbox', 'read-only', '--skip-git-repo-check', '--ephemeral', '--ignore-user-config', '--ignore-rules',
        ...sinHerramientas, ...(modelo === PREDETERMINADO ? [] : ['-m', modelo]), '-',
      ], `${systemPrompt ?? ''}\n\nResponde solo con el texto pedido: no ejecutes órdenes ni leas archivos.\n\n${userPrompt}`, dir, signal, tiempoMs);
      let texto = /** @type {string|null} */ (null);
      let uso = /** @type {Record<string, number>|null} */ (null);
      for (const linea of salida.split('\n')) {
        let e;
        try { e = JSON.parse(linea); } catch { continue; }
        if (e?.type === 'item.completed' && e.item?.type === 'agent_message') texto = e.item.text;
        if (e?.type === 'turn.completed') uso = e.usage ?? {};
      }
      if (codigo !== 0 || typeof texto !== 'string') throw new Error(`Codex salió con código ${codigo} sin respuesta: ${(errores || salida).slice(-300)}`);
      const cache = uso?.cached_input_tokens ?? 0;
      return {
        output: texto,
        inputTokens: typeof uso?.input_tokens === 'number' ? Math.max(0, uso.input_tokens - cache) : undefined,
        outputTokens: uso?.output_tokens,
        cacheCreationTokens: 0,
        cacheReadTokens: cache,
      };
    });
  }
}

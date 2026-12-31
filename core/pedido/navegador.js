// @ts-check
/**
 * navegador.js — Un navegador ya instalado, sin ventana, para mirar la aplicación de la persona como la miraría ella
 *
 * Sin dependencias y sin puerto de depuración: se le habla por dos tuberías que solo comparten Fragua y él
 * (`--remote-debugging-pipe`), así que ningún otro programa puede entrar, y si Fragua desaparece el navegador se cierra solo.
 * Usa un perfil temporal que se borra: nunca el de la persona, ni sus sesiones, ni sus contraseñas.
 *
 * No sale del equipo, por tres caminos: cada petición se revisa antes de hacerse, ningún nombre de internet se resuelve y todo lo
 * que no sea este equipo va a un intermediario que no existe. Nunca se le quita su propio aislamiento (`--no-sandbox`).
 */

import { spawn, spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readdirSync, realpathSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { buscarPrograma, entornoDeFiar, rutaDeSistema } from '../programas.js';
import { anotarEnMarcha, entornoSinCredenciales, terminarArbol } from '../sandbox/runner-local.js';

const WINDOWS = process.platform === 'win32';
const ESPERA_ORDEN_MS = 15_000;
/** Abrirlo la primera vez en un equipo lento o cargado tarda bastante más que contestar una orden. */
const ESPERA_ARRANQUE_MS = 45_000;
/** Memoria que puede usar el código de la página, en MB. */
const MEMORIA_MB = 512;
const EDAD_PERFIL_VIEJO_MS = 60 * 60_000;
/** Un mensaje del navegador más grande que esto no es una captura normal. */
const MAX_MENSAJE = 64 * 1024 * 1024;

export class ErrorNavegador extends Error {}

/**
 * El primero que haya: Chrome, Edge o Chromium, en su carpeta de instalación o en una carpeta de fiar del PATH. Null si no hay.
 * @param {string} proyecto  de él no se toma ningún programa
 * @param {{ plataforma?: string, env?: NodeJS.ProcessEnv }} [o] @returns {{ nombre: string, ruta: string }|null}
 */
export function buscarNavegadorInstalado(proyecto, o = {}) {
  const plataforma = o.plataforma ?? process.platform;
  const env = o.env ?? process.env;
  /** @type {[string, string][]} */ const fijas = [];
  if (plataforma === 'win32') {
    for (const base of [env.ProgramFiles, env['ProgramFiles(x86)'], env.LOCALAPPDATA]) {
      if (!base) continue;
      fijas.push(['Chrome', join(base, 'Google', 'Chrome', 'Application', 'chrome.exe')], ['Edge', join(base, 'Microsoft', 'Edge', 'Application', 'msedge.exe')], ['Chromium', join(base, 'Chromium', 'Application', 'chrome.exe')]);
    }
  } else if (plataforma === 'darwin') {
    for (const base of ['/Applications', join(homedir(), 'Applications')]) {
      fijas.push(['Chrome', join(base, 'Google Chrome.app/Contents/MacOS/Google Chrome')], ['Edge', join(base, 'Microsoft Edge.app/Contents/MacOS/Microsoft Edge')], ['Chromium', join(base, 'Chromium.app/Contents/MacOS/Chromium')]);
    }
  }
  const fija = fijas.find(([, r]) => existsSync(r));
  if (fija) return { nombre: fija[0], ruta: fija[1] };
  if (plataforma === 'win32') return null;
  for (const [nombre, orden] of [['Chrome', 'google-chrome-stable'], ['Chrome', 'google-chrome'], ['Chromium', 'chromium'], ['Chromium', 'chromium-browser'], ['Edge', 'microsoft-edge-stable'], ['Edge', 'microsoft-edge']]) {
    const ruta = buscarPrograma(orden, { proyecto, env });
    if (ruta) return { nombre, ruta };
  }
  return null;
}

/** ¿Es una dirección de este equipo? @param {URL} u */
const esDeEsteEquipo = (u) => /^(?:localhost|127\.0\.0\.1|\[::1\])$/i.test(u.hostname);

/**
 * ¿Puede la página pedir esto? Lo propio, sí. Otro puerto de este equipo, solo si la aplicación es un programa (su servidor de datos
 * puede estar en otro), y nunca como página principal.
 * @param {string} url @param {string} origen  el de la aplicación @param {{ programa: boolean, principal: boolean }} o
 */
export function sePermite(url, origen, o) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.origin === origen) return true;
  if (['data:', 'blob:'].includes(u.protocol)) return !o.principal;
  if (url === 'about:blank' || url === 'about:srcdoc') return true;
  return !o.principal && o.programa && ['http:', 'https:', 'ws:', 'wss:'].includes(u.protocol) && esDeEsteEquipo(u);
}

/** Lo único a lo que se llega sin pasar por el intermediario que no existe. @param {string} origen @param {boolean} programa */
const alcanzable = (origen, programa) => `<-loopback>;${programa ? 'localhost;127.0.0.1;[::1]' : new URL(origen).host}`;

/** @param {string} perfil @param {string} alcance */
const argumentos = (perfil, alcance) => [
  '--headless=new', '--remote-debugging-pipe', `--user-data-dir=${perfil}`, '--no-first-run', '--no-default-browser-check',
  '--proxy-server=http://127.0.0.1:1', `--proxy-bypass-list=${alcance}`,
  '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost , EXCLUDE 127.0.0.1 , EXCLUDE [::1]',
  '--force-webrtc-ip-handling-policy=disable_non_proxied_udp',
  '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--disable-default-apps', '--disable-domain-reliability',
  '--disable-breakpad', '--disable-crash-reporter', '--no-pings', '--metrics-recording-only', '--disable-features=Translate,OptimizationHints,MediaRouter,AutofillServerCommunication,HttpsUpgrades',
  '--password-store=basic', '--use-mock-keychain', '--mute-audio', '--disable-gpu', '--hide-scrollbars', '--lang=es',
  '--renderer-process-limit=1', `--js-flags=--max-old-space-size=${MEMORIA_MB}`, '--window-size=1280,900', 'about:blank',
];

const REMATAR = `
$ErrorActionPreference = 'SilentlyContinue'
for ($i = 0; $i -lt 10; $i++) {
  $quedan = @(Get-CimInstance Win32_Process -Filter ("Name='" + $env:FRAGUA_EJECUTABLE + "'") | Where-Object { $_.CommandLine -and $_.CommandLine.Contains($env:FRAGUA_PERFIL) })
  if ($quedan.Count -eq 0) { exit 0 }
  $quedan | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
  Start-Sleep -Milliseconds 300
}
exit 1`;

/**
 * Windows: un hijo del navegador puede seguir vivo cuando el principal ya no está, y entonces no se llega a él por el padre. Se
 * buscan por el nombre del perfil temporal, que es único: los navegadores de la persona no lo llevan.
 * @param {string} ruta @param {string} perfil
 */
function rematar(ruta, perfil) {
  if (!WINDOWS) return true;
  const r = spawnSync(rutaDeSistema('WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoProfile', '-NonInteractive', '-Command', REMATAR], {
    env: { ...process.env, FRAGUA_PERFIL: basename(perfil), FRAGUA_EJECUTABLE: basename(ruta).replace(/'/g, '') }, windowsHide: true, stdio: 'ignore', timeout: 20_000,
  });
  return r.status === 0;
}

/** @param {string} perfil */
function borrarPerfil(perfil) {
  try { rmSync(perfil, { recursive: true, force: true }); } catch { /* se comprueba abajo */ }
  return !existsSync(perfil);
}

/** Perfiles de una vez en que Fragua se mató a la fuerza y no pudo borrarlos. @param {string} [dir] */
export function barrerPerfilesViejos(dir = tmpdir()) {
  let nombres;
  try { nombres = readdirSync(dir).filter((n) => /^fragua-navegador-[A-Za-z0-9]{6}$/.test(n)); } catch { return; }
  for (const n of nombres) {
    try {
      const st = lstatSync(join(dir, n));
      if (st.isDirectory() && Date.now() - st.mtimeMs > EDAD_PERFIL_VIEJO_MS) rmSync(join(dir, n), { recursive: true, force: true });
    } catch { /* otra vez será */ }
  }
}

/**
 * Abre el navegador. Quien llama ya tiene permiso para enseñar la aplicación.
 * @param {{ ruta: string, cwd: string, url: string, programa: boolean }} o  `url`: la de la aplicación
 * @returns {Promise<Navegador>}
 */
export async function abrirSinVentana(o) {
  barrerPerfilesViejos();
  const perfil = realpathSync.native(mkdtempSync(join(tmpdir(), 'fragua-navegador-')));
  const n = new Navegador(o.ruta, o.cwd, perfil, alcanzable(o.url, o.programa));
  try { await n.orden('Browser.getVersion', {}, undefined, ESPERA_ARRANQUE_MS); } catch (e) {
    await n.cerrar();
    throw new ErrorNavegador(`el navegador no arrancó: ${e instanceof Error ? e.message : e}`);
  }
  return n;
}

export class Navegador {
  /** @type {Map<number, { bien: (v: any) => void, mal: (e: Error) => void }>} */
  #esperan = new Map();
  /** @type {Set<(m: any) => void>} */
  #oyentes = new Set();
  #ultimo = 0;
  #vivo = true;
  /** @type {Buffer[]} */ #trozos = [];
  #bytes = 0;

  /** @param {string} ruta @param {string} cwd @param {string} perfil @param {string} alcance */
  constructor(ruta, cwd, perfil, alcance) {
    this.ruta = ruta;
    this.perfil = perfil;
    const { CI: _ci, ...env } = entornoSinCredenciales(entornoDeFiar(cwd), '');
    this.hijo = spawn(ruta, argumentos(perfil, alcance), { cwd: perfil, env, stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true, detached: !WINDOWS });
    this.marcha = this.hijo.pid ? anotarEnMarcha(this.hijo.pid) : null;
    // Si Fragua sale a mitad, primero se cierra el navegador (marcha) y después se borra el perfil
    this.alSalir = () => { rematar(ruta, perfil); borrarPerfil(perfil); };
    process.on('exit', this.alSalir);
    /** @type {Promise<void>} */
    this.fin = new Promise((r) => {
      const acabar = (/** @type {string} */ motivo) => { this.#terminar(motivo); r(); };
      this.hijo.on('error', (e) => acabar(e.message));
      this.hijo.on('exit', (c) => acabar(`el navegador se cerró${c ? ` (código ${c})` : ''}`));
    });
    this.escribe = /** @type {import('node:stream').Writable} */ (this.hijo.stdio[3]);
    const lee = /** @type {import('node:stream').Readable} */ (this.hijo.stdio[4]);
    this.escribe?.on('error', () => {});
    lee?.on('error', () => {});
    lee?.on('data', (/** @type {Buffer} */ d) => this.#recibir(d));
  }

  /** @param {string} motivo */
  #terminar(motivo) {
    if (!this.#vivo) return;
    this.#vivo = false;
    for (const e of this.#esperan.values()) e.mal(new ErrorNavegador(motivo));
    this.#esperan.clear();
  }

  /** Los mensajes van separados por un byte cero. @param {Buffer} d */
  #recibir(d) {
    for (let i = d.indexOf(0); i !== -1; i = d.indexOf(0)) {
      const entero = Buffer.concat([...this.#trozos, d.subarray(0, i)]).toString('utf8');
      this.#trozos = [];
      this.#bytes = 0;
      d = d.subarray(i + 1);
      let m;
      try { m = JSON.parse(entero); } catch { continue; }
      if (m.id === undefined) { for (const f of this.#oyentes) f(m); continue; }
      const e = this.#esperan.get(m.id);
      this.#esperan.delete(m.id);
      if (m.error) e?.mal(new ErrorNavegador(String(m.error.message))); else e?.bien(m.result);
    }
    if (d.length > 0) { this.#trozos.push(d); this.#bytes += d.length; }
    if (this.#bytes > MAX_MENSAJE) { this.#terminar('el navegador envió demasiados datos'); this.#matar(); }
  }

  /** @param {(m: any) => void} f @returns {() => void} */
  oir(f) { this.#oyentes.add(f); return () => this.#oyentes.delete(f); }

  /** @param {string} metodo @param {object} [params] @param {string} [sesion] @param {number} [ms] @returns {Promise<any>} */
  orden(metodo, params = {}, sesion, ms = ESPERA_ORDEN_MS) {
    if (!this.#vivo) return Promise.reject(new ErrorNavegador('el navegador ya no está abierto'));
    const id = ++this.#ultimo;
    return new Promise((bien, mal) => {
      const reloj = setTimeout(() => { this.#esperan.delete(id); mal(new ErrorNavegador('el navegador no contestó a tiempo')); }, ms);
      const y = (/** @type {(v: any) => void} */ f) => (/** @type {any} */ v) => { clearTimeout(reloj); f(v); };
      this.#esperan.set(id, { bien: y(bien), mal: y(mal) });
      this.escribe.write(`${JSON.stringify({ id, method: metodo, params, ...(sesion ? { sessionId: sesion } : {}) })}\0`);
    });
  }

  /** Una orden cuya respuesta no importa. @param {string} metodo @param {object} params @param {string} [sesion] */
  avisar(metodo, params, sesion) { this.orden(metodo, params, sesion).catch(() => {}); }

  #matar() {
    if (this.hijo.pid && this.marcha && !this.marcha.proceso.cortado && this.hijo.exitCode === null && this.hijo.signalCode === null) {
      this.marcha.proceso.cortado = true;
      terminarArbol(this.hijo.pid);
    }
  }

  /** Cierra el navegador entero y borra su perfil. Nunca lanza. @returns {Promise<{ procesosCerrados: boolean, perfilBorrado: boolean }>} */
  async cerrar() {
    const esperar = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
    if (this.#vivo) {
      this.avisar('Browser.close', {});
      await Promise.race([this.fin, esperar(8_000)]);
      this.#matar();
      await Promise.race([this.fin, esperar(15_000)]);
    }
    if (!WINDOWS && this.hijo.pid) { try { process.kill(-this.hijo.pid, 'SIGKILL'); } catch { /* no queda nadie */ } }
    const procesosCerrados = rematar(this.ruta, this.perfil);
    this.marcha?.soltar();
    this.escribe?.destroy();
    /** @type {any} */ (this.hijo.stdio[4])?.destroy();
    process.off('exit', this.alSalir);
    // Windows tarda un poco en soltar los archivos
    let perfilBorrado = borrarPerfil(this.perfil);
    for (let i = 0; i < 20 && !perfilBorrado; i++) { await esperar(250); perfilBorrado = borrarPerfil(this.perfil); }
    return { procesosCerrados, perfilBorrado };
  }
}

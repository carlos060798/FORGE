// @ts-check
/**
 * recorrer.js — Hace los pasos de un criterio en el navegador y cuenta, sin jerga, qué pasó
 *
 * Tres finales. «comprobado»: todo salió y lo que se comprobó no estaba ya en la pantalla antes de empezar. «no_cumple»: la aplicación
 * no enseña lo que tenía que enseñar. «miralo_tu»: no se puede saber (no se encuentra un botón, la página necesita internet…). En la
 * duda, «miralo_tu»: nunca «comprobado».
 *
 * Cada criterio usa una sesión limpia. «Recargar» sale de la página y vuelve a entrar en la misma dirección: con el botón de recargar,
 * el navegador conserva lo escrito en los campos y parecería guardado.
 */

import { randomBytes } from 'node:crypto';
import { BUSCAR, DIRECCION, TEXTO_A_LA_VISTA } from './en-la-pagina.js';
import { ErrorNavegador, sePermite } from './navegador.js';

export const LIMITES = Object.freeze({ cargaMs: 15_000, textoMs: 8_000, buscarMs: 5_000, reposoMs: 4_000, criterioMs: 90_000 });
const ESENCIALES = new Set(['Document', 'Script', 'XHR', 'Fetch', 'Stylesheet']);

/** @typedef {{ nombre: string, png: Buffer }} Captura */
/** @typedef {{ estado: 'comprobado'|'no_cumple'|'miralo_tu', motivo: string, hecho: string[], capturas: Captura[], bloqueado: string[] }} Recorrido */

const dormir = (/** @type {number} */ ms) => new Promise((r) => setTimeout(r, ms));
const llano = (/** @type {string} */ t) => t.normalize('NFC').replace(/\s+/gu, ' ').trim().toLowerCase();

/** ¿Está el texto, como palabras enteras? «1 tarea» no está en «11 tareas». @param {string} donde @param {string} que */
export function contiene(donde, que) {
  const t = llano(donde);
  const q = llano(que);
  const letra = /[\p{L}\p{N}]/u;
  for (let i = t.indexOf(q); i !== -1; i = t.indexOf(q, i + 1)) {
    const antes = i === 0 ? '' : t[i - 1];
    const despues = t[i + q.length] ?? '';
    if (!(letra.test(antes) && letra.test(q[0])) && !(letra.test(despues) && letra.test(q[q.length - 1]))) return true;
  }
  return false;
}

/** Un final que ya se sabe. */
class Final extends Error {
  /** @param {'no_cumple'|'miralo_tu'} estado @param {string} motivo */
  constructor(estado, motivo) { super(motivo); this.estado = estado; }
}

class Pagina {
  /** @type {Set<string>} */ #enVuelo = new Set();
  #ultimaRed = 0;
  #cargas = 0;
  /** @type {string[]} */ dialogos = [];
  /** @type {Set<string>} */ bloqueado = new Set();
  faltaAlgoDeFuera = false;
  seCayo = false;
  codigo = 0;
  /** Lo escrito en los campos solo cuenta si la página lo trajo al cargar. */
  escritoAqui = false;
  /** @type {() => void} */ soltar = () => {};

  /** @param {import('./navegador.js').Navegador} n @param {string} origen @param {boolean} programa */
  constructor(n, origen, programa) { this.n = n; this.origen = origen; this.programa = programa; this.sesion = ''; this.contexto = ''; this.marco = ''; this.objetivo = ''; }

  /** @param {string} m @param {object} [p] @param {number} [ms] */
  pedir(m, p, ms) { return this.n.orden(m, p, this.sesion, ms); }

  async abrir() {
    this.contexto = (await this.n.orden('Target.createBrowserContext')).browserContextId;
    await this.n.orden('Browser.setDownloadBehavior', { behavior: 'deny', browserContextId: this.contexto });
    this.objetivo = (await this.n.orden('Target.createTarget', { url: 'about:blank', browserContextId: this.contexto })).targetId;
    this.marco = this.objetivo; // el marco principal lleva el identificador de su pestaña
    /** @type {Set<string>} */ const sesiones = new Set();
    this.soltar = this.n.oir((m) => this.#evento(m, sesiones));
    this.sesion = (await this.n.orden('Target.attachToTarget', { targetId: this.objetivo, flatten: true })).sessionId;
    sesiones.add(this.sesion);
    // Primero el control de lo que se pide; después, lo demás
    await this.pedir('Fetch.enable', { patterns: [{ urlPattern: '*' }] });
    await this.pedir('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true });
    await this.n.orden('Target.setDiscoverTargets', { discover: true });
    await this.pedir('Page.enable');
    await this.pedir('Network.enable', { maxTotalBufferSize: 1_000_000, maxResourceBufferSize: 500_000 });
    await this.pedir('Network.setBypassServiceWorker', { bypass: true });
  }

  /** @param {any} m @param {Set<string>} sesiones */
  #evento(m, sesiones) {
    const p = m.params ?? {};
    // Una ventana nueva no se sigue: se cierra
    if (m.method === 'Target.targetCreated' && p.targetInfo.type === 'page' && p.targetInfo.browserContextId === this.contexto && p.targetInfo.targetId !== this.objetivo) return this.n.avisar('Target.closeTarget', { targetId: p.targetInfo.targetId });
    if (!sesiones.has(m.sessionId)) return;
    if (m.method === 'Target.attachedToTarget') {
      sesiones.add(p.sessionId);
      this.n.avisar('Fetch.enable', { patterns: [{ urlPattern: '*' }] }, p.sessionId);
      this.n.avisar('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: true, flatten: true }, p.sessionId);
      return this.n.avisar('Runtime.runIfWaitingForDebugger', {}, p.sessionId);
    }
    if (m.method === 'Fetch.requestPaused') {
      const principal = p.resourceType === 'Document' && p.frameId === this.marco;
      if (sePermite(p.request.url, this.origen, { programa: this.programa, principal })) return this.n.avisar('Fetch.continueRequest', { requestId: p.requestId }, m.sessionId);
      let u = null;
      try { u = new URL(p.request.url); } catch { /* sin nombre que dar */ }
      if (this.bloqueado.size < 20) this.bloqueado.add(u?.host || u?.protocol || 'una dirección que no se entiende');
      if (ESENCIALES.has(p.resourceType)) this.faltaAlgoDeFuera = true;
      return this.n.avisar('Fetch.failRequest', { requestId: p.requestId, errorReason: 'BlockedByClient' }, m.sessionId);
    }
    if (m.sessionId !== this.sesion) return;
    switch (m.method) {
      case 'Page.javascriptDialogOpening':
        // Un aviso detiene la página: se lee y se acepta, como haría la persona
        if (p.type !== 'beforeunload') this.dialogos.push(String(p.message).slice(0, 2000));
        return this.n.avisar('Page.handleJavaScriptDialog', { accept: true }, this.sesion);
      case 'Page.loadEventFired': this.#cargas++; return;
      case 'Inspector.targetCrashed': this.seCayo = true; return;
      case 'Network.requestWillBeSent': this.#enVuelo.add(p.requestId); this.#ultimaRed = Date.now(); return;
      case 'Network.loadingFinished': case 'Network.loadingFailed': this.#enVuelo.delete(p.requestId); this.#ultimaRed = Date.now(); return;
      case 'Network.responseReceived': if (p.type === 'Document' && p.frameId === this.marco) this.codigo = p.response.status;
    }
  }

  /** Espera a que la página deje de pedir cosas: recargar a mitad de un guardado lo cortaría. */
  async reposo() {
    const limite = Date.now() + LIMITES.reposoMs;
    await dormir(300);
    while (Date.now() < limite && (this.#enVuelo.size > 0 || Date.now() - this.#ultimaRed < 400)) await dormir(100);
  }

  /** @param {string} url */
  async ir(url) {
    const antes = this.#cargas;
    this.codigo = 0;
    this.dialogos = [];
    this.#enVuelo.clear();
    const r = await this.pedir('Page.navigate', { url }, LIMITES.cargaMs);
    if (r.errorText) throw new Final('miralo_tu', this.faltaAlgoDeFuera ? 'La página intenta ir a un sitio de fuera de tu equipo, y aquí no se permite.' : 'No se pudo abrir la página de la aplicación.');
    const limite = Date.now() + LIMITES.cargaMs;
    while (this.#cargas === antes && Date.now() < limite && !this.seCayo) await dormir(50);
    this.escritoAqui = false;
    if (url !== 'about:blank') await this.reposo();
  }

  /** @param {string} funcion @param {unknown[]} args */
  async dentro(funcion, ...args) {
    // Si la página cambia justo entonces, se repite sobre la nueva
    for (let i = 0; ; i++) {
      try {
        const { executionContextId } = await this.pedir('Page.createIsolatedWorld', { frameId: this.marco, worldName: 'fragua' });
        const r = await this.pedir('Runtime.callFunctionOn', { functionDeclaration: funcion, executionContextId, returnByValue: true, arguments: args.map((value) => ({ value })) });
        if (r.exceptionDetails) throw new ErrorNavegador('no se pudo leer la página');
        return r.result.value;
      } catch (e) {
        if (i >= 5 || this.seCayo || !(e instanceof ErrorNavegador) || /a tiempo|no está abierto|se cerró/.test(e.message)) throw e;
        await dormir(150);
      }
    }
  }

  async texto() { return `${await this.dentro(TEXTO_A_LA_VISTA, !this.escritoAqui)}\n${this.dialogos.join('\n')}`; }

  /** @param {string} que */
  async veTexto(que) {
    const limite = Date.now() + LIMITES.textoMs;
    for (;;) {
      if (contiene(await this.texto(), que)) return true;
      if (Date.now() >= limite) return false;
      await dormir(150);
    }
  }

  /** @param {'campo'|'boton'} tipo @param {string} nombre @param {string} [valor] */
  async buscar(tipo, nombre, valor = '') {
    const limite = Date.now() + LIMITES.buscarMs;
    for (;;) {
      const r = await this.dentro(BUSCAR, tipo, nombre, valor);
      if (r !== null && !['apagado', 'tapado'].includes(r.estado) || Date.now() >= limite) return r;
      await dormir(200);
    }
  }

  /** @returns {Promise<Buffer|null>} */
  async foto() {
    try { return Buffer.from((await this.pedir('Page.captureScreenshot', { format: 'png' }, 10_000)).data, 'base64'); } catch { return null; }
  }

  async cerrar() {
    this.soltar();
    try { await this.n.orden('Target.disposeBrowserContext', { browserContextId: this.contexto }, undefined, 5_000); } catch { /* se cierra con el navegador */ }
  }
}

/** Lo que no se encuentra puede ser culpa de los pasos, salvo que no haya nada en la pantalla. @param {Pagina} pag @param {string} motivo */
async function noEsta(pag, motivo) {
  if (!pag.faltaAlgoDeFuera && (await pag.texto()).trim() === '') return new Final('no_cumple', 'La pantalla sale vacía.');
  return new Final('miralo_tu', motivo);
}

/**
 * @param {import('./navegador.js').Navegador} navegador
 * @param {{ url: string, programa: boolean, pasos: import('./pasos.js').Paso[], unico?: string }} o  `url`: la de la aplicación
 * @returns {Promise<Recorrido>}
 */
export async function recorrer(navegador, o) {
  const base = new URL(o.url);
  const unico = o.unico ?? randomBytes(4).toString('hex').replace(/\d/g, (d) => 'ghjkmnpqrs'[Number(d)]);
  const poner = (/** @type {string} */ t) => t.replaceAll('{unico}', unico);
  /** @type {string[]} */ const hecho = [];
  /** @type {Captura[]} */ const capturas = [];
  const pag = new Pagina(navegador, base.origin, o.programa);
  const fin = (/** @type {Recorrido['estado']} */ estado, /** @type {string} */ motivo) => ({ estado, motivo, hecho, capturas, bloqueado: [...pag.bloqueado] });
  const vence = Date.now() + LIMITES.criterioMs;
  const acciones = o.pasos.some((p) => p.accion === 'escribir' || p.accion === 'pulsar');
  const ultimaRecarga = o.pasos.map((p) => p.accion).lastIndexOf('recargar');
  const primeraAccion = o.pasos.findIndex((p) => p.accion === 'escribir' || p.accion === 'pulsar');
  let alEmpezar = '';
  let demuestra = !acciones;
  let recargada = false;
  /** @type {string[]} */ const dicho = [];

  /** @param {import('./pasos.js').Paso} p @param {number} i */
  const hacer = async (p, i) => {
    if (i === primeraAccion) { await pag.reposo(); alEmpezar += `\n${await pag.texto()}`; }
    switch (p.accion) {
      case 'abrir': {
        await pag.ir(new URL(p.valor, base).href);
        if (pag.codigo >= 500) throw new Final('no_cumple', `La página contesta con un error de la aplicación (${pag.codigo}).`);
        if (pag.codigo >= 400) throw new Final('miralo_tu', `La página ${p.valor} no existe en la aplicación (${pag.codigo}): puede que los pasos la busquen donde no está.`);
        if (i === 0) alEmpezar = await pag.texto();
        hecho.push(p.valor === '/' ? 'se abrió la aplicación' : `se abrió ${p.valor}`);
        return;
      }
      case 'recargar': {
        await pag.reposo();
        const url = await pag.dentro(DIRECCION);
        await pag.ir('about:blank');
        await pag.ir(url);
        recargada = true;
        hecho.push('se cerró la página y se volvió a abrir');
        if (pag.codigo >= 400) throw new Final('no_cumple', `Al volver a abrir la página, contesta con un error (${pag.codigo}).`);
        return;
      }
      case 'escribir': {
        const valor = poner(p.valor);
        const r = await pag.buscar('campo', p.en, valor);
        if (r === null) throw await noEsta(pag, `No se encontró dónde escribir «${p.en}».`);
        if (r.estado === 'apagado') throw new Final('miralo_tu', `«${p.en}» no deja escribir.`);
        if (r.estado === 'sin_opcion') throw new Final('miralo_tu', `«${p.en}» no admite «${valor}».`);
        if (r.estado === 'listo') await pag.pedir('Input.insertText', { text: valor });
        pag.escritoAqui = true;
        hecho.push(`se escribió «${valor}» en «${p.en}»`);
        return;
      }
      case 'pulsar': {
        const r = await pag.buscar('boton', p.valor);
        if (r === null && /^(?:enter|intro)$/i.test(p.valor)) {
          for (const type of ['keyDown', 'keyUp']) await pag.pedir('Input.dispatchKeyEvent', { type, key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13, ...(type === 'keyDown' ? { text: '\r' } : {}) });
        } else {
          if (r === null) throw await noEsta(pag, `No se encontró «${p.valor}» para pulsarlo.`);
          if (r.estado === 'apagado') throw new Final('miralo_tu', `«${p.valor}» está desactivado y no se puede pulsar.`);
          if (r.estado === 'tapado') throw new Final('miralo_tu', `«${p.valor}» tiene algo encima y no se puede pulsar.`);
          for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) await pag.pedir('Input.dispatchMouseEvent', { type, x: r.x, y: r.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1 });
        }
        hecho.push(`se pulsó «${p.valor}»`);
        return;
      }
      case 'esperar_texto':
      case 'comprobar_texto': {
        const que = poner(p.valor);
        if (!(await pag.veTexto(que))) {
          if (pag.seCayo) throw new ErrorNavegador('la página se cerró');
          const seguia = dicho.length > 0 ? ` La aplicación había mostrado «${dicho[dicho.length - 1]}», pero no lo había guardado.` : '';
          throw new Final('no_cumple', recargada && i > ultimaRecarga && o.pasos.some((q, k) => k < ultimaRecarga && 'valor' in q && poner(q.valor) === que)
            ? `Al volver a abrir la página, «${que}» ya no está.${seguia}` : `«${que}» no aparece en la pantalla.`);
        }
        if (p.accion === 'comprobar_texto' && i > Math.max(ultimaRecarga, primeraAccion) && !contiene(alEmpezar, que)) demuestra = true;
        if (!recargada && !contiene(alEmpezar, que) && !o.pasos.some((q) => q.accion === 'escribir' && poner(q.valor) === que)) dicho.push(que);
        hecho.push(`se vio «${que}»`);
        return;
      }
      case 'capturar': {
        const png = await pag.foto();
        if (png) capturas.push({ nombre: p.valor, png });
      }
    }
  };

  try {
    await pag.abrir();
    for (const [i, p] of o.pasos.entries()) {
      if (Date.now() > vence) throw new Final('miralo_tu', 'Tardó demasiado y se dejó a medias.');
      await hacer(p, i);
    }
    const png = await pag.foto();
    if (png) capturas.push({ nombre: 'al terminar', png });
    return demuestra ? fin('comprobado', '') : fin('miralo_tu', 'Lo que se comprobó ya se veía antes de empezar, así que no demuestra nada.');
  } catch (e) {
    if (!(e instanceof Final) && !(e instanceof ErrorNavegador)) throw e;
    const png = await pag.foto();
    if (png) capturas.push({ nombre: 'cuando falló', png });
    if (!(e instanceof Final)) return fin('miralo_tu', pag.seCayo ? 'La página se cerró sola: un error suyo o demasiada memoria.' : `No se pudo terminar: ${e.message}.`);
    // Sin internet, una página que lo necesita falla por eso y no por estar mal hecha
    if (e.estado === 'no_cumple' && pag.faltaAlgoDeFuera) return fin('miralo_tu', `${e.message} Puede ser porque la página usa algo de internet (${[...pag.bloqueado].slice(0, 3).join(', ')}) y aquí se prueba sin conexión.`);
    return fin(e.estado, e.message);
  } finally {
    await pag.cerrar();
  }
}

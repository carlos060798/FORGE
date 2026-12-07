// @ts-check
/**
 * Doble de los dos cargadores de extensiones de opencode, escrito a partir de su código publicado (github.com/anomalyco/opencode,
 * etiquetas v2.4.5 y v1.19.6, leído el 2026-12-05). NO es la herramienta: reproduce qué exportación acepta cada versión, qué le
 * entrega a la extensión y qué hace cuando el hook anterior a una herramienta lanza.
 *
 *  - opencode 2 (`packages/core/src/plugin/module.ts` y `packages/plugin/src/promise/adapter.ts`): la exportación por defecto es
 *    `{ id, setup }` (o `{ id, effect }`); `setup(ctx)` registra con `ctx.tool.hook("execute.before", cb)`; `cb` recibe un evento
 *    mutable `{ tool, input, … }`; si lanza, esa llamada falla y la herramienta no se ejecuta. Si la extensión no carga, la sesión
 *    sigue sin ella.
 *  - opencode 1 (`packages/opencode/src/plugin/index.ts` y `shared.ts`): la exportación por defecto es `{ id, server }`; `server()`
 *    devuelve los hooks; `"tool.execute.before"(input, output)` recibe `input.tool` y `output.args`; si lanza, la herramienta falla.
 */
import { pathToFileURL } from 'node:url';

let generacion = 0;
const importar = (/** @type {string} */ ruta) => import(`${pathToFileURL(ruta).href}?__opencode_reload=${++generacion}`);
const motivoDe = (/** @type {unknown} */ e) => (e instanceof Error ? e.message : String(e));

/** @param {string} ruta @param {{ directorio: string }} opc */
export async function cargarEnOpencode2(ruta, { directorio }) {
  const d = (await importar(ruta)).default;
  if (!d || typeof d !== 'object' || typeof d.id !== 'string' || (typeof d.setup !== 'function' && typeof d.effect !== 'function')) {
    throw new Error('Plugin must export a default definition with an id and an effect or setup function.');
  }
  /** @type {((evento: any) => unknown)[]} */ const antes = [];
  /** @type {((evento: any) => unknown)[]} */ const despues = [];
  const ctx = {
    location: { directory: directorio }, options: {},
    tool: { hook: async (/** @type {string} */ nombre, /** @type {(evento: any) => unknown} */ cb) => { if (nombre === 'execute.before') antes.push(cb); if (nombre === 'execute.after') despues.push(cb); return { dispose: async () => {} }; } },
  };
  await d.setup(ctx);
  return {
    id: d.id,
    hooks: antes.length,
    posteriores: despues.length,
    /** @param {string} tool @param {unknown} input @param {{ agente?: string, falla?: boolean }} [opc] @returns {Promise<{ ejecutada: boolean, motivo: string }>} */
    async llamar(tool, input, { agente = 'build', falla = false } = {}) {
      const evento = { tool, input, codemode: false, sessionID: 'ses_1', agent: agente, messageID: 'msg_1', id: 'call_1' };
      try {
        for (const cb of antes) await cb(evento);
      } catch (e) { return { ejecutada: false, motivo: motivoDe(e) }; }
      // opencode 2.4.5 (`ToolHooks["execute.after"]`): el mismo evento con `status` y `result` o `error`
      const final = falla ? { ...evento, status: 'error', error: { message: 'fallo' } } : { ...evento, status: 'completed', result: { output: 'hecho' } };
      for (const cb of despues) await cb(final);
      return { ejecutada: true, motivo: '' };
    },
  };
}

/** @param {string} ruta @param {{ directorio: string }} opc */
export async function cargarEnOpencode1(ruta, { directorio }) {
  const d = (await importar(ruta)).default;
  if (!d || typeof d !== 'object') throw new Error('Plugin export is not an object');
  if (typeof d.server !== 'function') throw new TypeError('Plugin must default export an object with server()');
  if (d.tui !== undefined) throw new TypeError('Plugin must default export either server() or tui(), not both');
  if (typeof d.id !== 'string' || d.id.trim() === '') throw new TypeError('Path plugin must export id');
  const hooks = await d.server({ directory: directorio, worktree: directorio, project: {}, client: {} }, undefined);
  return {
    id: d.id,
    /** @param {string} tool @param {unknown} args @returns {Promise<{ ejecutada: boolean, motivo: string }>} */
    async llamar(tool, args) {
      try { await hooks['tool.execute.before']?.({ tool, sessionID: 'ses_1', callID: 'call_1' }, { args }); } catch (e) { return { ejecutada: false, motivo: motivoDe(e) }; }
      // opencode 1.19.6: el posterior recibe `args` en la entrada y la salida aparte
      await hooks['tool.execute.after']?.({ tool, sessionID: 'ses_1', callID: 'call_1', args }, { title: tool, output: 'hecho', metadata: {} });
      return { ejecutada: true, motivo: '' };
    },
  };
}

/**
 * shared/contrato.js — el evento de herramienta del guardián y su vocabulario (contrato v2; spec 2026-12-02-contrato-guardian-v2).
 *
 * Las reglas del guardián no deciden por el nombre que una herramienta le da a sus funciones sino por una palabra de este
 * vocabulario: `leer`, `escribir`, `editar`, `buscar`, `terminal`, `web`, `delegar`. Un `modo` opcional conserva la diferencia
 * entre herramientas del mismo grupo que las reglas sí hacen (`buscar` por contenido o por nombre, `editar` un cuaderno…).
 *
 * Dos formas de evento entran aquí:
 *  - v2: `{ "formato": 2, "herramienta": "terminal", "modo"?: "…", "entrada": { … }, "respuesta"?: … }`;
 *  - v1: `{ "tool_name": "Bash", "tool_input": { … }, "tool_response"?: … }`, el contrato anterior, cuyos nombres son los que heredó de
 *    Claude Code. Se sigue aceptando (los hooks instalados en proyectos viejos lo mandan, y Claude Code lo manda nativo).
 *
 * Sin importaciones a propósito: `init` copia este archivo tal cual a `.claude/hooks/shared/` y a `.fragua/guardian/shared/`, donde
 * no hay `core/` ni `node_modules`. La tabla de nombres de cada anfitrión vive en `core/instalacion/hooks-anfitrion.js` (`NOMBRES`) y
 * una prueba comprueba que la de `claude` y la de este archivo no se separen.
 */

/** Las siete palabras del contrato v2. */
export const VOCABULARIO = Object.freeze(['leer', 'escribir', 'editar', 'buscar', 'terminal', 'web', 'delegar']);

/** Subtipos que una palabra admite; cualquier otro `modo` se ignora. */
export const MODOS = Object.freeze({
  leer: Object.freeze(['cuaderno']),
  editar: Object.freeze(['cuaderno', 'multiple']),
  buscar: Object.freeze(['contenido', 'nombre']),
  terminal: Object.freeze(['powershell']),
});

/**
 * Contrato v1: nombre (en minúsculas) → palabra, modo y el nombre con el que se muestra en mensajes y registros. Es la única
 * parte de las reglas que conoce los nombres heredados.
 * @type {Readonly<Record<string, { herramienta: string, modo?: string, nombre: string }>>}
 */
const NOMBRES_V1 = Object.freeze({
  write: { herramienta: 'escribir', nombre: 'Write' },
  edit: { herramienta: 'editar', nombre: 'Edit' },
  multiedit: { herramienta: 'editar', modo: 'multiple', nombre: 'MultiEdit' },
  notebookedit: { herramienta: 'editar', modo: 'cuaderno', nombre: 'NotebookEdit' },
  read: { herramienta: 'leer', nombre: 'Read' },
  notebookread: { herramienta: 'leer', modo: 'cuaderno', nombre: 'NotebookRead' },
  grep: { herramienta: 'buscar', modo: 'contenido', nombre: 'Grep' },
  glob: { herramienta: 'buscar', modo: 'nombre', nombre: 'Glob' },
  bash: { herramienta: 'terminal', nombre: 'Bash' },
  powershell: { herramienta: 'terminal', modo: 'powershell', nombre: 'PowerShell' },
  webfetch: { herramienta: 'web', nombre: 'WebFetch' },
  agent: { herramienta: 'delegar', nombre: 'Agent' },
  task: { herramienta: 'delegar', nombre: 'Task' },
});

/** @param {unknown} v @returns {Record<string, any>} */
const comoObjeto = (v) => (v !== null && typeof v === 'object' && !Array.isArray(v) ? /** @type {any} */ (v) : {});

/**
 * Entrada v1 del nombre `crudo`: sin distinguir mayúsculas ni espacios sobrantes, y `web_fetch` / `web-fetch` de otros anfitriones
 * (que llegan sin traducir) cuentan como `webfetch`.
 * @param {string} crudo
 */
function buscarNombreV1(crudo) {
  const n = crudo.trim().toLowerCase();
  if (Object.hasOwn(NOMBRES_V1, n)) return NOMBRES_V1[n];
  return n.replace(/[_-]/g, '') === 'webfetch' ? NOMBRES_V1.webfetch : undefined;
}

/**
 * Lee un evento (ya analizado) del contrato v1 o v2.
 *  - `ok: true`: `herramienta` es una palabra del vocabulario, o `null` si la herramienta no tiene palabra (búsqueda en la web, MCP:
 *    no hay regla que aplicar); `nativa` es el nombre para mensajes y registros; `entrada` es siempre un objeto.
 *  - `ok: false`: el evento no se puede evaluar y el guardián debe bloquear (falla cerrado); `motivo` dice por qué.
 * @param {unknown} evento
 * @returns {{ ok: true, formato: 1|2, herramienta: string|null, modo: string|undefined, nativa: string, entrada: Record<string, any>, respuesta: unknown }
 *   | { ok: false, motivo: string }}
 */
export function eventoDelContrato(evento) {
  if (evento === null || typeof evento !== 'object' || Array.isArray(evento)) {
    return { ok: false, motivo: 'el evento de la herramienta no tiene la forma esperada.' };
  }
  const ev = /** @type {Record<string, any>} */ (evento);
  const declarado = ev.formato;
  if (declarado !== undefined && declarado !== 1 && declarado !== 2) {
    return { ok: false, motivo: `el evento declara un formato que este guardián no conoce (${JSON.stringify(declarado)}): bloqueado. Los formatos del contrato son 1 y 2.` };
  }

  if (declarado === 2) {
    const crudo = typeof ev.herramienta === 'string' ? ev.herramienta.trim() : '';
    if (crudo === '') {
      return { ok: false, motivo: 'evento sin herramienta: bloqueado. El evento no trae el nombre de la herramienta (`herramienta` en el formato 2), así que el guardián no puede saber qué reglas aplicar.' };
    }
    const palabra = crudo.toLowerCase();
    if (!VOCABULARIO.includes(palabra)) {
      // Un nombre del contrato v1 dentro de un evento v2 es un error de traducción: dejarlo pasar abriría el guardián
      const heredado = buscarNombreV1(crudo);
      if (heredado) return { ok: false, motivo: `la herramienta "${crudo}" es un nombre del contrato v1; en el formato 2 se escribe "${heredado.herramienta}"${heredado.modo ? ` con "modo": "${heredado.modo}"` : ''}: bloqueado, porque no se puede saber qué reglas aplicar a un nombre que no se traduce.` };
      return { ok: true, formato: 2, herramienta: null, modo: undefined, nativa: crudo, entrada: comoObjeto(ev.entrada), respuesta: ev.respuesta };
    }
    const modo = typeof ev.modo === 'string' && /** @type {readonly string[]} */ (MODOS[/** @type {keyof typeof MODOS} */ (palabra)] ?? []).includes(ev.modo) ? ev.modo : undefined;
    return { ok: true, formato: 2, herramienta: palabra, modo, nativa: palabra, entrada: comoObjeto(ev.entrada), respuesta: ev.respuesta };
  }

  const crudo = typeof ev.tool_name === 'string' ? ev.tool_name.trim() : '';
  if (crudo === '') {
    return { ok: false, motivo: 'evento sin herramienta: bloqueado. El evento no trae el nombre de la herramienta (tool_name), así que el guardián no puede saber qué reglas aplicar.' };
  }
  const v1 = buscarNombreV1(crudo);
  return {
    ok: true, formato: 1,
    herramienta: v1 ? v1.herramienta : null, modo: v1?.modo, nativa: v1 ? v1.nombre : crudo,
    entrada: comoObjeto(ev.tool_input), respuesta: ev.tool_response,
  };
}

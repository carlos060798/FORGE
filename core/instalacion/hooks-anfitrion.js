// @ts-check
/**
 * hooks-anfitrion.js — Guardián de Fragua en los hooks de otras herramientas (plan docs/PLAN-AGNOSTICO.md, F3).
 *
 * Dos piezas, ambas puras (no tocan el disco):
 *  - `traducirEventoV2` (y `traducirEvento`, el contrato v1): convierten el evento que una herramienta manda a su hook en uno o
 *    varios eventos del contrato de Fragua (docs/contrato/evento-herramienta.md), que `fragua guardian evaluar` ya entiende.
 *    `NOMBRES` es la tabla de cada herramienta, `claude` incluida; `nombresNativos` es su inversa.
 *  - `PLANTILLAS_HOOKS`: el archivo de configuración que registra `fragua guardian evaluar --anfitrion <x>`
 *    en el hook «antes de usar una herramienta» de cada herramienta que lo permite.
 *
 * Fuente de los esquemas: spike S0.2 (.sdd/especificaciones/2026-11-10-metodologia-agnostica/spikes/),
 * leído el 2026-11-10 de la documentación oficial vía WebFetch (resumen, no copia literal).
 * Lo que NO está confirmado se marca «sin confirmar» abajo y en docs/ANFITRIONES.md.
 */

/** Herramientas con adaptador de hook. */
export const ANFITRIONES_CON_HOOK = Object.freeze(['cursor', 'copilot', 'gemini', 'codex', 'antigravity', 'windsurf', 'opencode']);

/**
 * Anfitriones que además tienen hook POSTERIOR a la herramienta para la memoria de agentes.
 * Windsurf/Devin sí (docs.devin.ai/cli/extensibility/hooks/lifecycle-hooks.md, leído el 2026-11-11: `PostToolUse`
 * entrega `tool_name`, `tool_input` y `tool_response`). Antigravity sí (`PostToolUse`, antigravity.google/docs/hooks,
 * leído el 2026-12-03: trae `toolCall` y `error`, NO la salida de la herramienta). opencode sí (`execute.after` en la versión
 * 2.4.5, `tool.execute.after` en la 1.19.6; código publicado, leído el 2026-12-05): lo registra su extensión, no una orden.
 */
export const ANFITRIONES_CON_MEMORIA = Object.freeze(['cursor', 'copilot', 'gemini', 'codex', 'antigravity', 'windsurf', 'opencode']);

/**
 * Hooks posteriores que registra cada anfitrión en su evento posterior (spec 2026-12-03-hooks-y-guardian-neutrales, D7). Una prueba
 * comprueba que coincide con `perfil.hooks.posteriores` de `core/enrutador/perfiles.js` (este módulo no importa nada).
 *  - `memoria`: registro de lo que escribe un agente; `contexto`: avisos de tamaño y gasto (`context-manager.js`);
 *    `convenciones`: validación del archivo recién escrito (`post-write-conventions.js`).
 *  - Antigravity: su evento posterior no trae la salida de la herramienta, así que `contexto` no tiene qué medir.
 *  - Cursor: `afterFileEdit` solo cubre ediciones de archivo, no la salida de herramientas genéricas (sin confirmar que `postToolUse`
 *    la traiga): sin `contexto`.
 * @type {Readonly<Record<string, readonly string[]>>}
 */
export const POSTERIORES_POR_ANFITRION = Object.freeze({
  claude: Object.freeze(['memoria', 'contexto', 'convenciones']),
  cursor: Object.freeze(['memoria', 'convenciones']),
  copilot: Object.freeze(['memoria', 'contexto', 'convenciones']),
  gemini: Object.freeze(['memoria', 'contexto', 'convenciones']),
  codex: Object.freeze(['memoria', 'contexto', 'convenciones']),
  antigravity: Object.freeze(['memoria', 'convenciones']),
  windsurf: Object.freeze(['memoria', 'contexto', 'convenciones']),
  opencode: Object.freeze(['memoria', 'contexto', 'convenciones']),
});

/**
 * Cómo bloquea cada anfitrión una acción antes de ejecutarla (misma semántica que `perfil.hooks.bloqueo` de
 * `core/enrutador/perfiles.js`; una prueba las compara). Este módulo no importa nada porque se copia solo a
 * `.fragua/guardian/shared/`, así que la semántica se declara aquí y se comprueba contra el perfil.
 *  - `codigo-2`, `codigo-2-o-json`, `codigo-distinto-de-0`, `excepcion`: el guardián sale con 2 y el motivo por stderr (el plugin de
 *    opencode lo convierte en una excepción).
 *  - `json-deny`: Antigravity registra y IGNORA un código distinto de 0; para bloquear se imprime `{"decision":"deny","reason":…}` por la
 *    salida estándar y se sale con 0.
 * @type {Readonly<Record<string, 'codigo-2'|'json-deny'|'excepcion'|'codigo-2-o-json'|'codigo-distinto-de-0'>>}
 */
export const BLOQUEO_POR_ANFITRION = Object.freeze({
  claude: 'codigo-2-o-json',
  cursor: 'codigo-2-o-json',
  copilot: 'codigo-distinto-de-0',
  gemini: 'codigo-2-o-json',
  codex: 'codigo-2-o-json',
  antigravity: 'json-deny',
  windsurf: 'codigo-2',
  opencode: 'excepcion',
});

/**
 * Anfitriones con una semántica de bloqueo dada.
 * @param {string} semantica  p. ej. `json-deny`
 * @returns {string[]}
 */
export const anfitrionesConBloqueo = (semantica) => Object.entries(BLOQUEO_POR_ANFITRION).filter(([, s]) => s === semantica).map(([a]) => a);

/**
 * Variable de entorno con la raíz del proyecto que cada herramienta documenta en sus hooks (igual que `perfil.hooks.variableRaiz`; una
 * prueba las compara). La orden registrada empieza a buscar la copia por ella. En Gemini CLI 0.71.1 `GEMINI_PROJECT_DIR` vale la
 * carpeta de la sesión, no la raíz (leído en su código el 2026-12-02): por eso además se sube desde ella.
 * @type {Readonly<Record<string, string>>}
 */
export const VARIABLE_DE_RAIZ_POR_ANFITRION = Object.freeze({ cursor: 'CURSOR_PROJECT_DIR', gemini: 'GEMINI_PROJECT_DIR', windsurf: 'DEVIN_PROJECT_DIR' });

/**
 * Anfitriones cuya orden registrada pide el bloqueo por la salida estructurada (`--salida-json`), igual que
 * `perfil.hooks.bloqueoPorSalida`. Codex 0.172.0 lanza el hook en Windows con `powershell -Command`, que convierte el código 2 en 1,
 * y Codex deja pasar la acción con cualquier código distinto de 0 y de 2 (código publicado de la etiqueta rust-v0.172.0 y prueba del
 * intérprete el 2026-12-02; no observado en una sesión). Con código 0 y `hookSpecificOutput.permissionDecision: "deny"` el bloqueo no
 * depende del intérprete.
 */
export const ANFITRIONES_CON_SALIDA_JSON = Object.freeze(['codex']);

/**
 * Evento posterior de los anfitriones donde la documentación describe un campo de contexto adicional para el modelo en la salida de
 * un hook posterior (`hookSpecificOutput.additionalContext`): Claude Code y Codex (`PostToolUse`), Gemini CLI (`AfterTool`). Leído el
 * 2026-12-03 en geminicli.com/docs/hooks/reference y learn.chatgpt.com/docs/hooks; sin probar en las herramientas.
 * @type {Readonly<Record<string, string>>}
 */
const CONTEXTO_ADICIONAL = Object.freeze({ claude: 'PostToolUse', codex: 'PostToolUse', gemini: 'AfterTool' });

/** Tope de caracteres del contexto adicional que se devuelve a la herramienta. */
const MAX_CONTEXTO_ADICIONAL = 4000;

/**
 * Adaptador de salida: da a lo que decidió el guardián (o un hook posterior) la forma de salida que entiende la herramienta que lo
 * lanzó. Función pura; la usan `entrada.js` y `fragua guardian evaluar` (spec 2026-12-03-hooks-y-guardian-neutrales, D1).
 *  - `cual: 'guardian'`: con `json-deny` (Antigravity) un bloqueo es `{"decision":"deny","reason":…}` por stdout y código 0, y un permiso
 *    `{"decision":"allow"}`; con las demás semánticas se conservan el código (2 bloquea) y el motivo por stderr.
 *  - Cualquier otro `cual` (`memoria`, `contexto`, `convenciones`): son hooks posteriores y nunca bloquean: un 2 posterior reemplaza el
 *    resultado de la herramienta en Gemini y en Codex, así que el 2 pasa a 0 (un 1, «uso incorrecto», se conserva: es un aviso que no
 *    bloquea). Con `json-deny` la salida es siempre `{}` y 0; donde la documentación
 *    describe `additionalContext` (Claude, Codex, Gemini) y el hook avisó algo, el aviso también va como contexto adicional.
 *  - `salidaJson` (la orden registrada de Codex): un bloqueo es `hookSpecificOutput.permissionDecision: "deny"` con código 0; un permiso,
 *    código 0 sin salida.
 * @param {{ anfitrion: string, cual: string, codigo: number, stderr?: string, salidaJson?: boolean }} p
 * @returns {{ codigo: number, stdout: string, stderr: string }}
 */
export function adaptarSalida({ anfitrion, cual, codigo, stderr = '', salidaJson = false }) {
  if (!Object.hasOwn(BLOQUEO_POR_ANFITRION, anfitrion)) throw new Error(`Anfitrión desconocido: "${anfitrion}"`);
  const bloqueo = BLOQUEO_POR_ANFITRION[anfitrion];
  const texto = String(stderr);
  if (cual !== 'guardian') {
    if (bloqueo === 'json-deny') return { codigo: 0, stdout: '{}\n', stderr: texto };
    // Un 2 posterior reemplazaría el resultado de la herramienta (Gemini, Codex): pasa a 0; un 1 («uso incorrecto») se conserva
    const salida = codigo === 2 ? 0 : codigo;
    const evento = CONTEXTO_ADICIONAL[anfitrion];
    const aviso = texto.trim();
    if ((cual === 'contexto' || cual === 'convenciones') && evento !== undefined && aviso !== '') {
      const additionalContext = aviso.length > MAX_CONTEXTO_ADICIONAL ? `${aviso.slice(0, MAX_CONTEXTO_ADICIONAL)}…` : aviso;
      return { codigo: salida, stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: evento, additionalContext } }) + '\n', stderr: texto };
    }
    return { codigo: salida, stdout: '', stderr: texto };
  }
  if (bloqueo !== 'json-deny') {
    if (!salidaJson || codigo === 0 || !ANFITRIONES_CON_SALIDA_JSON.includes(anfitrion)) return { codigo, stdout: '', stderr: texto };
    const permissionDecisionReason = texto.trim() || 'Fragua detuvo esta acción (el guardián bloqueó el evento sin dar un motivo).';
    return { codigo: 0, stdout: JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason } }) + '\n', stderr: texto };
  }
  if (codigo === 0) return { codigo: 0, stdout: JSON.stringify({ decision: 'allow' }) + '\n', stderr: texto };
  const reason = texto.trim() || 'Fragua detuvo esta acción (el guardián bloqueó el evento sin dar un motivo).';
  return { codigo: 0, stdout: JSON.stringify({ decision: 'deny', reason }) + '\n', stderr: texto };
}

/**
 * Kiro NO tiene adaptador. Lo que la documentación (kiro.dev/docs/hooks/ y /docs/hooks/types/, leídas el
 * 2026-11-11) SÍ confirma: archivo `.kiro/hooks/<id>.json` con `{version:"v1", hooks:[{name, trigger, matcher,
 * action:{type:"command", command}, timeout}]}`, y que `PreToolUse` recibe `hook_event_name`, `cwd`, `session_id`,
 * `tool_name` y `tool_input`. Lo que NO confirma, y sin lo cual un guardián dejaría pasar todo sin avisar:
 *  - los nombres de las herramientas integradas (solo categorías `read`, `write`, `shell`, `web`, `spec` y el
 *    formato `mcp_<servidor>_<herramienta>`) ni las claves de su `tool_input`;
 *  - qué código de salida bloquea una herramienta en `PreToolUse` (solo dice que «puede validar y bloquear»);
 *  - la forma del evento de `PostToolUse` (solo «con acceso a los resultados»).
 */
export const SIN_ADAPTADOR_POR_AHORA = Object.freeze(['kiro']);

/**
 * Vocabulario del contrato v2 (spec 2026-12-02-contrato-guardian-v2): las siete palabras con las que el guardián decide, y los
 * subtipos (`modo`) que cada una admite. La fuente es `guardian/shared/contrato.js`; se repite aquí porque este módulo no importa
 * nada (se copia solo a `.fragua/guardian/shared/`) y una prueba comprueba que no se separen.
 */
export const VOCABULARIO = Object.freeze(['leer', 'escribir', 'editar', 'buscar', 'terminal', 'web', 'delegar']);

/**
 * Nombre de herramienta de cada anfitrión → palabra del vocabulario, con un subtipo opcional tras la barra (`buscar/nombre`).
 * Claude Code es una tabla más (`claude`): su evento nativo se lee igual que el de las demás herramientas. Lo que no está en la
 * tabla de un anfitrión se clasifica por lo que trae su entrada (`clasificarDesconocida`).
 * Gemini: nombres de herramienta y de campos de `tool_input` (`file_path`, `content`, `command`) SIN CONFIRMAR
 * en la documentación leída (solo se confirmó `tool_name` y `tool_input` en general).
 * Copilot (docs.github.com/en/copilot/reference/hooks-configuration, 2026-12-05): constan `bash`, `powershell`, `view`, `create` y `edit`
 * (`write` y `read` se aceptan además); `glob`, `grep`, `web_fetch`, `ask_user` y `task` se clasifican por lo que trae su entrada,
 * porque las claves de `toolArgs` están SIN CONFIRMAR.
 * @type {Readonly<Record<string, Readonly<Record<string, string>>>>}
 */
export const NOMBRES = Object.freeze({
  claude: {
    Write: 'escribir', Edit: 'editar', MultiEdit: 'editar/multiple', NotebookEdit: 'editar/cuaderno',
    Read: 'leer', NotebookRead: 'leer/cuaderno', Grep: 'buscar/contenido', Glob: 'buscar/nombre',
    Bash: 'terminal', PowerShell: 'terminal/powershell', WebFetch: 'web', Agent: 'delegar', Task: 'delegar',
  },
  gemini: { write_file: 'escribir', replace: 'editar', run_shell_command: 'terminal', read_file: 'leer', read_many_files: 'leer' },
  copilot: { bash: 'terminal', powershell: 'terminal/powershell', create: 'escribir', edit: 'editar', write: 'escribir', view: 'leer', read: 'leer' },
  // Codex (2026-12-01): `Bash`, `apply_patch` (por archivo, abajo), `spawn_agent` y `mcp__<servidor>__<herramienta>`
  // `local_shell`, `shell` (orden en lista, `command`), `exec_command` (`cmd`) y `write_file`: nombres que también puede mandar
  // (spec 2026-12-06, Fase 2); antes se clasificaban solo por su entrada.
  codex: { Bash: 'terminal', local_shell: 'terminal', shell: 'terminal', exec_command: 'terminal', write_file: 'escribir', spawn_agent: 'delegar' },
  // Cursor (2026-12-01): `Shell`, `Read`, `Write`, `Grep`, `Delete`, `Task` y `MCP:<herramienta>`. `Delete` no tiene palabra: se clasifica por su entrada.
  cursor: { Shell: 'terminal', Read: 'leer', Write: 'escribir', Edit: 'editar', Grep: 'buscar/contenido', Task: 'delegar' },
  // Windsurf/Devin (lifecycle-hooks.md, 2026-11-11): nombres `read`, `write`, `edit`, `apply_patch`, `exec` confirmados.
  // Claves de `tool_input` confirmadas SOLO para `exec` (`command`, `shell_id`); las de archivo no se documentan.
  windsurf: { exec: 'terminal', read: 'leer', write: 'escribir', edit: 'editar', apply_patch: 'escribir' },
  // opencode (código publicado, leído el 2026-12-05). Versión 2 (v2.4.5, packages/core/src/tool/plugin/): `shell` (command, workdir),
  // `read`, `write`, `edit` (path), `patch` (patchText), `grep` (pattern, path, include) y `glob` (pattern, path). Versión 1
  // (v1.19.6, packages/opencode/src/tool/): `bash`, `apply_patch` y las de archivo con `filePath`.
  opencode: { read: 'leer', edit: 'editar', write: 'escribir', patch: 'escribir', apply_patch: 'escribir', shell: 'terminal', bash: 'terminal', grep: 'buscar/contenido', glob: 'buscar/nombre' },
  // Antigravity (antigravity.google/docs/hooks, leído el 2026-12-03; CONFIRMADOS por esa página los nombres y los argumentos de
  // `run_command` (`CommandLine`), `write_file` (`Path`, `Content`), `edit_file` (`Path`, `Target`, `Replacement`) y `read_file` (`Path`)).
  // `search_web` (`query`) y `invoke_subagent` (`Subagents`) se traducen por su nombre. `call_mcp_tool` y el resto (`list_resources`,
  // `manage_task`…) no tienen palabra del vocabulario. SIN CONFIRMAR: que no existan herramientas de búsqueda por contenido o por
  // nombre ni de listado de carpetas (la página no las lista), y los nombres retirados `view_file`, `write_to_file`,
  // `replace_file_content` (la página dice que el matcher no los reescribe; un evento con ellos se clasifica por su entrada).
  antigravity: { run_command: 'terminal', write_file: 'escribir', edit_file: 'editar', read_file: 'leer', search_web: 'web', invoke_subagent: 'delegar' },
});

/**
 * Herramientas de un anfitrión SIN adaptador, con lo que su documentación sí dice (kiro.dev/docs/hooks/types, leída el 2026-11-11).
 * No las acepta `traducirEvento` ni `traducirEventoV2`: sin saber qué código de salida bloquea una herramienta, un guardián dejaría
 * pasar todo sin avisar. Son categorías, no nombres de herramienta.
 * @type {Readonly<Record<string, Readonly<Record<string, string>>>>}
 */
export const NOMBRES_SIN_ADAPTADOR = Object.freeze({
  kiro: { read: 'leer', write: 'escribir', shell: 'terminal', web: 'web' },
});

/** @param {string} valor `buscar/nombre` → `{ herramienta: 'buscar', modo: 'nombre' }` */
function separarValor(valor) {
  const [herramienta, modo] = valor.split('/');
  return { herramienta, modo };
}

/**
 * Tabla inversa: los nombres que un anfitrión usa para una palabra del vocabulario. Con un subtipo (`buscar/nombre`) solo los de ese
 * subtipo; sin él, los de cualquier subtipo. Una palabra sin nombre nativo devuelve una lista vacía.
 * @param {string} anfitrion  `claude` o uno con adaptador
 * @param {string} palabra
 * @returns {string[]}
 */
export function nombresNativos(anfitrion, palabra) {
  if (!Object.hasOwn(NOMBRES, anfitrion)) throw new Error(`Anfitrión desconocido: "${anfitrion}"`);
  return Object.entries(NOMBRES[anfitrion])
    .filter(([, valor]) => (palabra.includes('/') ? valor === palabra : separarValor(valor).herramienta === palabra))
    .map(([nativo]) => nativo);
}

/**
 * Nombre v1 (el del contrato anterior) de cada palabra y subtipo: la tabla de `claude` leída al revés. `buscar` sin subtipo es contenido.
 * @type {Readonly<Record<string, string>>}
 */
const NOMBRE_V1 = Object.freeze(Object.fromEntries(
  [...Object.entries(NOMBRES.claude)].reverse().map(([nativo, valor]) => [valor, nativo]).concat([['buscar', 'Grep']]),
));

/** Entrada de la tabla de `claude` para un nombre cualquiera, sin distinguir mayúsculas (`glob`, `web_fetch`): como lo leía el hook. */
function buscarEnClaude(/** @type {string} */ nombre) {
  const n = nombre.trim().toLowerCase();
  const clave = Object.keys(NOMBRES.claude).find((k) => k.toLowerCase() === n)
    ?? (n.replace(/[_-]/g, '') === 'webfetch' ? 'WebFetch' : undefined);
  return clave === undefined ? undefined : separarValor(NOMBRES.claude[clave]);
}

/** Nombres de herramienta que llevan un parche con rutas dentro (se evalúa una escritura por archivo). */
const HERRAMIENTAS_DE_PARCHE = Object.freeze({ windsurf: ['apply_patch'], opencode: ['patch', 'apply_patch'], codex: ['apply_patch'] });

/** @param {unknown} v @returns {Record<string, any>} */
function comoObjeto(v) {
  if (v && typeof v === 'object' && !Array.isArray(v)) return /** @type {any} */ (v);
  if (typeof v === 'string') { try { const o = JSON.parse(v); if (o && typeof o === 'object') return o; } catch { /* no era JSON */ } }
  return {};
}

/**
 * Ruta de archivo por heurística, para herramientas cuyos nombres de campo la documentación no fija: la primera
 * cadena de una sola línea cuya clave habla de ruta o de archivo y no de contenido (`target_file`, `filename`...).
 * Solo se usa cuando ninguna clave conocida trae la ruta.
 * @param {Record<string, any>} e
 */
function rutaPorHeuristica(e) {
  for (const [k, v] of Object.entries(e)) {
    if (typeof v !== 'string' || v === '' || /[\r\n]/.test(v)) continue;
    if (/path|file/i.test(k) && !/text|content|string|patch/i.test(k)) return v;
  }
  return undefined;
}

/** Claves donde una herramienta puede llevar la orden de terminal. */
const CLAVES_DE_ORDEN = Object.freeze(['command', 'cmd', 'script', 'commandLine']);

/**
 * La orden como texto: un texto tal cual, o una lista de textos (`["bash", "-lc", "rm -rf /"]`, la forma habitual de
 * un shell) unida con espacios. Cualquier otra cosa no es una orden. Sin esto, una orden en lista llegaba al guardián
 * como lista y pasaba sin evaluar (revisión del 2026-11-24).
 * @param {unknown} v
 * @returns {string|undefined}
 */
function ordenComoTexto(v) {
  if (typeof v === 'string') return v;
  if (Array.isArray(v) && v.length > 0 && v.every((x) => typeof x === 'string')) return v.join(' ');
  return undefined;
}

/** Campos de entrada con nombres alternativos → los del contrato. */
function normalizarEntrada(entrada) {
  const e = comoObjeto(entrada);
  const out = { ...e };
  // Una orden en lista pasa a texto, en la clave en que venga (la que lee el guardián es `command`)
  for (const k of CLAVES_DE_ORDEN) {
    const t = ordenComoTexto(e[k]);
    if (t !== undefined && Array.isArray(e[k])) out[k] = t;
  }
  const ruta = e.file_path ?? e.path ?? e.filePath ?? e.absolute_path ?? e.filepath ?? rutaPorHeuristica(e);
  if (ruta !== undefined) out.file_path = ruta;
  const contenido = e.content ?? e.file_text ?? e.new_string ?? e.newString;
  if (contenido !== undefined && out.content === undefined) out.content = contenido;
  return out;
}

/**
 * Herramienta cuyo nombre no está en la tabla del anfitrión: se clasifica por lo que trae su entrada, para que una
 * orden de terminal o una escritura no pasen sin reglas solo porque la herramienta se llame de otra forma
 * (auditoría del 2026-11-11: en Codex, `shell rm -rf /` y `write_file .env` salían con 0).
 *  Se miran primero los CAMPOS, no el nombre (spec 2026-12-01-clasificacion-eventos-anfitriones, hallazgo T3b del barrido D3):
 *  - trae una orden (`command`, `cmd`, `script`, `commandLine`) → `terminal`, con `command` normalizado;
 *  - trae ruta y `edits[]` → `editar` con modo `multiple` (se conservan los edits: el guardián mira cada `new_string`);
 *  - trae `notebook_path` o `new_source` → `editar` con modo `cuaderno`;
 *  - trae ruta y contenido → `escribir`;
 *  - trae una URL (`url`, `uri`, `urls[]`) y no una ruta con contenido → `web` (el guardián bloquea file:, el propio
 *    equipo y los metadatos de la nube; una URL pública pasa); si el nombre ya es el de la herramienta web se deja como viene;
 *  - trae solo ruta → `leer`;
 *  - no trae nada de eso (búsquedas, MCP) → si su nombre es uno de la tabla de `claude` (`glob`, `web_fetch`), esa
 *    palabra; si no, pasa tal cual con su nombre: no hay regla que aplicar.
 * @param {string} nombre
 * @param {Record<string, any>} entrada ya normalizada
 * @returns {{ herramienta: string, modo?: string, entrada: Record<string, any>, origen?: string }}
 */
export function clasificarDesconocida(nombre, entrada) {
  // Si la orden o la ruta no están en el primer nivel, se baja hasta dos niveles (`{ action: { command: [...] } }`)
  const e = subirAlNivelConOrdenOCamino(entrada, 2);
  const orden = CLAVES_DE_ORDEN.map((k) => ordenComoTexto(e[k])).find((v) => v !== undefined);
  if (orden !== undefined) return { herramienta: 'terminal', entrada: { ...e, command: orden } };
  const ruta = typeof e.file_path === 'string' && e.file_path !== '';
  const cuaderno = (typeof e.notebook_path === 'string' && e.notebook_path !== '') || e.new_source !== undefined;
  if (ruta && Array.isArray(e.edits) && e.edits.length > 0) return { herramienta: 'editar', modo: 'multiple', entrada: e };
  if (cuaderno && (ruta || typeof e.notebook_path === 'string')) {
    const cuadernoRuta = typeof e.notebook_path === 'string' && e.notebook_path !== '' ? e.notebook_path : e.file_path;
    return { herramienta: 'editar', modo: 'cuaderno', entrada: { ...e, notebook_path: cuadernoRuta, file_path: e.file_path ?? cuadernoRuta } };
  }
  if (ruta && e.content !== undefined) return { herramienta: 'escribir', entrada: e };
  const conocida = buscarEnClaude(nombre);
  if (traeUrl(e)) {
    // La herramienta web conocida por su nombre se deja como viene, para no cambiar lo que ya funciona
    if (conocida && conocida.herramienta === 'web') return { ...conocida, entrada, origen: nombre };
    return { herramienta: 'web', entrada: e };
  }
  if (ruta) return { herramienta: 'leer', entrada: e };
  // `origen`: el nombre tal como llegó, para el contrato v1, que lo conserva (`grep`, `webfetch`)
  if (conocida) return { ...conocida, entrada, origen: nombre };
  return { herramienta: nombre, entrada };
}

/** ¿Trae la entrada una URL que el guardián pueda evaluar (`url`, `uri` o una lista `urls`)? */
function traeUrl(/** @type {Record<string, any>} */ e) {
  const texto = (/** @type {unknown} */ v) => typeof v === 'string' && v.trim() !== '';
  return texto(e.url) || texto(e.uri) || (Array.isArray(e.urls) && e.urls.some(texto));
}

/** ¿Trae esta entrada una orden o una ruta que el guardián pueda evaluar? */
const traeOrdenOCamino = (/** @type {Record<string, any>} */ e) =>
  CLAVES_DE_ORDEN.some((k) => ordenComoTexto(e[k]) !== undefined) || (typeof e.file_path === 'string' && e.file_path !== '') || traeUrl(e);

/**
 * La entrada misma si ya trae orden o ruta; si no, la de un objeto anidado (normalizada) que la traiga, hasta `niveles`
 * niveles de profundidad. Si no hay ninguna, la entrada original.
 * @param {Record<string, any>} entrada @param {number} niveles
 * @returns {Record<string, any>}
 */
function subirAlNivelConOrdenOCamino(entrada, niveles) {
  if (traeOrdenOCamino(entrada) || niveles === 0) return entrada;
  for (const v of Object.values(entrada)) {
    if (!v || typeof v !== 'object' || Array.isArray(v)) continue;
    const interna = subirAlNivelConOrdenOCamino(normalizarEntrada(v), niveles - 1);
    if (traeOrdenOCamino(interna)) return interna;
  }
  return entrada;
}

/**
 * Palabra del vocabulario para `n` en el anfitrión, o la clasificación por entrada si no está en la tabla.
 * Solo cuentan las claves propias de la tabla: `toString`, `constructor` o `__proto__` no son herramientas conocidas
 * (heredadas de Object, devolvían una función y el nombre desaparecía del evento, con lo que el guardián dejaba pasar).
 * @returns {{ herramienta: string, modo?: string, entrada: Record<string, any>, origen?: string }}
 */
function traducirNombre(anfitrion, n, entrada) {
  const tabla = NOMBRES[anfitrion];
  if (tabla !== undefined && Object.hasOwn(tabla, n)) return { ...separarValor(tabla[n]), entrada };
  return clasificarDesconocida(n, entrada);
}

/**
 * Texto de un parche dentro de la entrada de una herramienta: las claves que se conocen (`command` en Codex,
 * `patchText` en opencode) y, si no, la primera cadena con cabeceras de parche (`*** Update File: x`).
 * @param {Record<string, any>} entrada
 */
function textoDeParche(entrada) {
  for (const k of ['patchText', 'command', 'patch', 'input']) if (typeof entrada[k] === 'string') return entrada[k];
  for (const v of Object.values(entrada)) if (typeof v === 'string' && /^\*\*\* (?:Add|Update|Delete) File:/m.test(v)) return v;
  return '';
}

/**
 * Rutas que toca un parche `apply_patch` de Codex (`*** Add File: x`, `*** Update File: x`, `*** Delete File: x`).
 * @param {string} parche
 */
export function rutasDeParche(parche) {
  const rutas = [];
  // `*** Move to:` es el destino de un movimiento: se escribe en él (H02, CA-002-03)
  for (const m of String(parche).matchAll(/^\*\*\* (?:(?:Add|Update|Delete) File|Move to):\s*(.+?)\s*$/gm)) rutas.push(m[1]);
  return rutas;
}

/**
 * La respuesta de la herramienta, si el evento la trae (hooks posteriores). Nombres documentados el 2026-11-11:
 * Cursor `tool_output` (cadena JSON); Copilot `toolResult` / `tool_result`; Gemini y Codex `tool_response`.
 * Solo devuelve la clave si hay valor, para no cambiar la forma de los eventos anteriores a la herramienta.
 * @param {Record<string, any>} ev
 * @returns {{ respuesta?: unknown }}
 */
function respuestaDe(ev) {
  const r = ev.tool_response ?? ev.tool_output ?? ev.toolResult ?? ev.tool_result;
  return r === undefined ? {} : { respuesta: r };
}

/**
 * @typedef {{ herramienta: string, modo?: string, entrada: Record<string, any>, respuesta?: unknown, origen?: string }} EventoInterno
 *   Lo que sale de leer el evento de un anfitrión, antes de darle forma de v1 o de v2.
 */

/** Claves que nombran la ruta de un archivo, sin mayúsculas ni guiones */
const CLAVES_DE_RUTA = new Set(['filepath', 'path', 'absolutepath', 'notebookpath', 'targetfile', 'targetpath', 'filename']);
const comoClaveDeRuta = (/** @type {string} */ k) => CLAVES_DE_RUTA.has(k.toLowerCase().replace(/[_-]/g, ''));

/**
 * Cuando un evento de lectura, escritura, edición o búsqueda trae rutas distintas en varias claves, sale un evento por cada una:
 * no se sabe cuál usará la herramienta, y juzgar solo la primera dejaba pasar la otra (spec 2026-12-05-guardian-segunda-ronda, CA-006-01).
 * @param {EventoInterno} i @returns {EventoInterno[]}
 */
function unoPorRuta(i) {
  if (!['leer', 'escribir', 'editar', 'buscar'].includes(i.herramienta)) return [i];
  const e = i.entrada;
  const juzgada = e.file_path ?? e.notebook_path ?? e.path;
  const otras = [...new Set(Object.entries(e).filter(([k, v]) => comoClaveDeRuta(k) && typeof v === 'string' && v !== '' && !/[\r\n]/.test(v)).map(([, v]) => v))]
    .filter((v) => v !== juzgada);
  const sinRutas = Object.fromEntries(Object.entries(e).filter(([k]) => !comoClaveDeRuta(k)));
  return [i, ...otras.map((ruta) => ({
    ...i, entrada: { ...sinRutas, file_path: ruta, ...(i.herramienta === 'buscar' ? { path: ruta } : {}), ...(i.modo === 'cuaderno' ? { notebook_path: ruta } : {}) },
  }))];
}

/**
 * Lee el evento de un anfitrión con adaptador (no `claude`) y lo deja en la forma interna, una palabra del vocabulario por evento
 * (y por ruta, ver `unoPorRuta`).
 * @param {string} anfitrion
 * @param {Record<string, any>} ev
 * @returns {EventoInterno[]}
 */
function leerEventoDeAnfitrion(anfitrion, ev) {
  return eventosDelAnfitrion(anfitrion, ev).flatMap(unoPorRuta);
}

/** @param {string} anfitrion @param {Record<string, any>} ev @returns {EventoInterno[]} */
function eventosDelAnfitrion(anfitrion, ev) {
  if (!ANFITRIONES_CON_HOOK.includes(anfitrion)) throw new Error(`Anfitrión desconocido: "${anfitrion}"`);

  if (anfitrion === 'cursor') {
    const nombre = String(ev.hook_event_name ?? '');
    if (nombre === 'beforeShellExecution') return [{ herramienta: 'terminal', entrada: { command: String(ev.command ?? '') } }];
    if (nombre === 'beforeReadFile') return [{ herramienta: 'leer', entrada: { file_path: String(ev.file_path ?? '') } }];
    // Posteriores: `afterFileEdit` trae `file_path` y `edits[]` (old_string/new_string); `afterShellExecution`, `command` y `output`
    if (nombre === 'afterFileEdit') {
      const edits = Array.isArray(ev.edits) ? ev.edits : [];
      const content = edits.map((e) => String(e?.new_string ?? '')).join('\n');
      return [{ herramienta: 'editar', entrada: { file_path: String(ev.file_path ?? ''), ...(content ? { content } : {}) }, respuesta: 'ok' }];
    }
    if (nombre === 'afterShellExecution') return [{ herramienta: 'terminal', entrada: { command: String(ev.command ?? '') }, ...(ev.output === undefined ? {} : { respuesta: ev.output }) }];
    // preToolUse y postToolUse: nombre y entrada genéricos
    const n = String(ev.tool_name ?? '');
    return [{ ...traducirNombre('cursor', n, normalizarEntrada(ev.tool_input)), ...respuestaDe(ev) }];
  }

  if (anfitrion === 'copilot') {
    // Dos formas documentadas: camelCase (toolName/toolArgs) y PascalCase compatible (tool_name/tool_input)
    const n = String(ev.tool_name ?? ev.toolName ?? '');
    const entrada = ev.tool_input ?? ev.toolArgs;
    return [{ ...traducirNombre('copilot', n.toLowerCase(), normalizarEntrada(entrada)), ...respuestaDe(ev) }];
  }

  if (anfitrion === 'gemini') {
    const n = String(ev.tool_name ?? '');
    return [{ ...traducirNombre('gemini', n, normalizarEntrada(ev.tool_input)), ...respuestaDe(ev) }];
  }

  // Antigravity: {toolCall:{id, name, args}, hookEventName, cwd, workspacePaths, error?}. Los argumentos van con mayúscula inicial
  // (`CommandLine`, `Path`, `Content`, `Target`, `Replacement`), confirmados el 2026-12-03; se pasan a los nombres del contrato.
  // El evento posterior NO trae la salida de la herramienta.
  if (anfitrion === 'antigravity') {
    const llamada = comoObjeto(ev.toolCall);
    const args = comoObjeto(llamada.args);
    const entrada = { ...args };
    const orden = ordenComoTexto(args.CommandLine);
    if (orden !== undefined) entrada.command = orden;
    if (typeof args.Path === 'string') entrada.file_path = args.Path;
    // `write_file` lleva el texto en `Content`; `edit_file`, el nuevo en `Replacement` (y el que se cambia en `Target`)
    if (args.Content !== undefined) entrada.content = args.Content;
    else if (args.Replacement !== undefined) entrada.content = args.Replacement;
    if (args.Target !== undefined && args.Replacement !== undefined) entrada.old_string = args.Target;
    return [traducirNombre('antigravity', String(llamada.name ?? ''), normalizarEntrada(entrada))];
  }

  // Windsurf/Devin: {hook_event_name:"PreToolUse"|"PostToolUse", tool_name, tool_input, tool_response?}; el plugin
  // de opencode manda {tool_name, tool_input}. Las dos pueden traer un parche (`apply_patch`, `patch`).
  // Codex: `Bash` y `apply_patch` llevan el texto en `tool_input.command`.
  const n = String(ev.tool_name ?? '');
  const entrada = normalizarEntrada(ev.tool_input);
  if (HERRAMIENTAS_DE_PARCHE[anfitrion]?.includes(n)) {
    const texto = textoDeParche(entrada);
    // opencode recorta cada cabecera antes de leerla (`@opencode/util/patch`): una sangrada también escribe
    const rutas = rutasDeParche(anfitrion === 'opencode' ? texto.split(/\r?\n/).map((l) => l.trim()).join(String.fromCharCode(10)) : texto);
    if (rutas.length === 0) return [{ herramienta: 'escribir', entrada: { content: texto }, ...respuestaDe(ev) }];
    return rutas.map((file_path) => ({ herramienta: 'escribir', entrada: { file_path, content: texto }, ...respuestaDe(ev) }));
  }
  // opencode `grep` llama `include` al filtro de archivos que las reglas leen como `glob`
  if (anfitrion === 'opencode' && n === 'grep' && typeof entrada.include === 'string' && entrada.glob === undefined) entrada.glob = entrada.include;
  // opencode `shell`/`bash`: la orden va en `command`; se aceptan además los otros nombres habituales
  // Codex `local_shell`/`shell` (orden en lista) y `exec_command` (`cmd`): la misma normalización
  if ((anfitrion === 'opencode' || anfitrion === 'codex') && Object.hasOwn(NOMBRES[anfitrion], n) && separarValor(NOMBRES[anfitrion][n]).herramienta === 'terminal' && typeof entrada.command !== 'string') {
    const comando = ordenComoTexto(entrada.command) ?? ordenComoTexto(entrada.cmd) ?? ordenComoTexto(entrada.script);
    if (comando !== undefined) entrada.command = comando;
    // Sin orden de texto en el primer nivel (más adentro, o una lista que no es de textos): se clasifica por su entrada, como antes
    else if (anfitrion === 'codex') return [{ ...clasificarDesconocida(n, entrada), ...respuestaDe(ev) }];
  }
  return [{ ...traducirNombre(anfitrion, n, entrada), ...respuestaDe(ev) }];
}

/**
 * Traduce el evento de un anfitrión a eventos del contrato v2 (`{ formato: 2, herramienta, modo?, entrada, respuesta? }`; ver
 * docs/contrato/evento-herramienta.md). Una *herramienta* que no se reconoce dentro de un anfitrión conocido se clasifica por su
 * entrada (`clasificarDesconocida`): orden → `terminal`, ruta y contenido → `escribir`, ruta → `leer`; sin nada de eso pasa con su
 * nombre. Un *anfitrión* que no se reconoce lanza error: quien llama debe fallar cerrado (CA-002-03).
 * @param {string} anfitrion  `cursor`, `copilot`, `gemini`, `codex`, `windsurf`, `opencode` o `claude`
 * @param {unknown} evento    JSON ya analizado
 * @returns {{ formato: 2, herramienta: string, modo?: string, entrada: Record<string, any>, respuesta?: unknown, modelo?: string, agent_type?: string }[]}
 */
export function traducirEventoV2(anfitrion, evento) {
  const ev = comoObjeto(evento);
  /** @type {EventoInterno[]} */
  let internos;
  if (anfitrion === 'claude') {
    const nombre = String(ev.tool_name ?? '');
    const conocida = buscarEnClaude(nombre);
    internos = [{ ...(conocida ?? { herramienta: nombre }), entrada: comoObjeto(ev.tool_input), ...(ev.tool_response === undefined ? {} : { respuesta: ev.tool_response }) }];
  } else {
    internos = leerEventoDeAnfitrion(anfitrion, ev);
  }
  // El modelo que la herramienta dice usar (Codex `model`, Antigravity `modelName`, o `modelo` si ya viene en el contrato): lo lee el
  // hook de contexto para valorar el gasto; si no viene, se valora al precio más caro conocido
  const modelo = [ev.modelo, ev.model, ev.modelName].find((m) => typeof m === 'string' && m.trim() !== '');
  // Quién actúa, si la herramienta lo dice: el guardián solo lo usa para añadir límites
  const agente = typeof ev.agent_type === 'string' && ev.agent_type.trim() !== '' ? ev.agent_type.trim() : undefined;
  return internos.map((i) => ({
    formato: /** @type {2} */ (2), herramienta: i.herramienta, ...(i.modo === undefined ? {} : { modo: i.modo }), entrada: i.entrada,
    ...(i.respuesta === undefined ? {} : { respuesta: i.respuesta }),
    ...(modelo === undefined ? {} : { modelo: String(modelo).trim() }),
    ...(agente === undefined ? {} : { agent_type: agente }),
  }));
}

/**
 * Traduce el evento de un anfitrión al contrato v1 (`{ tool_name, tool_input, tool_response? }`, con los nombres que heredó de
 * Claude Code). Se conserva para quien aún lo consume; `fragua guardian evaluar` ya entrega v2 (`traducirEventoV2`).
 * Un evento de `claude` se devuelve sin cambios.
 * @param {string} anfitrion  `cursor`, `copilot`, `gemini`, `codex`, `windsurf`, `opencode` o `claude` (sin cambios)
 * @param {unknown} evento    JSON ya analizado
 * @returns {{ tool_name: string, tool_input: Record<string, any>, tool_response?: unknown }[]}
 */
export function traducirEvento(anfitrion, evento) {
  const ev = comoObjeto(evento);
  if (anfitrion === 'claude') {
    return [{ tool_name: String(ev.tool_name ?? ''), tool_input: comoObjeto(ev.tool_input), tool_response: ev.tool_response }];
  }
  return leerEventoDeAnfitrion(anfitrion, ev).map((i) => {
    const clave = i.modo === undefined ? i.herramienta : `${i.herramienta}/${i.modo}`;
    const nombre = i.origen ?? (Object.hasOwn(NOMBRE_V1, clave) ? NOMBRE_V1[clave] : i.herramienta);
    return { tool_name: nombre, tool_input: i.entrada, ...(i.respuesta === undefined ? {} : { tool_response: i.respuesta }) };
  });
}

/** Nombre con el que Fragua registra su hook en `.agents/hooks.json` de Antigravity (el primer nivel del archivo es el nombre del hook). */
export const NOMBRE_HOOK_ANTIGRAVITY = 'fragua';

/**
 * Los hooks posteriores de un anfitrión con su orden (la de cada modo). Con la orden LEGADA (`fragua guardian evaluar`) solo hay
 * memoria: `contexto` y `convenciones` existen únicamente en la copia autónoma (`entrada.js`).
 * @param {string} anfitrion @param {string} orden
 * @returns {{ modo: string, orden: string }[]}
 */
function posteriores(anfitrion, orden) {
  /** @type {{ modo: string, orden: string }[]} */ const out = [];
  for (const modo of POSTERIORES_POR_ANFITRION[anfitrion] ?? []) {
    const o = ordenDeModo(orden, modo);
    if (o !== null) out.push({ modo, orden: o });
  }
  return out;
}

/** Lo que vale para las dos formas de la extensión de opencode (fuentes y límites; docs/COMPATIBILIDAD.md). */
const NOTA_OPENCODE = 'La extensión sigue la interfaz de opencode 2 (`setup` y `ctx.tool.hook("execute.before")`) y la de opencode 1.18.29 o posterior (`server` y `tool.execute.before`), según su documentación y su código publicado (v2.4.5 y v1.19.6, leídos el 2026-12-05). NO PROBADO con la herramienta instalada. Queda fuera: si opencode no puede cargar la extensión, o su configuración la desactiva (`plugins: ["-fragua-guardian"]` o `"-*"` en `opencode.json`; `--pure` en la versión 1), la sesión sigue SIN guardián: compruébalo con `opencode plugin list`. La extensión autónoma registra además memoria, contexto y convenciones después de cada herramienta (nunca bloquean); la forma con orden de intérprete, no. Solo opencode 2 informa de qué agente actúa: en la versión 1 no se aplican las reglas por agente.';

/**
 * Código de la extensión de opencode (spec 2026-12-05-herramientas-al-dia, REQ-001). Exporta por defecto UN objeto que sirve a las
 * dos versiones mayores: opencode 2 lee `id` y `setup` (`@opencode/plugin`: `Plugin.define` devuelve el objeto tal cual, así que no
 * hace falta importarlo) y opencode 1.18.29 o posterior lee `id` y `server`. En las dos, una excepción en el hook anterior a la
 * herramienta impide que se ejecute. Falla cerrado en todo lo que el archivo controla: argumentos que no se pueden evaluar, guardián
 * ausente, `node` ausente, salida distinta de 0 o tiempo agotado. `node` se busca solo en las entradas absolutas del PATH, nunca en la
 * carpeta del proyecto.
 * @param {{ origen: string, constantes: readonly string[], lanzar: readonly string[], previo?: readonly string[], posterior?: boolean }} p
 *   `constantes`: líneas con lo que cambia de una forma a otra; `lanzar`: cuerpo de `lanzar(texto, correr, extra)`;
 *   `posterior`: registra además los hooks posteriores (solo la copia autónoma: `extra` son argumentos de `entrada.js`).
 * @returns {string}
 */
function extensionOpencode({ origen, constantes, lanzar, previo = [], posterior = false }) {
  return [
    `// Generado por Fragua (fragua init --con-hooks). ${origen}`,
    '// Sirve a opencode 2 (`setup`) y a opencode 1.18.29 o posterior (`server`). Si el hook lanza, la herramienta no se ejecuta.',
    '// Falla cerrado dentro del hook. Si opencode no puede cargar este archivo, o su configuración lo desactiva, la sesión sigue SIN guardián.',
    'import { spawn } from "node:child_process";',
    'import { existsSync, statSync } from "node:fs";',
    'import { delimiter, isAbsolute, join, resolve } from "node:path";',
    'import { fileURLToPath } from "node:url";',
    '',
    ...constantes,
    'const LIMITE_MS = 30000;',
    '',
    'const parar = (motivo) => new Error(`Fragua detuvo esta acción: ${motivo}`);',
    '',
    '// Con qué argumento tiene que llegar cada herramienta para que el guardián pueda evaluarla (nombres de las versiones 1 y 2)',
    'const ARGUMENTOS = {',
    '  shell: ["command", "cmd", "script"], bash: ["command", "cmd", "script"],',
    '  read: ["path", "filePath"], write: ["path", "filePath"], edit: ["path", "filePath"],',
    '  patch: ["patchText"], apply_patch: ["patchText"],',
    '};',
    '// Las que el modelo puede mandar como texto suelto',
    'const CAMPO_DE_TEXTO = { shell: "command", bash: "command", patch: "patchText", apply_patch: "patchText", execute: "code" };',
    '',
    'function argumentosDe(herramienta, entrada) {',
    '  if (typeof herramienta !== "string" || herramienta === "") throw parar("la llamada no dice qué herramienta es");',
    '  let a = entrada ?? {};',
    '  if (typeof a === "string") {',
    '    let json;',
    '    try { json = JSON.parse(a); } catch { /* no es JSON */ }',
    '    if (json && typeof json === "object") a = json;',
    '    else if (Object.hasOwn(CAMPO_DE_TEXTO, herramienta)) a = { [CAMPO_DE_TEXTO[herramienta]]: a };',
    '  }',
    '  if (typeof a !== "object" || a === null || Array.isArray(a)) throw parar(`los argumentos de «${herramienta}» llegan en una forma que no se puede evaluar`);',
    '  const claves = Object.hasOwn(ARGUMENTOS, herramienta) ? ARGUMENTOS[herramienta] : null;',
    '  if (claves && !claves.some((k) => (typeof a[k] === "string" || Array.isArray(a[k])) && a[k].length > 0)) throw parar(`«${herramienta}» llega sin ${claves.join(" ni ")}: no se puede evaluar`);',
    '  if (claves && claves[0] === "patchText" && !/^\\s*\\*\\*\\* (?:Add|Update|Delete) File:/m.test(String(a.patchText))) throw parar(`el parche de «${herramienta}» no nombra ningún archivo: no se puede evaluar`);',
    '  return a;',
    '}',
    '',
    'const esCarpeta = (ruta) => { try { return statSync(ruta).isDirectory(); } catch { return false; } };',
    '',
    '// La carpeta desde la que se miden las rutas relativas: la que pide la acción (`workdir`) o la del proyecto abierto',
    'function carpetaDe(base, a) {',
    '  const proyecto = typeof base === "string" && isAbsolute(base) && esCarpeta(base) ? base : undefined;',
    '  const pedida = typeof a.workdir === "string" && a.workdir !== "" ? resolve(proyecto ?? process.cwd(), a.workdir) : undefined;',
    '  return pedida && esCarpeta(pedida) ? pedida : proyecto;',
    '}',
    '',
    '// Resuelve con null si el guardián permite; con el motivo si bloquea, no arranca o no termina a tiempo',
    'function correrGuardian(texto, carpeta, arrancar) {',
    '  return new Promise((resolver) => {',
    '    let errores = "";',
    '    const hijo = arrancar({ cwd: carpeta, stdio: ["pipe", "ignore", "pipe"], windowsHide: true });',
    '    const reloj = setTimeout(() => { hijo.kill(); terminar("el guardián no terminó a tiempo"); }, LIMITE_MS);',
    '    const terminar = (motivo) => { clearTimeout(reloj); resolver(motivo); };',
    '    hijo.stderr.on("data", (d) => { if (errores.length < 8000) errores += d; });',
    '    hijo.on("error", (e) => terminar(`el guardián no pudo ejecutarse: ${e.message}`));',
    '    hijo.on("close", (codigo) => terminar(codigo === 0 ? null : errores.trim() || `el guardián salió con ${codigo}`));',
    '    hijo.stdin.on("error", () => { /* el proceso terminó sin leer: lo dice su código de salida */ });',
    '    hijo.stdin.end(texto);',
    '  });',
    '}',
    '',
    ...previo,
    'function lanzar(texto, correr, extra) {',
    ...lanzar,
    '}',
    '',
    '// El agente que informa la herramienta (solo opencode 2); un nombre con otra forma no se pasa',
    'const argumentosDeAgente = (agente) => (typeof agente === "string" && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(agente) ? ["--agente", agente] : []);',
    '',
    'async function evaluar(herramienta, entrada, base, agente) {',
    '  const a = argumentosDe(herramienta, entrada);',
    '  const texto = JSON.stringify({ tool_name: herramienta, tool_input: a });',
    '  const motivo = await lanzar(texto, (t, arrancar) => correrGuardian(t, carpetaDe(base, a), arrancar), argumentosDeAgente(agente));',
    '  if (motivo !== null) throw parar(motivo);',
    '}',
    '',
    ...(posterior ? [
      '// Después de la herramienta: registra y avisa. Nada de aquí puede detener ni alterar lo que ya se ejecutó',
      'const ESCRIBEN = ["write", "edit", "patch", "apply_patch"];',
      'async function registrar(herramienta, entrada, base, agente, respuesta) {',
      '  try {',
      '    const a = argumentosDe(herramienta, entrada);',
      '    const texto = JSON.stringify({ tool_name: herramienta, tool_input: a, tool_response: respuesta });',
      '    const modos = ESCRIBEN.includes(herramienta) ? ["memoria", "convenciones", "contexto"] : ["contexto"];',
      '    for (const modo of modos) {',
      '      await lanzar(texto, (t, arrancar) => correrGuardian(t, carpetaDe(base, a), arrancar), [`--${modo}`, ...argumentosDeAgente(agente)]);',
      '    }',
      '  } catch (e) {',
      '    console.error(`Fragua no pudo registrar después de «${herramienta}»: ${e instanceof Error ? e.message : String(e)}`);',
      '  }',
      '}',
      '',
    ] : []),
    'const FraguaGuardian = {',
    '  id: "fragua-guardian",',
    '  // opencode 2',
    '  async setup(ctx) {',
    '    await ctx.tool.hook("execute.before", (evento) => evaluar(evento.tool, evento.input, ctx.location?.directory, evento.agent));',
    ...(posterior ? ['    await ctx.tool.hook("execute.after", (evento) => (evento.status === "error" ? undefined : registrar(evento.tool, evento.input, ctx.location?.directory, evento.agent, evento.result)));'] : []),
    '  },',
    '  // opencode 1',
    '  async server(contexto) {',
    '    return {',
    '      "tool.execute.before": (input, output) => evaluar(input.tool, output.args, contexto?.directory),',
    ...(posterior ? ['      "tool.execute.after": (input, output) => registrar(input.tool, input.args, contexto?.directory, undefined, output?.output),'] : []),
    '    };',
    '  },',
    '};',
    '',
    'export default FraguaGuardian;',
    '',
  ].join('\n');
}

/**
 * ¿Tiene esta extensión de opencode la forma que escribe Fragua hoy? La anterior solo la carga opencode 1: en opencode 2 la
 * sesión seguiría sin guardián.
 * @param {string} texto
 */
export const extensionOpencodeVigente = (texto) => /^export default FraguaGuardian;\r?$/m.test(texto) && /ctx\.tool\.hook\("execute\.before"/.test(texto);

/**
 * Archivos de configuración que registra el guardián en cada herramienta.
 * `fusionable: false`: si el archivo ya existe NO se toca (puede traer otra configuración); se avisa con el fragmento.
 * `formaAnterior` (opcional): si el archivo instalado sigue una forma que la herramienta ya no carga, devuelve el motivo.
 * @typedef {{ nombre: string, ruta: string, contenido: (orden: string) => string, nota: string, formaAnterior?: (texto: string) => string|null }} PlantillaHook
 * @type {Readonly<Record<string, PlantillaHook>>}
 */
export const PLANTILLAS_HOOKS = Object.freeze({
  cursor: {
    nombre: 'Cursor',
    ruta: '.cursor/hooks.json',
    // `failClosed`: si el hook falla, se bloquea (por defecto Cursor deja pasar)
    contenido: (orden) => JSON.stringify({
      version: 1,
      hooks: {
        beforeShellExecution: [{ command: orden, failClosed: true }],
        beforeReadFile: [{ command: orden, failClosed: true }],
        preToolUse: [{ command: orden, failClosed: true }],
        // Posteriores (nunca bloquean, sin failClosed): memoria y convenciones tras editar un archivo
        afterFileEdit: posteriores('cursor', orden).map((p) => ({ command: p.orden })),
      },
    }, null, 2) + '\n',
    nota: 'Guardián: falla cerrado (failClosed); Cursor deja pasar un hook que falle salvo esa opción. Memoria y convenciones (afterFileEdit): registran y validan ediciones, no bloquean. Sin hook de contexto: `afterFileEdit` solo cubre ediciones de archivo y no la salida de las demás herramientas.',
  },
  copilot: {
    nombre: 'GitHub Copilot',
    ruta: '.github/hooks/fragua-guardian.json',
    contenido: (orden) => JSON.stringify({
      version: 1,
      hooks: {
        preToolUse: [{ type: 'command', bash: orden, powershell: orden, timeoutSec: 30 }],
        postToolUse: posteriores('copilot', orden).map((p) => ({ type: 'command', bash: p.orden, powershell: p.orden, timeoutSec: 30 })),
      },
    }, null, 2) + '\n',
    nota: 'Guardián: falla cerrado ante un error del hook; ante un tiempo agotado deja pasar y avisa. Posteriores (postToolUse): memoria, contexto y convenciones; registran y avisan, no bloquean.',
  },
  gemini: {
    nombre: 'Gemini CLI',
    ruta: '.gemini/settings.json',
    contenido: (orden) => JSON.stringify({
      hooks: {
        BeforeTool: [{ matcher: '.*', hooks: [{ name: 'fragua-guardian', type: 'command', command: orden, timeout: 30000 }] }],
        AfterTool: [{ matcher: '.*', hooks: posteriores('gemini', orden).map((p) => ({ name: `fragua-${p.modo}`, type: 'command', command: p.orden, timeout: 30000 })) }],
      },
    }, null, 2) + '\n',
    nota: 'Guardián: FALLA ABIERTO; si `fragua` no está instalado o el hook se rompe, la acción continúa. Solo el código de salida 2 bloquea. Posteriores (AfterTool: memoria, contexto y convenciones): la orden sale siempre con 0, porque un 2 reemplazaría el resultado de la herramienta; los avisos van por stderr y como `hookSpecificOutput.additionalContext` (según la documentación, sin probar en la herramienta).',
  },
  codex: {
    nombre: 'Codex CLI',
    ruta: '.codex/hooks.json',
    contenido: (orden) => JSON.stringify({
      hooks: {
        PreToolUse: [{ matcher: '.*', hooks: [{ type: 'command', command: orden, timeout: 30, statusMessage: 'Fragua: guardián' }] }],
        PostToolUse: [{ matcher: '.*', hooks: posteriores('codex', orden).map((p) => ({ type: 'command', command: p.orden, timeout: 30, statusMessage: `Fragua: ${p.modo}` })) }],
      },
    }, null, 2) + '\n',
    nota: 'Guardián: FALLA ABIERTO ante error, tiempo agotado o respuesta mal formada. Los hooks del proyecto solo se cargan si la carpeta `.codex/` es de confianza y hay que revisarlos y aprobarlos en Codex. Posteriores (PostToolUse: memoria, contexto y convenciones): salen siempre con 0; los avisos van por stderr y como `hookSpecificOutput.additionalContext` (según la documentación, sin probar en la herramienta).',
  },
  // Antigravity (antigravity.google/docs/hooks, 2026-12-03). El primer nivel es el NOMBRE del hook (`fragua`), con `enabled` y los
  // eventos; `timeout` en segundos. Matcher `*`: todas las herramientas (el guardián también decide lecturas, delegación y
  // herramientas futuras que traigan una orden o una ruta). Para bloquear hay que imprimir JSON `deny` y salir con 0.
  antigravity: {
    nombre: 'Antigravity',
    ruta: '.agents/hooks.json',
    contenido: (orden) => JSON.stringify({
      [NOMBRE_HOOK_ANTIGRAVITY]: {
        enabled: true,
        PreToolUse: [{ matcher: '*', hooks: [{ type: 'command', command: orden, timeout: 30 }] }],
        // Solo tras escribir o editar un archivo: `PostToolUse` no trae la salida de la herramienta
        PostToolUse: [{ matcher: 'write_file|edit_file', hooks: posteriores('antigravity', orden).map((p) => ({ type: 'command', command: p.orden, timeout: 30 })) }],
      },
    }, null, 2) + '\n',
    nota: 'Guardián: FALLA ABIERTO; para bloquear imprime `{"decision":"deny","reason":…}` y sale con 0 (un código distinto de 0 se ignora según el spike). Posteriores (PostToolUse: memoria y convenciones): registran y avisan por stderr, no bloquean.',
  },
  windsurf: {
    nombre: 'Windsurf (Devin)',
    ruta: '.devin/hooks.v1.json',
    // En este archivo el objeto de hooks es el archivo entero (sin clave "hooks"); `timeout` en segundos
    contenido: (orden) => JSON.stringify({
      PreToolUse: [{ matcher: '.*', hooks: [{ type: 'command', command: orden, timeout: 30 }] }],
      // Posteriores: memoria y convenciones solo tras escribir o editar; contexto tras cualquier herramienta (trae `tool_response`).
      // Todas salen siempre con 0
      PostToolUse: [
        { matcher: 'write|edit|apply_patch', hooks: posteriores('windsurf', orden).filter((p) => p.modo !== 'contexto').map((p) => ({ type: 'command', command: p.orden, timeout: 30 })) },
        ...(posteriores('windsurf', orden).some((p) => p.modo === 'contexto')
          ? [{ matcher: '.*', hooks: posteriores('windsurf', orden).filter((p) => p.modo === 'contexto').map((p) => ({ type: 'command', command: p.orden, timeout: 30 })) }]
          : []),
      ],
    }, null, 2) + '\n',
    nota: 'Guardián: FALLA ABIERTO; solo la salida 2 bloquea, y un error, un tiempo agotado o `fragua` ausente dejan pasar (documentado). Los nombres de herramienta `read`, `write`, `edit`, `apply_patch` y `exec` están confirmados, pero las claves de `tool_input` solo para `exec`: en las herramientas de archivo la ruta se busca por heurística (clave con «path» o «file») y, si la herramienta usa otra, esa acción pasa sin evaluar. Posteriores (PostToolUse): memoria, convenciones y contexto; registran y avisan, no bloquean. Los hooks no corren con el espacio de trabajo en Restricted Mode.',
  },
  opencode: {
    nombre: 'opencode',
    ruta: '.opencode/plugins/fragua-guardian.js',
    // La «configuración» de opencode es código: la extensión que ejecuta la orden por un intérprete (forma legada)
    contenido: (orden) => extensionOpencode({
      origen: 'Registra el guardián antes de cada herramienta.',
      constantes: [`const ORDEN = ${JSON.stringify(orden)};`],
      lanzar: ['  return correr(texto, (opciones) => spawn(ORDEN, { ...opciones, shell: true }));'],
    }),
    nota: `Guardián: FALLA CERRADO dentro del hook (la extensión lanza si \`fragua\` falla). ${NOTA_OPENCODE}`,
    // La «configuración» de opencode es código: la forma anterior lleva la orden, pero la versión vigente no la carga
    formaAnterior: (texto) => (/\bFraguaGuardian\b/.test(texto) && !extensionOpencodeVigente(texto)
      ? 'sigue la interfaz anterior de las extensiones de opencode: opencode 2 no la carga y la sesión sigue SIN guardián.'
      : null),
  },
});

/**
 * De la orden del guardián a la de la memoria del mismo anfitrión. Entiende las dos formas: la legada
 * (`fragua guardian evaluar …` → `fragua memoria registrar …`) y la autónoma (`node ".fragua/guardian/entrada.js" …` →
 * la misma con `--memoria` y SIN el envoltorio `|| exit 2`: la memoria no es una barrera y un 2 ocultaría el resultado).
 */
export const ordenDeMemoria = (/** @type {string} */ orden) => {
  if (orden.includes('guardian evaluar')) return orden.replace('guardian evaluar', 'memoria registrar');
  const sinEnvoltorio = orden.replace(/\s*\|\|\s*exit 2\s*$/, '');
  return sinEnvoltorio.includes('entrada.js') ? `${sinEnvoltorio} --memoria` : sinEnvoltorio;
};

/**
 * Orden de un hook posterior (`memoria`, `contexto` o `convenciones`) derivada de la del guardián. `memoria` entiende la legada y la
 * autónoma (`ordenDeMemoria`); `contexto` y `convenciones` solo existen en la copia autónoma (`entrada.js --contexto`,
 * `--convenciones`, sin el envoltorio `|| exit 2`): con la orden legada devuelven `null`.
 * @param {string} orden  la del guardián
 * @param {'memoria'|'contexto'|'convenciones'|string} modo
 * @returns {string|null}
 */
export function ordenDeModo(orden, modo) {
  if (modo === 'memoria') return ordenDeMemoria(orden);
  if (modo !== 'contexto' && modo !== 'convenciones') throw new Error(`Modo de hook posterior desconocido: "${modo}" (memoria, contexto o convenciones)`);
  if (orden.includes('guardian evaluar')) return null;
  const sinEnvoltorio = orden.replace(/\s*\|\|\s*exit 2\s*$/, '');
  return sinEnvoltorio.includes('entrada.js') ? `${sinEnvoltorio} --${modo}` : null;
}

/**
 * Orden LEGADA que ejecuta el hook de ese anfitrión: exige `fragua` en el PATH. Es lo que `init` registra hoy y lo que
 * `update` debe reconocer para migrar (`plantilla.contenido(ordenLegada(x))`, spec guardian-autonomo §4.3).
 */
export const ordenLegada = (/** @type {string} */ anfitrion) => `fragua guardian evaluar --anfitrion ${anfitrion}`;

/** Orden que ejecuta el hook de ese anfitrión (la legada; el cableado de la autónoma en `init` es la tarea T7). */
export const ordenDeGuardian = ordenLegada;

// ─── Guardián autónomo (spec 2026-11-29-guardian-autonomo; ADR-39 en propuesta) ───────────────────────────────────────────

/** Carpeta de la copia autónoma, relativa al proyecto (decisión D2: propuesta pendiente del dueño). */
export const DIR_GUARDIAN_AUTONOMO = '.fragua/guardian';

/** Herramientas donde un error o un código que no es 2 DEJA PASAR la acción (documentación guardada; sin probar en real). */
export const ANFITRIONES_FALLAN_ABIERTO = Object.freeze(['gemini', 'codex', 'antigravity', 'windsurf']);

/**
 * Donde la orden lanza el guardián como proceso hijo con límite de tiempo y convierte un fallo o una demora en bloqueo explícito
 * (spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 2). Límite: si el arnés no lanza la orden, Fragua no puede bloquear.
 */
export const ANFITRIONES_GUARDIAN_HIJO = Object.freeze(['codex', 'antigravity']);

/** Donde el envoltorio `|| exit 2` tiene sentido: la herramienta falla abierta y un 2 bloquea (Antigravity ignora un código distinto de 0). */
export const ANFITRIONES_CON_ENVOLTORIO = Object.freeze(ANFITRIONES_FALLAN_ABIERTO.filter((a) => BLOQUEO_POR_ANFITRION[a] !== 'json-deny'));

/**
 * El programa de la orden registrada: sube desde la carpeta de la sesión (antes, desde la raíz que la herramienta documente en una
 * variable de entorno) hasta encontrar `.fragua/guardian/entrada.js` y lo carga en el mismo proceso. Si no lo encuentra o no carga,
 * BLOQUEA (los hooks posteriores solo avisan). Va entre comillas dobles y no puede llevar `$`, `%`, acento grave, barra invertida,
 * circunflejo ni comillas dobles: así lo reciben igual `sh`, Bash, `cmd.exe` y Windows PowerShell 5.1 (probado en
 * `tests/guardian-orden-anclada.test.js`). Solo ASCII: PowerShell 5.1 no garantiza el resto al pasar argumentos.
 * @param {string} anfitrion
 */
function programaLocalizador(anfitrion) {
  const variable = Object.hasOwn(VARIABLE_DE_RAIZ_POR_ANFITRION, anfitrion) ? VARIABLE_DE_RAIZ_POR_ANFITRION[anfitrion] : undefined;
  const bases = variable === undefined ? '[process.cwd()]' : `[process.env.${variable},process.cwd()]`;
  const jsonDeny = BLOQUEO_POR_ANFITRION[anfitrion] === 'json-deny';
  let bloquear = 'process.exitCode=2';
  if (jsonDeny) bloquear = "console.log(JSON.stringify({decision:'deny',reason:t}))";
  else if (ANFITRIONES_CON_SALIDA_JSON.includes(anfitrion)) bloquear = "console.log(JSON.stringify({hookSpecificOutput:{hookEventName:'PreToolUse',permissionDecision:'deny',permissionDecisionReason:t}}))";
  return [
    "const s=require('fs'),p=require('path'),a=process.argv.slice(2);",
    "let e='';",
    `for(const b of ${bases}){let d=b?p.resolve(b):'';while(d&&e===''){const f=p.join(d,'${DIR_GUARDIAN_AUTONOMO}/entrada.js'),u=p.dirname(d);if(s.existsSync(f))e=f;d=u===d?'':u}}`,
    "const no=(m)=>{const t='Fragua detuvo esta accion: '+m+'. Ejecuta: fragua doctor';console.error(t);",
    `if(['memoria','contexto','convenciones'].some((x)=>a.includes('--'+x))){${jsonDeny ? "console.log('{}')" : ''}}else{${bloquear}}};`,
    ANFITRIONES_GUARDIAN_HIJO.includes(anfitrion)
      // Codex y Antigravity dejan pasar si el hook falla o se pasa de tiempo: el guardián corre como proceso hijo con un límite
      // (20 s por defecto, por debajo de los 30 s del arnés; FRAGUA_GUARDIAN_LIMITE_MS solo lo puede bajar) y cualquier fallo,
      // demora o salida sin respuesta termina en un bloqueo explícito en el formato propio. Solo vale un entero positivo (si no,
      // 20 s), y todo va dentro de try: una excepción aquí también bloquea (revisión de seguridad 2026-12-05).
      ? "if(e){try{const v=Number(process.env.FRAGUA_GUARDIAN_LIMITE_MS),l=Number.isInteger(v)&&v>0?Math.min(v,20000):20000;let i='';try{i=s.readFileSync(0,'utf8')}catch{}" +
        "const r=require('child_process').spawnSync(process.execPath,[e,...a],{input:i,encoding:'utf8',timeout:l,windowsHide:true});" +
        "process.stderr.write(r.stderr||'');" +
        "if(r.error&&r.error.code==='ETIMEDOUT'){no('el guardian no respondio en '+l+' ms (tiempo agotado)')}" +
        "else if(r.error){no('el guardian no arranco: '+r.error.message)}" +
        "else if(r.status===0||(r.status===2&&(r.stdout||'').trim()!=='')){process.stdout.write(r.stdout||'');process.exitCode=r.status}" +
        "else{no('el guardian termino con un error (codigo '+r.status+')')}}catch(x){no('el guardian no se pudo lanzar: '+(x&&x.message))}}"
      : "if(e){process.argv=[process.argv[0],e,...a];import(require('url').pathToFileURL(e).href).catch((x)=>no('el guardian no se pudo cargar: '+x.message))}",
    `else{no('no se encuentra ${DIR_GUARDIAN_AUTONOMO}/entrada.js desde '+process.cwd())}`,
  ].join('');
}

/**
 * Orden autónoma: ejecuta la copia del guardián del proyecto con `node`, sin `fragua` en el PATH.
 *  - `anclaje: 'buscado'` (por defecto; spec 2026-12-02-guardian-correcciones-de-auditoria, ADR-49 en propuesta): un programa corto
 *    localiza la copia subiendo desde la carpeta de la sesión, así que arranca desde una subcarpeta;
 *  - `anclaje: 'relativo'`: `node ".fragua/guardian/entrada.js" …`, la forma anterior; solo arranca desde la raíz. `update` la migra.
 *    Es la que sigue usando opencode, cuyo plugin se ancla por su propia ubicación;
 *  - `anclaje: 'absoluto'`: la ruta absoluta de `raiz` en la orden. No se versiona (lleva la ruta de esta máquina).
 *  - `envoltorio: true`: añade ` || exit 2`, que convierte «no arrancó» (1, 127) en 2. SOLO en Gemini, Codex y Windsurf, que
 *    fallan abiertos Y bloquean con el código 2 (en Antigravity un código distinto de 0 se ignora: no aplica). Por defecto NO se activa (D3): `||` no existe en Windows PowerShell 5.1.
 * @param {string} anfitrion
 * @param {{ anclaje?: 'buscado'|'relativo'|'absoluto', raiz?: string, envoltorio?: boolean }} [opc]
 */
export function ordenAutonoma(anfitrion, { anclaje, raiz, envoltorio = false } = {}) {
  if (!ANFITRIONES_CON_HOOK.includes(anfitrion)) throw new Error(`Anfitrión desconocido: "${anfitrion}"`);
  const modo = anclaje ?? (anfitrion === 'opencode' ? 'relativo' : 'buscado');
  if (modo !== 'buscado' && modo !== 'relativo' && modo !== 'absoluto') throw new Error(`Anclaje desconocido: "${modo}" (buscado, relativo o absoluto)`);
  const salida = modo !== 'relativo' && ANFITRIONES_CON_SALIDA_JSON.includes(anfitrion) ? ' --salida-json' : '';
  let orden;
  if (modo === 'buscado') {
    orden = `node -e "${programaLocalizador(anfitrion)}" fragua --anfitrion ${anfitrion}${salida}`;
  } else {
    let ruta = `${DIR_GUARDIAN_AUTONOMO}/entrada.js`;
    if (modo === 'absoluto') {
      if (!raiz) throw new Error('El anclaje absoluto necesita la raíz del proyecto');
      if (raiz.includes('"')) throw new Error('La raíz del proyecto lleva una comilla doble: no se puede anclar');
      ruta = `${raiz.replace(/\\/g, '/').replace(/\/+$/, '')}/${ruta}`;
    }
    orden = `node "${ruta}" --anfitrion ${anfitrion}${salida}`;
  }
  if (envoltorio) {
    if (!ANFITRIONES_CON_ENVOLTORIO.includes(anfitrion)) throw new Error(`El envoltorio "|| exit 2" solo tiene sentido donde la herramienta falla abierta y bloquea con el código 2 (${ANFITRIONES_CON_ENVOLTORIO.join(', ')}), no en ${anfitrion}`);
    orden += ' || exit 2';
  }
  return orden;
}

/**
 * Extensión de opencode que ejecuta la copia autónoma (la forma de `extensionOpencode`). Ancla la ruta por la UBICACIÓN de la
 * extensión (no por el directorio de trabajo), comprueba que el script existe y lanza con un mensaje claro si no.
 * @param {{ anclaje?: 'relativo'|'absoluto', raiz?: string }} [opc]
 */
export function pluginOpencodeAutonomo({ anclaje = 'relativo', raiz } = {}) {
  let entrada = 'fileURLToPath(new URL("../../.fragua/guardian/entrada.js", import.meta.url))';
  if (anclaje === 'absoluto') {
    if (!raiz) throw new Error('El anclaje absoluto necesita la raíz del proyecto');
    entrada = JSON.stringify(`${raiz.replace(/\\/g, '/').replace(/\/+$/, '')}/${DIR_GUARDIAN_AUTONOMO}/entrada.js`);
  }
  return extensionOpencode({
    origen: 'Registra el guardián autónomo antes de cada herramienta, y la memoria, el contexto y las convenciones después.',
    posterior: true,
    constantes: [`const ENTRADA = ${entrada};`],
    previo: [
      '// `node` solo desde las entradas absolutas del PATH: nunca uno que esté en la carpeta del proyecto',
      'function buscarNode() {',
      '  const nombre = process.platform === "win32" ? "node.exe" : "node";',
      '  for (const entrada of String(process.env.PATH ?? process.env.Path ?? "").split(delimiter)) {',
      '    const carpeta = entrada.replaceAll(String.fromCharCode(34), "");',
      '    if (isAbsolute(carpeta) && existsSync(join(carpeta, nombre))) return join(carpeta, nombre);',
      '  }',
      '  return null;',
      '}',
      '',
    ],
    lanzar: [
      '  if (!existsSync(ENTRADA)) return Promise.resolve(`no se encuentra el guardián (${ENTRADA}). Ejecuta \\`fragua update\\`.`);',
      '  const node = buscarNode();',
      '  if (node === null) return Promise.resolve("no se encuentra `node` en el PATH: instala Node 20 o superior o abre opencode desde una terminal donde exista.");',
      '  return correr(texto, (opciones) => spawn(node, [ENTRADA, "--anfitrion", "opencode", ...(extra ?? [])], opciones));',
    ],
  });
}

/**
 * Notas de lo que se sabe y lo que no del hook autónomo de cada herramienta (para lo que imprime `init`). Honestas: nada de
 * esto está probado en una herramienta real (spec §9).
 * @type {Readonly<Record<string, string>>}
 */
const NOTAS_AUTONOMAS = Object.freeze({
  cursor: 'Guardián autónomo (`node` + .fragua/guardian): falla cerrado (failClosed). La orden localiza la copia desde CURSOR_PROJECT_DIR o la carpeta de la sesión. No confirmado: que Cursor la lance tal cual con su intérprete (probado por simulación). Posteriores (afterFileEdit): memoria y convenciones; sin hook de contexto (ese evento solo cubre ediciones de archivo).',
  copilot: 'Guardián autónomo: un error del hook deniega; un tiempo agotado deja pasar y avisa. La orden localiza la copia subiendo desde la carpeta de la sesión. No confirmado: el directorio desde el que Copilot lanza el hook ni su intérprete.',
  gemini: 'Guardián autónomo: FALLA ABIERTO; solo el código 2 bloquea. La orden localiza la copia desde la carpeta de la sesión (GEMINI_PROJECT_DIR). Si `node` no arranca, la acción continúa (el envoltorio `|| exit 2` no está activo). No confirmado: el hook dentro de una sesión.',
  codex: 'Guardián autónomo: Codex FALLA ABIERTO, pero la orden lanza el guardián como proceso hijo con un límite de 20 s y convierte un error, una demora o una salida sin respuesta en `permissionDecision: "deny"` (probado por simulación). Límite: si Codex no lanza la orden (falta `node`, hooks sin aprobar), no hay bloqueo. En Windows Codex lanza el hook con PowerShell, que pierde el código 2; por eso el bloqueo va como JSON `permissionDecision: "deny"` con código 0 (según el código publicado de 0.172.0). La orden localiza la copia subiendo desde la carpeta de la sesión. Los hooks del proyecto solo se cargan si `.codex/` es de confianza y hay que aprobarlos en Codex (al cambiar la orden, otra vez). No confirmado: el hook dentro de una sesión.',
  antigravity: 'Guardián autónomo: Antigravity FALLA ABIERTO, pero la orden lanza el guardián como proceso hijo con un límite de 20 s y convierte un error o una demora en `{"decision":"deny"}` (probado por simulación). El bloqueo se imprime como JSON `{"decision":"deny","reason":…}` y sale con 0, porque según el spike un código distinto de 0 se registra y se ignora (la página de hooks leída el 2026-12-03 no lo menciona). Por eso el envoltorio `|| exit 2` NO aplica a Antigravity: si `node` no arranca, la acción continúa. La orden localiza la copia subiendo desde la carpeta de la sesión. Sin confirmar: directorio de trabajo del proceso del hook (si no está dentro del proyecto, la orden bloquea todo), comportamiento del código de salida y del tiempo agotado, cómo se combinan las decisiones de varios hooks, y si hay herramientas de lectura o búsqueda con otros nombres. Posteriores (PostToolUse): memoria y convenciones; sin hook de contexto (el evento no trae la salida de la herramienta) y sin canal documentado para devolver el aviso al agente: va a stderr.',
  windsurf: 'Guardián autónomo: FALLA ABIERTO; solo el código 2 bloquea. La orden localiza la copia desde DEVIN_PROJECT_DIR o la carpeta de la sesión. No confirmado: el intérprete que usa en Windows (si fuera PowerShell, el código 2 se perdería y no bloquearía) ni el directorio de trabajo. Los hooks no corren con el espacio de trabajo en Restricted Mode.',
  opencode: `Guardián autónomo: FALLA CERRADO dentro del hook (la extensión lanza si el guardián no se encuentra, bloquea, tarda más de 30 s o no entiende la acción). No confirmado en una sesión real: la carga como módulo con \`import.meta.url\` y \`node:child_process\`. ${NOTA_OPENCODE}`,
});

/**
 * El archivo de hooks de una herramienta apuntando al guardián autónomo (función pura: no toca el disco).
 * @param {string} anfitrion
 * @param {{ anclaje?: 'buscado'|'relativo'|'absoluto', raiz?: string, envoltorio?: boolean }} [opc]
 * @returns {{ ruta: string, contenido: string, orden: string, nota: string }}
 */
export function hookAutonomo(anfitrion, opc = {}) {
  const plantilla = Object.hasOwn(PLANTILLAS_HOOKS, anfitrion) ? PLANTILLAS_HOOKS[anfitrion] : undefined;
  if (!plantilla) throw new Error(`Anfitrión desconocido: "${anfitrion}"`);
  const nota = NOTAS_AUTONOMAS[anfitrion];
  if (anfitrion === 'opencode') {
    // El plugin no usa una orden de terminal: la «orden» es informativa (la misma que ejecuta por dentro)
    const anclaje = opc.anclaje === 'absoluto' ? 'absoluto' : 'relativo'; // el plugin ya se ancla por su ubicación
    const orden = ordenAutonoma(anfitrion, { anclaje, raiz: opc.raiz });
    return { ruta: plantilla.ruta, orden, contenido: pluginOpencodeAutonomo({ anclaje, raiz: opc.raiz }), nota };
  }
  const orden = ordenAutonoma(anfitrion, opc);
  return { ruta: plantilla.ruta, orden, contenido: plantilla.contenido(orden), nota };
}

// ─── Fusión no destructiva de la configuración de hooks (spec 2026-12-03-hooks-y-guardian-neutrales, D5) ──────────────────────

/**
 * Qué hook de Fragua es una orden: `guardian`, `memoria`, `contexto` o `convenciones`; `null` si no es de Fragua. Reconoce la orden legada
 * (`fragua guardian evaluar`, `fragua memoria registrar`) y la autónoma (`entrada.js`, con o sin modo).
 * @param {unknown} orden
 * @returns {'guardian'|'memoria'|'contexto'|'convenciones'|null}
 */
function tipoDeOrden(orden) {
  if (typeof orden !== 'string') return null;
  // E1-07 (P8, 102-A3): solo el `entrada.js` de la copia autónoma de Fragua; `node tools/entrada.js` es de la persona y no se pisa
  if (ES_ENTRADA_DE_FRAGUA.test(orden)) {
    if (/\s--memoria(\s|$)/.test(orden)) return 'memoria';
    if (/\s--contexto(\s|$)/.test(orden)) return 'contexto';
    if (/\s--convenciones(\s|$)/.test(orden)) return 'convenciones';
    return 'guardian';
  }
  if (/\b(fragua|forge)\s+memoria registrar\b/.test(orden)) return 'memoria';
  if (/\b(fragua|forge)\s+guardian evaluar\b/.test(orden)) return 'guardian';
  return null;
}

/** La orden ejecuta el `entrada.js` de la copia autónoma (`.fragua/guardian/entrada.js`), con cualquier ancla y separador. */
const ES_ENTRADA_DE_FRAGUA = /\.fragua[\\/]+guardian[\\/]+entrada\.js/;

/** @param {any} x */
const esObjetoJson = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** La orden de una entrada de hook (`command`, o `bash` en Copilot). */
const ordenDeEntrada = (/** @type {any} */ h) => (esObjetoJson(h) ? (h.command ?? h.bash) : undefined);

/**
 * Forma de cada archivo de hooks:
 *  - `raiz`: dónde viven los eventos (`hooks`, la raíz entera, o un hook con nombre dentro de la raíz);
 *  - `estilo`: `plano` (cada evento es una lista de órdenes) o `anidado` (lista de grupos `{ matcher, hooks: [...] }`).
 * @type {Readonly<Record<string, { raiz: 'hooks'|'archivo'|'nombre', estilo: 'plano'|'anidado', version?: boolean }>>}
 */
const FORMAS_DE_HOOKS = Object.freeze({
  cursor: { raiz: 'hooks', estilo: 'plano', version: true },
  copilot: { raiz: 'hooks', estilo: 'plano', version: true },
  gemini: { raiz: 'hooks', estilo: 'anidado' },
  codex: { raiz: 'hooks', estilo: 'anidado' },
  windsurf: { raiz: 'archivo', estilo: 'anidado' },
  antigravity: { raiz: 'nombre', estilo: 'anidado' },
});

/** Claves de una entrada de hook que llevan la orden */
const CLAVES_DE_ENTRADA = Object.freeze(['command', 'bash', 'powershell']);

/**
 * La entrada nueva de Fragua con el `--agente <nombre>` que la persona hubiera añadido a la anterior: al migrar o renovar la orden no se
 * pierde la identidad que activa las guardas de solo lectura (spec 2026-12-02-guardian-correcciones-de-auditoria, CA-003-05).
 * @param {any} vieja @param {any} nueva
 */
function conservarAgente(vieja, nueva) {
  const m = /\s--agente\s+([A-Za-z0-9_.:-]+)/.exec(String(ordenDeEntrada(vieja) ?? ''));
  if (m === null) return nueva;
  const out = { ...nueva };
  for (const k of CLAVES_DE_ENTRADA) {
    if (typeof out[k] !== 'string' || /\s--agente\s/.test(out[k])) continue;
    const envoltorio = /\s*\|\|\s*exit 2\s*$/.exec(out[k]);
    const base = envoltorio === null ? out[k] : out[k].slice(0, envoltorio.index);
    out[k] = `${base} --agente ${m[1]}${envoltorio === null ? '' : ' || exit 2'}`;
  }
  return out;
}

/**
 * Funde los eventos de la plantilla en los eventos previos de una persona (objeto evento → lista). Una entrada de Fragua previa (por su
 * orden) se reemplaza en su sitio por la de la plantilla del mismo tipo; las que faltan se añaden; todo lo demás queda como estaba.
 * @param {Record<string, any>} previos  eventos de la persona (se devuelve una copia)
 * @param {Record<string, any>} plantilla  eventos de la plantilla
 * @param {'plano'|'anidado'} estilo
 * @param {boolean} soloPlantilla  validar solo los eventos de la plantilla (la raíz del archivo puede traer otras claves)
 * @returns {{ eventos: Record<string, any>, error?: string }}
 */
function fusionarEventos(previos, plantilla, estilo, soloPlantilla) {
  const eventos = { ...previos };
  for (const [ev, v] of Object.entries(previos)) {
    if ((!soloPlantilla || Object.hasOwn(plantilla, ev)) && !Array.isArray(v)) return { eventos: previos, error: `el evento «${ev}» no es una lista` };
  }
  for (const [ev, items] of Object.entries(plantilla)) {
    /** @type {any[]} */ const lista = (previos[ev] ?? []).map((/** @type {any} */ x) => structuredClone(x));
    if (estilo === 'plano') {
      for (const p of items) {
        const tipo = tipoDeOrden(ordenDeEntrada(p));
        const i = lista.findIndex((x) => tipo !== null && tipoDeOrden(ordenDeEntrada(x)) === tipo);
        // Lo que la persona añadió a la entrada de Fragua se conserva; manda lo de Fragua en las claves que son suyas
        if (i >= 0) lista[i] = { ...lista[i], ...conservarAgente(lista[i], p) }; else lista.push(p);
      }
    } else {
      for (const g of items) {
        /** @type {any[]} */ const faltan = [];
        for (const h of g.hooks) {
          const tipo = tipoDeOrden(ordenDeEntrada(h));
          let puesto = false;
          for (const grupo of lista) {
            if (!esObjetoJson(grupo) || !Array.isArray(grupo.hooks)) continue;
            const j = grupo.hooks.findIndex((/** @type {any} */ x) => tipo !== null && tipoDeOrden(ordenDeEntrada(x)) === tipo);
            if (j >= 0) { grupo.hooks[j] = { ...grupo.hooks[j], ...conservarAgente(grupo.hooks[j], h) }; puesto = true; break; }
          }
          if (!puesto) faltan.push(h);
        }
        if (faltan.length > 0) lista.push({ ...g, hooks: faltan });
      }
    }
    eventos[ev] = lista;
  }
  return { eventos };
}

/**
 * El plugin de opencode que corresponde a una orden: el de la copia autónoma si la orden apunta a `entrada.js` (con el ancla relativa o
 * absoluta que traiga), y el heredado (que ejecuta la orden por un intérprete) si no.
 * @param {string} orden
 */
function pluginDeOpencode(orden) {
  const m = /entrada\.js/.test(orden) ? /node\s+"([^"]*entrada\.js)"/.exec(orden) : null;
  if (m === null) return PLANTILLAS_HOOKS.opencode.contenido(orden);
  const ruta = m[1];
  if (ruta === `${DIR_GUARDIAN_AUTONOMO}/entrada.js`) return pluginOpencodeAutonomo({ anclaje: 'relativo' });
  return pluginOpencodeAutonomo({ anclaje: 'absoluto', raiz: ruta.slice(0, -`/${DIR_GUARDIAN_AUTONOMO}/entrada.js`.length) });
}

/**
 * Añade las entradas de Fragua (guardián y, donde proceda, memoria, contexto y convenciones) a la configuración de hooks de una
 * herramienta CONSERVANDO todo lo que la persona ya tenía. Función PURA: no lee ni escribe archivos (patrón de `fusionar-settings.js`).
 *  - sin archivo previo (`null`): la plantilla de la herramienta;
 *  - idempotente: fusionar dos veces da el mismo texto y la segunda devuelve `cambiado: false` (con el texto previo tal cual);
 *  - una entrada de Fragua previa (orden legada o autónoma) se ACTUALIZA en su sitio en vez de duplicarla;
 *  - un archivo ilegible o con una forma inesperada no se toca: `{ cambiado: false, error }`;
 *  - opencode es un plugin de código, no fusionable: solo se reemplaza uno que ya sea de Fragua, nunca uno ajeno.
 * @param {string} clave  herramienta con adaptador de hook
 * @param {string|null|undefined} textoPrevio  contenido del archivo, o null si no existe
 * @param {string} orden  la orden del guardián (`ordenAutonoma(clave)` o `ordenLegada(clave)`)
 * @returns {{ texto: string, cambiado: boolean, error?: string }}
 */
export function fusionarHooks(clave, textoPrevio, orden) {
  if (!Object.hasOwn(PLANTILLAS_HOOKS, clave)) return { texto: '', cambiado: false, error: `no hay adaptador de hook para «${clave}»` };
  const plantilla = PLANTILLAS_HOOKS[clave];

  if (clave === 'opencode') {
    const nuevo = pluginDeOpencode(orden);
    if (textoPrevio === null || textoPrevio === undefined || textoPrevio.trim() === '') return { texto: nuevo, cambiado: true };
    if (!/\bFraguaGuardian\b/.test(textoPrevio)) {
      return { texto: textoPrevio, cambiado: false, error: `${plantilla.ruta} ya existe y no es el plugin de Fragua: un plugin es código y no se fusiona; añade su contenido a mano` };
    }
    return nuevo === textoPrevio ? { texto: textoPrevio, cambiado: false } : { texto: nuevo, cambiado: true };
  }

  const forma = FORMAS_DE_HOOKS[clave];
  const nuevoTexto = plantilla.contenido(orden);
  if (textoPrevio === null || textoPrevio === undefined) return { texto: nuevoTexto, cambiado: true };
  /** @param {string} error */
  const falla = (error) => ({ texto: textoPrevio, cambiado: false, error });

  let previo;
  try { previo = JSON.parse(textoPrevio.replace(/^﻿/, '')); } catch (e) { return falla(`${plantilla.ruta} no es un JSON válido (${/** @type {Error} */ (e).message})`); }
  if (!esObjetoJson(previo)) return falla(`${plantilla.ruta} no es un objeto JSON`);
  const deLaPlantilla = JSON.parse(nuevoTexto);
  const resultado = { ...previo };
  /** @type {{ eventos: Record<string, any>, error?: string }} */
  let fusion;

  if (forma.raiz === 'hooks') {
    if (previo.hooks !== undefined && !esObjetoJson(previo.hooks)) return falla(`${plantilla.ruta}: «hooks» no es un objeto`);
    fusion = fusionarEventos(previo.hooks ?? {}, deLaPlantilla.hooks, forma.estilo, false);
    if (fusion.error === undefined) resultado.hooks = fusion.eventos;
    if (forma.version && resultado.version === undefined) resultado.version = deLaPlantilla.version;
  } else if (forma.raiz === 'archivo') {
    fusion = fusionarEventos(previo, deLaPlantilla, forma.estilo, true);
    if (fusion.error === undefined) Object.assign(resultado, fusion.eventos);
  } else {
    // Antigravity: el primer nivel son hooks con nombre. Fragua usa el suyo o, si ya hay uno cuyas órdenes son de Fragua, ese.
    for (const [nombre, h] of Object.entries(previo)) if (!esObjetoJson(h)) return falla(`${plantilla.ruta}: el hook «${nombre}» no es un objeto`);
    const propio = Object.entries(previo).find(([, h]) => /\.fragua[\\/]+guardian[\\/]+entrada\.js|\b(fragua|forge)\s+(guardian evaluar|memoria registrar)\b/.test(JSON.stringify(h)))?.[0] ?? NOMBRE_HOOK_ANTIGRAVITY;
    const { enabled, ...eventosPlantilla } = deLaPlantilla[NOMBRE_HOOK_ANTIGRAVITY];
    const { enabled: suyo, ...eventosPrevios } = previo[propio] ?? {};
    fusion = fusionarEventos(eventosPrevios, eventosPlantilla, forma.estilo, false);
    if (fusion.error === undefined) resultado[propio] = { enabled: suyo ?? enabled, ...fusion.eventos };
  }
  if (fusion.error !== undefined) return falla(`${plantilla.ruta}: ${fusion.error}`);

  // Sin cambios reales: el texto previo tal cual (no se reformatea el archivo de la persona)
  if (JSON.stringify(resultado) === JSON.stringify(previo)) return { texto: textoPrevio, cambiado: false };
  return { texto: JSON.stringify(resultado, null, 2) + '\n', cambiado: true };
}

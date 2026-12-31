// @ts-check
/**
 * perfiles.js — El enrutador de anfitriones: una tabla declarativa de perfiles, un perfil por herramienta de código
 * (spec 2026-12-03-enrutador-de-anfitriones; ADR-48, propuesta).
 *
 * La fuente de la metodología es una sola y neutral (`commands/`, `skills/`, `agents/`). Lo que cambia de una herramienta a otra
 * —dónde van las skills, qué formato tienen los comandos, cómo se registra el hook, cómo se bloquea una acción, dónde y en qué
 * dialecto se declara el servidor MCP, qué archivo de instrucciones lee y qué puente necesita para leer `AGENTS.md`— es DATO de
 * esta tabla, no una rama de código. Añadir una herramienta es añadir una fila; ningún módulo pregunta «¿es Claude?»: pregunta
 * por una capacidad del perfil (`perfil.comandos.formato`, `perfil.hooks`, `perfil.mcp`…).
 *
 * Todo lo que la documentación oficial no confirmó va en `sinConfirmar` del perfil, y NO puede sostener una garantía
 * (docs/ANFITRIONES.md y `fragua doctor` lo repiten). Fuente de lo confirmado: el spike
 * `.sdd/especificaciones/2026-12-03-transversalidad/spikes/convenciones-anfitriones.md` (documentación oficial, leída el
 * 2026-12-01 y 2026-12-02) y, para las herramientas anteriores al spike, `core/instalacion/herramientas-destino.js`.
 *
 * Funciones y datos puros: no leen ni escriben archivos.
 */

/**
 * @typedef {'md'|'toml'|'skills'|'ninguno'} FormatoComandos
 *   `md`: un archivo Markdown por comando en `carpeta` (Claude Code los fusionó con las skills pero sigue leyéndolos);
 *   `toml`: un `.toml` por comando (`prompt`, `description`; Gemini CLI); `skills`: los comandos son skills (la vía común);
 *   `ninguno`: la herramienta no tiene comandos propios.
 *
 * @typedef {Object} PerfilSkills
 * @property {string|null} proyecto  Carpeta de skills del proyecto (relativa, con `/`); null: la da `--carpeta-skills`.
 * @property {string|null} usuario   Carpeta de skills del usuario (con `~/`); null: sin carpeta de usuario confirmada.
 * @property {number|null} descripcionMax  Tope de caracteres de la descripción que la herramienta carga siempre (no del estándar).
 * @property {number|null} cuerpoMaxBytes  Tope de bytes del cuerpo que carga de golpe.
 * @property {readonly string[]} campos  Campos de frontmatter que la variante de esta herramienta conserva (el resto se quita).
 *
 * @typedef {Object} PerfilComandos
 * @property {FormatoComandos} formato
 * @property {string|null} carpeta
 * @property {string|null} extension
 * @property {string|null} argumentos  Cómo se escribe «los argumentos de la persona» en un comando de esta herramienta.
 *
 * @typedef {Object} PerfilAgentes
 * @property {string|null} formato  Clave de `core/instalacion/agentes-nativos.js` (`copilot`, `cursor`…) o `claude`; null: sin formato confirmado (rol-*).
 * @property {string|null} carpeta
 *
 * @typedef {Object} Puente
 * @property {'importar'|'configuracion-json'} tipo
 * @property {string} archivo   Archivo que se escribe o completa.
 * @property {string} [linea]   `importar`: línea que se añade (p. ej. `@AGENTS.md`).
 * @property {string} [ruta]    `configuracion-json`: ruta con puntos de la clave (p. ej. `context.fileName`).
 * @property {readonly string[]} [valor]  `configuracion-json`: valor que la lista debe contener.
 *
 * @typedef {Object} PerfilInstrucciones
 * @property {string} archivo         Archivo propio de la herramienta (`CLAUDE.md`, `GEMINI.md`…); `AGENTS.md` si es el mismo.
 * @property {boolean} leeAgentsMd    ¿Lee `AGENTS.md` sin ayuda?
 * @property {Puente|null} puente     Lo que hay que escribir para que lo lea (null: no hace falta).
 * @property {number|null} limiteBytes
 *
 * @typedef {Object} PerfilHooks
 * @property {string} archivo         Archivo donde se registra el hook del guardián (relativo al proyecto).
 * @property {'orden'|'plugin'} tipo  `orden`: el archivo declara una orden de terminal; `plugin`: el archivo es código (opencode).
 * @property {string} eventoAntes     Nombre del evento «antes de usar una herramienta».
 * @property {string|null} eventoDespues  Nombre del evento posterior (para memoria, contexto y convenciones); null: no hay equivalente confirmado.
 * @property {readonly ('memoria'|'contexto'|'convenciones')[]} posteriores  Hooks posteriores que Fragua registra en `eventoDespues` (spec 2026-12-03-hooks-y-guardian-neutrales, D7); vacío si `eventoDespues` es null. Una prueba la compara con `POSTERIORES_POR_ANFITRION` de core/instalacion/hooks-anfitrion.js.
 * @property {'codigo-2'|'json-deny'|'excepcion'|'codigo-2-o-json'|'codigo-distinto-de-0'} bloqueo  Cómo bloquea una acción.
 * @property {boolean|null} fallaAbierto  true: un error del hook deja pasar la acción; false: la bloquea; null: sin confirmar.
 * @property {boolean} aprobacionHumana   ¿La herramienta exige que una persona apruebe o confíe en el hook antes de ejecutarlo?
 * @property {string|null} aprobacion     Qué hay que hacer en la herramienta (texto para `doctor`).
 * @property {readonly string[]} desactivan  Además de `archivo`, otros archivos del proyecto que pueden apagar los hooks o añadirlos:
 *   el guardián no deja que un agente los escriba (spec 2026-12-02-guardian-correcciones-de-auditoria, H02).
 * @property {string|null} variableRaiz  Variable de entorno con la raíz del proyecto que la herramienta documenta en sus hooks; la
 *   orden registrada empieza a buscar la copia del guardián por ella (null: solo desde la carpeta de la sesión).
 * @property {boolean} bloqueoPorSalida  true: la orden registrada entrega el bloqueo por la salida estructurada de la herramienta (con
 *   código 0), porque la herramienta puede perder el código 2 (Codex en Windows lanza el hook con PowerShell, que lo convierte en 1).
 * @property {string|null} [plantillaPaquete]  Solo con `registro: 'plantilla'`: ruta, dentro del paquete, de la plantilla de configuración
 *   de hooks que el instalador copia a `archivo` (relativa, con `/`). Ausente o null: el registro es por fusión y no hay plantilla.
 * @property {{ comando: readonly string[], conArgs: string, anteFallos: string }|null} [versionMinima]  Versiones de la herramienta que
 *   importan para el guardián (`x.y.z`): `conArgs` es desde la que entiende el registro que escribe Fragua y `anteFallos` desde la que
 *   detiene la acción ante cualquier fallo del hook; `comando` es la orden (la del `ejecutable`, con sus argumentos) que dice la versión.
 *   Ausente o null: Fragua no exige ninguna.
 * @property {GanchoAlTerminar} [alTerminar]  El gancho de fin de turno, para comprobar cuando el asistente dice que ha terminado
 *   (opcional, lo activa una persona: core/instalacion/al-terminar.js). Ausente: la herramienta no lo tiene o Fragua no lo ha escrito.
 *
 * @typedef {Object} GanchoAlTerminar
 * @property {string} evento      Nombre del evento de fin de turno.
 * @property {string} archivo     Dónde se registra (relativo al proyecto). En Claude Code, el personal: lleva una ruta de este equipo.
 * @property {'node'|'orden'} registro  `node`: programa y argumentos por separado; `orden`: una orden de terminal (con su forma de Windows).
 * @property {number} limite_s    Límite que se pide a la herramienta; Fragua para antes por su cuenta.
 * @property {string} fuente      URL de la documentación oficial.
 * @property {string} consultado  AAAA-MM-DD
 * @property {string|null} aprobacion  Lo que la persona tiene que aprobar además en la herramienta.
 *
 * @typedef {Object} PerfilMcp
 * @property {string} archivo         Archivo del proyecto donde se declara el servidor.
 * @property {'json'|'toml'} formato
 * @property {string} raiz            Clave (o tabla) donde viven los servidores: `mcpServers`, `mcp_servers`; en JSON admite puntos
 *   (`mcp.servers`).
 * @property {string|null} urlHttp    Clave de la URL del transporte Streamable HTTP (`url`, `httpUrl`, `serverUrl`); null: no confirmado.
 * @property {string|null} tipoHttp   Valor de `type` para HTTP donde la herramienta lo pide (`http`); null: no lleva `type`.
 * @property {{ modo: 'variable', clave: string } | { modo: 'cabecera', sintaxis: string } | null} tokenHttp
 *   Cómo refiere la herramienta el secreto del servidor HTTP sin escribirlo en el archivo: `variable` (una clave de la entrada,
 *   p. ej. `bearer_token_env_var` de Codex, con el NOMBRE de la variable de entorno) o `cabecera` (expansión de variable en
 *   `headers.Authorization`; `sintaxis` es la forma de la herramienta con `VAR` por nombre, p. ej. `${VAR}`). null: la
 *   documentación no confirma ninguna forma, así que solo se ofrece stdio.
 * @property {string|null} tipoStdio  Valor de `type` para stdio donde la herramienta lo escribe (Claude Code: `stdio`); null: sin `type`.
 * @property {string} aprobacion      Qué aprobación humana exige la herramienta (texto para `doctor`).
 * @property {boolean} [ordenEnLista] true: `command` es una lista que lleva la orden y sus argumentos (no hay `args`).
 * @property {Readonly<Record<string, unknown>>} [extraHttp]  Claves fijas de la entrada HTTP (`oauth: false` donde, si no, intentaría OAuth).
 * @property {readonly string[]} [rutasAntiguas]  Otros archivos donde una versión anterior de la herramienta declaraba servidores MCP
 *   (relativos al proyecto, o con `~/`): `fragua doctor` también los revisa. Ausente o vacío: no hay ninguno.
 *
 * @typedef {Object} PerfilGlobal
 * @property {boolean} admitido
 * @property {string|null} base      Carpeta personal de la herramienta (con `~/`).
 * @property {string|null} motivo    Por qué no (cuando no está admitido).
 *
 * @typedef {Object} PerfilSustituciones
 * @property {string|null} rutaPaquete  Cómo nombra la herramienta la raíz del paquete instalado (null: no la expone; se usa la CLI `fragua`).
 * @property {string|null} rutaProyecto Variable con la raíz del proyecto en los hooks (null: no la expone).
 * @property {string|null} argumentosEnSkill  Cómo se escribe «lo que la persona escribió» dentro de una skill (null: la herramienta no lo sustituye y se usa una frase neutral).
 * @property {boolean} textoNativo  true: la fuente de la metodología ya está escrita en el vocabulario de esta herramienta (órdenes `/sdd.x`, `Task(`, «Claude Code»): su variante solo resuelve marcadores, sin reescribir texto ni nota de anfitrión.
 *
 * @typedef {Object} PerfilContexto
 * @property {string} nota  Lo que se sabe del presupuesto de contexto de la herramienta.
 *
 * @typedef {Object} FormatoDeHerramienta
 * @property {string} clave
 * @property {string} nombre
 * @property {string} fuente      URL de la documentación oficial.
 * @property {string} consultado  AAAA-MM-DD
 * @property {string} invocacion  Cómo se invoca una skill instalada (para el resumen de `init`).
 * @property {string} ejemplo
 * @property {string} prefijo     Prefijo con el que se invoca una skill por nombre (`/`, `$`, `@`, `''`).
 * @property {PerfilSkills} skills
 * @property {PerfilComandos} comandos
 * @property {PerfilAgentes} agentes
 * @property {PerfilInstrucciones} instrucciones
 * @property {PerfilHooks|null} hooks     null: sin adaptador de hook en Fragua.
 * @property {PerfilMcp|null} mcp         null: sin escritor de configuración MCP confirmado (se imprime el fragmento).
 * @property {PerfilGlobal} global
 * @property {PerfilSustituciones} sustituciones
 * @property {PerfilContexto} contexto
 * @property {boolean} carpetaPropia   true: el perfil es una herramienta con carpeta propia que el instalador crea (`.claude/`, `.gemini/`…).
 * @property {readonly string[]} sinConfirmar  Lo que la documentación leída no confirmó.
 *
 * (más los campos de `PerfilInstalacion`, abajo)
 */

/** Campos que el estándar Agent Skills define y que no ligan la skill a una herramienta. */
const CAMPOS_ESTANDAR = Object.freeze(['name', 'description', 'license', 'compatibility', 'metadata']);
/** Los mismos más `allowed-tools`: solo donde la herramienta lo documenta (nunca es una garantía de seguridad: la sostiene el guardián). */
const CAMPOS_CON_PERMISOS = Object.freeze([...CAMPOS_ESTANDAR, 'allowed-tools']);
/** Clave propia de Claude Code: la orden solo la inicia la persona, el modelo no puede invocarla. La fuente la lleva en lo que publica. */
const CAMPO_SOLO_PERSONA = 'disable-model-invocation';

const SIN_PUENTE = null;
const NO_GLOBAL_CONFIRMADO = (/** @type {string} */ nombre) => ({ admitido: false, base: null, motivo: `la carpeta personal de ${nombre} para skills no está confirmada en su documentación; instala por proyecto` });
/** La documentación admite una carpeta personal, pero Fragua todavía no instala en ella. */
const SIN_INSTALADOR_GLOBAL = (/** @type {string} */ nombre, /** @type {string} */ carpetas) => ({ admitido: false, base: null, motivo: `Fragua todavía no instala en la carpeta personal de ${nombre} (su documentación admite ${carpetas}); instala por proyecto` });

/**
 * Lo que el instalador y el diagnóstico necesitan saber de cada herramienta además de su formato. Es dato, no rama: una
 * herramienta sin fila usa `INSTALACION_COMUN`.
 *
 * @typedef {Object} PerfilInstalacion
 * @property {readonly string[]} senales      Carpetas o archivos propios que, en un proyecto, dicen que se usa esta herramienta.
 * @property {readonly string[]} instalada    Rutas que prueban una instalación anterior de Fragua sin configuración guardada.
 * @property {boolean} cubreRoles             Su formato de agente cubre todos los agentes: no necesita las skills `rol-*`.
 * @property {{ skills: string|null, comandos: string|null, agentes: string|null }|null} rutasGlobales  Carpetas personales (con `~/`).
 * @property {boolean} guardianPorDefecto     El guardián se registra sin pedirlo (solo donde el comportamiento anterior ya lo hacía).
 * @property {string} copiaDelGuardian        Carpeta del proyecto donde se copia el guardián.
 * @property {boolean} registrarEnUpdate      `update` vuelve a registrar el hook (false: no toca la configuración de la persona).
 * @property {boolean} guardianGlobal         `--global` también copia y registra el guardián.
 * @property {'plantilla'|'fusion'} registro  Cómo se registra: la plantilla de la propia herramienta (`settings.json`) o la fusión de hooks.
 * @property {readonly { origen: string, destino: string, nota: string }[]} archivosExtra  Archivos propios que se copian si no existen.
 * @property {boolean} seccionEnInstrucciones Además del puente, recibe la sección de Fragua en su archivo de instrucciones.
 * @property {string|null} ejecutable         Orden de la herramienta que se busca en el PATH para avisar si falta; null: no se avisa.
 * @property {readonly string[]} senalesDeEntorno  Variables de entorno que define la propia herramienta AL ARRANCAR (no el terminal de un
 *   editor): si alguna está puesta, se está trabajando desde ella aunque su orden no esté en el PATH. Vacío: ninguna conocida.
 * @property {readonly string[]} senalesEnHooks  Variables que la herramienta define solo dentro de un hook o de un agente suyo: dicen que
 *   un hook corre en ella, pero no que se esté instalando desde ella. Vacío: ninguna conocida.
 * @property {string|null} identidadAgente    Variable con la que la herramienta dice qué agente actúa (una de `senalesDeEntorno` o de
 *   `senalesEnHooks`); null: no la tiene (Fragua usa `FRAGUA_AGENTE`).
 * @property {readonly { proyecto: string, usuario: string|null }[]} leeTambien  Otras carpetas de skills que la herramienta lee
 *   además de la suya: si ya se instalan para otra, no recibe una segunda copia (que sería un duplicado).
 * @property {readonly string[]} leeSinCompartir  Carpetas de skills que además lee pero que Fragua no comparte con ella (la de Claude
 *   Code lleva comandos en vez de sus skills; otras solo las lee una de sus interfaces): si se instalan, se avisa de la repetición.
 * @property {string|null} precedenciaDeSkills  Lo que la documentación dice que pasa con una skill repetida, cuando resuelve cuál
 *   usa (entonces no hay nada que avisar); null: no lo documenta.
 * @property {string|null} noActiva         Qué no activa Fragua en esta herramienta (aviso al instalar); null: nada que avisar.
 * @property {readonly string[]} instruccionesAntes  Archivos que la herramienta prefiere a `AGENTS.md`: con uno presente no lo lee.
 * @property {{ clave: string, archivo: string }|null} cargaHooksDe  Hooks de otra herramienta que esta carga además de los suyos.
 * @property {{ donde: string, fragmento: (comando: string, args: string[]) => string }|null} mcpManual  Forma documentada del servidor
 *   MCP cuando va en un archivo que Fragua no escribe (el de la persona): solo se muestra.
 */

/** @typedef {FormatoDeHerramienta & PerfilInstalacion} Perfil */

/** @type {PerfilInstalacion} */
const INSTALACION_COMUN = Object.freeze({
  senales: [], instalada: [], cubreRoles: false, rutasGlobales: null, guardianPorDefecto: false, copiaDelGuardian: '.fragua/guardian',
  registrarEnUpdate: true, guardianGlobal: false, registro: /** @type {'fusion'} */ ('fusion'), archivosExtra: [], seccionEnInstrucciones: false, ejecutable: null,
  senalesDeEntorno: [], senalesEnHooks: [], identidadAgente: null,
  leeTambien: [], leeSinCompartir: [], precedenciaDeSkills: null, noActiva: null, instruccionesAntes: [], cargaHooksDe: null, mcpManual: null,
});

/** La carpeta común como carpeta ajena que también se lee (y con la que se comparte si ya se instala) */
const COMUN = Object.freeze([{ proyecto: '.agents/skills', usuario: '~/.agents/skills' }]);

/** @type {Readonly<Record<string, Partial<PerfilInstalacion>>>} */
const INSTALACION = Object.freeze({
  claude: {
    senales: ['.claude'], instalada: ['.claude/commands', '.claude/hooks'], cubreRoles: true,
    rutasGlobales: { skills: '~/.claude/skills', comandos: '~/.claude/commands', agentes: '~/.claude/agents' },
    // Claude Code registraba el guardián sin pedirlo: se conserva. Su copia sigue en `.claude/hooks/` (instalaciones previas)
    guardianPorDefecto: true, copiaDelGuardian: '.claude/hooks', registrarEnUpdate: false, guardianGlobal: true, registro: 'plantilla',
    archivosExtra: [{ origen: 'configuracion-ejemplo/.claudeignore', destino: '.claudeignore', nota: 'excluye node_modules, dist y la observabilidad del contexto' }],
    seccionEnInstrucciones: true, ejecutable: 'claude',
    // Las dos primeras las define Claude Code al arrancar; las otras dos, solo en un hook o un agente suyo
    senalesDeEntorno: ['CLAUDECODE', 'CLAUDE_CODE_ENTRYPOINT'], senalesEnHooks: ['CLAUDE_AGENT_NAME', 'CLAUDE_SESSION_ID'], identidadAgente: 'CLAUDE_AGENT_NAME',
  },
  codex: {
    // Las que Codex pone a las órdenes que lanza; CODEX_HOME no, que la puede tener la terminal de una persona
    senalesDeEntorno: ['CODEX_SANDBOX', 'CODEX_SANDBOX_NETWORK_DISABLED', 'CODEX_THREAD_ID'],
    senales: ['.codex'], rutasGlobales: { skills: '~/.agents/skills', comandos: null, agentes: '~/.codex/agents' } },
  gemini: {
    senales: ['.gemini', 'GEMINI.md'], rutasGlobales: { skills: '~/.gemini/skills', comandos: '~/.gemini/commands', agentes: null },
    // `.agents/skills` es un alias documentado y comprobado el 2026-12-02 en Gemini CLI 0.71.1: con las dos carpetas avisa de 51 conflictos
    leeTambien: [{ proyecto: '.agents/skills', usuario: '~/.agents/skills' }],
  },
  antigravity: {
    senales: ['.agents/hooks.json', '.agents/mcp_config.json', '.agents/rules', '.agents/agents'],
    rutasGlobales: { skills: '~/.gemini/config/skills', comandos: null, agentes: '~/.gemini/config/agents' },
  },
  // Carpetas leídas según la documentación de cada una el 2026-12-05 (docs/COMPATIBILIDAD.md)
  copilot: { senales: ['.github/copilot-instructions.md', '.github/skills', '.github/agents'], leeTambien: COMUN, leeSinCompartir: ['.claude/skills'] },
  cursor: { senales: ['.cursor'], leeTambien: COMUN, leeSinCompartir: ['.claude/skills'] },
  windsurf: {
    senales: ['.devin', '.windsurf'], leeTambien: COMUN,
    // Las tres últimas las documenta su CLI, no su escritorio: no se comparten
    leeSinCompartir: ['.claude/skills', '.github/skills', '.kiro/skills'],
    cargaHooksDe: { clave: 'claude', archivo: '.claude/settings.json' },
  },
  opencode: {
    senales: ['.opencode', 'opencode.json'], leeTambien: COMUN, leeSinCompartir: ['.claude/skills'],
    precedenciaDeSkills: 'con dos skills del mismo nombre usa la de `.opencode/skills`',
  },
  kiro: { senales: ['.kiro'] },
  zed: {
    senales: ['.zed'],
    noActiva: 'Fragua no registra guardián ni servidor MCP en Zed: las reglas de AGENTS.md se piden, no se imponen. Zed solo carga las skills de un proyecto que hayas marcado de confianza.',
    // zed.dev/docs/ai/instructions: usa solo el primer archivo que exista de esta lista, en este orden, antes de AGENTS.md
    instruccionesAntes: ['.rules', '.cursorrules', '.windsurfrules', '.clinerules', '.github/copilot-instructions.md', 'AGENT.md'],
    mcpManual: {
      donde: 'tu archivo de ajustes de Zed (zed: open settings file)',
      fragmento: (comando, args) => JSON.stringify({ context_servers: { fragua: { command: comando, args, env: {} } } }, null, 2) + '\n',
    },
  },
  goose: {
    senales: ['.goosehints'], leeSinCompartir: ['.claude/skills'],
    mcpManual: {
      donde: 'tu ~/.config/goose/config.yaml',
      fragmento: (comando, args) => ['extensions:', '  fragua:', '    name: Fragua', '    type: stdio', `    cmd: ${JSON.stringify(comando)}`, `    args: [${args.map((a) => JSON.stringify(a)).join(', ')}]`, '    enabled: true', '    timeout: 300', ''].join('\n'),
    },
  },
  agents: { senales: ['.agents/skills'] },
});

/** @type {Readonly<Record<string, FormatoDeHerramienta>>} */
const FORMATOS = Object.freeze({
  claude: {
    clave: 'claude', nombre: 'Claude Code',
    fuente: 'https://code.claude.com/docs/en/skills', consultado: '2026-12-01',
    invocacion: '/<comando> en Claude Code', ejemplo: '/forge "describe tu idea"', prefijo: '/',
    skills: { proyecto: '.claude/skills', usuario: '~/.claude/skills', descripcionMax: 1536, cuerpoMaxBytes: null, campos: Object.freeze([...CAMPOS_CON_PERMISOS, CAMPO_SOLO_PERSONA]) },
    // Los comandos se fusionaron con las skills, pero `.claude/commands/` sigue funcionando y es lo que recibe el plugin
    comandos: { formato: 'md', carpeta: '.claude/commands', extension: '.md', argumentos: '$ARGUMENTS' },
    agentes: { formato: 'claude', carpeta: '.claude/agents' },
    instrucciones: {
      archivo: 'CLAUDE.md', leeAgentsMd: false, limiteBytes: null,
      // Claude Code lee `AGENTS.md` solo si no hay `CLAUDE.md`: la vía compartida es `@AGENTS.md` dentro de `CLAUDE.md`
      puente: { tipo: 'importar', archivo: 'CLAUDE.md', linea: '@AGENTS.md' },
    },
    hooks: {
      desactivan: Object.freeze(['.claude/settings.local.json']), variableRaiz: 'CLAUDE_PROJECT_DIR', bloqueoPorSalida: false,
      archivo: '.claude/settings.json', tipo: 'orden', eventoAntes: 'PreToolUse', eventoDespues: 'PostToolUse', posteriores: ['memoria', 'contexto', 'convenciones'],
      bloqueo: 'codigo-2-o-json', fallaAbierto: false, aprobacionHumana: false, aprobacion: null,
      // Versiones citadas en ADR-67 (documentación leída el 2026-12-04): no comprobadas en una sesión real
      plantillaPaquete: '.claude-plugin/.claude/settings.json',
      versionMinima: { comando: ['claude', '--version'], conArgs: '2.1.139', anteFallos: '2.1.295' },
      alTerminar: { evento: 'Stop', archivo: '.claude/settings.local.json', registro: 'node', limite_s: 900, fuente: 'https://code.claude.com/docs/en/hooks', consultado: '2026-12-30', aprobacion: null },
    },
    mcp: {
      archivo: '.mcp.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'url', tipoHttp: 'http',
      tokenHttp: { modo: 'cabecera', sintaxis: '${VAR}' }, tipoStdio: 'stdio',
      rutasAntiguas: ['mcp.json', '~/.claude/mcp.json'],
      aprobacion: 'Claude Code deja el servidor de `.mcp.json` «pendiente de aprobación» hasta que una persona lo aprueba en una sesión interactiva (`/mcp`).',
    },
    global: { admitido: true, base: '~/.claude', motivo: null },
    sustituciones: { rutaPaquete: '${CLAUDE_PLUGIN_ROOT}', rutaProyecto: 'CLAUDE_PROJECT_DIR', argumentosEnSkill: '$ARGUMENTS', textoNativo: true },
    contexto: { nota: 'La descripción más when_to_use se trunca a 1536 caracteres en el listado; menos de 500 líneas por SKILL.md (consejo).' },
    carpetaPropia: true,
    sinConfirmar: ['tabla de código 2 por evento', 'versión vigente'],
  },
  codex: {
    clave: 'codex', nombre: 'Codex CLI',
    fuente: 'https://learn.chatgpt.com/docs/build-skills', consultado: '2026-12-02',
    invocacion: '$<nombre> o /skills; implícita por descripción', ejemplo: '$forge', prefijo: '$',
    skills: { proyecto: '.agents/skills', usuario: '~/.agents/skills', descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: 'codex', carpeta: '.codex/agents' },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: 32768 },
    hooks: {
      desactivan: Object.freeze(['.codex/config.toml']), variableRaiz: null, bloqueoPorSalida: true,
      archivo: '.codex/hooks.json', tipo: 'orden', eventoAntes: 'PreToolUse', eventoDespues: 'PostToolUse', posteriores: ['memoria', 'contexto', 'convenciones'],
      bloqueo: 'codigo-2-o-json', fallaAbierto: true, aprobacionHumana: true,
      aprobacion: 'Los hooks no administrados deben revisarse y aprobarse en Codex antes de ejecutarse, y `.codex/` del proyecto solo se carga si es de confianza (en la versión instalada se activan con la característica `hooks`: `codex features list`).',
      alTerminar: { evento: 'Stop', archivo: '.codex/hooks.json', registro: 'orden', limite_s: 900, fuente: 'https://learn.chatgpt.com/docs/hooks', consultado: '2026-12-30', aprobacion: 'Codex no lo ejecuta hasta que revises y apruebes el gancho con /hooks, y cada vez que cambie.' },
    },
    mcp: {
      archivo: '.codex/config.toml', formato: 'toml', raiz: 'mcp_servers', urlHttp: 'url', tipoHttp: null,
      tokenHttp: { modo: 'variable', clave: 'bearer_token_env_var' }, tipoStdio: null,
      aprobacion: 'El `.codex/config.toml` del proyecto solo se carga si el proyecto es de confianza (Codex lo pregunta al abrirlo).',
    },
    global: { admitido: true, base: '~/.agents', motivo: null },
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'El listado de skills consume el 2 % de la ventana (o 8000 caracteres); AGENTS.md hasta 32 KiB según la página de AGENTS.' },
    carpetaPropia: true,
    sinConfirmar: ['ejemplo JSON completo de entrada y salida de hooks', 'regla general de fallo abierto', 'allowed-tools en skills', 'carpeta de los custom prompts', 'manifiesto de plugin', 'project_doc_max_bytes por defecto'],
  },
  gemini: {
    clave: 'gemini', nombre: 'Gemini CLI',
    fuente: 'https://geminicli.com/docs/cli/skills/', consultado: '2026-12-01',
    invocacion: 'la herramienta activate_skill la activa por descripción; /skills la gestiona; los comandos de Fragua son /sdd:<nombre>', ejemplo: '/forge', prefijo: '',
    skills: { proyecto: '.gemini/skills', usuario: '~/.gemini/skills', descripcionMax: null, cuerpoMaxBytes: null, campos: Object.freeze(['name', 'description']) },
    // Gemini documenta SOLO `name` y `description` en el frontmatter de una skill; metadata, license y compatibility no se
    // garantizan, así que la variante los quita y lo que decían se conserva en el cuerpo (nota de compatibilidad)
    comandos: { formato: 'toml', carpeta: '.gemini/commands', extension: '.toml', argumentos: '{{args}}' },
    agentes: { formato: 'gemini', carpeta: '.gemini/agents' },
    instrucciones: {
      archivo: 'GEMINI.md', leeAgentsMd: false, limiteBytes: null,
      // `AGENTS.md` no se carga por defecto: solo con `context.fileName`
      puente: { tipo: 'configuracion-json', archivo: '.gemini/settings.json', ruta: 'context.fileName', valor: Object.freeze(['AGENTS.md', 'GEMINI.md']) },
    },
    hooks: {
      desactivan: Object.freeze([]), variableRaiz: 'GEMINI_PROJECT_DIR', bloqueoPorSalida: false,
      archivo: '.gemini/settings.json', tipo: 'orden', eventoAntes: 'BeforeTool', eventoDespues: 'AfterTool', posteriores: ['memoria', 'contexto', 'convenciones'],
      bloqueo: 'codigo-2-o-json', fallaAbierto: true, aprobacionHumana: true,
      aprobacion: 'Gemini CLI huella los hooks de proyecto y avisa al cambiar o aparecer uno nuevo; revísalos en la primera sesión (`/hooks`).',
    },
    mcp: {
      archivo: '.gemini/settings.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'httpUrl', tipoHttp: null,
      // La expansión de `$VAR`/`${VAR}` en `headers` NO está en la documentación (solo en `env`): se confirmó leyendo el código de la
      // versión 0.71.1 (settings.json se expande entero al cargarse) y con una prueba contra un servidor local; ver sinConfirmar
      tokenHttp: { modo: 'cabecera', sintaxis: '${VAR}' }, tipoStdio: null,
      aprobacion: 'Gemini CLI pide confianza para la carpeta del proyecto antes de cargar `.gemini/settings.json` de proyecto, y no ejecuta sin consentimiento las herramientas de un servidor que no es de confianza (`trust`).',
    },
    global: { admitido: true, base: '~/.gemini', motivo: null },
    sustituciones: { rutaPaquete: null, rutaProyecto: 'GEMINI_PROJECT_DIR', argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado; AGENTS.md no se carga salvo con context.fileName. Gemini CLI fue sustituido por Antigravity CLI para el nivel gratuito desde 2026-06-18.' },
    carpetaPropia: true,
    sinConfirmar: ['campos de frontmatter de skills distintos de name y description', 'invocación de skills como /nombre', 'expansión de variables en headers (confirmada en el código y por prueba de la 0.71.1, no en la documentación)', 'experimental.enableAgents'],
  },
  antigravity: {
    clave: 'antigravity', nombre: 'Antigravity',
    fuente: 'https://antigravity.google/docs/skills', consultado: '2026-12-02',
    invocacion: '/<nombre> (cada skill se convierte en un comando en la CLI); automática por descripción', ejemplo: '/forge', prefijo: '/',
    skills: { proyecto: '.agents/skills', usuario: '~/.gemini/config/skills', descripcionMax: null, cuerpoMaxBytes: 24000, campos: Object.freeze(['name', 'description', 'compatibility', 'metadata']) },
    // Los workflows están obsoletos y migran a skills: la vía de comandos es la skill
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: 'antigravity', carpeta: '.agents/agents' },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: 24000 },
    hooks: {
      desactivan: Object.freeze([]), variableRaiz: null, bloqueoPorSalida: false,
      archivo: '.agents/hooks.json', tipo: 'orden', eventoAntes: 'PreToolUse', eventoDespues: 'PostToolUse',
      // `PostToolUse` no trae la salida de la herramienta (solo `toolCall` y `error`): sin hook de contexto, que mide esa salida
      posteriores: ['memoria', 'convenciones'],
      // Un código de salida distinto de 0 se registra y se ignora (falla abierto; según el spike, la página de hooks leída el 2026-12-03 no
      // lo menciona): para bloquear hay que imprimir el JSON con `deny` y salir con 0 (adaptador de salida de hooks-anfitrion.js)
      bloqueo: 'json-deny', fallaAbierto: true, aprobacionHumana: false,
      aprobacion: 'La documentación leída no menciona una aprobación del hook; revisa en Antigravity que `.agents/hooks.json` figure como activo.',
    },
    mcp: {
      archivo: '.agents/mcp_config.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'serverUrl', tipoHttp: null,
      // La documentación (antigravity.google/docs/mcp, 2026-12-03) no describe expansión de variables en `headers`: sin una forma
      // confirmada de no escribir el secreto, el escritor solo ofrece stdio
      tokenHttp: null, tipoStdio: null,
      aprobacion: 'La documentación leída no describe una aprobación del servidor MCP del proyecto; compruébalo en la lista de servidores de Antigravity.',
    },
    global: { admitido: true, base: '~/.gemini/config', motivo: null },
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: '20 000 tokens compartidos entre skills, subagentes, workflows y herramientas MCP; cuerpo precargado hasta 24 000 bytes; AGENTS.md hasta 24 000 bytes.' },
    carpetaPropia: false,
    sinConfirmar: ['número máximo de skills', 'precedencia entre AGENTS.md y GEMINI.md', 'soporte de allowed-tools', 'proveedores distintos de Google en la CLI', 'comportamiento real del código de salida de los hooks (no probado; la página de hooks no lo menciona)', 'directorio de trabajo del proceso del hook (solo se documenta el cwd del agente)', 'qué pasa con un tiempo agotado o una salida que no es JSON', 'cómo se combinan las decisiones de varios hooks', 'herramientas de búsqueda por contenido o por nombre y de listado de carpetas (la documentación no las lista)', 'una orden de respaldo si node no arranca (el envoltorio || exit 2 no aplica: un código distinto de 0 se ignora)', 'expansión de variables en headers del MCP', 'vocabulario completo de herramientas de los subagentes'],
  },
  copilot: {
    clave: 'copilot', nombre: 'GitHub Copilot',
    fuente: 'https://docs.github.com/en/copilot/concepts/agents/about-agent-skills', consultado: '2026-12-05',
    invocacion: 'automática por descripción; /<nombre> en el chat', ejemplo: '/forge', prefijo: '/',
    skills: { proyecto: '.github/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: 'copilot', carpeta: '.github/agents' },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: {
      desactivan: Object.freeze(['.github/copilot/settings.json', '.github/copilot/settings.local.json']), variableRaiz: null, bloqueoPorSalida: false,
      archivo: '.github/hooks/fragua-guardian.json', tipo: 'orden', eventoAntes: 'preToolUse', eventoDespues: 'postToolUse', posteriores: ['memoria', 'contexto', 'convenciones'],
      bloqueo: 'codigo-distinto-de-0', fallaAbierto: false, aprobacionHumana: false, aprobacion: null,
    },
    // Copilot CLI (cli-command-reference) y VS Code (reference/mcp-configuration), 2026-12-05: `.mcp.json` en la raíz, `mcpServers`.
    // Es el archivo de Claude Code y sigue editable por la misma decisión del dueño. Sin probar en la herramienta
    mcp: {
      archivo: '.mcp.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'url', tipoHttp: 'http',
      tokenHttp: { modo: 'cabecera', sintaxis: '${VAR}' }, tipoStdio: 'stdio',
      aprobacion: 'Según su documentación, Copilot CLI carga los servidores del proyecto solo en una carpeta de confianza (sin sesión interactiva hace falta `--trust-folder`). Es el mismo `.mcp.json` que lee Claude Code.',
    },
    global: SIN_INSTALADOR_GLOBAL('GitHub Copilot', '~/.copilot/skills y ~/.agents/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: true,
    sinConfirmar: ['claves de toolArgs de cada herramienta del hook', 'directorio e intérprete con que se lanza el hook', 'sintaxis de las variables en las cabeceras del servidor HTTP en la CLI (se usa la que documenta VS Code para `.mcp.json`)'],
  },
  cursor: {
    clave: 'cursor', nombre: 'Cursor',
    // El 2026-12-05 cursor.com redirige su documentación a docs.grok.com, que la titula «Grok Build»; las rutas siguen en `.cursor/`
    fuente: 'https://docs.grok.com/build/agents-window/skills', consultado: '2026-12-05',
    invocacion: '/<nombre> en el chat del agente; automática', ejemplo: '/forge', prefijo: '/',
    skills: { proyecto: '.cursor/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: 'cursor', carpeta: '.cursor/agents' },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: {
      desactivan: Object.freeze([]), variableRaiz: 'CURSOR_PROJECT_DIR', bloqueoPorSalida: false,
      archivo: '.cursor/hooks.json', tipo: 'orden', eventoAntes: 'preToolUse', eventoDespues: 'afterFileEdit',
      // `afterFileEdit` solo cubre ediciones de archivo: sin hook de contexto (la salida de las demás herramientas no llega por ahí; sin confirmar que `postToolUse` la traiga)
      posteriores: ['memoria', 'convenciones'],
      bloqueo: 'codigo-2-o-json', fallaAbierto: false, aprobacionHumana: false, aprobacion: null,
    },
    // docs.grok.com/build/agents-window/mcp, 2026-12-05: `.cursor/mcp.json`, `mcpServers`, `${env:NOMBRE}` en cabeceras. Sin probar
    mcp: {
      archivo: '.cursor/mcp.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'url', tipoHttp: null,
      tokenHttp: { modo: 'cabecera', sintaxis: '${env:VAR}' }, tipoStdio: null,
      aprobacion: 'Según su documentación, pide aprobación antes de usar las herramientas de un servidor MCP, salvo las que tú hayas permitido.',
    },
    global: SIN_INSTALADOR_GLOBAL('Cursor', '~/.cursor/skills y ~/.agents/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: true,
    sinConfirmar: ['que las versiones instaladas como «Cursor» sigan lo que ahora se documenta como «Grok Build»', 'la interfaz de terminal de Grok Build usa `.grok/` para sus hooks: Fragua no la cubre', 'si `postToolUse` trae la salida de la herramienta'],
  },
  windsurf: {
    clave: 'windsurf', nombre: 'Windsurf',
    fuente: 'https://docs.devin.ai/desktop/cascade/skills', consultado: '2026-12-05',
    invocacion: '/<nombre> en el chat; automática por descripción', ejemplo: '/forge', prefijo: '/',
    skills: { proyecto: '.devin/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: null, carpeta: null },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: {
      desactivan: Object.freeze(['.devin/config.json', '.devin/config.local.json']), variableRaiz: 'DEVIN_PROJECT_DIR', bloqueoPorSalida: false,
      archivo: '.devin/hooks.v1.json', tipo: 'orden', eventoAntes: 'PreToolUse', eventoDespues: 'PostToolUse', posteriores: ['memoria', 'contexto', 'convenciones'],
      bloqueo: 'codigo-2', fallaAbierto: true, aprobacionHumana: false,
      aprobacion: 'Los hooks no corren con el espacio de trabajo en Restricted Mode.',
    },
    // docs.devin.ai/cli/extensibility/mcp/configuration y desktop/devin-local/customizations, 2026-12-05: `.devin/mcp_config.json`.
    // La expansión `${env:…}` solo consta en los campos de OAuth: sin referencia confirmada en cabeceras, solo stdio. Sin probar
    mcp: {
      archivo: '.devin/mcp_config.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'url', tipoHttp: null,
      tokenHttp: null, tipoStdio: null,
      aprobacion: 'Según su documentación, las herramientas MCP piden aprobación salvo las que tú permitas (`permissions.allow`). Su CLI anterior a la 3000.3 los leía en `.devin/config.json`.',
    },
    global: SIN_INSTALADOR_GLOBAL('Windsurf', '~/.config/devin/skills y ~/.agents/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: true,
    sinConfirmar: ['claves de tool_input de las herramientas de archivo', 'si el agente Cascade anterior ejecuta los mismos hooks que Devin Local', 'expansión de variables en las cabeceras del servidor MCP'],
  },
  opencode: {
    clave: 'opencode', nombre: 'opencode',
    fuente: 'https://opencode.ai/docs/skills/', consultado: '2026-12-05',
    invocacion: 'automática por descripción (herramienta skill) o @<nombre> en el mensaje', ejemplo: '@forge', prefijo: '',
    skills: { proyecto: '.opencode/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: 'opencode', carpeta: '.opencode/agents' },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: {
      desactivan: Object.freeze([]), variableRaiz: null, bloqueoPorSalida: false,
      archivo: '.opencode/plugins/fragua-guardian.js', tipo: 'plugin', eventoAntes: 'execute.before', eventoDespues: 'execute.after', posteriores: ['memoria', 'contexto', 'convenciones'],
      bloqueo: 'excepcion', fallaAbierto: false, aprobacionHumana: false, aprobacion: null,
    },
    // opencode.ai/docs/mcp-servers y packages/schema/src/mcp.ts (v2.4.5), 2026-12-05: `mcp.servers.<nombre>`; la versión 1.19.6 admite
    // la misma envoltura (config/v2-compat.ts). Local: la orden con sus argumentos en una lista. Sin probar en la herramienta
    mcp: {
      archivo: 'opencode.json', formato: 'json', raiz: 'mcp.servers', urlHttp: 'url', tipoHttp: 'remote', ordenEnLista: true,
      tokenHttp: { modo: 'cabecera', sintaxis: '{env:VAR}' }, tipoStdio: 'local', extraHttp: Object.freeze({ oauth: false }),
      aprobacion: 'La documentación leída no describe una aprobación antes de arrancar un servidor declarado en el proyecto: revisa los cambios de `opencode.json` y compruébalo en la propia herramienta.',
    },
    global: SIN_INSTALADOR_GLOBAL('opencode', '~/.config/opencode/skills, ~/.claude/skills y ~/.agents/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: true,
    sinConfirmar: ['la extensión y el servidor MCP dentro de la herramienta instalada (probados solo con dobles de su código publicado)', 'confianza o aprobación de las extensiones del proyecto', 'cuánto tiempo concede la herramienta a un hook', 'el hook posterior y el agente que informa opencode 2, dentro de la herramienta instalada', 'si las llamadas de los subagentes pasan por los hooks (anomalyco/opencode#5894, cerrada por inactividad sin corrección identificada)'],
  },
  kiro: {
    clave: 'kiro', nombre: 'Kiro',
    fuente: 'https://kiro.dev/docs/skills/', consultado: '2026-12-05',
    invocacion: '/<nombre>; automática', ejemplo: '/forge', prefijo: '/',
    skills: { proyecto: '.kiro/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: 'kiro', carpeta: '.kiro/agents' },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: null,
    // Documentación de Kiro (kiro.dev/docs/mcp/configuration, leída el 2026-12-05; sin probar en la herramienta): `.kiro/settings/mcp.json`
    // en el espacio de trabajo, raíz `mcpServers`; remoto con `url` y `headers`; `${VAR}` solo se expande si la persona aprueba la variable
    mcp: {
      archivo: '.kiro/settings/mcp.json', formato: 'json', raiz: 'mcpServers', urlHttp: 'url', tipoHttp: null,
      tokenHttp: { modo: 'cabecera', sintaxis: '${VAR}' }, tipoStdio: null,
      aprobacion: 'En el IDE de Kiro, `${VAR}` solo se expande si la variable está aprobada: añade FRAGUA_MCP_TOKEN a «Mcp Approved Env Vars» (solo hace falta con el transporte HTTP). Fragua no escribe `autoApprove`: cada herramienta del servidor pide permiso.',
    },
    global: SIN_INSTALADOR_GLOBAL('Kiro', '~/.kiro/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: true,
    sinConfirmar: ['nombres de las herramientas integradas', 'formato del archivo de hooks y evento que recibe (documenta que en PreToolUse cualquier salida distinta de 0 bloquea; Fragua no tiene adaptador)', 'expansión de variables del MCP en la CLI de Kiro (la documentación leída habla del IDE)'],
  },
  zed: {
    clave: 'zed', nombre: 'Zed',
    fuente: 'https://zed.dev/docs/ai/skills', consultado: '2026-12-05',
    invocacion: '/<nombre> o @skill en el editor del mensaje; automática por descripción', ejemplo: '/forge', prefijo: '/',
    skills: { proyecto: '.agents/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: null, carpeta: null },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: null, mcp: null,
    global: SIN_INSTALADOR_GLOBAL('Zed', '~/.agents/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: false,
    sinConfirmar: ['archivo de proyecto para los servidores MCP (la documentación pone `context_servers` en «tu archivo de ajustes» sin nombrar uno del proyecto)'],
  },
  goose: {
    clave: 'goose', nombre: 'Goose',
    fuente: 'https://goose-docs.ai/docs/guides/context-engineering/using-skills', consultado: '2026-12-05',
    invocacion: 'por descripción o pidiendo «usa la skill <nombre>»; /skills <nombre> en la CLI', ejemplo: 'pide "usa la skill forge"', prefijo: '',
    skills: { proyecto: '.agents/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: null, carpeta: null },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: null, mcp: null,
    global: SIN_INSTALADOR_GLOBAL('Goose', '~/.agents/skills'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto documentado en lo leído.' },
    carpetaPropia: false,
    sinConfirmar: ['archivo de proyecto para los servidores MCP (las extensiones van en el config.yaml de la persona)', 'hooks: los documenta como extensiones en `.agents/plugins/`; Fragua no tiene adaptador ni protege esa carpeta'],
  },
  agents: {
    clave: 'agents', nombre: 'Carpeta común .agents/skills',
    fuente: 'https://learn.chatgpt.com/docs/build-skills', consultado: '2026-11-24',
    invocacion: 'según la herramienta (Codex: $nombre; Gemini, Antigravity, Cursor, opencode, Copilot, Windsurf leen esta carpeta)', ejemplo: '$forge', prefijo: '$',
    skills: { proyecto: '.agents/skills', usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: null, carpeta: null },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: null, mcp: null,
    global: NO_GLOBAL_CONFIRMADO('la carpeta común'),
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto: es la carpeta que el estándar recomienda; cada herramienta aplica el suyo.' },
    carpetaPropia: false,
    sinConfirmar: [],
  },
  generica: {
    clave: 'generica', nombre: 'Genérica (carpeta a elegir)',
    fuente: 'https://agentskills.io/specification', consultado: '2026-10-13',
    invocacion: 'según tu herramienta: skill por nombre', ejemplo: 'skill forge', prefijo: '',
    skills: { proyecto: null, usuario: null, descripcionMax: null, cuerpoMaxBytes: null, campos: CAMPOS_ESTANDAR },
    comandos: { formato: 'skills', carpeta: null, extension: null, argumentos: null },
    agentes: { formato: null, carpeta: null },
    instrucciones: { archivo: 'AGENTS.md', leeAgentsMd: true, puente: SIN_PUENTE, limiteBytes: null },
    hooks: null, mcp: null,
    global: { admitido: false, base: null, motivo: 'la carpeta la elige --carpeta-skills' },
    sustituciones: { rutaPaquete: null, rutaProyecto: null, argumentosEnSkill: null, textoNativo: false },
    contexto: { nota: 'Sin presupuesto: depende de la herramienta que lea la carpeta.' },
    carpetaPropia: false,
    sinConfirmar: [],
  },
});

/** @type {Readonly<Record<string, Perfil>>} */
export const PERFILES = Object.freeze(Object.fromEntries(Object.entries(FORMATOS).map(([clave, p]) => [clave, Object.freeze({ ...p, ...INSTALACION_COMUN, ...(INSTALACION[clave] ?? {}) })])));

/** Claves de perfil, en el orden de la tabla (las herramientas con hook y comandos primero). */
export const CLAVES_PERFIL = Object.freeze(Object.keys(PERFILES));

/** Las herramientas de código reales: sin la carpeta común ni la genérica. */
export const CLAVES_HERRAMIENTA = Object.freeze(CLAVES_PERFIL.filter((c) => c !== 'agents' && c !== 'generica'));

/**
 * Perfil de una clave.
 * @param {unknown} clave
 * @returns {Perfil|null}
 */
export function perfilDe(clave) {
  return typeof clave === 'string' && Object.hasOwn(PERFILES, clave) ? PERFILES[clave] : null;
}

/**
 * Claves de los perfiles que cumplen una condición.
 * @param {(p: Perfil) => boolean} condicion
 * @returns {string[]}
 */
export function perfilesQue(condicion) {
  return CLAVES_PERFIL.filter((c) => condicion(PERFILES[c]));
}

/** ¿La herramienta recibe un archivo de comando propio (no una skill) por cada comando de la metodología? */
export const tieneComandosPropios = (/** @type {Perfil} */ p) => p.comandos.formato === 'md' || p.comandos.formato === 'toml';

/** ¿El instalador debe crear `CLAUDE.md`-style: un archivo de instrucciones propio distinto de `AGENTS.md`? */
export const tieneArchivoPropio = (/** @type {Perfil} */ p) => p.instrucciones.archivo !== 'AGENTS.md';

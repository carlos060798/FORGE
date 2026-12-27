// @ts-check
/**
 * instalacion/guardian-claude.js — cómo se registra el guardián en Claude Code, cómo se reconoce lo registrado, cómo se pasa
 * un registro anterior al actual y cómo se comprueba que funciona
 *
 * Spec 2026-12-04-instalacion-que-bloquea-de-verdad (ADR-67 en propuesta), sobre 2026-11-27-guardian-cierre-c07 (C-07). La
 * herramienta trata el exit 2 como «bloquear» y cualquier otro código distinto de 0 como un error que NO bloquea. El registro
 * anterior lo resolvía con una orden de intérprete (`... || { ...; exit 2; }`) que solo entiende uno de tipo Unix. El actual
 * usa la forma sin intérprete (`command` + `args`), la misma de hooks/hooks.json:
 *   - `node -e <CARGADOR> <guardián>`: el cargador importa el guardián y sale con 2 él mismo si falta, está dañado o revienta;
 *   - `onFailure: "block"`: la herramienta bloquea además cuando `node` no se puede lanzar o el gancho vence su límite.
 * Según la documentación de Claude Code leída el 2026-12-04 (citada en ADR-67), `args` existe desde 2.1.139 y `onFailure`
 * desde 2.1.295. Nada de esto se ha comprobado en una sesión real: las pruebas imitan la forma sin intérprete.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buscarPrograma, entornoDeFiar } from '../programas.js';
import { PERFILES } from '../enrutador/perfiles.js';
import { guardianEsElDelPaquete } from './integridad-guardian.js';

/** Rutas del guardián, relativas al proyecto: en este repositorio y en un proyecto instalado con `fragua init`. */
export const RUTAS_GUARDIAN = Object.freeze(['guardian/pre-tool-guard.js', 'claude-hooks/pre-tool-guard.js', '.claude/hooks/pre-tool-guard.js']);

/** Dónde deja `fragua init` el guardián dentro de un proyecto. */
const RUTA_INSTALADA = '.claude/hooks/pre-tool-guard.js';

/** Ruta, en la carpeta personal, del guardián de una instalación global. */
export const RUTA_GUARDIAN_GLOBAL = '.claude/hooks/pre-tool-guard.js';
const DESTINO_GLOBAL = `~/${RUTA_GUARDIAN_GLOBAL}`;

/** Versión de Claude Code desde la que existe la forma sin intérprete (`args`): antes de ella el registro actual no sirve. */
export const VERSION_CON_ARGS = '2.1.139';
/** Versión desde la que `onFailure: "block"` detiene la acción ante cualquier fallo del gancho. */
export const VERSION_QUE_BLOQUEA_ANTE_FALLOS = '2.1.295';

const PLAZO_S = 30;

/**
 * Programa que se pasa a `node -e`; el guardián que carga es su primer argumento. Una ruta que empieza por `~/` es de la
 * carpeta personal (sin intérprete nadie la expande). Un guardián que no carga o una excepción sin capturar terminan en
 * exit 2. No lleva comillas dobles ni `${`: la herramienta sustituye los marcadores `${...}` dentro de `args`.
 */
export const CARGADOR = "const f=e=>{process.stderr.write('Fragua bloqueó la acción: el guardián no se pudo ejecutar ('+String(e?.message??e).slice(0,200)+'). Ejecuta: fragua doctor');process.exit(2)};"
  + "process.on('uncaughtException',f);"
  + "import('node:url').then(async u=>{let p=process.argv[1];if(p.startsWith('~/'))p=(await import('node:os')).homedir()+p.slice(1);await import(u.pathToFileURL(p).href)}).catch(f)";

/** @param {string} destino */
const manejador = (destino) => ({ type: 'command', command: 'node', args: ['-e', CARGADOR, destino], timeout: PLAZO_S, onFailure: 'block' });

/**
 * El manejador de PreToolUse del guardián de un proyecto.
 * @param {string} rutaRelativa  una de RUTAS_GUARDIAN
 */
export function registroDelGuardian(rutaRelativa) { return manejador(`\${CLAUDE_PROJECT_DIR}/${rutaRelativa}`); }

/** El de una instalación global: anclado en la carpeta personal, porque un proyecto sin instalación local no tiene guardián propio. */
export function registroDelGuardianGlobal() { return manejador(DESTINO_GLOBAL); }

/**
 * Las órdenes de intérprete que escribieron las versiones anteriores. Se reconocen para pasarlas al registro actual; no se
 * vuelven a escribir.
 * @param {string} rutaRelativa
 */
export function ordenAnterior(rutaRelativa) {
  return `node "$CLAUDE_PROJECT_DIR/${rutaRelativa}" || { [ $? -eq 2 ] || echo "FORGE bloqueó la acción: el guardián no se pudo ejecutar (¿falta ${rutaRelativa} o node?). Ejecuta: fragua doctor" >&2; exit 2; }`;
}

export function ordenAnteriorGlobal() {
  return `node "$HOME/${RUTA_GUARDIAN_GLOBAL}" || { [ $? -eq 2 ] || echo "Fragua bloqueó la acción: el guardián global no se pudo ejecutar (¿falta ~/${RUTA_GUARDIAN_GLOBAL} o node?). Ejecuta: fragua init --global" >&2; exit 2; }`;
}

/** La que dejó una instalación global al corregir una orden relativa. */
const ORDEN_PERSONAL_SIN_RESGUARDO = `node "$HOME/${RUTA_GUARDIAN_GLOBAL}"`;
/** Las relativas que llegó a escribir `fragua init` (con la ruta de la plantilla o la instalada). */
const RELATIVAS_ESCRITAS = Object.freeze(['claude-hooks/pre-tool-guard.js', RUTA_INSTALADA]);

/**
 * Los manejadores de PreToolUse que nombran al guardián en un settings.json ya leído.
 * @param {any} settings @returns {any[]}
 */
export function registrosDelGuardian(settings) {
  const grupos = Array.isArray(settings?.hooks?.PreToolUse) ? settings.hooks.PreToolUse : [];
  return grupos.flatMap((/** @type {any} */ g) => (Array.isArray(g?.hooks) ? g.hooks : []))
    .filter((/** @type {any} */ h) => [h?.command, ...(Array.isArray(h?.args) ? h.args : [])].some((x) => typeof x === 'string' && x.includes('pre-tool-guard')));
}

/**
 * @param {any} h  un manejador de PreToolUse ya leído
 * @returns {{ tipo: 'actual'|'anterior'|'relativo'|'otro', ruta: string|null }}
 *   actual: exactamente el registro de ahora · anterior: una orden de intérprete que escribió Fragua · relativo: `node <ruta>`,
 *   que depende de la carpeta desde la que se lance · otro: cualquier otra cosa (nunca se ejecuta)
 */
export function clasificarRegistro(h) {
  const otro = /** @type {const} */ ({ tipo: 'otro', ruta: null });
  if (h?.type !== 'command' || typeof h.command !== 'string') return otro;
  if (h.args !== undefined) {
    // Con `if` solo correría para algunas llamadas y con `async` no bloquearía: ya no es el guardián que escribe Fragua
    if (h.command !== 'node' || h.onFailure !== 'block' || h.async || h.asyncRewake || h.if !== undefined) return otro;
    const args = JSON.stringify(h.args);
    for (const ruta of RUTAS_GUARDIAN) if (args === JSON.stringify(registroDelGuardian(ruta).args)) return { tipo: 'actual', ruta };
    return args === JSON.stringify(registroDelGuardianGlobal().args) ? { tipo: 'actual', ruta: DESTINO_GLOBAL } : otro;
  }
  const c = h.command.trim();
  for (const ruta of RUTAS_GUARDIAN) if (c === ordenAnterior(ruta)) return { tipo: 'anterior', ruta };
  if (c === ordenAnteriorGlobal() || c === ORDEN_PERSONAL_SIN_RESGUARDO) return { tipo: 'anterior', ruta: DESTINO_GLOBAL };
  const rel = /^node\s+"?([^"\s|&;$]*pre-tool-guard\.js)"?$/.exec(c);
  return rel ? { tipo: 'relativo', ruta: rel[1] } : otro;
}

/**
 * El registro actual que sustituye a uno que escribió una versión anterior, o null si `h` no es EXACTAMENTE uno de esos: una
 * orden parecida que la persona cambió no se toca. Conserva sus demás claves (por ejemplo, el límite de tiempo que puso).
 * @param {any} h
 * @param {{ global?: boolean }} [o]  global: el settings.json es el de la carpeta personal
 * @returns {Record<string, unknown>|null}
 */
export function registroMigrado(h, o = {}) {
  if (h?.type !== 'command' || h.args !== undefined || typeof h.command !== 'string') return null;
  const c = h.command;
  const relativa = RELATIVAS_ESCRITAS.some((r) => c === `node ${r}`);
  let nuevo = null;
  if (c === ordenAnteriorGlobal() || c === ORDEN_PERSONAL_SIN_RESGUARDO) nuevo = registroDelGuardianGlobal();
  else if (o.global) {
    if (relativa || RELATIVAS_ESCRITAS.some((r) => c === ordenAnterior(r))) nuevo = registroDelGuardianGlobal();
  } else if (relativa) nuevo = registroDelGuardian(RUTA_INSTALADA);
  else {
    const ruta = RUTAS_GUARDIAN.find((r) => c === ordenAnterior(r));
    if (ruta) nuevo = registroDelGuardian(ruta);
  }
  if (nuevo === null) return null;
  const { shell: _interprete, ...resto } = h; // sin intérprete no se usa
  return { ...resto, ...nuevo, timeout: h.timeout ?? nuevo.timeout };
}

/** Ganchos posteriores de Fragua: registran y avisan, no detienen nada. */
const POSTERIORES = Object.freeze(['context-manager.js', 'agent-memory.js', 'post-write-conventions.js']);

/**
 * Un gancho posterior de Fragua que dependía de la carpeta de trabajo (`node .claude/hooks/x.js`), anclado en la carpeta del proyecto
 * sin intérprete, como el guardián: lanzado desde una subcarpeta no se encontraba. null si no es exactamente uno de esos.
 * @param {any} h
 */
export function posteriorDelProyecto(h) {
  if (h?.args !== undefined || typeof h?.command !== 'string' || posteriorAnclado(h.command) === h.command) return null;
  const { shell: _interprete, ...resto } = h;
  return { ...resto, command: 'node', args: [`\${CLAUDE_PROJECT_DIR}/${h.command.slice('node '.length)}`] };
}

/** Lo contrario: la orden relativa de un gancho posterior anclado en el proyecto, o null. @param {any} h */
function ordenDePosterior(h) {
  const m = h?.command === 'node' && Array.isArray(h.args) && h.args.length === 1 ? /^\$\{CLAUDE_PROJECT_DIR\}\/(\.claude\/hooks\/([\w.-]+\.js))$/.exec(String(h.args[0])) : null;
  return m && POSTERIORES.includes(m[2]) ? `node ${m[1]}` : null;
}

/** El archivo del gancho posterior que escribió Fragua en un proyecto, en su forma actual o en la relativa anterior; null si es otra cosa. @param {any} h @returns {string|null} */
export const posteriorRegistrado = (h) => (h?.type === 'command' ? ordenDePosterior(h) ?? (posteriorDelProyecto(h) && String(h.command)) : null)?.slice('node '.length) ?? null;

/**
 * En la carpeta personal, la orden de un gancho posterior de Fragua que dependía de la carpeta de trabajo, anclada allí.
 * Cualquier otra orden vuelve igual.
 * @param {string} orden
 */
export function posteriorAnclado(orden) {
  const m = /^node \.claude\/hooks\/([\w.-]+\.js)$/.exec(orden);
  return m && POSTERIORES.includes(m[1]) ? `node "$HOME/.claude/hooks/${m[1]}"` : orden;
}

/**
 * La plantilla de ganchos de una instalación global: la del proyecto con el guardián y los posteriores anclados en la carpeta
 * personal.
 * @param {any} plantilla  la plantilla, apuntando a `.claude/hooks/` del proyecto
 */
export function plantillaGlobal(plantilla) {
  const copia = structuredClone(plantilla);
  for (const grupos of Object.values(copia?.hooks ?? {})) {
    for (const g of /** @type {any[]} */ (grupos)) {
      g.hooks = g.hooks.map((/** @type {any} */ h) => {
        if (clasificarRegistro(h).tipo === 'actual') return registroDelGuardianGlobal();
        const orden = ordenDePosterior(h) ?? (h.args === undefined && typeof h.command === 'string' ? h.command : null);
        if (orden === null) return h;
        const { args: _args, ...resto } = h;
        return { ...resto, command: posteriorAnclado(orden) };
      });
    }
  }
  return copia;
}

// ─── Comprobar lo registrado ────────────────────────────────────────────────

const SIN_NODE = 'no hay `node` en el PATH fuera del proyecto: no se pudo probar el guardián, y Claude Code puede no poder lanzarlo';
const EVENTO_BENIGNO = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'echo doctor' } });
// Una clave escrita en el comando: el guardián lo bloquea (exit 2) y, a diferencia de un `rm -rf /`, no deja una entrada en el registro de bloqueos del proyecto
const EVENTO_BLOQUEADO = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'echo password="prueba-de-doctor-no-es-un-secreto"' } });

/**
 * Ejecuta el registro como lo hace la forma sin intérprete (`command` resuelto en el PATH, `args` con el marcador del proyecto
 * sustituido, desde otra carpeta) y comprueba que responde 0 a un evento benigno y 2 a uno que debe bloquear. Solo ejecuta el
 * registro actual de Fragua: nunca lo que diga un settings.json ajeno.
 * @param {any} h @param {string} proyecto  carpeta del proyecto (CLAUDE_PROJECT_DIR)
 * @returns {{ ok: boolean, motivo: string|null }}
 */
export function probarGuardianRegistrado(h, proyecto) {
  const { tipo, ruta } = clasificarRegistro(h);
  if (tipo !== 'actual') return { ok: false, motivo: 'no es el registro que escribe Fragua: no se ejecuta' };
  // El registro es el de Fragua, pero el script al que apunta vive en el proyecto: se compara con el del paquete antes de ejecutarlo
  const integra = guardianEsElDelPaquete('claude', proyecto, { rutaClaude: ruta, actualizar: ruta?.startsWith('~/') ? 'fragua update --global' : 'fragua update' });
  if (!integra.ok) return { ok: false, motivo: integra.motivo ?? null };
  const args = h.args.map((/** @type {string} */ a) => a.split('${CLAUDE_PROJECT_DIR}').join(proyecto));
  const node = buscarPrograma(h.command, { proyecto });
  if (node === null) return { ok: false, motivo: SIN_NODE };
  const otra = mkdtempSync(join(tmpdir(), 'fragua-doctor-'));
  try {
    /** @param {string} entrada */
    const correr = (entrada) => spawnSync(node, args, {
      cwd: otra, env: { ...entornoDeFiar(proyecto), CLAUDE_PROJECT_DIR: proyecto, FRAGUA_SIMULACRO: '1', FORGE_SIMULACRO: '1' }, input: entrada, encoding: 'utf8', timeout: PLAZO_S * 1000, windowsHide: true,
    });
    const a = correr(EVENTO_BENIGNO);
    if (a.error && /** @type {any} */ (a.error).code === 'ENOENT') return { ok: false, motivo: SIN_NODE };
    if (a.status !== 0) return { ok: false, motivo: `con un evento benigno respondió ${a.status ?? 'sin código'} (debía ser 0): ${String(a.stderr ?? '').trim().split('\n')[0] ?? ''}`.slice(0, 300) };
    const b = correr(EVENTO_BLOQUEADO);
    if (b.status !== 2) return { ok: false, motivo: `con un evento que debe bloquearse respondió ${b.status ?? 'sin código'} (debía ser 2)` };
    return { ok: true, motivo: null };
  } finally {
    try { rmSync(otra, { recursive: true, force: true }); } catch { /* ya no está */ }
  }
}

/**
 * La versión de una herramienta, preguntada a su orden del PATH (`comando` es la del perfil: la orden y sus argumentos, p. ej.
 * `['claude', '--version']`), o null si no se puede saber. Solo se miran las carpetas absolutas del PATH que no estén dentro del
 * proyecto: una orden que venga con él no se ejecuta.
 * @param {string} proyecto
 * @param {readonly string[]} comando
 * @param {NodeJS.ProcessEnv} [env]
 * @returns {string|null}
 */
export function versionDeHerramienta(proyecto, comando, env = process.env) {
  const [orden, ...argumentos] = comando;
  if (!orden) return null;
  const ruta = buscarPrograma(orden, { proyecto, env, extensiones: ['.exe', '.cmd'] });
  if (ruta === null) return null;
  const o = { cwd: tmpdir(), env: entornoDeFiar(proyecto, env), encoding: /** @type {const} */ ('utf8'), timeout: 20_000, windowsHide: true };
  // Un `.cmd` de Windows solo lo ejecuta su intérprete: la ruta va entrecomillada y no lleva nada que no venga del PATH
  const r = ruta.endsWith('.cmd') ? spawnSync([`"${ruta}"`, ...argumentos].join(' '), { ...o, shell: true }) : spawnSync(ruta, argumentos, o);
  return /(\d+\.\d+\.\d+)/.exec(String(r.stdout ?? ''))?.[1] ?? null;
}

/** La versión de Claude Code (la orden y los argumentos son los de su perfil). @param {string} proyecto @param {NodeJS.ProcessEnv} [env] @returns {string|null} */
export function versionDeClaudeCode(proyecto, env = process.env) {
  return versionDeHerramienta(proyecto, PERFILES.claude.hooks?.versionMinima?.comando ?? [], env);
}

/** ¿Es la versión `a` anterior a la `b`? @param {string} a @param {string} b */
export function esVersionAnterior(a, b) {
  const x = a.split('.').map(Number), y = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) < (y[i] ?? 0);
  return false;
}

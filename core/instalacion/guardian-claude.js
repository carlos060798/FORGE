// @ts-check
/**
 * instalacion/guardian-claude.js — cómo se registra el guardián en Claude Code, y cómo se comprueba que funciona
 *
 * Spec 2026-11-27-guardian-cierre-c07 (hallazgo C-07). El protocolo de hooks trata el exit 2 como «bloquear» y cualquier
 * otro código distinto de 0 como error NO bloqueante: con `node ruta-relativa` un cwd distinto, un archivo movido o un
 * `node` ausente (exit 1 o 127) dejaban pasar la herramienta. El comando registrado ahora:
 *   - se ancla al directorio del proyecto que da el anfitrión ($CLAUDE_PROJECT_DIR), no al cwd;
 *   - convierte cualquier fallo de arranque en exit 2 (el guardián, cuando arranca, ya decide 0 o 2 él mismo).
 * Lo interpreta el intérprete de comandos de Claude Code (bash; en Windows, Git Bash): [NV] sin probar en cada anfitrión.
 */
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/** Rutas del guardián, relativas al proyecto: en este repositorio y en un proyecto instalado con `fragua init`. */
export const RUTAS_GUARDIAN = Object.freeze(['guardian/pre-tool-guard.js', 'claude-hooks/pre-tool-guard.js', '.claude/hooks/pre-tool-guard.js']);

/**
 * El comando que se registra en PreToolUse para el guardián.
 * @param {string} rutaRelativa  una de RUTAS_GUARDIAN
 * @returns {string}
 */
export function comandoDelGuardian(rutaRelativa) {
  return `node "$CLAUDE_PROJECT_DIR/${rutaRelativa}" || { [ $? -eq 2 ] || echo "FORGE bloqueó la acción: el guardián no se pudo ejecutar (¿falta ${rutaRelativa} o node?). Ejecuta: fragua doctor" >&2; exit 2; }`;
}

/** Ruta, en la carpeta personal, del guardián de una instalación global. */
export const RUTA_GUARDIAN_GLOBAL = '.claude/hooks/pre-tool-guard.js';

/**
 * El comando del guardián de una instalación global: anclado en la carpeta personal, porque en un proyecto sin instalación
 * local no existe `$CLAUDE_PROJECT_DIR/.claude/hooks/` y la orden del proyecto lo bloquearía todo.
 * @returns {string}
 */
export function comandoDelGuardianGlobal() {
  return `node "$HOME/${RUTA_GUARDIAN_GLOBAL}" || { [ $? -eq 2 ] || echo "Fragua bloqueó la acción: el guardián global no se pudo ejecutar (¿falta ~/${RUTA_GUARDIAN_GLOBAL} o node?). Ejecuta: fragua init --global" >&2; exit 2; }`;
}

/**
 * La plantilla de ganchos de una instalación global y la corrección de las órdenes del proyecto que dejó una anterior.
 * @param {any} plantilla  la plantilla ya apuntando a `.claude/hooks/` del proyecto
 * @returns {{ plantilla: any, corregir: (settings: any) => boolean }}  `corregir` modifica el objeto y dice si cambió algo
 */
export function ganchosGlobales(plantilla) {
  const aGlobal = (/** @type {string} */ orden) => {
    if (orden === comandoDelGuardian(RUTA_GUARDIAN_GLOBAL)) return comandoDelGuardianGlobal();
    const m = /^node \.claude\/hooks\/([\w.-]+\.js)$/.exec(orden);
    return m ? `node "$HOME/.claude/hooks/${m[1]}"` : orden;
  };
  const corregir = (/** @type {any} */ settings) => {
    let cambiado = false;
    for (const grupos of Object.values(settings?.hooks ?? {})) {
      for (const g of Array.isArray(grupos) ? grupos : []) {
        for (const h of Array.isArray(g?.hooks) ? g.hooks : []) {
          if (typeof h?.command !== 'string') continue;
          const nueva = aGlobal(h.command);
          if (nueva !== h.command) { h.command = nueva; cambiado = true; }
        }
      }
    }
    return cambiado;
  };
  const copia = structuredClone(plantilla);
  corregir(copia);
  return { plantilla: copia, corregir };
}

/**
 * Comandos de PreToolUse que nombran al guardián en un settings.json ya leído.
 * @param {any} settings @returns {string[]}
 */
export function comandosDeGuardian(settings) {
  /** @type {string[]} */ const out = [];
  const grupos = Array.isArray(settings?.hooks?.PreToolUse) ? settings.hooks.PreToolUse : [];
  for (const g of grupos) {
    for (const h of Array.isArray(g?.hooks) ? g.hooks : []) {
      if (typeof h?.command === 'string' && h.command.includes('pre-tool-guard')) out.push(h.command);
    }
  }
  return out;
}

/**
 * @param {string} comando
 * @returns {{ tipo: 'anclado'|'relativo'|'otro', ruta: string|null }}
 *   anclado: exactamente la forma de Fragua · relativo: `node <ruta>` dependiente del cwd (el registro anterior) · otro: cualquier otra cosa
 */
export function clasificarComando(comando) {
  const c = String(comando).trim();
  for (const r of RUTAS_GUARDIAN) if (c === comandoDelGuardian(r)) return { tipo: 'anclado', ruta: r };
  if (c === comandoDelGuardianGlobal()) return { tipo: 'anclado', ruta: `~/${RUTA_GUARDIAN_GLOBAL}` };
  const rel = /^node\s+"?([^"\s|&;$]*pre-tool-guard\.js)"?$/.exec(c);
  if (rel) return { tipo: 'relativo', ruta: rel[1] };
  return { tipo: 'otro', ruta: null };
}

const EVENTO_BENIGNO = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'echo doctor' } });
// Una clave escrita en el comando: el guardián lo bloquea (exit 2) y, a diferencia de un `rm -rf /`, no deja una entrada en el registro de bloqueos del proyecto
const EVENTO_BLOQUEADO = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'echo password="prueba-de-doctor-no-es-un-secreto"' } });

/**
 * Ejecuta el comando REGISTRADO como lo haría el anfitrión (con un intérprete de comandos, desde otra carpeta y con
 * CLAUDE_PROJECT_DIR) y comprueba que responde 0 a un evento benigno y 2 a uno que debe bloquear. Solo se llama con un
 * comando que `clasificarComando` reconoció como la forma de Fragua: nunca se ejecuta lo que dice un settings.json ajeno.
 * @param {string} comando @param {string} proyecto  carpeta del proyecto (CLAUDE_PROJECT_DIR)
 * @param {{ shell?: string }} [o]
 * @returns {{ ok: boolean, motivo: string|null, sinShell?: boolean }}
 */
export function probarGuardianRegistrado(comando, proyecto, o = {}) {
  const otra = mkdtempSync(join(tmpdir(), 'fragua-doctor-'));
  try {
    /** @param {string} entrada */
    const correr = (entrada) => spawnSync(o.shell ?? 'bash', ['-c', comando], {
      cwd: otra, env: { ...process.env, CLAUDE_PROJECT_DIR: proyecto }, input: entrada, encoding: 'utf8', timeout: 30_000, windowsHide: true,
    });
    const a = correr(EVENTO_BENIGNO);
    if (a.error && /** @type {any} */ (a.error).code === 'ENOENT') return { ok: false, sinShell: true, motivo: 'no hay `bash` en el PATH: no se puede ejecutar el comando registrado como lo haría Claude Code' };
    if (a.status !== 0) return { ok: false, motivo: `con un evento benigno respondió ${a.status ?? 'sin código'} (debía ser 0): ${String(a.stderr ?? '').trim().split('\n')[0] ?? ''}`.slice(0, 300) };
    const b = correr(EVENTO_BLOQUEADO);
    if (b.status !== 2) return { ok: false, motivo: `con un evento que debe bloquearse respondió ${b.status ?? 'sin código'} (debía ser 2)` };
    return { ok: true, motivo: null };
  } finally {
    try { rmSync(otra, { recursive: true, force: true }); } catch { /* ya no está */ }
  }
}

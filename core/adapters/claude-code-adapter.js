/**
 * core/adapters/claude-code-adapter.js — Adaptador para Claude Code como host
 *
 * Es el adaptador de anfitrión (`anfitrion-adapter.js`) con las señales propias de Claude Code. No lanza inferencia
 * directamente — Claude Code (el proceso padre) es el motor.
 *
 * Disponible cuando el proceso corre dentro de Claude Code (CLAUDE_AGENT_NAME o CLAUDE_SESSION_ID) o, si no, cuando la
 * integración que `fragua init` guardó en `.sdd/sdd.config.yaml` (`instalacion.integracion`) es `claude`. Solo en un proyecto
 * sin esa sección se mira si existe `.claude/settings.json` (spec 2026-12-02-skills-conformes, R004).
 */

import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { AnfitrionAdapter, integracionesInstaladas } from './anfitrion-adapter.js';

export { integracionInstalada, integracionesInstaladas } from './anfitrion-adapter.js';

export class ClaudeCodeAdapter extends AnfitrionAdapter {
  get nombre() { return 'claude-code'; }
  get descripcion() { return 'Adaptador para Claude Code — usa hooks JS + artefactos .sdd/'; }

  herramientas() { return ['Claude Code']; }

  /** @param {string} [cwd] carpeta del proyecto (por defecto, la actual) */
  disponible(cwd = process.cwd()) {
    // Dentro de Claude Code (un hook o una sesión): sin dudas
    if (process.env.CLAUDE_AGENT_NAME) return true;
    if (process.env.CLAUDE_SESSION_ID) return true;
    // La integración instalada decide: un proyecto instalado para Cursor no es de Claude Code aunque tenga un .claude/ ajeno
    const instaladas = integracionesInstaladas(cwd);
    if (instaladas !== null) return instaladas.includes('claude');
    // Sin sección `instalacion` (proyecto anterior a la instalación agnóstica): el comportamiento de siempre
    const settingsPath = join(cwd, '.claude', 'settings.json');
    const pluginSettingsPath = join(cwd, '.claude-plugin', '.claude', 'settings.json');
    return existsSync(settingsPath) || existsSync(pluginSettingsPath);
  }
}

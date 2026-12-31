/**
 * core/adapters/index.js — Registro y resolución de adaptadores FORGE
 *
 * Importar este módulo inicializa el registro con todos los adaptadores
 * disponibles, en orden de preferencia:
 *   1. Claude Code (si hay señales del host)
 *   2. La herramienta de código en la que está instalado el proyecto
 *   3. «speckit»: traspaso en archivos, formato propio (siempre disponible como respaldo)
 */

export { ForgeAdapter, AdapterRegistry, adapterRegistry } from './adapter-interface.js';
export { ClaudeCodeAdapter } from './claude-code-adapter.js';
export { AnfitrionAdapter } from './anfitrion-adapter.js';
export { SpecKitAdapter } from './speckit-adapter.js';

import { adapterRegistry } from './adapter-interface.js';
import { ClaudeCodeAdapter } from './claude-code-adapter.js';
import { SpecKitAdapter } from './speckit-adapter.js';
import { AnfitrionAdapter } from './anfitrion-adapter.js';

// Registrar en orden de preferencia
adapterRegistry
  .registrar(new ClaudeCodeAdapter())
  .registrar(new AnfitrionAdapter())
  .registrar(new SpecKitAdapter());

export { adapterRegistry as registry };

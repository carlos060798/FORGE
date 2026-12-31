/**
 * core/adapters/anfitrion-adapter.js — Adaptador para la herramienta de código en la que está instalado el proyecto
 *
 * No lanza inferencia: la herramienta (el proceso padre) es el motor. Prepara el contexto y los artefactos de `.sdd/` para que
 * ella los consuma. Cuál es la herramienta sale de la integración que `fragua init` guardó y su nombre, de la tabla de perfiles:
 * ninguna tiene un camino propio (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-005-02).
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ForgeAdapter } from './adapter-interface.js';
import { perfilDe } from '../enrutador/perfiles.js';
import { esHerramienta } from '../instalacion/invocacion.js';
import { leerEstadoProyecto } from '../state-store.js';

/**
 * Clave de integración guardada en `.sdd/sdd.config.yaml` (`instalacion:` → `integracion:`), o `null` si no hay archivo,
 * sección o valor. Lectura mínima, sin analizador de YAML: el archivo del proyecto no es confiable y aquí solo se compara con
 * un nombre de integración (nunca se ejecuta ni se usa como ruta).
 * @param {string} cwd
 * @returns {string|null}
 */
export function integracionInstalada(cwd) {
  try {
    const ruta = join(cwd, '.sdd', 'sdd.config.yaml');
    if (!existsSync(ruta)) return null;
    const yaml = readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n');
    const bloque = /^instalacion:[^\n]*\n((?:[ \t]+[^\n]*\n?)*)/m.exec(yaml);
    if (!bloque) return null;
    const m = /^[ \t]+integracion:\s*["']?([A-Za-z0-9_-]+)["']?\s*$/m.exec(bloque[1]);
    return m ? m[1] : null;
  } catch {
    return null;
  }
}

/**
 * Todas las integraciones instaladas: la lista `instalacion.integraciones` cuando empieza por `integracion` (instalación de
 * varias herramientas, spec 2026-12-03-instalador-invertido); si no, solo la de `integracion`.
 * @param {string} cwd
 * @returns {string[]|null}
 */
export function integracionesInstaladas(cwd) {
  const primera = integracionInstalada(cwd);
  if (primera === null) return null;
  try {
    const yaml = readFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), 'utf8').replace(/\r\n/g, '\n');
    const bloque = /^instalacion:[^\n]*\n((?:[ \t]+[^\n]*\n?)*)/m.exec(yaml);
    const m = bloque ? /^[ \t]+integraciones:\s*["']?([A-Za-z0-9_,-]+)["']?\s*$/m.exec(bloque[1]) : null;
    const todas = m ? m[1].split(',').filter(Boolean) : [];
    return todas[0] === primera ? todas : [primera];
  } catch {
    return [primera];
  }
}

export class AnfitrionAdapter extends ForgeAdapter {
  get nombre() { return 'anfitrion'; }
  get descripcion() { return 'Adaptador para la herramienta de código instalada — prepara el contexto desde .sdd/'; }

  /**
   * Las herramientas instaladas en el proyecto para las que prepara el contexto.
   * @param {string} cwd
   * @returns {string[]} nombres
   */
  herramientas(cwd) {
    return (integracionesInstaladas(cwd) ?? []).map((c) => perfilDe(c)).filter((p) => p !== null && esHerramienta(p)).map((p) => p.nombre);
  }

  /** @param {string} [cwd] carpeta del proyecto (por defecto, la actual) */
  disponible(cwd = process.cwd()) {
    return this.herramientas(cwd).length > 0;
  }

  async ejecutar(tarea) {
    const { valid, errors } = this.validarTarea(tarea);
    if (!valid) return this.error(`Tarea inválida: ${errors.join('; ')}`);

    const cwd = tarea.cwd ?? process.cwd();

    // Leer estado actual del pipeline
    /** @type {any} */ let estadoActual = null;
    try {
      if (existsSync(join(cwd, '.sdd', 'estado.json'))) estadoActual = leerEstadoProyecto(cwd);
    } catch (e) { return this.error(/** @type {Error} */ (e).message); }

    const herramienta = this.herramientas(cwd).join(', ') || 'tu herramienta de código';
    // La herramienta es el motor real: se construye el contexto que el agente necesita para ejecutar la tarea
    const handoff = this.#construirContexto(tarea, estadoActual, cwd, herramienta);

    return this.exito({
      resultado: `Tarea preparada para ${tarea.agente} en ${herramienta}`,
      artefactos: handoff.artefactosDisponibles,
      estado: estadoActual,
      handoff,
    });
  }

  #construirContexto(tarea, estado, cwd, herramienta) {
    const artefactos = [
      '.sdd/ir.json', '.sdd/estado.json', '.sdd/spec.md', '.sdd/plan.md', '.sdd/estado-tareas.json',
    ];
    return {
      herramienta,
      agente: tarea.agente,
      tarea: tarea.tarea,
      tier: tarea.tier ?? 'medium',
      paso_actual: estado?.pipeline_step ?? 'idea',
      artefactosDisponibles: artefactos.filter((p) => existsSync(join(cwd, p))),
      instruccion: this.#generarInstruccion(tarea, estado),
    };
  }

  #generarInstruccion(tarea, estado) {
    const paso = estado?.pipeline_step ?? 'idea';
    return [
      `# Tarea de Fragua — Agente: ${tarea.agente}`,
      `## Paso actual del pipeline: ${paso}`,
      `## Tarea`,
      tarea.tarea,
      tarea.contexto ? `## Contexto adicional\n${JSON.stringify(tarea.contexto, null, 2)}` : '',
    ].filter(Boolean).join('\n\n');
  }
}

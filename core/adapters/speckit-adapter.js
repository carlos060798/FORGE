/**
 * core/adapters/speckit-adapter.js — Adaptador «speckit»: traspaso en archivos (sin LLM)
 *
 * Escribe un traspaso en Markdown que otro agente puede leer. Es un formato propio de
 * Fragua, inspirado en Spec Kit: las herramientas de Spec Kit no lo leen ni lo validan.
 *
 * Flujo:
 *   1. Lee el .sdd/ actual y el estado del pipeline
 *   2. Genera un "prompt de tarea" en Markdown propio (spec.md + instrucción)
 *   3. Escribe los artefactos en el directorio de export
 *   4. Retorna las rutas generadas — el agente externo los consume
 *
 * La especificación y el plan salen byte a byte y son los del cambio activo; no sobrescribe nada (E2-08).
 *
 * Este adaptador NO llama a ningún LLM. Es determinista y testeable en CI puro.
 */

import { existsSync, lstatSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ForgeAdapter } from './adapter-interface.js';
import { leerDocumento, leerPlan, leerSpec } from './documentos-del-cambio.js';
import { crearArchivo, crearDirectorio } from '../escritura-segura.js';
import { leerEstadoProyecto } from '../state-store.js';

// Mapa de pasos del pipeline a instrucciones estándar
const INSTRUCCIONES_POR_PASO = {
  idea:      'Toma la idea inicial y genera un IR (requirements) completo en .sdd/ir.json.',
  discovery: 'Realiza el descubrimiento: valida supuestos del IR, identifica riesgos y lagunas.',
  ir:        'Refina el IR basándote en el descubrimiento. Actualiza .sdd/ir.json.',
  design:    'Diseña la arquitectura del sistema basándote en el IR. Documenta en .sdd/arquitectura/.',
  spec:      'Genera la especificación técnica completa en .sdd/spec.md.',
  plan:      'Genera el plan de implementación en .sdd/plan.md con hitos y dependencias.',
  tasks:     'Desglosa el plan en tareas atómicas en .sdd/estado-tareas.json.',
  code:      'Implementa las tareas del backlog. Actualiza el estado de cada tarea.',
  done:      'Pipeline completado. Genera el resumen final del proyecto.',
};

export class SpecKitAdapter extends ForgeAdapter {
  get nombre() { return 'speckit'; }
  get descripcion() { return 'Traspaso en archivos (formato propio, inspirado en Spec Kit; no conforme) — otro agente puede leerlo'; }

  disponible() { return true; } // siempre disponible como fallback

  /** @param {any} tarea */
  async ejecutar(tarea) {
    const { valid, errors } = this.validarTarea(tarea);
    if (!valid) return this.error(`Tarea inválida: ${errors.join('; ')}`);

    const cwd = tarea.cwd ?? process.cwd();
    const outDir = join(cwd, 'speckit-handoff');

    try {
      const { estado, ir, spec, plan } = this.#leerArtefactos(cwd);
      const artefactosGenerados = this.#generarSpecKit(tarea, estado, ir, spec, plan, outDir);

      return this.exito({
        resultado: `Traspaso escrito en ${outDir}`,
        artefactos: artefactosGenerados,
        estado,
      });
    } catch (e) {
      return this.error(`Error escribiendo el traspaso: ${/** @type {Error} */ (e).message}`);
    }
  }

  /** @param {string} cwd */
  #leerArtefactos(cwd) {
    const leerJson = (/** @type {string} */ ruta) => {
      const p = join(cwd, ruta);
      return existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
    };
    const estado = existsSync(join(cwd, '.sdd', 'estado.json')) ? leerEstadoProyecto(cwd) : { pipeline_step: 'idea' };

    return {
      estado,
      ir:   leerJson('.sdd/ir.json'),
      // Proyectos antiguos: la especificación y el plan sueltos en .sdd/
      spec: leerSpec(cwd, estado) ?? leerDocumento(cwd, join(cwd, '.sdd', 'spec.md')),
      plan: leerPlan(cwd, estado) ?? leerDocumento(cwd, join(cwd, '.sdd', 'plan.md')),
    };
  }

  #generarSpecKit(tarea, estado, ir, spec, plan, outDir) {
    const cwd = tarea.cwd ?? process.cwd();
    const paso = estado?.pipeline_step ?? 'idea';

    // pipeline-state.json — estado del pipeline en formato portable
    const pipelineState = {
      step: paso,
      agente: tarea.agente,
      tier:   tarea.tier ?? 'medium',
      artefactos_disponibles: this.#listarArtefactos(cwd, [spec, plan]),
      generado_en: new Date().toISOString(),
    };

    /** @type {[string, string|Buffer, string?][]} nombre, contenido y qué es (para el README) */
    const archivos = [['TASK.md', this.#generarTaskMd(tarea, paso, estado), 'Instrucción de tarea para el agente']];
    if (spec) archivos.push(['spec.md', spec.contenido, 'La especificación activa, tal como está en el proyecto']);
    if (plan) archivos.push(['plan.md', plan.contenido, 'El plan de ese mismo cambio, tal como está en el proyecto']);
    if (ir) archivos.push(['producto.md', this.#generarSpecMd(ir), 'Resumen del producto']);
    archivos.push(['pipeline-state.json', JSON.stringify(pipelineState, null, 2), 'Estado actual del pipeline']);
    archivos.push(['README.md', this.#generarReadme(tarea, paso, archivos)]);

    // Falla ANTES de escribir: ni se pisa un archivo ni queda un traspaso mezclado con el anterior
    const ocupados = archivos.map(([n]) => n).filter((n) => lstatSync(join(outDir, n), { throwIfNoEntry: false }) !== undefined);
    if (ocupados.length > 0) {
      throw new Error(`En ${outDir} ya existe: ${ocupados.join(', ')}. No se sobrescribe nada; borra o mueve el traspaso anterior y repite.`);
    }
    crearDirectorio(cwd, outDir);
    for (const [nombre, contenido] of archivos) crearArchivo(cwd, join(outDir, nombre), contenido);

    return archivos.map(([n]) => `speckit-handoff/${n}`);
  }

  #generarTaskMd(tarea, paso, estado) {
    const instruccionBase = INSTRUCCIONES_POR_PASO[paso] ?? 'Ejecuta la tarea indicada.';
    return [
      `# Tarea FORGE — ${tarea.agente}`,
      '',
      `**Paso del pipeline:** \`${paso}\``,
      `**Tier de modelo:** ${tarea.tier ?? 'medium'}`,
      '',
      '## Instrucción',
      '',
      tarea.tarea,
      '',
      '## Contexto del pipeline',
      '',
      instruccionBase,
      '',
      tarea.contexto ? `## Contexto adicional\n\n\`\`\`json\n${JSON.stringify(tarea.contexto, null, 2)}\n\`\`\`` : '',
      '',
      '## Artefactos de salida esperados',
      '',
      '- Actualiza `.sdd/estado.json` con el nuevo `pipeline_step`',
      '- Genera o actualiza los artefactos correspondientes al paso actual',
      '- Si tienes dudas, revisa `pipeline-state.json` en este directorio',
    ].filter(s => s !== undefined).join('\n');
  }

  #generarSpecMd(ir) {
    const product = ir?.product ?? {};
    const features = ir?.features ?? {};

    const lineas = [
      `# ${product.name ?? 'Producto sin nombre'}`,
      '',
      product.description ? `> ${product.description}` : '',
      '',
      '## Visión general',
      '',
      `- **Tipo:** ${product.type ?? 'N/A'}`,
      `- **Usuarios objetivo:** ${product.target_users ?? 'N/A'}`,
      '',
    ];

    const core = features.core ?? [];
    if (core.length > 0) {
      lineas.push('## Características principales', '');
      core.forEach(f => lineas.push(`- **${f.nombre ?? f}**: ${f.descripcion ?? ''}`));
      lineas.push('');
    }

    const nice = features.nice_to_have ?? [];
    if (nice.length > 0) {
      lineas.push('## Características opcionales', '');
      nice.forEach(f => lineas.push(`- ${f.nombre ?? f}`));
      lineas.push('');
    }

    const constraints = ir?.constraints ?? [];
    if (constraints.length > 0) {
      lineas.push('## Restricciones', '');
      constraints.forEach(c => lineas.push(`- ${c}`));
      lineas.push('');
    }

    return lineas.join('\n');
  }

  #generarReadme(tarea, paso, archivos) {
    return [
      '# Traspaso de Fragua (formato propio)',
      '',
      'Este directorio contiene los artefactos necesarios para que un agente externo',
      'continúe el pipeline FORGE sin necesidad de tener FORGE instalado.',
      '',
      '## Archivos',
      '',
      '| Archivo | Contenido |',
      '|---|---|',
      ...archivos.map(([n, , que]) => `| \`${n}\` | ${que} |`),
      '',
      '## Cómo usar',
      '',
      '1. Abre `TASK.md` y sigue las instrucciones',
      '2. Lee los demás archivos de la tabla para entender el cambio',
      '3. Actualiza los artefactos `.sdd/` en el proyecto raíz',
      '',
      `Generado por el adaptador «speckit» de Fragua — paso \`${paso}\` — agente \`${tarea.agente}\``,
    ].join('\n');
  }

  /** @param {string} cwd @param {any[]} documentos */
  #listarArtefactos(cwd, documentos) {
    const candidatos = [
      '.sdd/ir.json', '.sdd/estado.json', '.sdd/spec.md',
      '.sdd/plan.md', '.sdd/estado-tareas.json',
    ];
    return [...new Set([...candidatos.filter(p => existsSync(join(cwd, p))), ...documentos.filter(Boolean).map(d => d.ruta)])];
  }
}

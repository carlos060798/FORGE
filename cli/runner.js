/**
 * cli/runner.js — Runner portable del pipeline FORGE sin LLM
 *
 * Usa la PipelineStateMachine de core/ para gestionar
 * el estado del pipeline de forma determinista. Las transiciones
 * que requieren LLM se delegan al adaptador del host (Claude Code,
 * otro agente, o artefactos Spec Kit). El runner solo controla lo
 * que puede hacerse sin modelo: leer estado, validar transiciones,
 * forzar avances manuales, y exportar el estado como Spec Kit.
 *
 * Comandos:
 *   fragua status          → estado actual + transiciones disponibles
 *   fragua step <paso>     → avanzar al paso indicado (con guards)
 *   fragua step <paso> --force --motivo "por qué" → forzar sin guards (recuperación); el motivo es
 *                           obligatorio y queda un evento firmado `pipeline_step_forzado` en el EventLog
 *   fragua state           → volcar estado.json formateado
 *   fragua validate        → validar que el paso actual cumple precondiciones
 *   fragua reset           → resetear pipeline a 'idea'
 */

import { hayColor } from '../core/color.js';
import {
  existsSync, readFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// ── Carga lazy del core ───────────────────────────────────────────────────────
// core/ es JS puro y se publica con el paquete (no hay paso de build).
// dist/core/ se mantiene como respaldo para instalaciones antiguas compiladas.

function toFileURL(p) {
  // En Windows, import() necesita file:// para rutas absolutas
  return pathToFileURL(p).href;
}

async function cargarCore(cwd) {
  const selfRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const candidatos = [
    join(selfRoot, 'core'),
    join(selfRoot, 'dist', 'core'),
    join(cwd, 'dist', 'core'),
  ];
  const base = candidatos.find((d) => existsSync(join(d, 'state-machine.js')));

  if (!base) {
    throw new Error(
      'core/ no encontrado junto al CLI.\n'
      + 'Reinstala el paquete: npm install -g fragua'
    );
  }

  const [
    { FileSystemStateStore },
    { PipelineStateMachine },
    { EventLog },
  ] = await Promise.all([
    import(toFileURL(join(base, 'state-store.js'))),
    import(toFileURL(join(base, 'state-machine.js'))),
    import(toFileURL(join(base, 'event-log.js'))),
  ]);

  const { lineasEstadoCiclo, lineaAislamiento } = await import(toFileURL(join(base, 'ciclo', 'index.js'))).catch(() => ({ lineasEstadoCiclo: () => [], lineaAislamiento: undefined }));

  return { FileSystemStateStore, PipelineStateMachine, EventLog, lineasEstadoCiclo, lineaAislamiento };
}

// ── Helpers visuales ─────────────────────────────────────────────────────────

/** @param {string} codigo */
const color = (codigo) => (/** @type {string} */ s) => (hayColor() ? `\x1b[${codigo}m${s}\x1b[0m` : String(s));
const COLORES = {
  verde:    color('32'),
  amarillo: color('33'),
  rojo:     color('31'),
  cyan:     color('36'),
  negrita:  color('1'),
  gris:     color('90'),
};

const STEP_ICONS = {
  idea:      '💡',
  discovery: '🔍',
  ir:        '📋',
  design:    '🎨',
  spec:      '📝',
  plan:      '🏗️',
  tasks:     '✅',
  code:      '💻',
  done:      '🚀',
};

const STEP_LABELS = {
  idea:      'Idea inicial',
  discovery: 'Descubrimiento',
  ir:        'Requisitos interpretados (IR)',
  design:    'Diseño del producto',
  spec:      'Especificación técnica',
  plan:      'Plan de arquitectura',
  tasks:     'Tareas generadas',
  code:      'Implementación',
  done:      'Completado',
};

const STEPS_PIPELINE = ['idea', 'discovery', 'ir', 'design', 'spec', 'plan', 'tasks', 'code', 'done'];

function dibujarPipeline(stepActual) {
  const idx = STEPS_PIPELINE.indexOf(stepActual);
  const partes = STEPS_PIPELINE.map((s, i) => {
    const icono = STEP_ICONS[s];
    if (i < idx)  return COLORES.verde(`${icono} ${s}`);
    if (i === idx) return COLORES.negrita(COLORES.cyan(`${icono} ${s} ◄`));
    return COLORES.gris(`${icono} ${s}`);
  });
  return partes.join('  →  ');
}

// ── Subcomandos ───────────────────────────────────────────────────────────────

async function cmdStatus(cwd) {
  const { FileSystemStateStore, PipelineStateMachine, EventLog, lineasEstadoCiclo, lineaAislamiento } = await cargarCore(cwd);
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  // Sin estado.json aún no hay spec: el siguiente paso es el mismo que dicen `init` y `doctor` (spec 2026-11-30-camino-ligero-accesible, RF-002)
  const hayEstado = existsSync(join(cwd, '.sdd', 'estado.json'));
  const step  = fsm.currentStep();
  const next  = fsm.availableTransitions();
  const warns = fsm.validateCurrentStep();
  const estado = store.read();

  console.log('');
  console.log(COLORES.negrita('Fragua — Estado del pipeline'));
  console.log('');
  console.log(dibujarPipeline(step));
  console.log('');
  console.log(`Paso actual:    ${COLORES.cyan(step)} — ${STEP_LABELS[step] ?? step}`);
  console.log(`Actualizado:    ${estado.ultima_actualizacion ?? COLORES.gris('n/a')}`);
  console.log('');

  if (!hayEstado) {
    console.log(`Siguiente paso: ${COLORES.verde('/sdd.especificar')} en tu herramienta de código`);
    console.log('  → el camino de cinco comandos: /sdd.especificar → /sdd.planificar → /sdd.tareas → /sdd.implementar → /sdd.estado');
    console.log(COLORES.gris('  (Aún no hay .sdd/estado.json: se crea al ejecutar /sdd.especificar o /forge.)'));
  } else if (next.length > 0) {
    console.log(`Siguiente paso: ${next.map(s => COLORES.verde(s)).join(' | ')}`);
    console.log(`  → fragua step ${next[0]}`);
  } else {
    console.log(COLORES.verde('Pipeline completado ✓'));
  }

  if (warns.length > 0) {
    console.log('');
    console.log(COLORES.amarillo('⚠️  Precondiciones pendientes:'));
    warns.forEach(w => console.log(`   • ${w}`));
  }

  // Resumen de artefactos presentes
  const artefactos = [
    ['.sdd/ir.json',          'IR generado'],
    ['.sdd/estado.json',      'Estado persistido'],
    ['.sdd/arquitectura',     'Plan/ADRs'],
    ['.sdd/observabilidad',   'Observabilidad'],
  ];
  const presentes = artefactos.filter(([p]) => existsSync(join(cwd, p)));
  if (presentes.length > 0) {
    console.log('');
    console.log('Artefactos: ' + presentes.map(([, l]) => COLORES.verde(l)).join(' · '));
  }

  const ciclo = lineasEstadoCiclo(cwd);
  if (ciclo.length > 0) {
    console.log('');
    ciclo.forEach((l) => console.log(l));
  }

  // Señales de mantenimiento (solo lectura; callado si no hay o el registro no se puede leer)
  try {
    const { lineasMantenimiento } = await import('../core/mantenimiento.js');
    const mant = lineasMantenimiento(cwd);
    if (mant.length > 0) {
      console.log('');
      mant.forEach((l) => console.log(l));
    }
  } catch { /* sin aviso */ }

  // Criterios de aceptación de la spec activa sin tarea o sin prueba citada (solo lectura; callado si no hay criterios)
  try {
    const { matrizDelProyecto } = await import('../core/evidencia/criterios.js');
    const r = matrizDelProyecto(cwd);
    if (r.ok && r.matriz.criterios.length > 0) {
      const m = r.matriz;
      console.log('');
      console.log(`Criterios de ${r.spec}: ${m.conPrueba.length} con prueba citada · ${m.sinPrueba.length} sin prueba · ${m.sinTarea.length} sin tarea (de ${m.criterios.length})`);
      if (m.sinPrueba.length + m.sinTarea.length > 0) console.log(COLORES.gris('  → fragua verificar --criterios'));
    }
  } catch { /* el estado no debe fallar por la matriz */ }

  // Integraciones externas: solo si hay alguna activa (carga perezosa)
  if ((await import('./integraciones-activas.js')).integracionesActivas(cwd)) {
    const { lineasEstado } = await import('./integraciones.js');
    console.log('');
    lineasEstado(cwd).forEach((l) => console.log(l));
  }

  // Qué mecanismo de aislamiento usará el ciclo verificado (sandbox.runtime)
  if (lineaAislamiento) {
    console.log('');
    console.log(lineaAislamiento(cwd));
  }

  console.log('');
}

async function cmdStep(args, cwd) {
  const paso   = args[0];
  const force  = args.includes('--force');

  if (!paso) {
    console.error('✗ Uso: fragua step <paso> [--force --motivo "por qué"]');
    console.error('  Pasos válidos: ' + STEPS_PIPELINE.join(', '));
    process.exit(1);
  }

  if (!STEPS_PIPELINE.includes(paso)) {
    console.error(`✗ Paso desconocido: "${paso}". Válidos: ${STEPS_PIPELINE.join(', ')}`);
    process.exit(1);
  }

  const { FileSystemStateStore, PipelineStateMachine, EventLog } = await cargarCore(cwd);
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  const desde = fsm.currentStep();

  if (desde === paso) {
    console.log(COLORES.amarillo(`Ya estás en el paso "${paso}". No hay cambio.`));
    return;
  }

  const idm = await import('../core/aprobaciones-identidad.js');
  let opcionesForce = { verificarSpec: (/** @type {Record<string, any>} */ estado) => idm.verificarAprobacionDeSpec(cwd, estado) };
  if (force) {
    const motivo = idm.motivoDeArgs(args);
    if (!motivo || motivo.length < idm.MIN_MOTIVO) {
      console.error(`✗ --force exige un motivo de al menos ${idm.MIN_MOTIVO} caracteres: fragua step ${paso} --force --motivo "por qué"`);
      process.exit(1);
    }
    opcionesForce = { ...opcionesForce, motivo, quien: idm.identidadDelAprobador(cwd), firmar: (payload) => idm.firmarEvento(cwd, payload) };
  }
  const resultado = fsm.advance(paso, force, opcionesForce);

  if (!resultado.ok) {
    console.error(`✗ ${resultado.error}`);
    if (!force) {
      console.error(`  Para forzar la transición: fragua step ${paso} --force --motivo "por qué"`);
    }
    process.exit(1);
  }

  console.log(`${COLORES.verde('✓')} Pipeline avanzado: ${COLORES.cyan(desde)} → ${COLORES.verde(paso)}`);
  console.log(`  ${STEP_LABELS[paso]}`);
  if (force) console.log(COLORES.amarillo('  (modo --force: guards omitidos)'));

  const next = fsm.availableTransitions();
  if (next.length > 0) {
    console.log(`  Siguiente: fragua step ${next[0]}`);
  }
}

async function cmdState(args, cwd) {
  const sddPath = join(cwd, '.sdd', 'estado.json');
  if (!existsSync(sddPath)) {
    // `init` no crea estado.json: en un proyecto ya iniciado no se manda iniciar (spec 2026-12-05-estado-recien-iniciado)
    console.error(existsSync(join(cwd, '.sdd', 'sdd.config.yaml'))
      ? '✗ Aún no hay .sdd/estado.json: se crea al ejecutar /sdd.especificar o /forge en tu herramienta de código.'
      : '✗ estado.json no encontrado. Ejecuta: fragua init');
    process.exit(1);
  }
  const estado = JSON.parse(readFileSync(sddPath, 'utf8'));
  console.log(JSON.stringify(estado, null, 2));
}

async function cmdValidate(cwd) {
  const { FileSystemStateStore, PipelineStateMachine, EventLog } = await cargarCore(cwd);
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  const step  = fsm.currentStep();
  const warns = fsm.validateCurrentStep();

  if (warns.length === 0) {
    console.log(COLORES.verde(`✓ Paso "${step}" cumple todas las precondiciones`));
    process.exit(0);
  } else {
    console.error(COLORES.rojo(`✗ Paso "${step}" tiene ${warns.length} precondición(es) incumplida(s):`));
    warns.forEach(w => console.error(`  • ${w}`));
    process.exit(1);
  }
}

async function cmdReset(args, cwd) {
  const force = args.includes('--force');
  if (!force) {
    console.error('✗ fragua reset requiere --force por seguridad.');
    console.error('  fragua reset --force  → resetea el pipeline a "idea" sin borrar .sdd/');
    process.exit(1);
  }

  const { FileSystemStateStore, PipelineStateMachine, EventLog } = await cargarCore(cwd);
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  const desde = fsm.currentStep();
  fsm.forceStep('idea');
  console.log(COLORES.amarillo(`Pipeline reseteado: ${desde} → idea`));
  console.log('Los artefactos .sdd/ se conservan. Usa fragua status para verificar.');
}

// ── Punto de entrada ──────────────────────────────────────────────────────────

export async function runForgeCommand(subcomando, args, cwd = process.cwd()) {
  try {
    switch (subcomando) {
      case 'status':   await cmdStatus(cwd);         break;
      case 'step':     await cmdStep(args, cwd);     break;
      case 'state':    await cmdState(args, cwd);    break;
      case 'validate': await cmdValidate(cwd);       break;
      case 'reset':    await cmdReset(args, cwd);    break;
      default:
        console.error(`✗ Subcomando desconocido: "${subcomando}"`);
        process.exit(1);
    }
  } catch (e) {
    console.error(`✗ Error: ${e.message}`);
    process.exit(1);
  }
}

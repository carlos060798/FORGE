/**
 * cli/runner.js — Runner portable del pipeline FORGE sin LLM
 *
 * Usa la PipelineStateMachine de core/ para gestionar
 * el estado del pipeline de forma determinista. Las transiciones
 * que requieren LLM se delegan al adaptador del host (Claude Code,
 * otro agente, o un traspaso en archivos). El runner solo controla lo
 * que puede hacerse sin modelo: leer estado, validar transiciones,
 * forzar avances manuales, y exportar el estado con `fragua export`.
 *
 * Comandos:
 *   fragua status          → paso N de 5, un solo siguiente paso y avisos; con --json, el objeto `estado-cambio`
 *                           (core/estado-local.js: el mismo que pintan el panel y la herramienta MCP `estado`)
 *   fragua step <paso>     → avanzar al paso indicado (con guards; `code` y `done` exigen evidencia,
 *                           core/evidencia/etapas.js)
 *   fragua step <paso> --force --motivo "escribe aquí el motivo" → forzar sin guards ni evidencia; el motivo es
 *                           obligatorio, queda un evento firmado `pipeline_step_forzado` en el EventLog
 *                           y `status` lo muestra
 *   fragua state           → volcar estado.json formateado
 *   fragua validate        → validar que el paso actual cumple precondiciones
 *   fragua reset --force [--motivo "por qué"] → resetear pipeline a 'idea'; queda como paso forzado, firmado y en `status`
 *
 * `--force` no exige un terminal ni una persona: lo puede pedir un script o un agente en una herramienta sin hooks (donde el
 * guardián actúa, lo detiene). No registra ninguna aprobación ni habilita las pruebas en el equipo; lo que da a cambio es
 * constancia (límite declarado en docs/GARANTIAS-Y-LIMITES.md).
 */

import { hayColor } from '../core/color.js';
import { sinCodigos } from '../core/lenguaje-claro.js';
import { hablaClaro, pasoQueToca, textoDeParada } from '../core/salida-guiada.js';
import {
  existsSync, readFileSync, readdirSync, statSync,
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

async function cargarCore() {
  const selfRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');
  const candidatos = [
    join(selfRoot, 'core'),
    join(selfRoot, 'dist', 'core'),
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

async function cmdStatus(args, cwd) {
  const { estadoCambio, esPaginaSencilla } = await import('../core/estado-local.js');
  if (args.includes('--json')) {
    const objeto = await estadoCambio(cwd);
    console.log(JSON.stringify(objeto, null, 2));
    if (objeto.lectura === 'ilegible') process.exitCode = 1;
    return;
  }
  if (esPaginaSencilla(cwd)) {
    // Quien pidió una página no recorre las etapas de un programa
    const { siguiente } = await estadoCambio(cwd);
    console.log(`\n${COLORES.negrita('Fragua — Tu página')}\n\nSiguiente paso: ${COLORES.verde(siguiente.orden)}${siguiente.actor === 'persona' ? ' (tú, en tu terminal)' : ' (en el chat de tu asistente)'}\n  → ${siguiente.texto}\n`);
    return;
  }
  const { FileSystemStateStore, PipelineStateMachine, EventLog, lineasEstadoCiclo, lineaAislamiento } = await cargarCore();
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  // Sin estado.json aún no hay spec: el siguiente paso es el mismo que dicen `init` y `doctor` (spec 2026-11-30-camino-ligero-accesible, RF-002)
  const hayEstado = existsSync(join(cwd, '.sdd', 'estado.json'));
  const step  = fsm.currentStep();
  const { localizarPlan } = await import('../core/plan-activo.js');
  const warns = fsm.validateCurrentStep({ localizarPlan: (/** @type {Record<string, any>} */ estado) => localizarPlan(cwd, estado) });
  const estado = store.read();

  console.log('');
  console.log(COLORES.negrita('Fragua — Dónde va el proyecto'));
  console.log('');
  const cambio = await estadoCambio(cwd);
  const copia = (await import('../core/copia/raiz.js')).lineaDeLaCopia(cwd);
  if (copia) console.log(COLORES.amarillo(copia));
  const permiso = (await import('./comandos/permitir.js')).lineaDelPermiso(cwd);
  if (permiso) console.log(COLORES.amarillo(permiso));
  const { avisoDeLenguaje } = await import('../core/lenguaje-admitido.js');
  const { avisoDePermiso } = await import('../core/llm-providers/aviso-permiso.js');
  for (const a of [avisoDeLenguaje(cwd), avisoDePermiso(cwd)]) {
    if (a) console.log(COLORES.amarillo(`⚠ ${a.texto}\n  Qué hacer: ${a.hacer}`));
  }
  if (cambio.paso) console.log(COLORES.negrita(`Paso ${cambio.paso.numero} de ${cambio.paso.total} — ${cambio.paso.nombre}`));
  // Ruta guiada: los cinco pasos; técnica: las nueve etapas internas
  console.log(cambio.ruta === 'tecnico' ? dibujarPipeline(step)
    : cambio.pasos.map((p) => (p.situacion === 'actual' ? COLORES.negrita(COLORES.cyan(`${p.nombre} ◄`)) : p.situacion === 'hecho' ? COLORES.verde(p.nombre) : COLORES.gris(p.nombre))).join('  →  '));
  console.log('');
  // A quien no programa no se le enseñan la etapa interna ni los códigos; con --detalle, sí
  const claro = hablaClaro(cwd, args.includes('--detalle'));
  if (!claro) console.log(`Paso actual:    ${COLORES.cyan(step)} — ${STEP_LABELS[step] ?? step}`);
  console.log(`Actualizado:    ${estado.ultima_actualizacion ?? COLORES.gris('todavía no')}`);
  // Desde lo anotado al construir: la lista firmada no se escribe
  const avance = hayEstado ? (await import('../core/estado-local.js')).avanceDeTareas(cwd) : null;
  if (avance) console.log(`Tareas:         ${avance.terminadas} de ${avance.total} terminadas`);
  if (avance?.bloqueo) console.log(COLORES.amarillo(`Para cerrar falta: ${claro ? sinCodigos(avance.bloqueo) : avance.bloqueo}`));
  // Lo que sigue como en la plantilla no le dice nada a ningún agente
  const constitucion = join(cwd, '.sdd', 'memoria', 'constitucion.md');
  if (hayEstado && existsSync(constitucion)) {
    const huecos = (await import('../core/ciclo/contexto-proyecto.js')).lineasSinRellenar(readFileSync(constitucion, 'utf8'));
    if (huecos > 0) console.log(COLORES.amarillo(`Constitución:   ${huecos} líneas sin rellenar (.sdd/memoria/constitucion.md); no llegan a los agentes`));
  }
  console.log('');

  // Un avance forzado no se presenta como completado
  const forzadoAlFinal = step === 'done' && cambio.forzados.length > 0;
  if (cambio.completado) console.log(COLORES.verde('Recorrido completado ✓'));
  else if (forzadoAlFinal) console.log(COLORES.amarillo('Etapa final con avances forzados: no cuenta como completado.'));
  const { siguiente } = cambio;
  console.log(`Siguiente paso: ${COLORES.verde(siguiente.orden)}${siguiente.actor === 'persona' ? ' (tú, en tu terminal)' : ''}`);
  console.log(`  → ${siguiente.texto}`);
  if (!hayEstado && cambio.ruta === 'tecnico') {
    console.log('  → el camino de cinco comandos: /sdd.especificar → /sdd.planificar → /sdd.tareas → /sdd.implementar → /sdd.estado');
    console.log(COLORES.gris('  (Aún no hay .sdd/estado.json: se crea al ejecutar /sdd.especificar o /forge.)'));
  }
  if (fsm.cicloAjeno()) console.log(COLORES.gris('  (la especificación activa no es la de esta etapa: con su aprobación, fragua step plan empieza su ciclo)'));
  if (cambio.completado && cambio.ruta === 'tecnico') console.log('Para empezar otra especificación: escríbela con /sdd.especificar, apruébala con fragua aprobar spec (en tu terminal) y sigue con fragua step plan.');

  if (warns.length > 0) {
    console.log('');
    console.log(COLORES.amarillo(claro ? '⚠️  Antes de seguir falta:' : '⚠️  Precondiciones pendientes:'));
    warns.forEach(w => console.log(`   • ${claro ? sinCodigos(w) : w}`));
  }

  if (fsm.sinConfirmar()) {
    console.log('');
    if (claro) console.log(COLORES.amarillo(`⚠️  Este paso lo anotó el asistente y falta comprobarlo: ejecuta fragua step ${step}`));
    else console.log(COLORES.amarillo(`⚠️  La etapa "${step}" solo la anotó una orden del asistente, sin evidencia comprobada: confírmala con fragua step ${step}`));
  }
  const forzados = Array.isArray(estado.avances_forzados) ? estado.avances_forzados : [];
  if (forzados.length > 0) {
    // El texto sale de un archivo del proyecto: sin caracteres de control hacia la terminal
    const visible = (/** @type {unknown} */ t) => String(t ?? '').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ');
    console.log('');
    const etapa = (/** @type {unknown} */ e) => (claro ? STEP_LABELS[visible(e)] ?? 'otra etapa' : visible(e));
    console.log(COLORES.amarillo(claro ? '⚠️  Pasos saltados, sin evidencia ni comprobaciones:' : '⚠️  Avances forzados, sin evidencia ni comprobaciones:'));
    forzados.forEach(f => console.log(`   • ${etapa(f?.from)} → ${etapa(f?.to)} (${visible(f?.cuando)}): ${visible(f?.motivo)}`));
  }

  // Resumen de artefactos presentes
  const artefactos = [
    ['.sdd/ir.json',          'IR generado'],
    ['.sdd/estado.json',      'Estado persistido'],
    ['.sdd/arquitectura',     'Plan/ADRs'],
    ['.sdd/observabilidad',   'Observabilidad'],
  ];
  // Una carpeta sin nada dentro no es un artefacto: `init` deja algunas vacías
  const hayAlgo = (/** @type {string} */ r) => {
    try { return statSync(r).isDirectory() ? readdirSync(r).length > 0 : true; } catch { return false; }
  };
  const presentes = artefactos.filter(([p]) => hayAlgo(join(cwd, p)));
  if (presentes.length > 0 && !claro) {
    console.log('');
    console.log('Artefactos: ' + presentes.map(([, l]) => COLORES.verde(l)).join(' · '));
  }

  const ciclo = lineasEstadoCiclo(cwd, { claro });
  if (ciclo.length > 0) {
    console.log('');
    ciclo.forEach((l) => console.log(l));
  }

  const { lineasDeLoNoNotado } = await import('../core/ciclo/index.js');
  const noNotados = lineasDeLoNoNotado(cwd, { detalle: args.includes('--detalle') });
  if (noNotados.length > 0) {
    console.log('');
    noNotados.forEach((l) => console.log(l));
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
    const r = matrizDelProyecto((await import('../core/copia/raiz.js')).codigoOProyecto(cwd), cwd);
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
    const linea = lineaAislamiento(cwd);
    // Ruta guiada: el valor por defecto no pide nada a la persona; todo lo demás (pruebas en el equipo, configuración no válida) sale siempre
    const porDefecto = linea.startsWith('Aislamiento: Docker con su mecanismo por defecto');
    if (!porDefecto || cambio.ruta === 'tecnico' || args.includes('--detalle')) console.log(`\n${linea}`);
  }
  if (claro) console.log(COLORES.gris('\nCon los datos técnicos: fragua status --detalle'));

  console.log('');
}

/** Lo que falta, sin las instrucciones que lo siguen: el paso que toca lo dice `pasoQueToca`. */
const motivoDelRechazo = (/** @type {unknown} */ e) => (/^Transición inválida/.test(String(e)) ? 'Ese paso no va detrás del actual.'
  : String(e).replace(/^Guard bloqueó la transición: /, '').replace(/ — ejecuta: (.*)$/, ' (se aprueba con $1).').replace(/^([\s\S]*?\.)\s[\s\S]*$/, '$1'));

/** Ruta guiada: la orden se para diciendo qué pasó, por qué y el paso que toca. */
async function pararEnClaro(/** @type {string} */ cwd, /** @type {string} */ codigo, /** @type {string} */ mensaje) {
  console.error(textoDeParada({ claro: true, codigo, mensaje, hacer: await pasoQueToca(cwd) }));
  process.exit(1);
}

async function cmdStep(args, cwd) {
  const paso   = args[0];
  const force  = args.includes('--force');
  // Quien escribe --force ya sabe que existe: se le contesta con el texto técnico
  const claro  = !force && hablaClaro(cwd, args.includes('--detalle'));

  if (claro && !STEPS_PIPELINE.includes(paso)) return pararEnClaro(cwd, 'uso_invalido', paso && !paso.startsWith('--') ? `No hay ningún paso llamado «${paso}».` : 'Falta decir a qué paso se quiere pasar.');
  if (!paso) {
    console.error('✗ Uso: fragua step <paso> [--force --motivo "escribe aquí el motivo"]');
    console.error('  Pasos válidos: ' + STEPS_PIPELINE.join(', '));
    process.exit(1);
  }

  if (!STEPS_PIPELINE.includes(paso)) {
    console.error(`✗ Paso desconocido: "${paso}". Válidos: ${STEPS_PIPELINE.join(', ')}`);
    process.exit(1);
  }

  const { FileSystemStateStore, PipelineStateMachine, EventLog } = await cargarCore();
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  const desde = fsm.currentStep();

  // Una etapa que solo anotó una orden del asistente no está confirmada: pedirla exige su evidencia
  const confirma = desde === paso && fsm.sinConfirmar();
  // Con otra especificación activa, pedir la etapa en la que se está no es «no hay cambio»: la máquina dice qué falta
  if (desde === paso && !confirma && !fsm.cicloAjeno()) {
    console.log(COLORES.amarillo(`Ya estás en el paso "${paso}". No hay cambio.`));
    return;
  }

  const idm = await import('../core/aprobaciones-identidad.js');
  const etapas = await import('../core/evidencia/etapas.js');
  const { localizarPlan } = await import('../core/plan-activo.js');
  /** @type {Record<string, any>|null} */
  let usada = null;
  let opcionesForce = {
    verificarSpec: (/** @type {Record<string, any>} */ estado) => idm.verificarAprobacionDeSpec(cwd, estado),
    localizarPlan: (/** @type {Record<string, any>} */ estado) => localizarPlan(cwd, estado),
    verificarEvidencia: (/** @type {Record<string, any>} */ estado, /** @type {string} */ to) => {
      const r = etapas.evidenciaPara(cwd, estado, to);
      if (r.ok === false) return r.motivo;
      usada = r.constancia;
      return null;
    },
  };
  if (force) {
    const motivo = idm.motivoDeArgs(args);
    if (!motivo || motivo.length < idm.MIN_MOTIVO) {
      console.error(`✗ --force exige un motivo de al menos ${idm.MIN_MOTIVO} caracteres: fragua step ${paso} --force --motivo "escribe aquí el motivo"`);
      process.exit(1);
    }
    opcionesForce = { ...opcionesForce, motivo, quien: idm.identidadDelAprobador(cwd), firmar: (payload) => idm.firmarEvento(cwd, payload) };
  }
  const resultado = fsm.advance(paso, force, opcionesForce);

  if (!resultado.ok && claro) return pararEnClaro(cwd, 'paso_no_permitido', motivoDelRechazo(resultado.error));
  if (!resultado.ok) {
    console.error(`✗ ${resultado.error}`);
    // AY-07: no se propone forzar como salida normal. La guarda ya dice qué hacer; `--force --motivo` sigue
    // existiendo y está en la ayuda, pero no se ofrece al fallar
    process.exit(1);
  }

  console.log(confirma
    ? `${COLORES.verde('✓')} Etapa confirmada: ${COLORES.verde(paso)}`
    : `${COLORES.verde('✓')} Pipeline avanzado: ${COLORES.cyan(desde)} → ${COLORES.verde(paso)}`);
  console.log(`  ${STEP_LABELS[paso]}`);
  if (resultado.cicloNuevo) {
    const { anterior, activa } = resultado.cicloNuevo;
    console.log(COLORES.amarillo(`  Empieza el ciclo de «${activa}»${anterior ? ` tras el de «${anterior}»` : ''}: su plan, su aprobación en la conversación, las tareas generadas y lo que anotó el motor no cuentan para esta.`));
    if (existsSync(join(cwd, '.sdd', 'estado-tareas.json'))) console.log(COLORES.amarillo('  Ojo: .sdd/estado-tareas.json es una lista común del proyecto y no distingue especificaciones. Sustitúyela por la de esta o usa la de su carpeta.'));
  }
  if (force) console.log(COLORES.amarillo('  (modo --force: guards omitidos; queda firmado en el registro y a la vista en fragua status)'));
  if (usada) console.log(`  ${etapas.describirEvidencia(usada)}`);
  if (paso === 'done' && !confirma) await archivar(cwd, { forzado: Boolean(force), evidencia: usada });

  const next = fsm.availableTransitions();
  if (next.length > 0) {
    console.log(`  Siguiente: fragua step ${next[0]}`);
  }
}

/** E3-10: el cambio cerrado queda archivado. Si no se puede escribir, se dice; la etapa ya avanzó. */
async function archivar(cwd, o) {
  try {
    const { archivarCambio } = await import('../core/evidencia/cierre.js');
    const { leerEstadoProyecto } = await import('../core/state-store.js');
    const ruta = archivarCambio(cwd, leerEstadoProyecto(cwd), o);
    if (!ruta) return;
    console.log(`  Cambio archivado en ${ruta}`);
  } catch (e) {
    console.log(COLORES.amarillo(`  No se pudo archivar el cambio en .sdd/historial: ${e instanceof Error ? e.message : e}`));
    return;
  }
  // Lo que el sistema hace hoy incluye ya este cambio (spec 2026-12-30-defectos-y-lo-vigente)
  try {
    const { ARCHIVO, actualizarVigente, resumenDeVigente } = await import('../core/vigente/index.js');
    console.log(`  ${ARCHIVO}: ${resumenDeVigente(actualizarVigente(cwd))}`);
  } catch (e) {
    console.log(COLORES.amarillo(`  No se pudo actualizar .sdd/VIGENTE.md: ${e instanceof Error ? e.message : e}`));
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
  // El mismo lector que el resto de órdenes (E1-08): BOM aceptado; ilegible, salida 1 sin tocarlo
  const { leerEstadoDeRuta } = await import('../core/state-store.js');
  console.log(JSON.stringify(leerEstadoDeRuta(sddPath), null, 2));
}

async function cmdValidate(cwd) {
  const { FileSystemStateStore, PipelineStateMachine, EventLog } = await cargarCore();
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  const step  = fsm.currentStep();
  const { evidenciaPara } = await import('../core/evidencia/etapas.js');
  const { localizarPlan } = await import('../core/plan-activo.js');
  const warns = fsm.validateCurrentStep({
    verificarEvidencia: (estado, to) => { const r = evidenciaPara(cwd, estado, to); return r.ok === false ? r.motivo : null; },
    localizarPlan: (estado) => localizarPlan(cwd, estado),
  });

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
  if (!force && hablaClaro(cwd, args.includes('--detalle'))) return pararEnClaro(cwd, 'reinicio', '');
  if (!force) {
    console.error('✗ fragua reset requiere --force por seguridad.');
    console.error('  fragua reset --force  → resetea el pipeline a "idea" sin borrar .sdd/');
    process.exit(1);
  }

  const { FileSystemStateStore, PipelineStateMachine, EventLog } = await cargarCore();
  const store = new FileSystemStateStore(join(cwd, '.sdd'));
  const log   = new EventLog(join(cwd, '.sdd', 'observabilidad'));
  const fsm   = new PipelineStateMachine(store, log);

  const idm = await import('../core/aprobaciones-identidad.js');
  const desde = fsm.currentStep();
  let sinFirma = null;
  fsm.forceStep('idea', {
    motivo: idm.motivoDeArgs(args),
    quien: desde === 'idea' ? null : idm.identidadDelAprobador(cwd),
    // Reiniciar sirve para recuperarse: si no se puede firmar se reinicia igual, pero se dice
    firmar: (payload) => { try { return idm.firmarEvento(cwd, payload); } catch (e) { sinFirma = e.message; return null; } },
  });
  console.log(COLORES.amarillo(`Pipeline reseteado: ${desde} → idea`));
  if (desde !== 'idea') console.log('Queda anotado como paso forzado (fragua status lo muestra).');
  if (['plan', 'tasks', 'code', 'done'].includes(desde)) console.log('Reiniciar no hace falta para empezar otra especificación: escríbela con /sdd.especificar, apruébala (fragua aprobar spec) y usa fragua step plan.');
  console.log('Tras reiniciar, /sdd.especificar deja la etapa en «spec»; desde ahí se recorre como la primera vez (aprobación firmada incluida).');
  if (sinFirma !== null) console.log(COLORES.amarillo(`⚠️  El registro del reinicio quedó SIN firma: ${sinFirma}`));
  console.log('Los artefactos .sdd/ se conservan. Usa fragua status para verificar.');
}

// ── Punto de entrada ──────────────────────────────────────────────────────────

export async function runForgeCommand(subcomando, args, cwd = process.cwd()) {
  try {
    switch (subcomando) {
      case 'status':   await cmdStatus(args, cwd);   break;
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

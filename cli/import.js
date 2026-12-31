/**
 * cli/import.js — Importador simétrico al export.js
 *
 * Lee lo que escribió `fragua export` (formato propio «speckit» u «openspec»; no lee
 * proyectos reales de Spec Kit ni de OpenSpec) y lo traduce de vuelta
 * al formato .sdd/ interno de FORGE, permitiendo retomar el trabajo
 * desde cualquier host que produjo o modificó la spec.
 *
 * Uso:
 *   fragua import --from=speckit --dir=./speckit-export
 *   fragua import --from=openspec --file=./fragua-export.json
 *   fragua import --from=speckit --dir=./speckit-export --merge   ← no sobreescribe lo que exista
 *
 * Restaura el resumen del producto, el plan, las decisiones y (JSON) las tareas. NO restaura la especificación, las
 * aprobaciones ni la evidencia (E2-08).
 *
 * La etapa que trae el archivo solo la fija una persona (E1-12, ADR-81): terminal real, fuera de integración continua y un
 * código tecleado. Sin ellos se importa lo demás, la etapa se queda como estaba y la orden sale con 1.
 */

import {
  existsSync, readFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { validateArtefacto } from '../core/schemas/index.js';
import { crearDirectorio, escribirArchivo } from '../core/escritura-segura.js';
import { leerEstadoDeRuta, leerEstadoProyecto } from '../core/state-store.js';
import { confirmarConCodigo, ErrorIdentidad, leerLineaDeTerminal } from '../core/aprobaciones-identidad.js';

const ETAPAS = ['idea', 'discovery', 'ir', 'design', 'spec', 'plan', 'tasks', 'code', 'done'];

/**
 * @typedef {Object} Opciones
 * @property {Record<string, string|undefined>} [env]
 * @property {{ isTTY?: boolean }} [stdin]
 * @property {{ isTTY?: boolean }} [stdout]
 * @property {(pregunta: string) => Promise<string>} [leerLinea]
 * @property {string} [codigo]  solo para pruebas
 */


// ── Parsers de Spec Kit ────────────────────────────────────────────────────────

function parsearSpecMd(contenido) {
  const lines = contenido.split('\n');
  const ir = {
    schemaVersion: '1.0',
    id: `imported-${Date.now()}`,
    created_at: new Date().toISOString(),
    raw_input: '',
    confidence: 0.7,
    product: { name: '', type: 'other', tagline: '', value_proposition: '', target_users: '' },
    features: { core: [], nice_to_have: [] },
    constraints: { budget: null, timeline: null, team_size: null, tech_preference: null },
    assumptions: [],
    ambiguities: [],
    requires_clarification: false,
    questions_for_user: [],
  };

  let section = null;
  for (const line of lines) {
    const trimmed = line.trim();

    // Título del producto
    if (trimmed.startsWith('# ') && !ir.product.name) {
      ir.product.name = trimmed.slice(2).trim();
      continue;
    }
    // Tagline (blockquote al principio)
    if (trimmed.startsWith('> ') && !ir.product.tagline) {
      ir.product.tagline = trimmed.slice(2).trim();
      continue;
    }

    // Detectar secciones
    if (trimmed === '## Overview') { section = 'overview'; continue; }
    if (trimmed === '## Requirements') { section = 'requirements'; continue; }
    if (trimmed === '### Core Features') { section = 'core'; continue; }
    if (trimmed === '### Nice to Have') { section = 'nice'; continue; }
    if (trimmed === '## Constraints') { section = 'constraints'; continue; }
    if (trimmed === '## Assumptions') { section = 'assumptions'; continue; }
    if (trimmed.startsWith('## ')) { section = null; continue; }

    if (section === 'overview') {
      if (trimmed.startsWith('**Type:**')) ir.product.type = trimmed.replace('**Type:**', '').trim();
      if (trimmed.startsWith('**Value Proposition:**')) ir.product.value_proposition = trimmed.replace('**Value Proposition:**', '').trim();
      if (trimmed.startsWith('**Target Users:**')) ir.product.target_users = trimmed.replace('**Target Users:**', '').trim();
    }

    if (section === 'core' && trimmed.startsWith('- ') && !trimmed.includes('_No hay')) {
      ir.features.core.push(trimmed.slice(2).trim());
    }
    if (section === 'nice' && trimmed.startsWith('- ') && !trimmed.includes('_Pendiente')) {
      ir.features.nice_to_have.push(trimmed.slice(2).trim());
    }

    if (section === 'constraints') {
      if (trimmed.startsWith('- **Budget:**')) ir.constraints.budget = trimmed.replace('- **Budget:**', '').trim();
      if (trimmed.startsWith('- **Timeline:**')) ir.constraints.timeline = trimmed.replace('- **Timeline:**', '').trim();
      if (trimmed.startsWith('- **Team size:**')) ir.constraints.team_size = trimmed.replace('- **Team size:**', '').trim();
      if (trimmed.startsWith('- **Tech preference:**')) ir.constraints.tech_preference = trimmed.replace('- **Tech preference:**', '').trim();
    }

    if (section === 'assumptions' && trimmed.startsWith('- ') && !trimmed.includes('_No hay')) {
      ir.assumptions.push(trimmed.slice(2).trim());
    }
  }

  ir.raw_input = `Importado de una exportación «speckit» de Fragua: ${ir.product.name}`;
  // Normalizar tipo
  const tiposValidos = ['saas', 'mobile', 'web', 'api', 'cli', 'other'];
  if (!tiposValidos.includes(ir.product.type)) ir.product.type = 'other';

  return ir;
}

function parsearADRsMd(contenido) {
  const adrs = [];
  const bloques = contenido.split(/^### ADR-\d+:/m).slice(1);
  for (const bloque of bloques) {
    const lines = bloque.split('\n').map(l => l.trim());
    const decision = lines[0]?.trim() ?? '';
    const adr = {
      ts: new Date().toISOString(),
      decision,
      context: '',
      alternatives: [],
      status: 'accepted',
      agente: 'importado',
    };
    for (const line of lines) {
      if (line.startsWith('- **Status:**')) adr.status = line.replace('- **Status:**', '').trim();
      if (line.startsWith('- **Agent:**')) adr.agente = line.replace('- **Agent:**', '').trim();
      if (line.startsWith('- **Date:**')) adr.ts = line.replace('- **Date:**', '').trim() + 'T00:00:00Z';
      if (line.startsWith('- **Context:**')) adr.context = line.replace('- **Context:**', '').trim();
      if (line.startsWith('- **Alternatives:**')) {
        const alts = line.replace('- **Alternatives:**', '').trim();
        if (alts && alts !== 'n/a') adr.alternatives = alts.split(',').map(s => s.trim());
      }
    }
    if (decision) adrs.push(adr);
  }
  return adrs;
}

// ── Escritura en .sdd/ ────────────────────────────────────────────────────────

function escribirIR(cwd, ir, merge) {
  const path = join(cwd, '.sdd', 'ir.json');
  if (merge && existsSync(path)) {
    const existente = JSON.parse(readFileSync(path, 'utf8'));
    // En modo merge: preservar datos existentes, completar los vacíos
    const fusionado = {
      ...ir,
      ...existente,
      product: { ...ir.product, ...existente.product },
      features: {
        core: existente.features?.core?.length ? existente.features.core : ir.features.core,
        nice_to_have: existente.features?.nice_to_have?.length ? existente.features.nice_to_have : ir.features.nice_to_have,
      },
    };
    escribirArchivo(cwd, path, JSON.stringify(fusionado, null, 2));
    return;
  }
  escribirArchivo(cwd, path, JSON.stringify(ir, null, 2));
}

function escribirADRs(cwd, adrs, merge) {
  if (!adrs.length) return;
  const path = join(cwd, '.sdd', 'arquitectura', 'ADRs.jsonl');
  crearDirectorio(cwd, join(cwd, '.sdd', 'arquitectura'));

  if (merge && existsSync(path)) {
    // En merge: solo añadir ADRs que no existan (por decisión)
    const existentes = readFileSync(path, 'utf8')
      .split('\n').filter(Boolean)
      .map(l => { try { return JSON.parse(l); } catch { return null; } })
      .filter(Boolean)
      .map(a => a.decision);
    const nuevos = adrs.filter(a => !existentes.includes(a.decision));
    if (nuevos.length) {
      escribirArchivo(cwd, path, readFileSync(path, 'utf8') + nuevos.map(a => JSON.stringify(a)).join('\n') + '\n');
    }
    return;
  }
  escribirArchivo(cwd, path, adrs.map(a => JSON.stringify(a)).join('\n') + '\n');
}

/** La etapa pedida no se fija: lo demás se importa igual, pero la orden sale con 1. @param {string} texto */
function noSeFija(texto) {
  console.log(texto);
  process.exitCode = 1;
}

/**
 * La etapa que queda tras importar; `undefined`: no se escribe ninguna (sigue la inicial).
 * @param {string|null} traida  la que dice el archivo; null si no trae ninguna
 * @param {string|undefined} previa @param {Opciones} o @returns {Promise<string|undefined>}
 */
async function etapaAFijar(traida, previa, o) {
  if (traida === null) return previa ?? 'ir';
  if (traida === (previa ?? 'ir')) return traida;
  const sigue = `El proyecto sigue en «${previa ?? 'idea'}».`;
  if (!ETAPAS.includes(traida)) {
    noSeFija(`⚠️  Lo que trae el archivo en pipeline_step no es una etapa de Fragua: no se ha fijado. ${sigue}`);
    return previa;
  }
  const stdin = o.stdin ?? process.stdin;
  const stdout = o.stdout ?? process.stdout;
  const env = o.env ?? process.env;
  const noFijada = `⚠️  La etapa que trae el archivo («${traida}») no se ha fijado`;
  if (stdin.isTTY !== true || stdout.isTTY !== true || env.CI) {
    noSeFija(`${noFijada}: la fija una persona en un terminal real tecleando un código. ${sigue}\n   Para fijarla, ejecuta tú la misma orden en tu terminal.`);
    return previa;
  }
  console.log(`El archivo dice que el proyecto va en la etapa «${traida}» (ahora: «${previa ?? 'idea'}»).`);
  try {
    await confirmarConCodigo({
      escribir: (t) => console.log(t), codigo: o.codigo,
      leerLinea: o.leerLinea ?? ((q) => leerLineaDeTerminal(process.stdin, process.stdout, q)),
    });
    return traida;
  } catch (e) {
    if (!(e instanceof ErrorIdentidad)) throw e;
    noSeFija(`${noFijada}: el código no coincide o no hubo respuesta. ${sigue}`);
    return previa;
  }
}

function actualizarEstado(cwd, pipeline_step, ir) {
  const path = join(cwd, '.sdd', 'estado.json');
  const estadoActual = { schemaVersion: '1.0', ...leerEstadoDeRuta(path) };

  const actualizado = {
    ...estadoActual,
    schemaVersion: '1.0',
    ...(pipeline_step === undefined ? {} : { pipeline_step }),
    ir_generado: true,
    ir_path: '.sdd/ir.json',
    ultima_actualizacion: new Date().toISOString(),
    artefactos_sesion: {
      ...(estadoActual.artefactos_sesion ?? {}),
      ir_confidence: ir?.confidence ?? null,
    },
  };
  escribirArchivo(cwd, path, JSON.stringify(actualizado, null, 2));
}

/** Lo que la importación no devuelve: se dice siempre. */
const NO_SE_RESTAURA = 'No se restaura: la especificación, las aprobaciones ni la evidencia (hay que copiar o escribir la especificación y volver a aprobar).';

// ── Importar desde Spec Kit ───────────────────────────────────────────────────

async function importarSpecKit(dir, cwd, merge) {
  // Un estado ilegible detiene la importación antes de escribir nada
  const estadoPrevio = leerEstadoProyecto(cwd);
  const specPath = join(dir, 'spec.md');
  const productoPath = join(dir, 'producto.md');
  const readmePath = join(dir, 'README.md');
  // Desde E2-08, `spec.md` es la especificación del proyecto y el resumen del producto va en `producto.md`.
  // En una exportación anterior, `spec.md` ERA el resumen.
  const nueva = existsSync(productoPath)
    || (existsSync(readmePath) && readFileSync(readmePath, 'utf8').includes('<!-- fragua-export:2 -->'));
  if (!nueva && !existsSync(specPath)) {
    throw new Error(`No se encontró spec.md en: ${dir}`);
  }
  const resumen = nueva ? (existsSync(productoPath) ? productoPath : null) : specPath;
  const ir = resumen ? parsearSpecMd(readFileSync(resumen, 'utf8')) : null;

  // Validar resultado
  if (ir) {
    const v = validateArtefacto('ir', ir);
    if (!v.valid) {
      console.warn('⚠️  IR importado tiene advertencias:', v.errors.join('; '));
    }
  }

  crearDirectorio(cwd, join(cwd, '.sdd'));
  if (ir) escribirIR(cwd, ir, merge);

  // Importar plan.md si existe y hay contenido real
  const planPath = join(dir, 'plan.md');
  if (existsSync(planPath)) {
    const planContent = readFileSync(planPath);
    const esVacio = !nueva && planContent.includes('no ha sido generado');
    if (!esVacio) {
      crearDirectorio(cwd, join(cwd, '.sdd', 'arquitectura'));
      const planDest = join(cwd, '.sdd', 'arquitectura', `plan-importado.md`);
      if (!merge || !existsSync(planDest)) {
        escribirArchivo(cwd, planDest, planContent);
        console.log('   plan.md importado → .sdd/arquitectura/plan-importado.md');
      }
    }
  }

  // Importar decisions.md → ADRs.jsonl
  const decisionsPath = join(dir, 'decisions.md');
  if (existsSync(decisionsPath)) {
    const adrs = parsearADRsMd(readFileSync(decisionsPath, 'utf8'));
    if (adrs.length) {
      escribirADRs(cwd, adrs, merge);
      console.log(`   decisions.md → ${adrs.length} ADR(s) importados`);
    }
  }

  if (ir) actualizarEstado(cwd, await etapaAFijar(null, estadoPrevio.pipeline_step, {}), ir);

  console.log(`✅ Importado de la exportación «speckit» → .sdd/`);
  if (ir) {
    console.log(`   Producto: ${ir.product.name}`);
    console.log(`   Features core: ${ir.features.core.length}`);
    console.log(`   ir.json · estado.json actualizados`);
  } else console.log('   La exportación no trae datos del producto: ir.json y estado.json no se tocan.');
  console.log(`   ${NO_SE_RESTAURA} Tampoco las tareas de tasks.md.`);
  if (merge) console.log('   (modo --merge: datos existentes preservados)');
  return ir;
}

// ── Importar desde OpenSpec ───────────────────────────────────────────────────

async function importarOpenSpec(filePath, cwd, merge, o) {
  const estadoPrevio = leerEstadoProyecto(cwd);
  if (!existsSync(filePath)) {
    throw new Error(`No se encontró: ${filePath}`);
  }

  const data = JSON.parse(readFileSync(filePath, 'utf8'));

  // J-06: el archivo propio lleva `fragua_export_version`; `openspec_version` es el de las exportaciones antiguas
  const version = data.fragua_export_version ?? data.openspec_version;
  if (!version) {
    throw new Error('El archivo no parece una exportación «openspec» de Fragua (falta fragua_export_version)');
  }

  // Una exportación nueva de un proyecto sin datos del producto los trae a null: no se fabrica un ir.json vacío
  const sinProducto = data.fragua_export_version !== undefined && !data.product;
  const ir = sinProducto ? null : {
    schemaVersion: '1.0',
    id: data.meta?.ir_id ?? `imported-openspec-${Date.now()}`,
    created_at: data.exported_at ?? new Date().toISOString(),
    raw_input: `Importado de una exportación «openspec» de Fragua: ${data.product?.name ?? 'desconocido'}`,
    confidence: data.confidence ?? 0.7,
    product: data.product ?? { name: '', type: 'other', tagline: '', value_proposition: '', target_users: '' },
    features: data.features ?? { core: [], nice_to_have: [] },
    constraints: data.constraints ?? {},
    assumptions: data.assumptions ?? [],
    ambiguities: data.ambiguities ?? [],
    requires_clarification: false,
    questions_for_user: [],
  };

  const v = ir ? validateArtefacto('ir', ir) : { valid: true, errors: [] };
  if (!v.valid) {
    console.warn('⚠️  IR OpenSpec tiene advertencias:', v.errors.join('; '));
  }

  crearDirectorio(cwd, join(cwd, '.sdd'));
  if (ir) escribirIR(cwd, ir, merge);

  // Importar ADRs si existen
  if (data.adrs?.length) {
    escribirADRs(cwd, data.adrs, merge);
    console.log(`   ${data.adrs.length} ADR(s) importados`);
  }

  // Importar tareas si existen
  if (data.tasks?.length) {
    const tareasPath = join(cwd, '.sdd', 'estado-tareas.json');
    if (!merge || !existsSync(tareasPath)) {
      escribirArchivo(cwd, tareasPath, JSON.stringify({ tareas: data.tasks }, null, 2));
      console.log(`   ${data.tasks.length} tarea(s) importadas → .sdd/estado-tareas.json`);
    }
  }

  if (ir) {
    const traida = data.pipeline_step === undefined || data.pipeline_step === null ? null : String(data.pipeline_step);
    actualizarEstado(cwd, await etapaAFijar(traida, estadoPrevio.pipeline_step, o), ir);
  }

  console.log(`✅ Importado de la exportación «openspec» v${version} → .sdd/`);
  if (ir) {
    console.log(`   Producto: ${ir.product.name}`);
    console.log(`   Features core: ${ir.features.core.length}`);
  } else console.log('   La exportación no trae datos del producto: ir.json y estado.json no se tocan.');
  console.log(`   ${NO_SE_RESTAURA}`);
  if (merge) console.log('   (modo --merge: datos existentes preservados)');
  return ir;
}

// ── Punto de entrada ──────────────────────────────────────────────────────────

/** @param {string[]} args @param {string} [cwd] @param {Opciones} [o] */
export async function cmdImport(args, cwd = process.cwd(), o = {}) {
  const from = args.find(a => a.startsWith('--from='))?.split('=')[1];
  const dirArg = args.find(a => a.startsWith('--dir='))?.split('=')[1];
  const fileArg = args.find(a => a.startsWith('--file='))?.split('=')[1];
  const merge = args.includes('--merge');

  if (!from) {
    console.error('✗ Falta --from=speckit|openspec');
    process.exit(1);
  }

  if (from === 'speckit') {
    if (!dirArg) {
      console.error('✗ Speckit requiere --dir=<directorio>');
      process.exit(1);
    }
    await importarSpecKit(resolve(cwd, dirArg), cwd, merge);
    return;
  }

  if (from === 'openspec') {
    if (!fileArg) {
      console.error('✗ OpenSpec requiere --file=<archivo.json>');
      process.exit(1);
    }
    await importarOpenSpec(resolve(cwd, fileArg), cwd, merge, o);
    return;
  }

  console.error(`✗ Formato desconocido: "${from}". Usa: speckit, openspec`);
  process.exit(1);
}

/**
 * cli/export.js — Exportador de artefactos de Fragua a archivos legibles por otros agentes
 *
 * Traduce .sdd/ interno a un formato propio de Fragua, inspirado en Spec Kit y OpenSpec; sus herramientas no lo leen ni lo validan.
 * Los valores de --format conservan los nombres «speckit» y «openspec» por compatibilidad.
 *
 * Uso:
 *   fragua export                          → --format=speckit por defecto
 *   fragua export --format=speckit         → spec.md, plan.md, producto.md y tasks.md (estructura propia)
 *   fragua export --format=openspec        → fragua-export.json (JSON propio; no es el formato de OpenSpec)
 *   fragua export --format=speckit --out=./export-dir
 *
 * E2-08: especificación y plan salen byte a byte; no se sobrescribe nada; lo que falta se dice y, si no hay nada que
 * exportar, es un error. No se exportan aprobaciones, evidencia, eventos, configuración, memoria ni código.
 */

import {
  existsSync, lstatSync, mkdirSync, readFileSync,
} from 'node:fs';
import { isAbsolute, join, relative, resolve } from 'node:path';
import { validateArtefacto } from '../core/schemas/index.js';
import { specActivaDeEstado } from '../core/aprobaciones-identidad.js';
import { leerPlan, leerSpec } from '../core/adapters/documentos-del-cambio.js';
import { crearArchivo, crearDirectorio } from '../core/escritura-segura.js';
import { leerEstadoProyecto } from '../core/state-store.js';

/** Versión del paquete: se lee de package.json para que lo exportado no declare una versión antigua (spec 2026-11-11-correcciones-de-precision). */
const FORGE_VERSION = (() => {
  try { return JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version || 'desconocida'; }
  catch { return 'desconocida'; }
})();

// ── Leer artefactos .sdd/ ─────────────────────────────────────────────────────

/** E1-08: el lector común. Un estado ilegible para la exportación (antes se exportaba como vacío). */
function leerEstado(cwd) {
  return leerEstadoProyecto(cwd);
}

/** Un JSON del proyecto: null si no existe; roto es un error, no «vacío» (E2-08). */
function leerJson(cwd, nombre) {
  const path = join(cwd, '.sdd', nombre);
  if (!existsSync(path)) return null;
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch (e) {
    throw new Error(`.sdd/${nombre} no es un JSON válido (${e.message}): no se exporta. Corrígelo y repite.`);
  }
}

/** Las tareas, en lista (`{ tareas: [...] }`) o por identificador (`{ tareas: { T001: ... } }`). */
function leerTareas(cwd) {
  const t = leerJson(cwd, 'estado-tareas.json')?.tareas;
  if (Array.isArray(t)) return t;
  return t && typeof t === 'object' ? Object.entries(t).map(([id, v]) => ({ id, ...v })) : [];
}

function leerADRs(cwd) {
  const path = join(cwd, '.sdd', 'arquitectura', 'ADRs.jsonl');
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8')
    .split('\n')
    .filter(Boolean)
    .map(l => { try { return JSON.parse(l); } catch { return null; } })
    .filter(Boolean);
}

// ── Salida «speckit»: estructura propia inspirada en Spec Kit (no conforme) ──────────────────────────────────────────────────
// Convención: spec.md y plan.md (los del proyecto, byte a byte), producto.md (resumen del producto) y tasks.md
// https://github.com/github/spec-kit

function productoAMarkdown(ir, estado) {
  const producto = ir?.product?.name ?? 'Proyecto';
  const tipo = ir?.product?.type ?? 'app';
  const tagline = ir?.product?.tagline ?? '';
  const features = (ir?.features?.core ?? []).map(f => `- ${f}`).join('\n');
  const niceToHave = (ir?.features?.nice_to_have ?? []).map(f => `- ${f}`).join('\n');
  const assumptions = (ir?.assumptions ?? []).map(a => `- ${a}`).join('\n');
  const constraints = ir?.constraints ?? {};

  return `# ${producto}

> ${tagline}

## Overview

**Type:** ${tipo}
**Value Proposition:** ${ir?.product?.value_proposition ?? ''}
**Target Users:** ${ir?.product?.target_users ?? ''}

## Requirements

### Core Features

${features || '_No hay features definidas todavía_'}

### Nice to Have

${niceToHave || '_Pendiente_'}

## Constraints

${constraints.budget ? `- **Budget:** ${constraints.budget}` : ''}
${constraints.timeline ? `- **Timeline:** ${constraints.timeline}` : ''}
${constraints.team_size ? `- **Team size:** ${constraints.team_size}` : ''}
${constraints.tech_preference ? `- **Tech preference:** ${constraints.tech_preference}` : ''}

## Assumptions

${assumptions || '_No hay asunciones registradas_'}

---

_Generado por FORGE v${FORGE_VERSION} · Pipeline step: ${estado.pipeline_step ?? 'n/a'} · ${new Date().toISOString().slice(0, 10)}_
_Formato propio de Fragua, inspirado en Spec Kit; no conforme con sus herramientas._
`;
}

function tareasASpecKit(tareas, ir) {
  const producto = ir?.product?.name ?? 'Proyecto';
  if (!tareas.length) {
    return `# Tasks — ${producto}

_Las tareas no han sido generadas todavía. Ejecuta \`/sdd.tareas\` en FORGE para generarlas._

---
_Generado por FORGE v${FORGE_VERSION}_
`;
  }

  const porEstado = { pendiente: [], en_progreso: [], completada: [] };
  for (const t of tareas) {
    const bucket = porEstado[t.estado] ?? porEstado.pendiente;
    bucket.push(t);
  }

  const fmtTarea = (t) =>
    `- [ ] **${t.id ?? '?'}** ${t.descripcion ?? t.titulo ?? '(sin descripción)'}`
    + (t.agente ? ` _(${t.agente})_` : '');

  return `# Tasks — ${producto}

## Pending

${porEstado.pendiente.map(fmtTarea).join('\n') || '_Ninguna_'}

## In Progress

${porEstado.en_progreso.map(fmtTarea).join('\n') || '_Ninguna_'}

## Completed

${porEstado.completada.map(fmtTarea).join('\n') || '_Ninguna_'}

---
_Generado por FORGE v${FORGE_VERSION} · ${new Date().toISOString().slice(0, 10)}_
`;
}

function adrsAMarkdown(adrs) {
  if (!adrs.length) return '';
  const entries = adrs.map((adr, i) => `
### ADR-${String(i + 1).padStart(3, '0')}: ${adr.decision}

- **Status:** ${adr.status}
- **Agent:** ${adr.agente}
- **Date:** ${adr.ts?.slice(0, 10) ?? 'n/a'}
- **Context:** ${adr.context || 'n/a'}
- **Alternatives:** ${(adr.alternatives ?? []).join(', ') || 'n/a'}
`).join('\n');

  return `# Architecture Decision Records

${entries}

---
_Exportado por FORGE v${FORGE_VERSION}_
`;
}

// ── Salida «openspec»: JSON propio de Fragua; no es el formato de OpenSpec ────────────────────────────────────────────────────

/** Nombre del archivo propio y el que tenía antes: el antiguo se sigue escribiendo, igual, durante una versión. */
const ARCHIVO_JSON = 'fragua-export.json';
const ALIAS_JSON = 'openspec.json';

function exportarJson({ ir, estado, spec, plan, tareas, adrs }) {
  return {
    fragua_export_version: '1.0',
    forge_version: FORGE_VERSION,
    exported_at: new Date().toISOString(),
    pipeline_step: estado.pipeline_step ?? null,
    especificacion: spec ? { id: spec.id, ruta: spec.ruta, texto: spec.contenido.toString('utf8') } : null,
    plan: plan ? { ruta: plan.ruta, texto: plan.contenido.toString('utf8') } : null,
    product: ir?.product ?? null,
    features: ir?.features ?? null,
    constraints: ir?.constraints ?? null,
    assumptions: ir?.assumptions ?? [],
    ambiguities: ir?.ambiguities ?? [],
    confidence: ir?.confidence ?? null,
    tasks: tareas,
    adrs,
    meta: {
      ir_id: ir?.id ?? null,
      spec_activa: specActivaDeEstado(estado),
      plan_activo: estado.plan_activo ?? null,
    },
  };
}

/** Lo que nunca sale y lo que la importación no devuelve: se dice en el README y en la consola. */
const NO_SE_EXPORTA = 'No se exporta: aprobaciones, evidencia y verificaciones, eventos, configuración, memoria, documentos de diseño ni el código.';
const NO_SE_RESTAURA = 'La importación no restaura la especificación, las aprobaciones ni la evidencia: hay que escribirla o copiarla y volver a aprobar.';

function readme({ ir, spec, plan, adrs }) {
  const filas = [
    spec && ['spec.md', 'La especificación activa, tal como está en el proyecto'],
    plan && ['plan.md', 'El plan de ese mismo cambio, tal como está en el proyecto'],
    ir && ['producto.md', 'Resumen del producto'],
    ['tasks.md', 'Lista de tareas'],
    adrs.length > 0 && ['decisions.md', 'Registro de decisiones'],
  ].filter(Boolean).map(([f, q]) => `| \`${f}\` | ${q} |`).join('\n');
  return `<!-- fragua-export:2 -->
# ${ir?.product?.name ?? 'Proyecto'} — Exportación de Fragua (formato propio)

Exportado desde FORGE v${FORGE_VERSION} el ${new Date().toISOString().slice(0, 10)}.
Es un formato propio de Fragua, inspirado en Spec Kit: sus herramientas no lo leen ni lo validan.

## Archivos

| Archivo | Contenido |
|---|---|
${filas}

## Lo que no viaja

${NO_SE_EXPORTA}
${NO_SE_RESTAURA} Tampoco restaura las tareas desde \`tasks.md\`.

Para volver a Fragua (producto, plan y decisiones): \`fragua import --from=speckit --dir=.\`
`;
}

// ── Punto de entrada ──────────────────────────────────────────────────────────

export async function cmdExport(args, cwd = process.cwd()) {
  const format = (args.find(a => a.startsWith('--format='))?.split('=')[1]) ?? 'speckit';
  const outArg = args.find(a => a.startsWith('--out='))?.split('=')[1];
  const outDir = resolve(cwd, outArg ?? `${format}-export`);
  if (format !== 'speckit' && format !== 'openspec') {
    console.error(`✗ Formato desconocido: "${format}". Usa: speckit, openspec`);
    process.exit(1);
  }

  const estado = leerEstado(cwd);
  const ir     = leerJson(cwd, 'ir.json');
  const spec   = leerSpec(cwd, estado);
  const plan   = leerPlan(cwd, estado);
  const tareas = leerTareas(cwd);
  const adrs   = leerADRs(cwd);
  if (!spec && !plan && !ir && tareas.length === 0 && adrs.length === 0) {
    throw new Error('No hay nada que exportar: ni especificación, ni plan, ni datos del producto, ni tareas, ni decisiones. No se escribe nada.');
  }

  // Validar IR si existe
  if (ir) {
    const v = validateArtefacto('ir', ir);
    if (!v.valid) {
      console.warn('⚠️  IR tiene advertencias de esquema:', v.errors.join('; '));
    }
  }

  /** @type {[string, string|Buffer][]} */
  const archivos = [];
  if (format === 'speckit') {
    if (spec) archivos.push(['spec.md', spec.contenido]);
    if (plan) archivos.push(['plan.md', plan.contenido]);
    if (ir) archivos.push(['producto.md', productoAMarkdown(ir, estado)]);
    archivos.push(['tasks.md', tareasASpecKit(tareas, ir)]);
    if (adrs.length > 0) archivos.push(['decisions.md', adrsAMarkdown(adrs)]);
    archivos.push(['README.md', readme({ ir, spec, plan, adrs })]);
  } else {
    const json = JSON.stringify(exportarJson({ ir, estado, spec, plan, tareas, adrs }), null, 2);
    archivos.push([ARCHIVO_JSON, json], [ALIAS_JSON, json]);
  }

  // Raíz de escritura: el proyecto si la salida cae dentro; si no, la propia carpeta de salida que eligió la persona.
  // En ambos casos ningún componente por debajo puede ser un enlace.
  const rel = relative(resolve(cwd), outDir);
  const interno = rel !== '' && !rel.startsWith('..') && !isAbsolute(rel);
  if (!interno) mkdirSync(outDir, { recursive: true });
  const raizSalida = interno ? resolve(cwd) : outDir;
  crearDirectorio(raizSalida, outDir);

  // Falla ANTES de escribir: ni se pisa un archivo ni queda una exportación a medias mezclada con otra
  const ocupados = archivos.map(([n]) => n).filter((n) => lstatSync(join(outDir, n), { throwIfNoEntry: false }) !== undefined);
  if (ocupados.length > 0) {
    throw new Error(`En ${outDir} ya existe: ${ocupados.join(', ')}. No se sobrescribe nada; usa --out=<otra carpeta> o borra la exportación anterior.`);
  }
  for (const [nombre, contenido] of archivos) crearArchivo(raizSalida, join(outDir, nombre), contenido);

  if (format === 'speckit') {
    console.log(`✅ Exportado (formato propio «speckit», no conforme con Spec Kit) → ${outDir}/`);
  } else {
    console.log(`✅ Exportado (JSON propio «openspec», no es el formato de OpenSpec) → ${outDir}/${ARCHIVO_JSON}`);
    console.log(`   También se escribe ${ALIAS_JSON}, el nombre antiguo, como alias: desaparece en la siguiente versión.`);
  }
  console.log(`   ${archivos.map(([n]) => n).join(' · ')}`);
  if (!spec) console.log('   No hay especificación activa: no se exporta.');
  if (!plan) console.log('   No hay plan de esa especificación: no se exporta.');
  if (!ir) console.log('   No hay datos del producto (.sdd/ir.json): no se exportan.');
  console.log(`   ${NO_SE_EXPORTA}`);
  console.log(`   ${NO_SE_RESTAURA}`);
  return outDir;
}

// @ts-check
/**
 * cli/comandos/mapear-ir.js — `fragua mapear-ir` (spec 2026-12-01-agnosticismo-defectos-pequenos, CA-001).
 *
 * Convierte `.sdd/ir.json` y `.sdd/product-design.json` en `.sdd/spec-draft.json` con `mapIRToSpec`. Lo usa el paso 1 de
 * `/sdd.construir` cuando el mapper del plugin no está (una instalación de proyecto no contiene `core/`).
 * No usa red, no llama a ningún modelo, no ejecuta nada del proyecto y solo escribe `.sdd/spec-draft.json`.
 *
 * Códigos de salida: 0 bien · 1 falta una entrada o no se puede leer · 2 uso incorrecto.
 */

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import * as path from 'node:path';
import { mapIRToSpec } from '../../core/ir-to-spec-mapper.js';

export const USO = `Uso: fragua mapear-ir [--cwd <proyecto>]

Convierte .sdd/ir.json y .sdd/product-design.json en .sdd/spec-draft.json (el borrador de especificación que usa /sdd.construir).
No usa red, no llama a ningún modelo y solo escribe .sdd/spec-draft.json.

Códigos de salida: 0 bien · 1 falta una entrada (.sdd/ir.json o .sdd/product-design.json) o no se puede leer · 2 uso incorrecto.
`;

/**
 * @param {string[]} args
 * @returns {number} código de salida
 */
export function cmdMapearIr(args) {
  let cwd = process.cwd();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--help' || a === '-h') { console.log(USO); return 0; }
    if (a === '--cwd' && args[i + 1]) { cwd = path.resolve(/** @type {string} */ (args[++i])); continue; }
    console.error(`Opción desconocida: ${a}\n${USO}`);
    return 2;
  }
  const irRuta = path.join(cwd, '.sdd', 'ir.json');
  const pdRuta = path.join(cwd, '.sdd', 'product-design.json');
  for (const [ruta, nombre] of [[irRuta, '.sdd/ir.json'], [pdRuta, '.sdd/product-design.json']]) {
    if (!existsSync(/** @type {string} */ (ruta))) { console.error(`Falta ${nombre}: no hay nada que mapear. Ejecuta antes /sdd.interpretar y /sdd.diseñar.`); return 1; }
  }
  let spec;
  try {
    spec = mapIRToSpec(JSON.parse(readFileSync(irRuta, 'utf8')), JSON.parse(readFileSync(pdRuta, 'utf8')));
  } catch (e) {
    console.error(`No se pudo leer o mapear la entrada: ${/** @type {Error} */ (e).message}`);
    return 1;
  }
  const destino = path.join(cwd, '.sdd', 'spec-draft.json');
  writeFileSync(destino, JSON.stringify(spec, null, 2));
  console.log(`✅ Spec generada en ${destino}`);
  console.log(`   ${spec.user_stories.length} historias de usuario`);
  console.log(`   ${spec.functional_requirements.length} requerimientos funcionales`);
  return 0;
}

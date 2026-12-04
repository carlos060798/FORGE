/**
 * cli/dispatch.js — Despacho de tareas a través del sistema de adaptadores
 *
 * Comandos:
 *   fragua dispatch --agente=<nombre> --tarea="<descripción>" [--tier=low|medium|high] [--adapter=claude-code|anfitrion|speckit]
 *   fragua adapters  → lista los adaptadores disponibles
 */

import { dirname, join, resolve } from 'node:path';
import { existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

/**
 * Solo los adaptadores del paquete. La carpeta del proyecto puede ser ajena: importar su `core/adapters/` sería ejecutar
 * código de un tercero con solo listar adaptadores.
 */
async function cargarAdapters() {
  const propios = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'core', 'adapters');
  if (!existsSync(propios)) throw new Error('core/adapters/ no encontrado. Verifica la instalación de Fragua.');
  const { adapterRegistry } = await import(pathToFileURL(join(propios, 'index.js')).href);
  return adapterRegistry;
}

export async function cmdDispatch(args, cwd = process.cwd()) {
  const agente  = args.find(a => a.startsWith('--agente='))?.split('=').slice(1).join('=');
  const tarea   = args.find(a => a.startsWith('--tarea='))?.split('=').slice(1).join('=');
  const tier    = args.find(a => a.startsWith('--tier='))?.split('=')[1];
  const adapter = args.find(a => a.startsWith('--adapter='))?.split('=')[1];

  if (!agente || !tarea) {
    console.error('✗ Uso: fragua dispatch --agente=<nombre> --tarea="<descripción>" [--tier=low|medium|high] [--adapter=claude-code|anfitrion|speckit]');
    process.exit(1);
  }

  let registry;
  try {
    registry = await cargarAdapters();
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }

  const adapterInstancia = adapter
    ? registry.obtener(adapter)
    : registry.resolver(cwd);

  if (!adapterInstancia) {
    console.error(`✗ Adaptador ${adapter ? `"${adapter}"` : 'disponible'} no encontrado.`);
    console.error(`  Usa 'fragua adapters' para ver los disponibles.`);
    process.exit(1);
  }

  if (adapter && !adapterInstancia.disponible(cwd)) {
    console.error(`✗ El adaptador "${adapter}" no está disponible en este entorno.`);
    process.exit(1);
  }

  console.log(`\nDespachando tarea con adaptador: ${adapterInstancia.nombre}`);
  console.log(`  Agente: ${agente}`);
  console.log(`  Tier:   ${tier ?? 'medium'}`);
  console.log(`  Tarea:  ${tarea.slice(0, 80)}${tarea.length > 80 ? '...' : ''}\n`);

  const resultado = await adapterInstancia.ejecutar({ agente, tarea, tier, cwd });

  if (!resultado.ok) {
    console.error(`✗ Error: ${resultado.error}`);
    process.exit(1);
  }

  console.log(`✓ ${resultado.resultado}`);

  if (resultado.artefactos?.length > 0) {
    console.log('\nArtefactos generados:');
    resultado.artefactos.forEach(a => console.log(`  • ${a}`));
  }

  if (resultado.handoff) {
    console.log(`\nHandoff para ${resultado.handoff.herramienta}:`);
    console.log(`  Paso actual: ${resultado.handoff.paso_actual}`);
    console.log(`  Artefactos disponibles: ${resultado.handoff.artefactosDisponibles.join(', ') || 'ninguno'}`);
  }

  console.log('');
}

export async function cmdAdapters(cwd = process.cwd()) {
  let registry;
  try {
    registry = await cargarAdapters();
  } catch (e) {
    console.error(`✗ ${e.message}`);
    process.exit(1);
  }

  console.log('\nAdaptadores Fragua registrados:\n');
  registry.listar(cwd).forEach(a => console.log(`  • ${a}`));
  console.log('');
}

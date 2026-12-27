#!/usr/bin/env node
/**
 * context-manager.js — Hook PostToolUse de FORGE para gestión real de contexto
 *
 * Aplica las estrategias de reducción de contexto de mayor impacto real,
 * en orden de efectividad:
 *   1. Presupuesto por fase con umbral enforced (bloqueo proactivo)
 *   2. Resumen progresivo de historial cuando crece demasiado
 *   3. Truncamiento inteligente de tool-results voluminosos
 *   4. Alerta de degradación de modelo por tier cuando el presupuesto cae
 *
 * Protocolo Claude Code hooks:
 *   Exit 0 → permitir / continuar
 *   Exit 2 → bloquear con mensaje en stderr
 *   Stderr → texto visible para el usuario
 *
 * Registro en .claude/settings.json:
 *   { "hooks": { "PostToolUse": [{ "command": "node guardian/context-manager.js" }] } }
 *
 * Neutral al anfitrión (spec 2026-12-03-hooks-y-guardian-neutrales): lee el evento con `eventoDelContrato` (el nativo de Claude Code, v1,
 * o el del contrato v2 que le entrega `.fragua/guardian/entrada.js --contexto` para las demás herramientas). Fuera de Claude Code el
 * exit 2 lo convierte `entrada.js` en 0 (un 2 posterior reemplaza el resultado de la herramienta en Gemini y en Codex): el aviso va por
 * stderr. Los precios salen de `shared/precios-guardian.js` (generado de core/precios.js); un modelo que el evento no dice o que no tiene
 * precio se valora al más caro conocido: este módulo no supone ningún proveedor.
 */

import { createInterface } from 'node:readline';
import {
  existsSync, mkdirSync, readFileSync, writeFileSync, appendFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { leerForgeConfig } from './shared/config.js';
import { anadirConfinado, avisarEscrituraOmitida, comprobarRutaConfinada, escribirConfinado } from './shared/escritura-confinada.js';
import { agenteActivo, agenteDelEvento, leerVariableRestrictiva, raizDelProyecto } from './shared/entorno.js';
import { precioDe } from './shared/precios-guardian.js';
import { eventoDelContrato } from './shared/contrato.js';

/** Umbral numérico del entorno; ante conflicto entre FRAGUA_* y FORGE_* o valor no numérico, el de por defecto. */
function umbral(sufijo, defecto) {
  const n = Number(leerVariableRestrictiva(sufijo, process.env, undefined) ?? defecto);
  return Number.isFinite(n) ? n : defecto;
}

/** La carpeta del proyecto, no la de lanzamiento: desde una subcarpeta se anotaba en otro sitio */
const CWD = raizDelProyecto() ?? process.cwd();

// ── Configuración ─────────────────────────────────────────────────────────────

const CONFIG_DEFAULTS = {
  /** Presupuesto USD máximo antes de emitir alerta de tier */
  budget_usd_warning: umbral('BUDGET_WARN_USD', 0.50),
  /** Presupuesto USD máximo antes de bloquear agentes Opus */
  budget_usd_block_opus: umbral('BUDGET_BLOCK_USD', 1.00),
  /** Bytes máximos de un tool-result antes de truncarlo */
  tool_result_max_bytes: umbral('TOOL_MAX_BYTES', 50_000),
  /** Tamaño máximo del ledger antes de rotar (bytes) */
  ledger_max_bytes: umbral('LEDGER_MAX_BYTES', 5_000_000),
};

// ── Rutas de estado persistente ───────────────────────────────────────────────

const ESTADO_DIR      = join(CWD, '.sdd', 'observabilidad');
const LEDGER_PATH     = join(ESTADO_DIR, 'consumo.jsonl');
const BUDGET_STATE    = join(ESTADO_DIR, 'budget-state.json');
const SUMMARY_PATH    = join(ESTADO_DIR, 'context-summary.md');

/** Escribe en `.sdd/observabilidad` sin salir del proyecto por una unión o un enlace; si no puede, lo dice y sigue (tanda 3, V2-4) */
function omitida(que, motivo) { avisarEscrituraOmitida('context-manager', que, motivo); }

// ── Ledger: leer y acumular ───────────────────────────────────────────────────

function leerBudgetState() {
  if (!existsSync(BUDGET_STATE)) {
    return { tokens_input: 0, tokens_output: 0, costo_usd: 0, llamadas: 0, session_start: new Date().toISOString() };
  }
  try { return JSON.parse(readFileSync(BUDGET_STATE, 'utf8')); } catch { return {}; }
}

function guardarBudgetState(state) {
  const r = escribirConfinado(CWD, BUDGET_STATE, JSON.stringify({ ...state, updated_at: new Date().toISOString() }, null, 2));
  if (!r.ok) omitida('el estado del presupuesto', r.motivo);
}

/** Lo que cuesta un token de caché frente a uno de entrada: 1,25 al escribirla y 0,1 al leerla. Los modelos más nuevos la leen más barata: nunca de menos */
const CACHE_ESCRITURA = 1.25;
const CACHE_LECTURA = 0.1;

function calcularCosto(modelo, tokens_input, tokens_output, cache = { escritura: 0, lectura: 0 }) {
  // Precio por identificador de modelo, de cualquier proveedor; sin modelo o sin precio, el más caro conocido (nunca de menos)
  const precios = precioDe(modelo);
  return (tokens_input + cache.escritura * CACHE_ESCRITURA + cache.lectura * CACHE_LECTURA) * precios.input + tokens_output * precios.output;
}

function registrarEnLedger(entrada) {
  const c = comprobarRutaConfinada(CWD, LEDGER_PATH);
  if (!c.ok) { omitida('el ledger de consumo', c.motivo); return; }
  // Rotación simple: si el ledger supera el límite, renombrar y empezar de cero
  if (existsSync(LEDGER_PATH)) {
    const { size } = { size: readFileSync(LEDGER_PATH).length };
    if (size > CONFIG_DEFAULTS.ledger_max_bytes) {
      const ts = new Date().toISOString().replace(/[:.]/g, '-');
      const archivado = LEDGER_PATH.replace('.jsonl', `-${ts}.jsonl`);
      const copia = escribirConfinado(CWD, archivado, readFileSync(LEDGER_PATH, 'utf8'));
      if (copia.ok) escribirConfinado(CWD, LEDGER_PATH, '');
      else omitida('la rotación del ledger', copia.motivo);
    }
  }
  const r = anadirConfinado(CWD, LEDGER_PATH, JSON.stringify(entrada) + '\n');
  if (!r.ok) omitida('el ledger de consumo', r.motivo);
}

// ── Truncamiento de tool-results ──────────────────────────────────────────────

/**
 * Si el contenido de un tool-result supera el umbral, lo trunca y añade resumen.
 * Claude Code no expone los tool-results directamente en el hook PostToolUse,
 * pero sí podemos inspeccionar el campo `output` del evento y emitir advertencias.
 */
function evaluarTamañoOutput(output) {
  const bytes = Buffer.byteLength(JSON.stringify(output ?? ''), 'utf8');
  if (bytes > CONFIG_DEFAULTS.tool_result_max_bytes) {
    process.stderr.write(
      `⚠️  [context-manager] tool-result grande: ${(bytes / 1024).toFixed(1)} KB. `
      + `Considera usar índice (forge query-memory) en vez de leer el archivo completo.\n`
    );
  }
  return bytes;
}

// ── Resumen progresivo ────────────────────────────────────────────────────────

/**
 * Cuando el presupuesto supera el 50% del umbral de warning, genera un resumen
 * de la sesión en .sdd/observabilidad/context-summary.md para que los agentes
 * puedan cargarlo en lugar del historial completo.
 */
function actualizarResumenProgresivo(state, evento) {
  const porcentaje = state.costo_usd / CONFIG_DEFAULTS.budget_usd_warning;
  if (porcentaje < 0.5) return;

  const linea = `- [${new Date().toISOString().slice(0, 16)}] ${evento.tool_name ?? 'tool'}: ${evento.agente ?? 'main'} (acum: $${state.costo_usd.toFixed(4)})\n`;
  if (!existsSync(SUMMARY_PATH)) {
    const nuevo = escribirConfinado(CWD, SUMMARY_PATH,
      `# Resumen de sesión FORGE (context-manager)\n\n`
      + `Generado automáticamente cuando el consumo supera el 50% del umbral.\n`
      + `Cargar este archivo en lugar del historial completo reduce el contexto significativamente.\n\n`
      + `## Eventos de sesión\n\n`
    );
    if (!nuevo.ok) { omitida('el resumen de sesión', nuevo.motivo); return; }
  }
  const r = anadirConfinado(CWD, SUMMARY_PATH, linea);
  if (!r.ok) omitida('el resumen de sesión', r.motivo);
}

// ── Análisis de evento ────────────────────────────────────────────────────────

function extraerMetricas(evento) {
  // El evento es el nativo de Claude Code (v1: tool_name, tool_input, tool_response) o el del contrato v2 (herramienta, entrada, respuesta).
  // La respuesta puede contener usage si el tool fue una llamada a agente
  const lectura = eventoDelContrato(evento);
  const herramienta = lectura.ok ? lectura.herramienta : null;
  const nativa = lectura.ok ? lectura.nativa : (evento?.tool_name ?? 'unknown');
  const respuesta = lectura.ok ? lectura.respuesta : evento?.tool_response;
  const usage = respuesta?.usage
    ?? evento?.usage
    ?? { input_tokens: 0, output_tokens: 0 };
  // El modelo solo si el evento lo dice (`model` de Claude Code y Codex, `modelo` del contrato v2); si no, se valora al más caro conocido
  const modelo = [evento?.modelo, evento?.model].find((m) => typeof m === 'string' && m.trim() !== '') ?? null;

  return {
    tool_name: nativa,
    herramienta,
    respuesta,
    agente: agenteActivo() || agenteDelEvento(evento) || evento?.session_id || 'main',
    modelo,
    tokens_input: usage.input_tokens ?? 0,
    tokens_output: usage.output_tokens ?? 0,
    cache: { escritura: Number(usage.cache_creation_input_tokens) || 0, lectura: Number(usage.cache_read_input_tokens) || 0 },
    output_bytes: Buffer.byteLength(JSON.stringify(respuesta ?? ''), 'utf8'),
    ts: new Date().toISOString(),
  };
}

// ── Evaluación de presupuesto ─────────────────────────────────────────────────

/**
 * Evalúa el estado del presupuesto y decide si bloquear/advertir.
 * @returns {{ action: 'allow'|'warn'|'block', mensaje?: string }}
 */
function evaluarPresupuesto(state) {
  const costo = state.costo_usd ?? 0;

  if (costo >= CONFIG_DEFAULTS.budget_usd_block_opus) {
    return {
      action: 'block',
      mensaje:
        `🚫 [Fragua context-manager] Presupuesto de sesión agotado: $${costo.toFixed(4)} USD\n`
        + `   Umbral configurado: $${CONFIG_DEFAULTS.budget_usd_block_opus} USD\n`
        + `   Para continuar:\n`
        + `   1. Aumenta el umbral definiendo FRAGUA_BUDGET_BLOCK_USD=2.0 en tu entorno (PowerShell: $env:FRAGUA_BUDGET_BLOCK_USD="2.0"; Git Bash: export FRAGUA_BUDGET_BLOCK_USD=2.0)\n`
        + `   2. O pon el contador a cero borrando tú .sdd/observabilidad/budget-state.json (una sesión nueva no lo reinicia)\n`
        + `   3. Consulta el historial: fragua logs --last=20`,
    };
  }

  if (costo >= CONFIG_DEFAULTS.budget_usd_warning) {
    const porcentaje = Math.round((costo / CONFIG_DEFAULTS.budget_usd_block_opus) * 100);
    return {
      action: 'warn',
      mensaje:
        `⚠️  [context-manager] Presupuesto al ${porcentaje}%: $${costo.toFixed(4)} / $${CONFIG_DEFAULTS.budget_usd_block_opus} USD\n`
        + `   Estrategias disponibles:\n`
        + `   • Reducir el gasto: acorta la sesión o baja el umbral definiendo FRAGUA_BUDGET_BLOCK_USD=0.5 (PowerShell: $env:FRAGUA_BUDGET_BLOCK_USD="0.5"; Git Bash: export FRAGUA_BUDGET_BLOCK_USD=0.5)\n`
        + `   • Ver consumo por agente: fragua logs --last=20\n`
        + `   • Cargar resumen en lugar de historial: .sdd/observabilidad/context-summary.md`,
    };
  }

  return { action: 'allow' };
}

// ── Capas de carga: enforcement ───────────────────────────────────────────────

// Herramientas que típicamente cargan contexto masivo — auditar su output (palabras del contrato v2, y `WebSearch` de Claude Code, que no tiene palabra)
const HERRAMIENTAS_PESADAS = new Set(['leer', 'terminal', 'web']);

function auditarCapaDeCarga(metricas) {
  if (!HERRAMIENTAS_PESADAS.has(metricas.herramienta) && metricas.tool_name !== 'WebSearch') return;
  const kb = metricas.output_bytes / 1024;
  if (kb > CONFIG_DEFAULTS.tool_result_max_bytes / 1024) {
    process.stderr.write(
      `⚠️  [context-manager] ${metricas.tool_name} devolvió ${kb.toFixed(1)} KB. `
      + `Para archivos grandes usa el índice: fragua memoria consultar --agente <nombre> --buscar "<términos>"\n`
    );
  }
}

// ── Main ──────────────────────────────────────────────────────────────────────

const rl = createInterface({ input: process.stdin, terminal: false });
let raw = '';
rl.on('line', l => raw += l + '\n');
rl.on('close', () => {
  let evento = {};
  try { evento = JSON.parse(raw.trim()); } catch { /* evento vacío = no hay datos de uso */ }

  const metricas = extraerMetricas(evento);

  // Registrar en ledger solo si hay tokens reales (evitar ruido)
  const { escritura, lectura } = metricas.cache;
  if (metricas.tokens_input > 0 || metricas.tokens_output > 0 || escritura > 0 || lectura > 0) {
    const costo = calcularCosto(metricas.modelo, metricas.tokens_input, metricas.tokens_output, metricas.cache);
    const state = leerBudgetState();
    state.tokens_input  = (state.tokens_input ?? 0) + metricas.tokens_input;
    state.tokens_output = (state.tokens_output ?? 0) + metricas.tokens_output;
    state.costo_usd     = (state.costo_usd ?? 0) + costo;
    state.llamadas      = (state.llamadas ?? 0) + 1;
    guardarBudgetState(state);

    registrarEnLedger({
      ts: metricas.ts,
      agente: metricas.agente,
      tool: metricas.tool_name,
      modelo: metricas.modelo,
      tokens_input: metricas.tokens_input,
      tokens_output: metricas.tokens_output,
      ...(escritura + lectura > 0 ? { tokens_cache_escritura: escritura, tokens_cache_lectura: lectura } : {}),
      costo_usd: Math.round(costo * 1e6) / 1e6,
      bytes: metricas.output_bytes,
    });

    actualizarResumenProgresivo(state, metricas);

    const decision = evaluarPresupuesto(state);
    if (decision.action === 'block') {
      process.stderr.write(decision.mensaje + '\n');
      process.exit(2);
    }
    if (decision.action === 'warn') {
      process.stderr.write(decision.mensaje + '\n');
    }
  }

  // Auditar capas de carga aunque no haya tokens reportados
  auditarCapaDeCarga(metricas);
  evaluarTamañoOutput(metricas.respuesta);

  process.exit(0);
});

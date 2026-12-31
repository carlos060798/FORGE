// @ts-check
/**
 * generar-anfitrion.js — Genera el agente de Claude Code (`anfitriones/claude/agents/<nombre>.md`) desde la fuente neutral
 * `agents/<nombre>.md` (spec 2026-12-01-independencia-del-anfitrion, R003; decisión D3: los artefactos por anfitrión se versionan
 * en `anfitriones/<clave>/`; ADR-44, propuesta).
 *
 * El resultado reproduce byte a byte la cabecera que Claude Code recibía antes del cambio (name, description, model, color, tools,
 * goal, backstory) y el cuerpo sin tocar: `tests/anfitriones-claude.test.js` lo compara con las copias de referencia guardadas en
 * `tests/fixtures/anfitriones/claude/agents/`. Para los demás anfitriones genera `core/instalacion/agentes-nativos.js`.
 *
 * Funciones puras, sin acceso al disco; el script `scripts/generar-anfitriones.mjs` escribe y comprueba.
 */
import { separarCabecera } from './skills-de-comandos.js';
import { aClaude, herramientasNeutralesDe, nivelDe, ALIAS_DE_NIVEL } from './vocabulario-herramientas.js';
import { resolverMarcadores } from '../enrutador/marcadores.js';
import { PERFILES } from '../enrutador/perfiles.js';

/** Carpeta, relativa a la raíz del paquete, de los artefactos generados para Claude Code. */
export const CARPETA_CLAUDE = 'anfitriones/claude/agents';

/**
 * Color del subagente en Claude Code (un dato de presentación propio de ese anfitrión, que la fuente neutral ya no lleva).
 * Es la tabla que tenían las cabeceras el 2026-12-02; un agente sin fila recibe `gray`.
 */
export const COLORES_CLAUDE = Object.freeze({
  'architecture-designer': 'teal', arquitecto: 'blue', 'asesor-datos': 'purple', critico: 'red', 'desarrollador-backend': 'green',
  'desarrollador-frontend': 'cyan', 'disenador-api': 'yellow', documentador: 'gray', investigador: 'teal', operaciones: 'brown',
  'product-designer': 'purple', revisor: 'pink', seguridad: 'orange', tester: 'lime',
  // Departamento de diseño (consenso3 340, D1-B1/B2)
  'director-de-arte': 'purple', 'disenador-de-producto': 'purple', 'redactor-de-interfaz': 'yellow', 'critico-visual': 'red',
});

/**
 * @param {string} archivo  nombre del agente sin `.md`
 * @param {string} texto    contenido de `agents/<archivo>.md` (fuente neutral; también acepta la cabecera antigua)
 * @param {{ modo?: 'plugin'|'proyecto' }} [opc]  `proyecto`: instalado fuera del plugin (no hay variable con la raíz del paquete)
 * @returns {{ ruta: string, contenido: string, avisos: string[] }}
 */
export function agenteAClaude(archivo, texto, { modo } = /** @type {{ modo?: 'plugin'|'proyecto' }} */ ({})) {
  const avisos = [];
  const { campos, cuerpo } = separarCabecera(texto);
  const nombre = (campos.get('name') ?? archivo).replace(/^["']|["']$/g, '');
  const descripcion = campos.get('description') ?? '';
  if (!descripcion) avisos.push(`${archivo}: sin description`);
  const { neutrales, desconocidas, origen } = herramientasNeutralesDe(campos);
  if (desconocidas.length) avisos.push(`${archivo}: herramientas sin traducción a Claude Code, se omiten: ${desconocidas.join(', ')}`);
  if (origen === 'tools') avisos.push(`${archivo}: la cabecera usa la forma antigua tools: (nombres de Claude Code); pásala a herramientas:`);
  const nivel = nivelDe(campos);
  const color = COLORES_CLAUDE[/** @type {keyof typeof COLORES_CLAUDE} */ (nombre)] ?? 'gray';
  const lineas = ['---', `name: ${nombre}`, `description: ${descripcion}`, `model: ${ALIAS_DE_NIVEL[nivel]}`, `color: ${color}`, `tools: ${JSON.stringify(aClaude(neutrales)).replace(/,/g, ', ')}`];
  for (const campo of ['goal', 'backstory']) { const v = campos.get(campo); if (v !== undefined) lineas.push(`${campo}: ${v}`); }
  lineas.push('---');
  // Los marcadores neutrales de la fuente (`{{raiz-paquete}}`…) se resuelven a lo que expone el plugin de Claude Code
  const contenido = resolverMarcadores(lineas.join('\n') + '\n' + cuerpo, PERFILES.claude, { tipo: 'agente', modo });
  return { ruta: `${CARPETA_CLAUDE}/${nombre}.md`, contenido, avisos };
}

/**
 * Todos los agentes de una lista de fuentes.
 * @param {{ archivo: string, texto: string }[]} fuentes
 * @returns {{ archivos: Map<string, string>, avisos: Record<string, string[]> }}  `archivos`: ruta relativa → contenido
 */
export function generarClaude(fuentes) {
  /** @type {Map<string, string>} */ const archivos = new Map();
  const avisos = /** @type {Record<string, string[]>} */ ({});
  for (const { archivo, texto } of fuentes) {
    const r = agenteAClaude(archivo, texto);
    archivos.set(r.ruta, r.contenido);
    if (r.avisos.length) avisos[archivo] = r.avisos;
  }
  return { archivos, avisos };
}

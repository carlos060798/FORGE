// @ts-check
/**
 * diagnostico-anfitrion.js — Qué hay instalado de Fragua para una herramienta en un proyecto, según su perfil (spec
 * 2026-12-03-instalador-invertido, R004). Solo lee archivos del proyecto: no ejecuta nada ni mira la carpeta personal.
 *
 * Lo que NO puede saber: si la herramienta cargó las skills, si la persona aprobó el hook o el servidor MCP, ni con qué PATH
 * arranca la herramienta. Eso se dice como pendiente, no se supone.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PERFILES } from '../enrutador/perfiles.js';
import { planPuente } from './puentes.js';
import { planMcp, valorEnRaiz } from './mcp-anfitrion.js';
import { avisosPropios } from './plan-instalacion.js';
import { nodeEnPath } from './prueba-guardian.js';

/** @param {string} ruta */
const leer = (ruta) => { try { return readFileSync(ruta, 'utf8'); } catch { return null; } };
/** @param {string} dir @param {(n: string) => boolean} cuenta */
function contar(dir, cuenta) {
  try { return readdirSync(dir, { withFileTypes: true, recursive: true }).filter((e) => e.isFile() && cuenta(e.name)).length; } catch { return 0; }
}

/** ¿Lleva este texto la orden del guardián (la de la copia del proyecto, la antigua o el guardián de la plantilla)? */
export const contieneGuardian = (/** @type {string} */ texto) => /\.fragua\/guardian\/entrada\.js|guardian evaluar|pre-tool-guard/.test(texto.replace(/\\\\/g, '/'));

/**
 * Nombres de los servidores MCP que declara un archivo de configuración, en el dialecto del perfil. Un texto ilegible no declara
 * ninguno.
 * @param {string} texto
 * @param {{ formato: 'json'|'toml', raiz: string }} dialecto
 * @returns {string[]}
 */
export function servidoresDeclarados(texto, { formato, raiz }) {
  if (formato === 'toml') return [...texto.matchAll(new RegExp(`^\\s*\\[${raiz}\\."?([^\\]."]+)"?\\]`, 'gm'))].map((m) => m[1]);
  try {
    const json = JSON.parse(texto.replace(/^﻿/, ''));
    // Una raíz con puntos no admite la forma «sin envoltura»: sin esa clave no hay servidores
    return Object.keys(valorEnRaiz(json, raiz) ?? (raiz.includes('.') ? {} : json ?? {}));
  } catch { return []; }
}

/**
 * ¿Excluye `opencode.json` la extensión del guardián? opencode desactiva extensiones con una entrada `-<nombre>` (o `-*`, todas) en
 * `plugin` / `plugins` (spec 2026-12-06-agnosticismo-y-contexto-medible, Fase 1). Devuelve la entrada que la excluye, o null.
 * @param {string} texto
 * @returns {string|null}
 */
export function exclusionDelPluginOpencode(texto) {
  let json;
  try { json = JSON.parse(texto.replace(/^﻿/, '')); } catch { return null; }
  for (const clave of ['plugin', 'plugins']) {
    const lista = json?.[clave];
    if (!Array.isArray(lista)) continue;
    const hallada = lista.find((v) => typeof v === 'string' && (v.trim() === '-*' || v.trim() === '-fragua-guardian'));
    if (hallada !== undefined) return hallada.trim();
  }
  return null;
}

/** ¿Está declarado el servidor `fragua` en el archivo MCP de la herramienta? */
export function mcpDeclarado(/** @type {string} */ clave, /** @type {string} */ proyecto) {
  const m = PERFILES[clave]?.mcp;
  if (!m) return false;
  const texto = leer(join(proyecto, ...m.archivo.split('/')));
  if (texto === null) return false;
  if (m.formato === 'toml') return new RegExp(`^\\s*\\[${m.raiz}\\.fragua\\]`, 'm').test(texto);
  try { return Boolean(valorEnRaiz(JSON.parse(texto.replace(/^﻿/, '')), m.raiz)?.fragua); } catch { return false; }
}

/**
 * @param {string} clave
 * @param {string} proyecto
 * @param {{ conHooks?: boolean, carpetaGenerica?: string|null }} [opc]
 * @returns {{ nivel: 'ok'|'info'|'problema', texto: string }[]}
 */
export function diagnosticar(clave, proyecto, { conHooks = false, carpetaGenerica = null } = {}) {
  const p = PERFILES[clave];
  /** @type {{ nivel: 'ok'|'info'|'problema', texto: string }[]} */ const r = [];
  const decir = (/** @type {'ok'|'info'|'problema'} */ nivel, /** @type {string} */ texto) => r.push({ nivel, texto });
  const abs = (/** @type {string} */ ruta) => join(proyecto, ...ruta.split('/'));

  const propia = p.skills.proyecto ?? carpetaGenerica;
  if (propia) {
    const donde = [propia, ...p.leeTambien.map((x) => x.proyecto)]
      .map((c) => ({ c, n: contar(p.skills.proyecto || c !== propia ? abs(c) : join(proyecto, c), (x) => x === 'SKILL.md') }))
      .filter((x) => x.n);
    if (!donde.length) decir('problema', `skills: ninguna en ${propia}/ (fragua update las reinstala)`);
    else decir('ok', `skills: ${donde.map((x) => `${x.n} en ${x.c}/`).join(' y ')}`);
    const ajenas = p.leeSinCompartir.map((c) => ({ c, n: contar(abs(c), (x) => x === 'SKILL.md') })).filter((x) => x.n && x.c !== propia);
    const todas = [...donde, ...ajenas].map((x) => `${x.c}/`);
    if (todas.length > 1) {
      decir('info', p.precedenciaDeSkills
        ? `${p.nombre} lee ${todas.join(' y ')}: ${p.precedenciaDeSkills}`
        : `${p.nombre} lee ${todas.join(' y ')}: las skills con el mismo nombre quedan duplicadas`);
    }
  }
  for (const aviso of avisosPropios(clave, [clave], (r) => existsSync(abs(r)))) decir('info', aviso);
  if (p.comandos.carpeta) {
    const n = contar(abs(p.comandos.carpeta), (x) => x.endsWith(p.comandos.extension ?? '.md'));
    decir(n ? 'ok' : 'problema', n ? `comandos: ${n} en ${p.comandos.carpeta}/` : `comandos: ninguno en ${p.comandos.carpeta}/ (fragua update los reinstala)`);
  } else decir('info', 'comandos: no tiene formato propio; las órdenes de Fragua son skills');
  if (p.agentes.carpeta) {
    const n = contar(abs(p.agentes.carpeta), () => true);
    decir(n ? 'ok' : 'info', n ? `agentes nativos: ${n} en ${p.agentes.carpeta}/` : `agentes nativos: ninguno en ${p.agentes.carpeta}/`);
  } else decir('info', 'agentes nativos: sin formato confirmado; se usan las skills rol-*');

  const puente = planPuente(clave);
  if (puente) {
    const previo = leer(abs(puente.archivo));
    const listo = previo !== null && !puente.aplicar(previo).cambiado && !puente.aplicar(previo).error;
    decir(listo ? 'ok' : 'info', listo ? `instrucciones: ${puente.archivo} lee AGENTS.md` : `instrucciones: ${p.nombre} no lee AGENTS.md sin ayuda y ${puente.archivo} no tiene el puente (fragua init --integracion ${clave})`);
  } else decir(existsSync(abs('AGENTS.md')) ? 'ok' : 'info', existsSync(abs('AGENTS.md')) ? 'instrucciones: lee AGENTS.md directamente' : 'instrucciones: no hay AGENTS.md');

  if (!p.hooks) decir('info', 'guardián: sin adaptador de hook en Fragua para esta herramienta; las reglas de AGENTS.md se piden, no se imponen');
  else {
    const texto = leer(abs(p.hooks.archivo));
    const registrado = texto !== null && contieneGuardian(texto);
    const pedido = conHooks || p.guardianPorDefecto;
    if (registrado) {
      decir('ok', `guardián: registrado en ${p.hooks.archivo} (${p.hooks.eventoAntes})`);
      // La orden antigua depende de `fragua`, no de `node`: eso lo comprueba el diagnóstico del archivo de hooks
      if (!/guardian evaluar/.test(texto ?? '')) decir(nodeEnPath() ? 'info' : 'problema', nodeEnPath() ? '`node` en el PATH de este proceso ✓ (el PATH con que la herramienta lanza el hook no se puede ver desde aquí)' : '`node` no está en el PATH de este proceso: el guardián no arrancaría');
    }
    else if (pedido) decir('problema', `guardián: pedido en la instalación pero no está en ${p.hooks.archivo}. Repite: fragua init --integracion ${clave} --con-hooks`);
    else decir('info', `guardián: no registrado (fragua init --integracion ${clave} --con-hooks)`);
    decir('info', `si el hook falla: ${p.hooks.fallaAbierto ? 'falla abierto (la acción continúa)' : p.hooks.fallaAbierto === false ? 'falla cerrado según su documentación' : 'sin confirmar'}; bloquea ${p.hooks.bloqueo === 'json-deny' ? 'con un JSON «deny» y salida 0' : p.hooks.bloqueo === 'excepcion' ? 'lanzando una excepción' : 'con un código de salida'}`);
    decir('info', p.hooks.posteriores.length ? `tras la herramienta (${p.hooks.eventoDespues}): ${p.hooks.posteriores.join(', ')}` : 'tras la herramienta: sin evento posterior (no hay memoria, contexto ni convenciones automáticas)');
    if (p.hooks.aprobacion) decir('info', `aprobación humana pendiente de comprobar en la herramienta: ${p.hooks.aprobacion}`);
  }

  const plan = planMcp(clave, { transporte: 'stdio' });
  if (!plan.confirmado) decir('info', 'MCP: dialecto sin confirmar para esta herramienta; fragua init --con-mcp imprime el fragmento para pegar a mano');
  else if (mcpDeclarado(clave, proyecto)) decir('ok', `MCP: servidor «fragua» declarado en ${plan.ruta}. Aprobación humana pendiente de comprobar: ${plan.aprobacion}`);
  else decir('info', `MCP: no declarado en ${plan.ruta} (fragua init --integracion ${clave} --con-mcp)`);

  if (p.sinConfirmar.length) decir('info', `sin confirmar en su documentación: ${p.sinConfirmar.slice(0, 3).join('; ')}${p.sinConfirmar.length > 3 ? ` (y ${p.sinConfirmar.length - 3} más)` : ''}`);
  return r;
}

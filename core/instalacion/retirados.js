// @ts-check
/**
 * retirados.js — Dónde pueden seguir los restos de lo que Fragua dejó de instalar (spec 2026-12-05-aviso-de-restos-retirados).
 * Actualizar nunca borra: `update` y `doctor` los nombran para que la persona decida. Qué se retiró: docs/MIGRACION-5.0.md, §8.
 *
 * Datos y funciones puros: no leen ni escriben archivos.
 */
import { PERFILES } from '../enrutador/perfiles.js';
import { rutaDeComandoGemini } from '../enrutador/variantes.js';

export const RETIRADOS = Object.freeze({
  /** Carpetas de capacidad: la retirada y la forma de capacidad que tenía la orden retirada. */
  skills: Object.freeze(['compresion-tokens', 'sdd-optimizar-memoria']),
  comandos: Object.freeze(['sdd.optimizar-memoria']),
  plantillas: Object.freeze(['dependencias-mapa.md', 'estructura-mapa.md', 'index-especificaciones.md']),
});

/** @param {import('../enrutador/perfiles.js').Perfil} perfil @param {string} nombre @returns {string} archivo del comando dentro de su carpeta */
function archivoDeComando(perfil, nombre) {
  const { formato, extension } = perfil.comandos;
  return formato === 'toml' ? `${rutaDeComandoGemini(nombre)}${extension ?? '.toml'}` : `${nombre}${extension ?? '.md'}`;
}

/**
 * Todas las rutas donde puede quedar un resto, de cualquier herramienta (también de una que se dejó de usar). Las del proyecto
 * son relativas a él; las personales empiezan por `~/`. La carpeta genérica la da quien llama.
 * @param {{ global?: boolean, carpetaGenerica?: string|null }} [opc]
 * @returns {string[]} sin repetidos y en orden
 */
export function rutasDeRestos({ global = false, carpetaGenerica = null } = {}) {
  /** @type {Set<string>} */ const rutas = new Set();
  const skillsEn = (/** @type {string|null|undefined} */ carpeta) => {
    if (carpeta) for (const s of RETIRADOS.skills) rutas.add(`${carpeta.replace(/[\\/]+$/, '')}/${s}`);
  };
  for (const perfil of Object.values(PERFILES)) {
    skillsEn(global ? perfil.rutasGlobales?.skills : perfil.skills.proyecto);
    const comandos = global ? perfil.rutasGlobales?.comandos : perfil.comandos.carpeta;
    if (comandos && (perfil.comandos.formato === 'md' || perfil.comandos.formato === 'toml')) {
      for (const c of RETIRADOS.comandos) rutas.add(`${comandos}/${archivoDeComando(perfil, c)}`);
    }
  }
  if (!global) {
    skillsEn(carpetaGenerica);
    for (const p of RETIRADOS.plantillas) rutas.add(`.sdd/plantillas/${p}`);
  }
  return [...rutas].sort();
}

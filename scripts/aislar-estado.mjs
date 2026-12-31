// @ts-check
/**
 * aislar-estado.mjs — las pruebas y las órdenes de prueba no escriben en el estado real del usuario (plan Fragua 2.0, J-03).
 *
 * Fragua guarda fuera del proyecto la persona, los modos, los permisos y las claves de sello: en `%LOCALAPPDATA%` o en
 * `~/.fragua`, salvo `FRAGUA_HOME`. Fijar solo `FRAGUA_HOME` no basta (muchas pruebas montan su propio entorno), así que se
 * cambia la carpeta de usuario entera por una desechable y se quita el `FRAGUA_HOME` heredado, que apuntaría al estado real.
 */

import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const CAMBIADAS = ['HOME', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA', 'HOMEDRIVE', 'HOMEPATH', 'FRAGUA_HOME', 'FORGE_HOME'];

/**
 * @param {NodeJS.ProcessEnv} env
 * @param {string} carpeta  carpeta desechable bajo la que se crea la casa falsa
 * @returns {NodeJS.ProcessEnv} copia de `env`; el original no se toca
 */
export function aislarEstadoDeUsuario(env, carpeta) {
  const casa = join(carpeta, 'casa');
  const real = env.USERPROFILE || env.HOME || homedir();
  const local = env.LOCALAPPDATA || join(real, 'AppData', 'Local');
  /** @type {NodeJS.ProcessEnv} */
  const copia = {};
  // En Windows los nombres no distinguen mayúsculas: una grafía distinta que quedara ganaría
  for (const [k, v] of Object.entries(env)) if (!CAMBIADAS.includes(k.toUpperCase())) copia[k] = v;
  copia.HOME = casa;
  copia.USERPROFILE = casa;
  copia.LOCALAPPDATA = join(casa, 'AppData', 'Local');
  copia.APPDATA = join(casa, 'AppData', 'Roaming');
  mkdirSync(copia.LOCALAPPDATA, { recursive: true });
  mkdirSync(copia.APPDATA, { recursive: true });
  // Lo que las herramientas de las pruebas leen de la casa de la persona y no es estado de Fragua
  /** @type {[string, string][]} */
  const prestado = [['GIT_CONFIG_GLOBAL', join(real, '.gitconfig')], ['DOCKER_CONFIG', join(real, '.docker')], ['npm_config_cache', join(local, 'npm-cache')]];
  for (const [variable, ruta] of prestado) if (!copia[variable] && existsSync(ruta)) copia[variable] = ruta;
  return copia;
}

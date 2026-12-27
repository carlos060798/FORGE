// @ts-check
/**
 * J-03 (plan Fragua 2.0, I6): las pruebas y las órdenes de prueba no escriben en el estado real del usuario. El «estado real»
 * se imita con una carpeta de usuario falsa que lleva un centinela; tras ejecutar, debe estar exactamente igual.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { ejecutarConCarpetaPropia } from '../scripts/pruebas.mjs';
import { aislarEstadoDeUsuario } from '../scripts/aislar-estado.mjs';

const base = realpathSync(mkdtempSync(join(tmpdir(), 'fragua-centinela-')));
after(() => rmSync(base, { recursive: true, force: true, maxRetries: 5 }));

const modulo = (/** @type {string} */ r) => JSON.stringify(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), '..', r)).href);

/** Todos los archivos de `dir` con su contenido: la foto que no debe cambiar. @param {string} dir @returns {Record<string, string>} */
function foto(dir) {
  /** @type {Record<string, string>} */
  const r = {};
  for (const e of readdirSync(dir, { withFileTypes: true, recursive: true })) {
    const ruta = join(e.parentPath, e.name);
    r[relative(dir, ruta)] = e.isFile() ? readFileSync(ruta, 'utf8') : '(carpeta)';
  }
  return r;
}

/** Carpeta de usuario «real» con centinelas donde Fragua guarda estado en cualquier sistema. @param {string} nombre */
function usuarioFalso(nombre) {
  const casa = join(base, nombre);
  for (const c of [join(casa, 'AppData', 'Local', 'forge'), join(casa, '.forge'), join(casa, 'propio')]) {
    mkdirSync(c, { recursive: true });
    writeFileSync(join(c, 'persona.json'), '{"persona":"experto","centinela":true}\n');
  }
  return casa;
}

/** @param {string} casa @param {Record<string, string>} [mas] @returns {NodeJS.ProcessEnv} */
function entornoDe(casa, mas = {}) {
  const { NODE_TEST_CONTEXT: _n, FRAGUA_HOME: _a, FORGE_HOME: _b, ...e } = process.env;
  return { ...e, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: join(casa, 'AppData', 'Local'), ...mas };
}

describe('J-03: el estado del usuario queda fuera de las pruebas', () => {
  const guion = `import { guardarPersona, guardarEstadoDeModo } from ${modulo('core/modos/estado.js')};
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
guardarPersona('individual');
guardarEstadoDeModo(process.cwd(), { riesgo: 'personal', rebajado: null });
writeFileSync(join(homedir(), 'escrito-en-la-casa.txt'), 'x');
`;

  for (const [caso, mas] of /** @type {const} */ ([['sin FRAGUA_HOME', false], ['con FRAGUA_HOME propia del usuario', true]])) {
    test(`el corredor de la suite deja intacto el centinela (${caso})`, async () => {
      const casa = usuarioFalso(`casa-${mas ? 'b' : 'a'}`);
      const proyecto = join(base, `proyecto-${mas ? 'b' : 'a'}`);
      mkdirSync(proyecto, { recursive: true });
      writeFileSync(join(proyecto, 'escribe.mjs'), guion);
      const antes = foto(casa);
      const r = await ejecutarConCarpetaPropia({ raiz: proyecto, argumentos: ['escribe.mjs'], env: entornoDe(casa, mas ? { FRAGUA_HOME: join(casa, 'propio') } : {}) });
      assert.equal(r.codigo, 0);
      assert.deepEqual(foto(casa), antes);
    });
  }

  test('aislarEstadoDeUsuario no deja ninguna ruta de estado apuntando a la casa real', () => {
    const casa = usuarioFalso('casa-c');
    const e = aislarEstadoDeUsuario(entornoDe(casa, { FORGE_HOME: join(casa, 'propio') }), join(base, 'aparte'));
    assert.equal(e.FRAGUA_HOME, undefined);
    assert.equal(e.FORGE_HOME, undefined);
    for (const k of ['HOME', 'USERPROFILE', 'LOCALAPPDATA', 'APPDATA']) {
      assert.ok(String(e[k]).startsWith(join(base, 'aparte')), `${k} sigue en ${e[k]}`);
    }
  });
});

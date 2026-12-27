// @ts-check
/**
 * E2-05 (segunda causa): ¿puede un archivo de requisitos anular `--only-binary=:all:`? Sí. Visto con pip el 2026-12-09, sin red,
 * con un índice local que solo tenía un paquete de código fuente: con `--no-binary :all:` dentro de requirements.txt, pip pasa a
 * construirlo (ejecuta su setup.py), también si la opción va tras un separador U+2028 escondida en lo que parece un comentario.
 * Por eso la imagen solo se construye si cada línea es un requisito normal o una opción de una lista cerrada.
 */
import './helpers-sin-residuos.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { comprobarProyecto, prepararImagen, problemaConRequisitos } from '../core/sandbox/preparar-imagen.js';

const SEPARADOR = String.fromCharCode(0x2028);
const CONTINUA = String.fromCharCode(92) + '\n';

describe('requirements.txt no puede anular «solo paquetes ya construidos»', () => {
  const MALOS = {
    'no-binary': '--no-binary :all:\nrequests==2.0\n',
    'abreviada': '--no-bin=:all:\nrequests\n',
    'partida en dos líneas': `--no-bin${CONTINUA}ary :all:\nrequests\n`,
    'tras un separador de línea Unicode': `# nota${SEPARADOR}--no-binary :all:\nrequests\n`,
    'codificación declarada': '# -*- coding: utf-7 -*-\nrequests\n',
    'repositorio de git': 'git+https://example.com/x.git#egg=x\n',
    'dirección de código fuente': 'x @ https://example.com/x-1.0.tar.gz\n',
    'carpeta local': '-e .\n',
    'ruta local': './paquete\n',
    'otro archivo': '-r http://example.com/otros.txt\n',
    'opciones de construcción': 'requests==2.0 --config-settings=a=b\n',
  };
  for (const [nombre, texto] of Object.entries(MALOS)) {
    test(`se rechaza: ${nombre}`, () => assert.match(String(problemaConRequisitos(texto)), /requirements\.txt, línea \d+/));
  }

  test('lo corriente pasa', () => {
    const bueno = [
      '# comentario', '', 'requests==2.31.0  # otro', 'Django[argon2]>=4,<5 ; python_version >= "3.9"', 'pytest (>=8)',
      `numpy==2.0.0 ${CONTINUA}  --hash=sha256:${'a'.repeat(64)}`, 'x @ https://example.com/x-1.0-py3-none-any.whl',
      '--require-hashes', '--prefer-binary', '--no-index', '--only-binary :all:',
    ].join('\r\n');
    assert.equal(problemaConRequisitos(bueno), null);
  });

  // CA-001-14 (decisión 540 §3.17): una prueba por opción, larga y corta, con su motivo
  const RECHAZADAS = [
    ['--index-url https://pypi.org/simple', /de dónde se descargan/], ['-i http://localhost:3141/simple', /de dónde se descargan/],
    ['--extra-index-url=http://localhost:3141/simple', /de dónde se descargan/], ['--find-links https://example.com/r', /de dónde se descargan/],
    ['-f ./ruedas', /de dónde se descargan/], ['-fhttps://example.com/r', /de dónde se descargan/],
    ['--trusted-host example.com', /certificado/], ['--pre', /versiones preliminares/],
    ['-e .', /editable/], ['--editable=git+https://example.com/x.git#egg=x', /editable/],
    ['--no-binary :all:', /código fuente/], ['--only-binary :none:', /código fuente/],
  ];
  for (const [linea, motivo] of /** @type {[string, RegExp][]} */ (RECHAZADAS)) {
    test(`se rechaza con su motivo: ${linea}`, () => {
      const r = String(problemaConRequisitos(`requests==2.0\n${linea}\n`));
      assert.match(r, /requirements\.txt, línea 2:/);
      assert.match(r, motivo);
    });
  }

  test('se dice antes de gastar nada y la imagen no se construye', async () => {
    const cwd = mkdtempSync(join(tmpdir(), 'fragua-req-'));
    writeFileSync(join(cwd, 'requirements.txt'), '--no-binary :all:\nrequests\n');
    assert.match(String(comprobarProyecto(cwd, 'python', 'python -m unittest')), /requirements\.txt, línea 1/);
    let construidas = 0;
    const cli = /** @type {any} */ ({ existeImagen: async () => false, build: async () => { construidas++; return { ok: true }; }, descargar: async () => ({ ok: true }) });
    await assert.rejects(prepararImagen({ cwd, lenguaje: 'python', cli, dirConstruccion: join(cwd, 'ctx') }), /requirements\.txt, línea 1/);
    assert.equal(construidas, 0);
  });
});

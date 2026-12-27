// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible, CA-007-01: en los sistemas que lo permiten existe aislamiento sin
 * contenedores y sin red; en los demás se dice que no existe. Plan del estado del arte, fase 9.
 * Con ejecutor falso se comprueban los argumentos por plataforma; la prueba real solo corre con bwrap o sandbox-exec.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  MECANISMO_AISLADO_SO, argvBwrap, comprobarAisladoSo, entornoAislado, perfilSandboxExec, argvSandboxExec, buscarBinario,
} from '../core/sandbox/aislamiento-so.js';
import { RunnerAisladoSo } from '../core/sandbox/runner-aislado-so.js';
import { comprobarEntorno, construirSandbox } from '../core/sandbox/crear-sandbox.js';
import { SandboxRunner } from '../core/sandbox/sandbox-runner.js';
import { DockerCli } from '../core/sandbox/docker-cli.js';

const dir = mkdtempSync(join(tmpdir(), 'aislado-so-real-'));
after(() => rmSync(dir, { recursive: true, force: true }));
writeFileSync(join(dir, 'package.json'), '{"name":"x","scripts":{"test":"node --test"}}');

const HOME = '/home/ana';
const COPIA = '/home/ana/proyecto/.sdd/motor/r1/staging/c1';

describe('CA-007-01: Linux con bubblewrap', () => {
  const base = { copia: COPIA, partes: ['node', '--test'], nodePrefijo: '/usr/local', nodeModules: '/home/ana/proyecto/node_modules', env: entornoAislado({ home: '/tmp', tmp: '/tmp', binarios: ['/usr/local/bin'] }) };

  test('sin red, sin la carpeta personal y solo la copia con escritura', () => {
    const a = argvBwrap(base);
    assert.equal(a[0], 'bwrap');
    for (const o of ['--unshare-all', '--die-with-parent', '--new-session', '--clearenv']) assert.ok(a.includes(o), o);
    assert.ok(!a.includes('--share-net'));
    const texto = a.join(' ');
    assert.ok(!/--ro-bind \/ \//.test(texto), 'no se monta la raíz entera');
    assert.ok(!/--bind-try|--dev-bind \//.test(texto));
    // Escritura: solo la copia (en /trabajo) y un /tmp en memoria
    const binds = a.flatMap((x, i) => (x === '--bind' ? [[a[i + 1], a[i + 2]]] : []));
    assert.deepEqual(binds, [[COPIA, '/trabajo']]);
    assert.ok(texto.includes('--tmpfs /tmp'));
    assert.equal(a[a.indexOf('--chdir') + 1], '/trabajo');
    // Lectura: ningún montaje es la carpeta personal ni la contiene
    const lecturas = a.flatMap((x, i) => (x === '--ro-bind' || x === '--ro-bind-try' ? [a[i + 1]] : []));
    for (const l of lecturas) assert.ok(!(HOME + '/').startsWith(l + '/') && l !== '/', `${l} expone la carpeta personal`);
    assert.ok(lecturas.includes('/home/ana/proyecto/node_modules'), 'las dependencias del proyecto, solo lectura');
    assert.equal(a[a.indexOf('/home/ana/proyecto/node_modules') + 1], '/node_modules');
    assert.deepEqual(a.slice(a.indexOf('--') + 1), ['node', '--test']);
  });

  test('un node instalado en la carpeta personal se monta solo él, de lectura', () => {
    const a = argvBwrap({ ...base, nodePrefijo: '/home/ana/.nvm/versions/node/v22.1.0' });
    const lecturas = a.flatMap((x, i) => (x === '--ro-bind' || x === '--ro-bind-try' ? [a[i + 1]] : []));
    assert.ok(lecturas.includes('/home/ana/.nvm/versions/node/v22.1.0'));
    assert.ok(!lecturas.includes(HOME) && !lecturas.includes('/home'));
  });

  test('el entorno se limpia: ninguna variable del usuario entra', () => {
    const prev = process.env.ANTHROPIC_API_KEY;
    process.env.ANTHROPIC_API_KEY = 'sk-secreto';
    try {
      const a = argvBwrap(base);
      assert.ok(!a.join(' ').includes('sk-secreto'));
      const variables = a.flatMap((x, i) => (x === '--setenv' ? [a[i + 1]] : []));
      assert.deepEqual([...variables].sort(), ['CI', 'HOME', 'LANG', 'PATH', 'TMPDIR']);
    } finally { if (prev === undefined) delete process.env.ANTHROPIC_API_KEY; else process.env.ANTHROPIC_API_KEY = prev; }
  });

  test('una ruta con salto de línea o vacía no se acepta', () => {
    assert.throws(() => argvBwrap({ ...base, copia: '/a\nb' }), /ruta/);
    assert.throws(() => argvBwrap({ ...base, copia: 'relativa' }), /ruta/);
  });
});

describe('CA-007-01: macOS con sandbox-exec', () => {
  test('perfil que deniega red, escritura fuera de la copia y lectura de la carpeta personal', () => {
    const p = perfilSandboxExec({ copia: '/Users/ana/p/.sdd/motor/r/staging/c', home: '/Users/ana', estadoUsuario: '/Users/ana/Library/Application Support/fragua', lecturas: ['/Users/ana/.nvm/versions/node/v22', '/Users/ana/p/node_modules'] });
    assert.match(p, /^\(version 1\)/);
    assert.match(p, /\(deny network\*\)/);
    assert.match(p, /\(deny file-write\*\)/);
    assert.match(p, /\(allow file-write\* \(subpath "\/Users\/ana\/p\/\.sdd\/motor\/r\/staging\/c"\)/);
    assert.match(p, /\(deny file-read\* \(subpath "\/Users\/ana"\)\)/);
    assert.match(p, /\(allow file-read\* \(subpath "\/Users\/ana\/p\/\.sdd\/motor\/r\/staging\/c"\)/);
    assert.match(p, /\/Users\/ana\/\.nvm\/versions\/node\/v22/);
    // La denegación de la carpeta personal va antes que las excepciones (en este perfil gana la última regla)
    assert.ok(p.indexOf('(deny file-read* (subpath "/Users/ana"))') < p.indexOf('(allow file-read* (subpath "/Users/ana/p/'));
  });

  test('las comillas y barras de una ruta se escapan', () => {
    const p = perfilSandboxExec({ copia: '/Users/a"b\\c/x', home: '/Users/a"b\\c', estadoUsuario: null, lecturas: [] });
    assert.ok(p.includes('"/Users/a\\"b\\\\c/x"'));
  });

  test('la orden: sandbox-exec -p <perfil> y el comando sin intérprete', () => {
    const a = argvSandboxExec({ perfil: '(version 1)', partes: ['npm', 'test'] });
    assert.deepEqual(a, ['/usr/bin/sandbox-exec', '-p', '(version 1)', 'npm', 'test']);
  });
});

describe('CA-007-01: dónde existe y dónde no', () => {
  test('Windows: no soportado, con mensaje claro y sin simular', () => {
    const r = comprobarAisladoSo({ plataforma: 'win32', existe: () => '/x' });
    assert.equal(r.ok, false);
    const e = /** @type {any} */ (r).error;
    assert.match(e, /Windows/);
    assert.match(e, /no está soportado/);
    assert.match(e, /no se ejecutó nada/i);
    assert.match(e, /Docker/);
  });

  test('Linux sin bubblewrap: lo dice y no ejecuta; con él, bwrap', () => {
    const sin = comprobarAisladoSo({ plataforma: 'linux', existe: () => null });
    assert.equal(sin.ok, false);
    assert.match(/** @type {any} */ (sin).error, /bubblewrap/);
    const con = comprobarAisladoSo({ plataforma: 'linux', existe: (/** @type {string} */ n) => (n === 'bwrap' ? '/usr/bin/bwrap' : null) });
    assert.deepEqual(con, { ok: true, mecanismo: 'bwrap', binario: '/usr/bin/bwrap' });
  });

  test('macOS: sandbox-exec', () => {
    const r = comprobarAisladoSo({ plataforma: 'darwin', existe: (/** @type {string} */ n) => (n === 'sandbox-exec' ? '/usr/bin/sandbox-exec' : null) });
    assert.equal(/** @type {any} */ (r).mecanismo, 'sandbox-exec');
  });

  test('otro sistema: no soportado', () => {
    assert.equal(comprobarAisladoSo({ plataforma: 'freebsd', existe: () => '/x' }).ok, false);
  });

  test('pedirlo exige la autorización del usuario y no mira Docker', async () => {
    const prev = process.env.FRAGUA_RUNTIMES_PERMITIDOS;
    /** @type {string[][]} */ const llamadas = [];
    const cli = new DockerCli({ ejecutar: async (/** @type {string[]} */ a) => { llamadas.push(a); return { code: 0, stdout: '27\n', stderr: '', timedOut: false }; } });
    try {
      delete process.env.FRAGUA_RUNTIMES_PERMITIDOS; delete process.env.FORGE_RUNTIMES_PERMITIDOS;
      const sin = await comprobarEntorno({ cwd: dir, lenguaje: 'javascript', testCmd: 'npm test', runtime: MECANISMO_AISLADO_SO, cli });
      assert.equal(/** @type {any} */ (sin).causa, 'runtime_no_permitido');
      process.env.FRAGUA_RUNTIMES_PERMITIDOS = MECANISMO_AISLADO_SO;
      const win = await comprobarEntorno({ cwd: dir, lenguaje: 'javascript', testCmd: 'npm test', runtime: MECANISMO_AISLADO_SO, cli, plataforma: 'win32' });
      assert.equal(/** @type {any} */ (win).salida, 4);
      assert.equal(/** @type {any} */ (win).causa, 'aislamiento_so_no_disponible');
      const lin = await comprobarEntorno({ cwd: dir, lenguaje: 'javascript', testCmd: 'npm test', runtime: MECANISMO_AISLADO_SO, cli, plataforma: 'linux', existe: () => '/usr/bin/bwrap' });
      assert.equal(lin.ok, true);
      assert.equal(/** @type {any} */ (lin).mecanismoSo, 'bwrap');
      assert.equal(llamadas.length, 0, 'Docker no se consulta');
    } finally { if (prev === undefined) delete process.env.FRAGUA_RUNTIMES_PERMITIDOS; else process.env.FRAGUA_RUNTIMES_PERMITIDOS = prev; }
  });

  test('el comportamiento por defecto no cambia: sin sandbox.runtime, el contenedor', () => {
    const s = construirSandbox({ runId: 'r', dirMotor: join(dir, '.sdd', 'motor', 'r'), cli: /** @type {any} */ ({}), lenguaje: 'javascript', testCmd: 'npm test', sandbox: { cpus: 1, memoria: '512m', pids: 64, timeout_s: 10, salida_max_bytes: 1000 } });
    assert.ok(s instanceof SandboxRunner);
    assert.ok(!(s instanceof RunnerAisladoSo));
    const so = construirSandbox({ runId: 'r', dirMotor: join(dir, '.sdd', 'motor', 'r'), cli: /** @type {any} */ (undefined), lenguaje: 'javascript', testCmd: 'npm test', sandbox: { cpus: 1, memoria: '512m', pids: 64, timeout_s: 10, salida_max_bytes: 1000, runtime: MECANISMO_AISLADO_SO }, plataforma: 'linux', existe: () => '/usr/bin/bwrap' });
    assert.ok(so instanceof RunnerAisladoSo);
  });
});

describe('CA-007-01: el ejecutor (falso)', () => {
  /** @param {(argv: string[], n: number) => any} responder */
  function runner(responder, plataforma = 'linux') {
    /** @type {string[][]} */ const llamadas = [];
    const r = new RunnerAisladoSo({
      runId: 'r', dirMotor: join(dir, '.sdd', 'motor', 'r'), lenguaje: 'javascript', testCmd: 'npm test', timeoutMs: 5000, salidaMaxBytes: 10_000,
      plataforma, mecanismo: plataforma === 'darwin' ? 'sandbox-exec' : 'bwrap', binario: plataforma === 'darwin' ? '/usr/bin/sandbox-exec' : '/usr/bin/bwrap',
      ejecutar: async (/** @type {string[]} */ argv) => { llamadas.push(argv); return { code: 0, stdout: '', stderr: '', timedOut: false, ...responder(argv, llamadas.length) }; },
    });
    return { r, llamadas };
  }

  test('primero las sondas; si pasan, las pruebas, dentro del mismo aislamiento; la copia se borra', async () => {
    const { r, llamadas } = runner(() => ({ code: 0, stdout: 'ok' }));
    const res = await r.test(dir);
    assert.equal(res.ok, true, res.stderr);
    assert.equal(llamadas.length, 2);
    assert.equal(llamadas[0][0], '/usr/bin/bwrap');
    assert.ok(llamadas[0].includes('-e'), 'la sonda es un programa de node');
    assert.deepEqual(llamadas[1].slice(llamadas[1].indexOf('--') + 1), ['npm', 'test']);
    assert.equal(r.ultimaImagen, null, 'no cuenta como contenedor para la garantía');
    assert.equal(r.local, false);
    assert.equal(r.nivelAislamiento, 'aislado-so');
    assert.deepEqual(readdirSync(join(dir, '.sdd', 'motor', 'r', 'staging')), []);
    // Las sondas solo una vez por ejecutor
    await r.test(dir);
    assert.equal(llamadas.length, 3);
  });

  test('si una sonda falla (hay red, o se escribe fuera, o se lee la carpeta personal) no se ejecuta nada', async () => {
    const { r, llamadas } = runner((_a, n) => (n === 1 ? { code: 3, stdout: '{"red":"abierta"}' } : {}));
    const res = await r.test(dir);
    assert.equal(res.ok, false);
    assert.equal(res.infraError, true);
    assert.match(res.stderr, /no se ejecutó/i);
    assert.equal(llamadas.length, 1);
  });

  test('si el mecanismo no arranca es un fallo de infraestructura, no un rojo', async () => {
    const { r } = runner(() => ({ code: null, error: 'spawn bwrap ENOENT' }));
    const res = await r.test(dir);
    assert.equal(res.infraError, true);
  });

  test('macOS: la orden es sandbox-exec con el perfil', async () => {
    const { r, llamadas } = runner(() => ({ code: 0 }), 'darwin');
    await r.test(dir);
    assert.equal(llamadas[1][0], '/usr/bin/sandbox-exec');
    assert.equal(llamadas[1][1], '-p');
    assert.match(llamadas[1][2], /\(deny network\*\)/);
  });
});

const REAL = (process.platform === 'linux' && buscarBinario('bwrap')) || (process.platform === 'darwin' && existsSync('/usr/bin/sandbox-exec'));
describe('CA-007-01: aislamiento real', () => {
  test('sin red, sin escribir fuera y sin leer la carpeta personal', { skip: REAL ? false : `necesita Linux con bubblewrap o macOS con sandbox-exec (aquí: ${process.platform}); lo prueba el dueño o la CI de Linux` }, async () => {
    const p = mkdtempSync(join(tmpdir(), 'aislado-so-proy-'));
    try {
      mkdirSync(join(p, 'test'));
      writeFileSync(join(p, 'test', 'a.test.js'), `
const { test } = require('node:test'); const assert = require('node:assert'); const fs = require('node:fs'); const net = require('node:net');
test('dentro se escribe', () => { fs.writeFileSync('x.txt', '1'); });
test('fuera no', () => { assert.throws(() => fs.writeFileSync(${JSON.stringify(join(homedir(), '.fragua-sonda-real'))}, '1')); });
test('la carpeta personal no se lee', () => { assert.throws(() => fs.readdirSync(${JSON.stringify(homedir())})); });
test('sin red', async () => { await new Promise((ok, mal) => { const s = net.connect({ host: '1.1.1.1', port: 443 }); s.on('connect', () => { s.destroy(); mal(new Error('hay red')); }); s.on('error', () => ok()); setTimeout(ok, 3000); }); });
`);
      const so = comprobarAisladoSo({ plataforma: process.platform, existe: buscarBinario });
      assert.equal(so.ok, true);
      const r = new RunnerAisladoSo({ runId: 'real', dirMotor: join(p, '.sdd', 'motor', 'real'), lenguaje: 'javascript', testCmd: 'node --test', timeoutMs: 60_000, salidaMaxBytes: 100_000, plataforma: process.platform, mecanismo: /** @type {any} */ (so).mecanismo, binario: /** @type {any} */ (so).binario });
      const res = await r.test(p);
      assert.equal(res.ok, true, res.stdout + res.stderr);
      assert.ok(!existsSync(join(homedir(), '.fragua-sonda-real')));
    } finally { rmSync(p, { recursive: true, force: true }); }
  });
});

test('buscarBinario no encuentra lo que no existe', () => {
  assert.equal(buscarBinario('fragua-no-existe-' + Date.now()), null);
});

describe('AY-08: aislado-so se declara «sin probar: no usar», sin bloquear', () => {
  test('al elegirlo, la comprobación previa trae el aviso y sigue siendo válida', async () => {
    const prev = process.env.FRAGUA_RUNTIMES_PERMITIDOS;
    process.env.FRAGUA_RUNTIMES_PERMITIDOS = MECANISMO_AISLADO_SO;
    try {
      const r = await comprobarEntorno({ cwd: dir, lenguaje: 'javascript', testCmd: 'npm test', runtime: MECANISMO_AISLADO_SO, plataforma: 'linux', existe: () => '/usr/bin/bwrap' });
      assert.equal(r.ok, true);
      assert.match(String(/** @type {any} */ (r).aviso), /sin probar: no usar/);
    } finally { if (prev === undefined) delete process.env.FRAGUA_RUNTIMES_PERMITIDOS; else process.env.FRAGUA_RUNTIMES_PERMITIDOS = prev; }
  });

  test('el documento de garantías y doctor lo dicen', async () => {
    const { readFileSync } = await import('node:fs');
    const raiz = new URL('..', import.meta.url);
    assert.match(readFileSync(new URL('docs/GARANTIAS-Y-LIMITES.md', raiz), 'utf8'), /aislado-so[^\n]*sin probar: no usar/);
    const doctor = readFileSync(new URL('cli/comandos/doctor.js', raiz), 'utf8');
    assert.match(doctor, /AVISO_AISLADO_SO_SIN_PROBAR/);
  });
});

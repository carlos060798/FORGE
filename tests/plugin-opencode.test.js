// @ts-check
/**
 * Spec 2026-12-05-herramientas-al-dia, REQ-001: la extensión que Fragua genera para opencode, EJECUTADA en Node con un doble de
 * los cargadores de opencode 2 y 1 (tests/ayudas/opencode-doble.js). No se prueba con la herramienta real.
 */
import './helpers-sin-residuos.js'; // primero: su zona temporal propia, que se borra al terminar
import { test, describe, before } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { forge } from './instalacion-ayudas.js';
import { cargarEnOpencode1, cargarEnOpencode2 } from './ayudas/opencode-doble.js';
import { PLANTILLAS_HOOKS, fusionarHooks, hookAutonomo, ordenAutonoma, traducirEventoV2 } from '../core/instalacion/hooks-anfitrion.js';
import { instalarGuardianAutonomo } from '../core/instalacion/guardian-autonomo.js';

const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const parcheEnv = '*** Begin Patch\n*** Add File: .env\n+CLAVE=falsa\n*** End Patch\n';
const parcheCodigo = '*** Begin Patch\n*** Add File: src/a.js\n+export {}\n*** End Patch\n';

/** La forma anterior de la extensión (interfaz de opencode 1 con exportación con nombre), tal como la escribía Fragua. */
const EXTENSION_ANTERIOR = [
  '// Generado por Fragua (fragua init --con-hooks). Registra el guardián autónomo antes de cada herramienta.',
  'import { spawnSync } from "node:child_process";',
  'import { fileURLToPath } from "node:url";',
  'const ENTRADA = fileURLToPath(new URL("../../.fragua/guardian/entrada.js", import.meta.url));',
  'export const FraguaGuardian = async () => ({',
  '  "tool.execute.before": async (input, output) => {',
  '    const r = spawnSync("node", [ENTRADA, "--anfitrion", "opencode"], { input: JSON.stringify({ tool_name: input.tool, tool_input: output.args }), encoding: "utf8" });',
  '    if (r.error || r.status !== 0) throw new Error("Fragua detuvo esta acción");',
  '  },',
  '});',
  '',
].join('\n');

/** Proyecto temporal con la copia del guardián y la extensión escrita. */
function proyectoCon(/** @type {string} */ contenido) {
  const proyecto = temporal('fragua-oc-');
  writeFileSync(join(proyecto, 'package.json'), '{"type":"module"}\n');
  writeFileSync(join(proyecto, '.env'), 'CLAVE=falsa\n');
  mkdirSync(join(proyecto, 'src'), { recursive: true });
  instalarGuardianAutonomo({ proyecto, anfitriones: ['opencode'], memoria: false, version: '9.9.9' });
  const carpeta = join(proyecto, '.opencode', 'plugins');
  mkdirSync(carpeta, { recursive: true });
  const ruta = join(carpeta, 'fragua-guardian.js');
  writeFileSync(ruta, contenido);
  return { proyecto, ruta };
}

/** Un proyecto falso cuyo `entrada.js` es el texto dado, para los fallos del proceso del guardián. */
function conEntradaFalsa(/** @type {string} */ texto, cambiar = (/** @type {string} */ c) => c) {
  const falso = temporal('fragua-oc-falso-');
  writeFileSync(join(falso, 'package.json'), '{"type":"module"}\n');
  mkdirSync(join(falso, '.fragua', 'guardian'), { recursive: true });
  writeFileSync(join(falso, '.fragua', 'guardian', 'entrada.js'), texto);
  const ruta = join(falso, 'extension.js');
  writeFileSync(ruta, cambiar(hookAutonomo('opencode', { anclaje: 'absoluto', raiz: falso }).contenido));
  return { proyecto: falso, ruta };
}

describe('CA-001-01: opencode 2 carga la extensión y el guardián decide', () => {
  let oc = /** @type {Awaited<ReturnType<typeof cargarEnOpencode2>>} */ (/** @type {unknown} */ (null));
  let proyecto = '';
  before(async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    proyecto = p.proyecto;
    oc = await cargarEnOpencode2(p.ruta, { directorio: proyecto });
  });

  test('registra un hook anterior a la herramienta', () => assert.equal(oc.hooks, 1));

  const bloqueadas = /** @type {[string, string, unknown][]} */ ([
    ['orden destructiva', 'shell', { command: 'rm -rf .claude' }],
    ['lectura de secreto por terminal', 'shell', { command: 'cat .env' }],
    ['alias bash', 'bash', { command: 'git push --force origin main' }],
    ['lectura de secreto', 'read', { path: '.env' }],
    ['escritura de secreto', 'write', { path: '.env', content: 'X=1' }],
    ['edición de secreto', 'edit', { path: '.env', oldString: 'a', newString: 'b' }],
    ['parche sobre secreto', 'patch', { patchText: parcheEnv }],
    ['parche con el nombre de la versión 1', 'apply_patch', { patchText: parcheEnv }],
    ['parche entregado como texto', 'patch', parcheEnv],
    // La herramienta recorta los espacios de cada cabecera: una sangrada también cuenta
    ['parche con una cabecera sangrada', 'patch', { patchText: '*** Begin Patch\n*** Add File: src/a.js\n+export {}\n   *** Delete File: .env\n*** End Patch\n' }],
    ['argumentos entregados como texto JSON', 'write', JSON.stringify({ path: '.env', content: 'X=1' })],
    ['búsqueda dentro de un secreto', 'grep', { pattern: 'CLAVE', path: '.env' }],
    ['búsqueda con filtro de secretos', 'grep', { pattern: 'CLAVE', include: '.env*' }],
  ]);
  for (const [que, tool, input] of bloqueadas) {
    test(`bloquea: ${que}`, async () => {
      const r = await oc.llamar(tool, input);
      assert.equal(r.ejecutada, false);
      assert.match(r.motivo, /Fragua detuvo esta acción/);
    });
  }

  const permitidas = /** @type {[string, string, unknown][]} */ ([
    ['orden inofensiva', 'shell', { command: 'echo hola' }],
    ['lectura corriente', 'read', { path: 'package.json' }],
    ['escritura de código', 'write', { path: 'src/a.js', content: 'export {}' }],
    ['parche de código', 'patch', { patchText: parcheCodigo }],
    ['búsqueda corriente', 'grep', { pattern: 'x', path: 'src', include: '*.js' }],
    ['archivos por patrón', 'glob', { pattern: '**/*.js' }],
    ['programa del modo de código', 'execute', { code: 'return 1' }],
    ['carpeta de trabajo que no existe', 'shell', { command: 'echo hola', workdir: 'no-existe' }],
  ]);
  for (const [que, tool, input] of permitidas) {
    test(`deja pasar: ${que}`, async () => {
      const r = await oc.llamar(tool, input);
      assert.equal(r.ejecutada, true, r.motivo);
    });
  }

  test('CA-001-03: la carpeta de trabajo que pide la orden cuenta para las rutas relativas', async () => {
    assert.equal((await oc.llamar('shell', { command: 'rm entrada.js' })).ejecutada, true, 'desde la raíz no es la copia del guardián');
    assert.equal((await oc.llamar('shell', { command: 'rm entrada.js', workdir: '.fragua/guardian' })).ejecutada, false);
  });
});

describe('CA-001-01: opencode 1 (1.18.29 o posterior) carga la misma extensión', () => {
  test('bloquea con los nombres de la versión 1 y deja pasar lo inofensivo', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargarEnOpencode1(p.ruta, { directorio: p.proyecto });
    for (const [tool, args] of /** @type {[string, unknown][]} */ ([
      ['bash', { command: 'cat .env' }],
      ['write', { filePath: join(p.proyecto, '.env'), content: 'X=1' }],
      ['apply_patch', { patchText: parcheEnv }],
    ])) {
      const r = await oc.llamar(tool, args);
      assert.equal(r.ejecutada, false, tool);
      assert.match(r.motivo, /Fragua detuvo esta acción/);
    }
    const bien = await oc.llamar('bash', { command: 'echo hola' });
    assert.equal(bien.ejecutada, true, bien.motivo);
  });

  test('la plantilla con orden de intérprete tiene la misma forma en las dos versiones', async () => {
    const orden = `"${process.execPath}" -e "process.exit(2)"`;
    const p = proyectoCon(PLANTILLAS_HOOKS.opencode.contenido(orden));
    for (const cargar of [cargarEnOpencode2, cargarEnOpencode1]) {
      const oc = await cargar(p.ruta, { directorio: p.proyecto });
      assert.equal((await oc.llamar('shell', { command: 'echo hola' })).ejecutada, false);
    }
  });

  test('control: la forma anterior no la carga opencode 2', async () => {
    const p = proyectoCon(EXTENSION_ANTERIOR);
    await assert.rejects(() => cargarEnOpencode2(p.ruta, { directorio: p.proyecto }), /default definition/);
  });
});

describe('CA-001-02: falla cerrado', () => {
  const cargar = async (/** @type {{ proyecto: string, ruta: string }} */ p) => cargarEnOpencode2(p.ruta, { directorio: p.proyecto });
  const benigna = { command: 'echo hola' };

  test('sin la copia del guardián', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargar(p);
    rmSync(join(p.proyecto, '.fragua', 'guardian', 'entrada.js'));
    const r = await oc.llamar('shell', benigna);
    assert.equal(r.ejecutada, false);
    assert.match(r.motivo, /no se encuentra el guardián.*fragua update/s);
  });

  test('sin `node` en el PATH', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargar(p);
    const antes = process.env.PATH;
    process.env.PATH = temporal('fragua-oc-sin-node-');
    try {
      const r = await oc.llamar('shell', benigna);
      assert.equal(r.ejecutada, false);
      assert.match(r.motivo, /node/);
    } finally { process.env.PATH = antes; }
  });

  test('un `node` que esté en la carpeta del proyecto o en una entrada relativa del PATH no se usa', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargar(p);
    writeFileSync(join(p.proyecto, process.platform === 'win32' ? 'node.exe' : 'node'), 'no es un programa');
    const antes = { path: process.env.PATH, cwd: process.cwd() };
    process.chdir(p.proyecto);
    process.env.PATH = '.';
    try {
      const r = await oc.llamar('shell', benigna);
      assert.equal(r.ejecutada, false);
      assert.match(r.motivo, /no se encuentra .?node/);
    } finally { process.chdir(antes.cwd); process.env.PATH = antes.path; }
  });

  test('el guardián sale con un código que no es 0', async () => {
    const oc = await cargar(conEntradaFalsa('process.exit(1);\n'));
    assert.equal((await oc.llamar('shell', benigna)).ejecutada, false);
  });

  test('el guardián no termina a tiempo', async () => {
    const p = conEntradaFalsa('setTimeout(() => {}, 20000);\n', (c) => {
      assert.match(c, /const LIMITE_MS = 30000;/);
      return c.replace('const LIMITE_MS = 30000;', 'const LIMITE_MS = 500;');
    });
    const r = await (await cargar(p)).llamar('shell', benigna);
    assert.equal(r.ejecutada, false);
    assert.match(r.motivo, /a tiempo/);
  });

  for (const [que, tool, input] of /** @type {[string, string, unknown][]} */ ([
    ['terminal sin orden reconocible', 'shell', { instrucciones: ['rm', '-rf', '/'] }],
    ['escritura sin ruta reconocible', 'write', { destino: '.env', content: 'X=1' }],
    ['parche sin cabeceras', 'patch', { patchText: 'cambia el archivo .env' }],
    ['argumentos que no son un objeto', 'read', 'lo que sea'],
    ['llamada sin nombre de herramienta', '', { command: 'echo hola' }],
  ])) {
    test(`forma que no se puede evaluar: ${que}`, async () => {
      const p = conEntradaFalsa('process.exit(0);\n');
      const r = await (await cargar(p)).llamar(tool, input);
      assert.equal(r.ejecutada, false);
      assert.match(r.motivo, /Fragua detuvo esta acción/);
    });
  }
});

describe('CA-001-03: los nombres de las dos versiones llegan a la regla que les toca', () => {
  const palabra = (/** @type {string} */ tool_name, /** @type {unknown} */ tool_input) => {
    const [e] = traducirEventoV2('opencode', { tool_name, tool_input });
    return e.modo ? `${e.herramienta}/${e.modo}` : e.herramienta;
  };
  test('parche, búsqueda y terminal', () => {
    assert.equal(palabra('apply_patch', { patchText: parcheCodigo }), 'escribir');
    assert.equal(palabra('grep', { pattern: 'x', path: 'src' }), 'buscar/contenido');
    assert.equal(palabra('glob', { pattern: '*.js' }), 'buscar/nombre');
    assert.equal(palabra('bash', { command: 'ls' }), 'terminal');
    assert.equal(palabra('shell', { command: 'ls' }), 'terminal');
  });
});

describe('CA-001-04: quien tiene la extensión anterior la recibe actualizada y el diagnóstico avisa', () => {
  test('la fusión reemplaza la anterior por la vigente, también con la orden legada', () => {
    for (const orden of [ordenAutonoma('opencode'), 'fragua guardian evaluar --anfitrion opencode']) {
      const r = fusionarHooks('opencode', EXTENSION_ANTERIOR, orden);
      assert.equal(r.cambiado, true);
      assert.match(r.texto, /export default FraguaGuardian;/);
      assert.equal(fusionarHooks('opencode', r.texto, orden).cambiado, false);
    }
  });

  test('con init, doctor y update reales', async () => {
    const proyecto = temporal('fragua-oc-cli-'), home = temporal('fragua-oc-home-');
    assert.equal(forge(proyecto, home, 'init', '--integracion', 'opencode', '--con-hooks').status, 0);
    const ruta = join(proyecto, '.opencode', 'plugins', 'fragua-guardian.js');
    assert.ok(existsSync(ruta));
    const vigente = readFileSync(ruta, 'utf8');
    assert.equal((await (await cargarEnOpencode2(ruta, { directorio: proyecto })).llamar('shell', { command: 'cat .env' })).ejecutada, false);
    assert.doesNotMatch(forge(proyecto, home, 'doctor').salida, /interfaz anterior/);
    writeFileSync(ruta, EXTENSION_ANTERIOR);
    assert.match(forge(proyecto, home, 'doctor').salida, /interfaz anterior[\s\S]*fragua update/);
    const u = forge(proyecto, home, 'update');
    assert.equal(u.status, 0, u.salida);
    assert.equal(readFileSync(ruta, 'utf8').replace(/\r\n/g, '\n'), vigente.replace(/\r\n/g, '\n'));
  });
});

// Spec 2026-12-06-agnosticismo-y-contexto-medible, CA-002-01: lo que se registra DESPUÉS de cada herramienta en opencode
describe('CA-002-01: el hook posterior registra la memoria y nunca bloquea', () => {
  const conMemoria = () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    instalarGuardianAutonomo({ proyecto: p.proyecto, anfitriones: ['opencode'], memoria: true, version: '9.9.9' });
    return p;
  };
  const indice = (/** @type {string} */ proyecto) => join(proyecto, '.sdd', 'memoria', 'indice.jsonl');
  const escritura = { path: 'src/a.js', content: 'export const decision = "valor de ejemplo";' };

  test('opencode 2: registra los dos hooks y guarda lo que escribe un agente con memoria', async () => {
    const p = conMemoria();
    const oc = await cargarEnOpencode2(p.ruta, { directorio: p.proyecto });
    assert.equal(oc.posteriores, 1);
    const r = await oc.llamar('write', escritura, { agente: 'tester' });
    assert.equal(r.ejecutada, true, r.motivo);
    assert.match(readFileSync(indice(p.proyecto), 'utf8'), /"agente":"tester".*src\/a\.js/);
  });

  test('una herramienta que falló no deja memoria', async () => {
    const p = conMemoria();
    const oc = await cargarEnOpencode2(p.ruta, { directorio: p.proyecto });
    await oc.llamar('write', escritura, { agente: 'tester', falla: true });
    assert.equal(existsSync(indice(p.proyecto)), false);
  });

  test('opencode 1: el posterior tampoco impide nada (no informa del agente)', async () => {
    const p = conMemoria();
    const oc = await cargarEnOpencode1(p.ruta, { directorio: p.proyecto });
    const r = await oc.llamar('write', escritura);
    assert.equal(r.ejecutada, true, r.motivo);
    assert.ok(existsSync(join(p.proyecto, '.sdd', 'observabilidad', 'mutaciones.jsonl')));
  });

  test('sin los scripts posteriores en la copia, la herramienta sigue ejecutada', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargarEnOpencode2(p.ruta, { directorio: p.proyecto });
    const r = await oc.llamar('write', escritura, { agente: 'tester' });
    assert.equal(r.ejecutada, true, r.motivo);
  });

  test('CA-002-02: en opencode 2 el agente de solo lectura que informa la herramienta no escribe', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargarEnOpencode2(p.ruta, { directorio: p.proyecto });
    assert.equal((await oc.llamar('write', escritura, { agente: 'revisor' })).ejecutada, false);
    assert.equal((await oc.llamar('write', escritura, { agente: 'tester' })).ejecutada, true);
  });

  test('un nombre de agente con forma rara no llega al guardián ni rompe la acción', async () => {
    const p = proyectoCon(hookAutonomo('opencode').contenido);
    const oc = await cargarEnOpencode2(p.ruta, { directorio: p.proyecto });
    assert.equal((await oc.llamar('write', escritura, { agente: '--salida-json x' })).ejecutada, true);
  });
});

// @ts-check
/**
 * Spec 2026-11-27-modos-de-riesgo-y-persona — bajar de modo solo con firma (HU-005).
 * CA-005-01..05. El terminal real no se puede probar aquí: se inyectan stdin/stdout con y sin `isTTY`, como en
 * las pruebas de `aprobar spec` (tests/aprobaciones-identidad.test.js).
 */
import "./helpers-como-persona.js";
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, realpathSync, existsSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { comprobarModo } from '../core/modos/puerta.js';
import { aprobarBajadaDeModo } from '../core/modos/aprobacion.js';
import { leerEstadoDeModo } from '../core/modos/estado.js';
import { CODIGOS_SALIDA_MODO } from '../core/modos/tabla.js';
import { ErrorIdentidad, leerRegistro } from '../core/aprobaciones-identidad.js';

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `modos-baj-${p}-`))); temporales.push(d); return d; };

function montar() {
  const d = temp('p');
  mkdirSync(join(d, '.sdd'));
  const env = { FORGE_HOME: temp('h') };
  const poner = (/** @type {string} */ riesgo) => writeFileSync(join(d, '.sdd', 'sdd.config.yaml'), `modo:\n  riesgo: ${riesgo}\npuertas:\n  seguridad: gitleaks detect\n`);
  return { d, env, poner };
}
const TTY = { isTTY: true };
const quien = () => ({ email: 'duena@ejemplo.test', nombre: 'Dueña', usuarioSO: 'duena' });
/** @param {string} cwd @param {any} env @param {string} nuevo @param {string|null} motivo @param {any} [extra] */
const aprobar = (cwd, env, nuevo, motivo, extra = {}) => aprobarBajadaDeModo({
  cwd, env, nuevo, motivo, stdin: TTY, stdout: TTY, escribir: () => {}, leerLinea: async () => 'ABCDEF', codigo: 'ABCDEF', identidad: quien,
  ahora: new Date('2026-11-28T10:00:00Z'), ...extra,
});

describe('bajada de modo', () => {
  test('subir no requiere aprobación (CA-005-05)', () => {
    const { d, env, poner } = montar();
    poner('personal');
    assert.equal(comprobarModo(d, { env, registrar: true }).ok, true);
    poner('mvp');
    const r = comprobarModo(d, { env, registrar: true });
    assert.equal(r.ok, true);
    assert.equal(leerEstadoDeModo(d, env)?.riesgo, 'mvp');
  });

  test('bajar en el YAML sin aprobación ⇒ código propio y el estado no avanza (CA-005-01, escenario 3)', () => {
    const { d, env, poner } = montar();
    poner('mvp');
    comprobarModo(d, { env, registrar: true });
    poner('prototipo');
    const r = comprobarModo(d, { env, registrar: true });
    assert.equal(r.ok, false);
    assert.equal(r.salida, CODIGOS_SALIDA_MODO.BAJADA_SIN_APROBAR);
    assert.match(r.mensaje, /fragua aprobar modo prototipo/);
    assert.equal(leerEstadoDeModo(d, env)?.riesgo, 'mvp');
  });

  test('sin TTY o sin motivo no se registra nada (CA-005-02)', async () => {
    const { d, env, poner } = montar();
    poner('mvp');
    comprobarModo(d, { env, registrar: true });
    await assert.rejects(aprobar(d, env, 'personal', 'motivo suficientemente largo', { stdin: {}, stdout: {} }), (e) => e instanceof ErrorIdentidad && e.codigo === 'sin_tty');
    await assert.rejects(aprobar(d, env, 'personal', null), (e) => e instanceof ErrorIdentidad && e.codigo === 'sin_motivo');
    await assert.rejects(aprobar(d, env, 'personal', 'corto'), (e) => e instanceof ErrorIdentidad && e.codigo === 'sin_motivo');
    assert.equal(existsSync(join(d, '.sdd', 'aprobaciones.jsonl')), false);
  });

  test('con aprobación firmada la bajada pasa y queda visible como «modo rebajado» (CA-005-01, CA-005-04)', async () => {
    const { d, env, poner } = montar();
    poner('mvp');
    comprobarModo(d, { env, registrar: true });
    const reg = await aprobar(d, env, 'personal', 'vuelve a ser una herramienta solo para mí');
    assert.equal(reg.tipo, 'modo');
    assert.equal(reg.id, 'mvp->personal');
    assert.equal(leerRegistro(d, env).errores.length, 0);
    poner('personal');
    const r = comprobarModo(d, { env, registrar: true });
    assert.equal(r.ok, true, JSON.stringify(r));
    const e = leerEstadoDeModo(d, env);
    assert.equal(e?.riesgo, 'personal');
    assert.deepEqual({ ...e?.rebajado }, { de: 'mvp', a: 'personal', motivo: 'vuelve a ser una herramienta solo para mí', cuando: '2026-11-28T10:00:00.000Z' });
    assert.match(r.avisos.join('\n'), /modo rebajado: de mvp a personal/);
  });

  test('una aprobación de otra bajada no vale para esta', async () => {
    const { d, env, poner } = montar();
    poner('producto');
    comprobarModo(d, { env, registrar: true });
    await aprobar(d, env, 'mvp', 'solo hasta mvp, no más abajo');
    poner('personal');
    assert.equal(comprobarModo(d, { env, registrar: true }).salida, CODIGOS_SALIDA_MODO.BAJADA_SIN_APROBAR);
  });

  test('editar el estado del modo a mano invalida su firma: se trata como bajada sin aprobar', async () => {
    const { d, env, poner } = montar();
    poner('mvp');
    comprobarModo(d, { env, registrar: true });
    const { rutaDeEstado } = await import('../core/estado-usuario.js');
    const ruta = join(rutaDeEstado(d, env), 'modo.json');
    const j = JSON.parse(readFileSync(ruta, 'utf8'));
    writeFileSync(ruta, JSON.stringify({ ...j, riesgo: 'prototipo' }));
    poner('prototipo');
    const r = comprobarModo(d, { env, registrar: true });
    assert.equal(r.ok, false);
    assert.equal(r.salida, CODIGOS_SALIDA_MODO.BAJADA_SIN_APROBAR);
  });

  test('ninguna aprobación baja por debajo de los disparadores activos (CA-005-03)', async () => {
    const { d, env, poner } = montar();
    writeFileSync(join(d, 'package.json'), JSON.stringify({ dependencies: { stripe: '1' } }));
    poner('producto');
    comprobarModo(d, { env, registrar: true });
    await assert.rejects(aprobar(d, env, 'personal', 'quiero ir más rápido con los pagos'), (e) => e instanceof ErrorIdentidad && e.codigo === 'bajo_disparadores' && /pagos/.test(e.message));
    assert.equal(existsSync(join(d, '.sdd', 'aprobaciones.jsonl')), false);
  });

  test('aprobar una subida o el mismo modo no registra nada', async () => {
    const { d, env, poner } = montar();
    poner('personal');
    comprobarModo(d, { env, registrar: true });
    await assert.rejects(aprobar(d, env, 'mvp', 'subir no necesita firma'), (e) => e instanceof ErrorIdentidad && e.codigo === 'no_es_bajada');
    await assert.rejects(aprobar(d, env, 'inventado', 'un modo que no existe'), (e) => e instanceof ErrorIdentidad && e.codigo === 'riesgo_no_valido');
  });

  test('la orden real «fragua aprobar modo» sin terminal sale con código ≠ 0 y no registra nada (CA-005-02)', () => {
    const { d, env, poner } = montar();
    poner('mvp');
    comprobarModo(d, { env, registrar: true });
    const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'cli', 'index.js');
    const p = spawnSync(process.execPath, [cli, 'aprobar', 'modo', 'personal', '--motivo', 'probando sin terminal real'], { cwd: d, encoding: 'utf8', env: { ...process.env, ...env }, timeout: 30000 });
    assert.notEqual(p.status, 0, p.stdout + p.stderr);
    assert.match(p.stderr + p.stdout, /terminal/);
    assert.equal(existsSync(join(d, '.sdd', 'aprobaciones.jsonl')), false);
  });
});

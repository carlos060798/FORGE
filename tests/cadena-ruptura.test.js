/**
 * P3 (E1-03, 130 N2 y N13): una cadena de evidencia rota queda marcada y no vuelve a salir «firmada» aunque se registre
 * de nuevo, ni aunque se quiten todos los informes. Una cabeza ilegible sin informes es error. Un sello del guardián sin
 * archivos no es «al día».
 * Cada prueba usa un proyecto temporal y un FORGE_HOME temporal: nunca se toca el perfil real.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, realpathSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { registrarVerificacion } from '../core/verificar/registro.js';
import { crearResultado } from '../core/verificar/resultado.js';
import { comprobarEvidencia } from '../core/evidencia/cadena.js';
import { informeDeEntrega } from '../core/evidencia/entrega.js';
import { verificarCopia, NOMBRE_SELLO } from '../core/evidencia/sello-guardian.js';
import { rutaDeEstado } from '../core/estado-usuario.js';
import { validar } from '../core/contrato/validar.js';

/** @type {string[]} */ const temporales = [];
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `ruptura-${p}-`))); temporales.push(d); return d; };
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });

const proyecto = () => temp('proy');
const entorno = () => ({ FORGE_HOME: temp('home') });
const reg = (/** @type {string} */ dir, /** @type {any} */ env) => {
  const r = registrarVerificacion(dir, crearResultado({ veredicto: 'pasa', comando: 'npm test', lenguaje: 'node', codigoSalida: 0 }), { env });
  assert.equal(r.ok, true, JSON.stringify(r));
  return /** @type {any} */ (r).id;
};
const carpeta = (/** @type {string} */ dir) => join(dir, '.sdd', 'verificaciones');
const archivo = (/** @type {string} */ dir, /** @type {string} */ id) => join(carpeta(dir), `${id}.json`);
const tipos = (/** @type {any} */ r) => r.errores.map((/** @type {any} */ e) => e.tipo);

describe('P3: la ruptura no se borra registrando de nuevo', () => {
  test('control: una cadena íntegra sale «firmada» y sin ruptura', () => {
    const dir = proyecto(); const env = entorno();
    reg(dir, env); reg(dir, env);
    const r = comprobarEvidencia(dir, { env });
    assert.equal(r.nivel, 'firmada');
    assert.equal(r.ruptura, null);
  });

  test('se quita el último informe y se registra otro: no vuelve a «firmada» y la entrega lo muestra', () => {
    const dir = proyecto(); const env = entorno();
    reg(dir, env); reg(dir, env); const c = reg(dir, env);
    rmSync(archivo(dir, c));
    assert.equal(comprobarEvidencia(dir, { env }).ok, false);
    reg(dir, env);
    const r = comprobarEvidencia(dir, { env });
    assert.notEqual(r.nivel, 'firmada', JSON.stringify(r));
    assert.equal(r.nivel, 'con_ruptura');
    assert.ok(r.ruptura && /cabeza|borr|sustitu/i.test(r.ruptura.detalle), JSON.stringify(r.ruptura));
    // el informe marcado cumple el contrato publicado (1.6: evidencia.ruptura)
    const esquema = JSON.parse(readFileSync(new URL('../docs/contrato/resultado-verificar.schema.json', import.meta.url), 'utf8'));
    const marcados = readdirSync(carpeta(dir)).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(join(carpeta(dir), n), 'utf8'))).filter((j) => j.evidencia?.ruptura);
    assert.equal(marcados.length, 1);
    assert.deepEqual(validar(esquema, marcados[0]), []);
    // y sigue marcada tras más registros
    reg(dir, env); reg(dir, env);
    assert.equal(comprobarEvidencia(dir, { env }).nivel, 'con_ruptura');
    const e = /** @type {any} */ (informeDeEntrega(dir, { env }));
    assert.equal(e.ok, true, JSON.stringify(e));
    assert.equal(e.cadena.nivel, 'con_ruptura');
    assert.match(e.texto, /se rompió/);
    assert.doesNotMatch(e.texto, /Firma: firma local/i);
  });

  test('se quitan todos los informes y se registra: no vuelve a «firmada»', () => {
    const dir = proyecto(); const env = entorno();
    for (const id of [reg(dir, env), reg(dir, env)]) rmSync(archivo(dir, id));
    reg(dir, env); reg(dir, env);
    const r = comprobarEvidencia(dir, { env });
    assert.notEqual(r.nivel, 'firmada', JSON.stringify(r));
    assert.equal(r.nivel, 'con_ruptura');
  });

  test('se borra también el informe marcado: la cabeza guarda la marca', () => {
    const dir = proyecto(); const env = entorno();
    reg(dir, env); const b = reg(dir, env);
    rmSync(archivo(dir, b));
    reg(dir, env);                                     // este lleva la marca dentro
    for (const f of readdirSync(carpeta(dir)).filter((n) => n.endsWith('.json'))) rmSync(join(carpeta(dir), f));
    // sin informes y con la cabeza marcada: error, no vacía
    assert.equal(comprobarEvidencia(dir, { env }).ok, false);
    reg(dir, env);
    const r = comprobarEvidencia(dir, { env });
    assert.equal(r.nivel, 'con_ruptura', JSON.stringify(r));
  });

  test('la marca de la cabeza va firmada: quitarla invalida la cabeza', () => {
    const dir = proyecto(); const env = entorno();
    reg(dir, env); const b = reg(dir, env);
    rmSync(archivo(dir, b)); reg(dir, env);
    const ruta = join(rutaDeEstado(dir, env), 'cadena-cabeza.json');
    const h = JSON.parse(readFileSync(ruta, 'utf8'));
    assert.ok(h.rota, 'la cabeza lleva la marca');
    delete h.rota; writeFileSync(ruta, JSON.stringify(h));
    const r = comprobarEvidencia(dir, { env });
    assert.notEqual(r.nivel, 'firmada');
  });

  test('cabeza desfasada (escritura interrumpida, ningún informe falta): registrar de nuevo no marca ruptura', () => {
    const dir = proyecto(); const env = entorno();
    reg(dir, env);
    const ruta = join(rutaDeEstado(dir, env), 'cadena-cabeza.json');
    const vieja = readFileSync(ruta);
    reg(dir, env);
    writeFileSync(ruta, vieja);                         // la cabeza no llegó a actualizarse
    const antes = comprobarEvidencia(dir, { env });
    assert.ok(tipos(antes).includes('desfasada'), JSON.stringify(antes.errores));
    reg(dir, env);
    const r = comprobarEvidencia(dir, { env });
    assert.equal(r.nivel, 'firmada', JSON.stringify(r));
  });
});

describe('N13: cabeza ilegible y sello vacío', () => {
  test('cabeza ilegible sin ningún informe es error', () => {
    const dir = proyecto(); const env = entorno();
    const id = reg(dir, env);
    rmSync(archivo(dir, id));
    writeFileSync(join(rutaDeEstado(dir, env), 'cadena-cabeza.json'), '{ rota');
    const r = comprobarEvidencia(dir, { env });
    assert.equal(r.ok, false, JSON.stringify(r));
    assert.ok(tipos(r).includes('cabeza'));
  });

  test('un sello sin archivos no es «al día»', () => {
    const dir = join(temp('guardian'), 'guardian');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, NOMBRE_SELLO), JSON.stringify({ fragua: '5.0.0', contrato: 1, archivos: {}, anfitriones: [], generado: 'x' }));
    const v = verificarCopia(dir, { versionActual: '5.0.0' });
    assert.equal(v.estado, 'modificada');
    assert.match(v.motivo, /ningún archivo/);
  });
});

// @ts-check
/**
 * Spec 2026-12-05-informe-de-entrega-llano (borrador): informe en lenguaje llano desde la cadena de evidencia.
 * Proyectos y FORGE_HOME temporales; sin modelo y sin red. Los resultados se construyen como los da `forge verificar`;
 * la última prueba usa la orden real con el Docker falso.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync, realpathSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { cmdVerificar, leerOpciones } from '../cli/verificar.js';
import { registrarVerificacion } from '../core/verificar/registro.js';
import { hashDeArchivo, registrarAprobacion } from '../core/aprobaciones-identidad.js';
import { crearResultado } from '../core/verificar/resultado.js';
import { hashDeInforme } from '../core/evidencia/cadena.js';
import { MARCA_SIN_MODELO_REAL } from '../core/modos/garantia.js';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `entrega-${p}-`))); temporales.push(d); return d; };
const nuevo = () => ({ dir: temp('p'), home: temp('h') });

/** @param {string[]} argv @param {string} home */
async function correr(argv, home) {
  const previo = process.env.FORGE_HOME;
  process.env.FORGE_HOME = home;
  /** @type {string[]} */ const out = []; /** @type {string[]} */ const err = [];
  try {
    const codigo = await cmdVerificar(argv, { salida: (t) => out.push(t), errores: (t) => err.push(t) });
    return { codigo, out: out.join('\n'), err: err.join('\n') };
  } finally {
    if (previo === undefined) delete process.env.FORGE_HOME; else process.env.FORGE_HOME = previo;
  }
}

const PASA = { veredicto: /** @type {const} */ ('pasa'), codigoPruebas: 0, comando: 'npm test', lenguaje: 'javascript', imagen: 'imagen-de-prueba:1' };
/** @param {string} dir @param {string} home @param {Record<string, any>} datos @param {Record<string, any>} [o] */
function registrar(dir, home, datos, o = {}) {
  const r = registrarVerificacion(dir, crearResultado(/** @type {any} */ (datos)), { env: { FORGE_HOME: home }, ...o });
  assert.equal(r.ok, true, JSON.stringify(r));
  return /** @type {any} */ (r);
}
/** @param {string} dir @param {string} home @param {string[]} [extra] */
async function datosDe(dir, home, extra = []) {
  const r = await correr(['--informe-entrega', '--json', '--cwd', dir, ...extra], home);
  return { codigo: r.codigo, j: JSON.parse(r.out) };
}
/** Reescribe el único informe SIN firma y con su huella recalculada: una cadena que cualquiera con el repositorio puede rehacer. */
function rehacerSinFirma(/** @type {string} */ dir, /** @type {(j: any) => void} */ cambio) {
  const carpeta = join(dir, '.sdd', 'verificaciones');
  const nombres = readdirSync(carpeta).filter((n) => n.endsWith('.json'));
  assert.equal(nombres.length, 1);
  const ruta = join(carpeta, nombres[0]);
  const j = JSON.parse(readFileSync(ruta, 'utf8'));
  cambio(j);
  j.evidencia.firmado = false; j.evidencia.firma = null;
  j.evidencia.sha256 = hashDeInforme(j);
  writeFileSync(ruta, JSON.stringify(j));
}
const sinClave = () => join(temp('sc'), 'sin-estado');
const seccion = (/** @type {string} */ t, /** @type {string} */ titulo) => {
  const i = t.indexOf(`## ${titulo}`);
  assert.ok(i !== -1, `falta la sección «${titulo}»:\n${t}`);
  const resto = t.slice(i + 3);
  const f = resto.indexOf('\n## ');
  return f === -1 ? resto : resto.slice(0, f);
};
/** Spec activa `s1` aprobada de verdad: registro firmado con la clave local de `home` (lo que deja `fragua aprobar spec`). */
function aprobar(/** @type {string} */ dir, /** @type {string} */ home) {
  const spec = join(dir, '.sdd', 'especificaciones', 's1', 'spec.md');
  mkdirSync(dirname(spec), { recursive: true });
  writeFileSync(spec, '# spec\n');
  writeFileSync(join(dir, '.sdd', 'estado.json'), JSON.stringify({ schemaVersion: '1.0', pipeline_step: 'code', spec_activa: 's1', spec_aprobado: true }));
  registrarAprobacion(dir, { tipo: 'spec', id: 's1', artefacto: '.sdd/especificaciones/s1/spec.md', sha256: hashDeArchivo(dir, spec) ?? '', quien: { email: 'dueno@ejemplo.test', nombre: 'Persona Dueña', usuarioSO: 'dueno' } }, { env: { FORGE_HOME: home } });
}
const PROHIBIDAS = /certificad|garantizad|\bsegur[oa]s?\b|libre de errores|aprobado por (fragua|forja)/i;

describe('opciones (CA-001, CA-011)', () => {
  test('--informe-entrega admite --cwd, --json y --guardar, y nada que ejecute', () => {
    const o = /** @type {any} */ (leerOpciones(['--informe-entrega', '--cwd', 'x', '--json', '--guardar']));
    assert.equal(o.error, undefined);
    assert.deepEqual(o.informeEntrega, { guardar: true });
    for (const extra of [['--registrar'], ['--mutacion', '--archivos', 'a'], ['--comando', 'npm test'], ['--desde', 'HEAD'], ['--rojo-desde', 'HEAD'], ['--criterios'], ['--comprobar-evidencia'], ['--comprobar-aprobaciones']]) {
      assert.ok('error' in leerOpciones(['--informe-entrega', ...extra]), extra.join(' '));
    }
    assert.ok('error' in leerOpciones(['--guardar']), '--guardar solo con --informe-entrega');
  });
});

describe('sin cadena válida no hay informe (CA-002)', () => {
  test('sin verificaciones: código 1, dice cómo registrar una y no crea nada', async () => {
    const { dir, home } = nuevo();
    const r = await correr(['--informe-entrega', '--guardar', '--cwd', dir], join(home, 'nuevo'));
    assert.equal(r.codigo, 1);
    assert.match(r.err, /fragua verificar --registrar/);
    assert.equal(r.out, '');
    assert.deepEqual(readdirSync(dir), []);
    assert.equal(existsSync(join(home, 'nuevo')), false);
  });
  test('cadena rota: código 1 y dice qué informe y qué falla', async () => {
    const { dir, home } = nuevo();
    const { id } = registrar(dir, home, PASA);
    const ruta = join(dir, '.sdd', 'verificaciones', `${id}.json`);
    const j = JSON.parse(readFileSync(ruta, 'utf8')); j.codigoPruebas = 7; writeFileSync(ruta, JSON.stringify(j));
    const r = await correr(['--informe-entrega', '--guardar', '--cwd', dir], home);
    assert.equal(r.codigo, 1);
    assert.equal(r.out, '');
    assert.ok(r.err.includes(id), r.err);
    assert.match(r.err, /alterado/);
    assert.equal(existsSync(join(dir, '.sdd', 'entregas')), false);
    const m = await datosDe(dir, home);
    assert.equal(m.codigo, 1);
    assert.equal(m.j.ok, false);
    assert.equal(m.j.errores[0].id, id);
  });
});

describe('contenido (CA-003, CA-004, CA-005, CA-010)', () => {
  test('pruebas que pasan: resumen, lo comprobado, lo no comprobado, nivel y referencia', async () => {
    const { dir, home } = nuevo();
    const { id } = registrar(dir, home, PASA);
    const r = await correr(['--informe-entrega', '--cwd', dir], home);
    // D8: se genera, pero sin aprobación no sale con 0
    assert.equal(r.codigo, 1, r.err);
    const t = r.out;
    assert.match(t, /^# Informe de entrega/);
    assert.match(seccion(t, 'Resumen'), /^Resultado: PASÓ lo que se comprobó/m);
    assert.match(seccion(t, 'Resumen'), /G1/);
    assert.match(seccion(t, 'Qué se comprobó'), /\[BIEN\].*npm test.*en un entorno aislado/);
    assert.match(seccion(t, 'A qué se refiere este informe'), /Fecha: \d{4}-\d\d-\d\d \d\d:\d\d:\d\d/);
    const no = seccion(t, 'Lo que no se comprobó');
    assert.match(no, /que las pruebas fallen sin el cambio/);
    assert.match(no, /comprobaciones adicionales/);
    assert.match(no, /errores introducidos a propósito/);
    assert.match(no, /lo que se pidió/);
    const vale = seccion(t, 'Cuánto vale este resultado');
    for (const g of ['G0', 'G1', 'G2', 'G3']) assert.match(vale, new RegExp(g));
    assert.match(vale, /firma local, no verificable por terceros/);
    assert.match(vale, /no se puede saber/);
    const ref = seccion(t, 'A qué se refiere este informe');
    assert.ok(ref.includes(id));
    assert.match(ref, /1 de 1/);
    assert.match(ref, /[0-9a-f]{64}/);
    seccion(t, 'Palabras que aparecen');
    assert.match(seccion(t, 'De dónde sale cada dato'), /evidencia\.garantia/);
  });

  /** @type {[string, Record<string, any>, string, RegExp, number][]} */
  const CASOS = [
    ['pruebas que fallan', { ...PASA, veredicto: 'falla', codigoPruebas: 1 }, 'falla', /^Resultado: NO PASÓ/m, 1],
    ['sin pruebas', { ...PASA, veredicto: 'sin_pruebas', codigoPruebas: 5 }, 'sin_pruebas', /^Resultado: NO SE EJECUTÓ NINGUNA PRUEBA/m, 1],
    ['sin aislamiento', { veredicto: 'infraestructura', comando: 'npm test' }, 'infraestructura', /^Resultado: NO SE PUDO COMPLETAR/m, 4],
    ['rechazada antes de ejecutar', { veredicto: 'falla', motivo: 'sin comando' }, 'falla', /^Resultado: NO PASÓ/m, 1],
    ['registro que se contradice', { ...PASA, codigoPruebas: 1 }, 'incoherente', /^Resultado: REGISTRO CONTRADICTORIO/m, 1],
    ['pasa sin código de las pruebas', { veredicto: 'pasa' }, 'incoherente', /^Resultado: REGISTRO CONTRADICTORIO/m, 1],
  ];
  for (const [nombre, datos, resultado, titular, esperado] of CASOS) {
    test(`${nombre}: nunca dice que pasó`, async () => {
      const { dir, home } = nuevo();
      registrar(dir, home, datos);
      const { codigo, j } = await datosDe(dir, home);
      assert.equal(codigo, esperado, 'D8: el informe se genera y el código dice que no se puede entregar');
      assert.equal(j.resultado, resultado);
      assert.match(j.texto, titular);
      assert.doesNotMatch(j.texto, /^Resultado: PASÓ/m);
      assert.doesNotMatch(j.texto, PROHIBIDAS);
      if (datos.codigoPruebas === undefined) assert.match(seccion(j.texto, 'Lo que no se comprobó'), /pruebas del proyecto/);
    });
  }

  test('puertas: la que falla se dice, y las no ejecutadas van a lo no comprobado', async () => {
    const { dir, home } = nuevo();
    const puertas = {
      declaradas: [{ nombre: 'estilo', comando: 'x' }, { nombre: 'tipos', comando: 'y' }, { nombre: 'revision', comando: 'z' }],
      ejecutadas: true,
      resultados: [{ nombre: 'estilo', comando: 'x', categoria: 'fail', codigoSalida: 2 }, { nombre: 'tipos', comando: 'y', categoria: 'no_ejecutable', codigoSalida: 127 }],
    };
    registrar(dir, home, { ...PASA, veredicto: 'falla', puertas });
    const { j } = await datosDe(dir, home);
    assert.equal(j.resultado, 'falla');
    assert.match(j.texto, /Las pruebas terminaron sin error, pero/);
    assert.match(seccion(j.texto, 'Qué se comprobó'), /\[MAL\].*estilo.*código 2/);
    const no = seccion(j.texto, 'Lo que no se comprobó');
    assert.match(no, /tipos.*no está disponible/);
    assert.match(no, /revision.*no se llegó a ejecutar/);
    assert.deepEqual(j.sinComprobar.filter((/** @type {any} */ x) => x.clave.startsWith('puerta:')).map((/** @type {any} */ x) => x.clave), ['puerta:tipos', 'puerta:revision']);
  });

  test('un «pasa» con una puerta que no pasó es un registro contradictorio', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, { ...PASA, puertas: { declaradas: [{ nombre: 'estilo', comando: 'x' }], resultados: [{ nombre: 'estilo', comando: 'x', categoria: 'fail', codigoSalida: 1 }] } });
    assert.equal((await datosDe(dir, home)).j.resultado, 'incoherente');
  });

  test('rojo→verde comprobado y medición concluyente aparecen como comprobados; G2', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, {
      ...PASA,
      rojoVerde: { referencia: 'HEAD~1', comprobado: true, rojo: 'falla' },
      mutacion: { veredicto: 'medida', concluyente: true, probadas: 10, detectadas: 7, puntuacion: 0.7, minima: null, archivos: ['src/a.js'] },
    }, { rojoVerde: true });
    const { j } = await datosDe(dir, home);
    assert.deepEqual(j.garantia, { registrada: 'G2', mostrada: 'G2' });
    const si = seccion(j.texto, 'Qué se comprobó');
    assert.match(si, /fallan sin el cambio y pasan con él/);
    assert.match(si, /7 de 10/);
  });

  test('el nivel nunca sube por encima de los hechos; sin firma se dice', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, PASA);
    rehacerSinFirma(dir, (j) => { j.evidencia.garantia = 'G3'; });
    const { codigo, j } = await datosDe(dir, sinClave());
    assert.equal(codigo, 1, JSON.stringify(j));
    assert.equal(j.ok, true);
    assert.deepEqual(j.garantia, { registrada: 'G3', mostrada: 'G1' });
    assert.match(j.texto, /El registro dice G3/);
    assert.match(j.texto, /encadenada, no firmada/);
    assert.match(j.texto, /no se puede detectar si se borraron/);
    assert.doesNotMatch(seccion(j.texto, 'Resumen'), /G3/);
  });

  test('un registro anterior sin nivel: no registrada', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, PASA);
    rehacerSinFirma(dir, (j) => { j.evidencia.version = 1; j.evidencia.garantia = 'G2'; delete j.evidencia.honestidad; });
    const { j } = await datosDe(dir, sinClave());
    assert.deepEqual(j.garantia, { registrada: null, mostrada: null });
    assert.match(j.texto, /no registrada/);
    assert.match(j.texto, /no se puede saber/);
  });
});

describe('honestidad y privacidad (CA-006, CA-007, CA-008)', () => {
  test('con el proveedor de pruebas, la marca es la primera línea y el atajo se lista', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, PASA, { modelos: [{ proveedor: 'stub', modelo: 'doble', llamadas: 1 }] });
    const { j } = await datosDe(dir, home);
    assert.ok(j.texto.split('\n')[0].includes(MARCA_SIN_MODELO_REAL), j.texto.split('\n')[0]);
    assert.equal(j.sinModeloReal, true);
    assert.equal(j.garantia.mostrada, 'G0');
    assert.match(seccion(j.texto, 'Cuánto vale este resultado'), /proveedor de pruebas/);
    assert.match(j.texto, /nunca se comparó con una factura/);
    assert.doesNotMatch(j.texto, PROHIBIDAS);
  });

  test('sin salida, motivos, secretos, rutas, correo ni usuario del sistema; el texto del proyecto no rompe el documento', async () => {
    const { dir, home } = nuevo();
    const secreto = `ghp_${'a1B2'.repeat(9)}`;
    registrar(dir, home, {
      ...PASA,
      comando: 'node C:\\Users\\Persona Apellido\\proyecto\\correr.js',
      motivo: 'MOTIVO-CENTINELA', salida: 'SALIDA-CENTINELA', avisos: ['AVISO-CENTINELA'],
      puertas: { declaradas: [{ nombre: 'x\n## Resumen `falso`', comando: 'COMANDO-PUERTA' }, { nombre: secreto, comando: 'y' }], resultados: [] },
      veredicto: 'falla',
    });
    rehacerSinFirma(dir, (j) => {
      j.evidencia.aprobador = { nombre: 'Ana Revisora', email: 'ana@ejemplo.test', usuarioSO: 'USUARIO-CENTINELA', cuando: '2026-12-01T10:00:00Z' };
      j.evidencia.spec = { id: '2026-12-01-algo', sha256: 'a'.repeat(64), aprobacion: 'verificada' };
    });
    const { j } = await datosDe(dir, sinClave());
    const todo = JSON.stringify(j);
    for (const nunca of ['MOTIVO-CENTINELA', 'SALIDA-CENTINELA', 'AVISO-CENTINELA', 'COMANDO-PUERTA', 'USUARIO-CENTINELA', 'ana@ejemplo', 'Apellido', 'Users', secreto]) {
      assert.ok(!todo.includes(nunca), `aparece ${nunca}`);
    }
    assert.match(j.texto, /Ana Revisora/);
    assert.equal(j.texto.match(/^## Resumen/gm)?.length, 1);

    const p = nuevo();
    registrar(p.dir, p.home, { ...PASA, comando: 'cat /home/persona/clave' });
    assert.doesNotMatch((await datosDe(p.dir, p.home)).j.texto, /persona\/clave/);
  });
});

describe('guardar y solo lectura (CA-001, CA-009, CA-010)', () => {
  test('mismo texto dos veces, cadena intacta, guarda sin sobrescribir un archivo distinto', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, PASA);
    const { id } = registrar(dir, home, { ...PASA, veredicto: 'falla', codigoPruebas: 1 });
    const carpeta = join(dir, '.sdd', 'verificaciones');
    const foto = () => readdirSync(carpeta).sort().map((n) => n + readFileSync(join(carpeta, n), 'utf8')).join('');
    const antes = foto();
    const a = await datosDe(dir, home);
    const b = await datosDe(dir, home);
    assert.equal(a.j.texto, b.j.texto);
    assert.match(a.j.texto, /2 de 2/);
    assert.equal(a.j.informe.id, id, 'es la última de la cadena');
    assert.equal(a.j.resultado, 'falla');
    assert.equal(existsSync(join(dir, '.sdd', 'entregas')), false);

    const g = await datosDe(dir, home, ['--guardar']);
    assert.equal(g.codigo, 1, 'se guarda igual, pero la última verificación falla');
    assert.equal(g.j.archivo, `.sdd/entregas/entrega-${id}.md`);
    const ruta = join(dir, g.j.archivo);
    assert.equal(readFileSync(ruta, 'utf8'), `${g.j.texto}\n`);
    assert.equal((await datosDe(dir, home, ['--guardar'])).j.archivo, g.j.archivo, 'repetir con el mismo contenido no es un error');
    writeFileSync(ruta, 'retocado a mano\n');
    const r = await correr(['--informe-entrega', '--guardar', '--cwd', dir], home);
    assert.equal(r.codigo, 1);
    assert.match(r.err, /ya existe/);
    assert.equal(readFileSync(ruta, 'utf8'), 'retocado a mano\n');
    assert.equal(foto(), antes);
  });
});

describe('con la orden real (CA-001)', () => {
  test('verificar --registrar con el Docker falso y después el informe', () => {
    const base = temp('real');
    const dir = join(base, 'proyecto'); const tmp = join(base, 'tmp');
    for (const d of [join(dir, 'tests'), join(dir, '.sdd'), tmp]) mkdirSync(d, { recursive: true });
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'demo', type: 'module', scripts: { test: 'node --test' } }));
    writeFileSync(join(dir, 'tests', 'a.test.js'), 'import {test} from "node:test"; test("ok", () => {});\n');
    const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
    const env = { ...heredado, TEMP: tmp, TMP: tmp, TMPDIR: tmp, FORGE_HOME: join(base, 'home'), ANTHROPIC_API_KEY: '', OPENAI_API_KEY: '' };
    const v = spawnSync(process.execPath, [join(RAIZ, 'tests', 'fixtures', 'verificar-docker-falso.mjs'), '--cwd', dir, '--registrar', '--json'], { encoding: 'utf8', timeout: 120_000, env });
    assert.equal(v.status, 0, v.stdout + v.stderr);
    const e = spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'verificar', '--informe-entrega', '--cwd', dir, '--json'], { encoding: 'utf8', timeout: 60_000, env });
    assert.equal(e.status, 1, 'D8: sin aprobación el proceso no sale con 0\n' + e.stdout + e.stderr);
    const j = JSON.parse(e.stdout);
    assert.equal(j.resultado, 'pasa');
    assert.equal(j.garantia.mostrada, 'G1');
    assert.equal(j.informe.id, JSON.parse(v.stdout).registro.id);
    assert.doesNotMatch(j.texto, PROHIBIDAS);
    assert.ok(!j.texto.includes(base));

    // Con la spec aprobada y una verificación nueva, el proceso sí sale con 0
    aprobar(dir, join(base, 'home'));
    const v2 = spawnSync(process.execPath, [join(RAIZ, 'tests', 'fixtures', 'verificar-docker-falso.mjs'), '--cwd', dir, '--registrar', '--json'], { encoding: 'utf8', timeout: 120_000, env });
    assert.equal(v2.status, 0, v2.stdout + v2.stderr);
    const e2 = spawnSync(process.execPath, [join(RAIZ, 'cli', 'index.js'), 'verificar', '--informe-entrega', '--cwd', dir, '--json'], { encoding: 'utf8', timeout: 60_000, env });
    assert.equal(e2.status, 0, e2.stdout + e2.stderr);
  });
});

describe('código de salida: solo 0 si lo registrado permite entregar (spec 2026-12-06, D8)', () => {
  test('pasa y con aprobación comprobable: 0, sin impedimentos y sin nada en errores', async () => {
    const { dir, home } = nuevo();
    aprobar(dir, home);
    registrar(dir, home, PASA);
    const r = await correr(['--informe-entrega', '--json', '--cwd', dir], home);
    assert.equal(r.codigo, 0, r.out + r.err);
    const j = JSON.parse(r.out);
    assert.equal(j.codigoSalida, 0);
    assert.deepEqual(j.impedimentos, []);
    assert.match(j.texto, /Aprobación: el registro anota una aprobación/);
    assert.equal(r.err, '');
  });

  test('pasa sin aprobación: 1, el informe sale y se guarda igual, y la orden dice por qué', async () => {
    const { dir, home } = nuevo();
    registrar(dir, home, PASA);
    const r = await correr(['--informe-entrega', '--guardar', '--cwd', dir], home);
    assert.equal(r.codigo, 1);
    assert.match(r.out, /^# Informe de entrega/);
    assert.match(r.out, /Resultado: PASÓ lo que se comprobó/);
    assert.match(r.out, /Guardado en \.sdd\/entregas\//);
    assert.match(r.err, /no se puede dar por entregad/i);
    assert.match(r.err, /aprobación/);
    assert.equal(readdirSync(join(dir, '.sdd', 'entregas')).length, 1);
    const { j } = await datosDe(dir, home);
    assert.equal(j.codigoSalida, 1);
    assert.deepEqual(j.impedimentos.map((/** @type {any} */ x) => x.clave), ['aprobacion']);
  });

  test('una aprobación solo declarada no vale', async () => {
    const { dir, home } = nuevo();
    aprobar(dir, home);
    // La spec cambia después de aprobarse: queda solo el booleano del estado
    writeFileSync(join(dir, '.sdd', 'especificaciones', 's1', 'spec.md'), '# otra cosa\n');
    registrar(dir, home, PASA);
    const { codigo, j } = await datosDe(dir, home);
    assert.equal(codigo, 1);
    assert.deepEqual(j.impedimentos.map((/** @type {any} */ x) => x.clave), ['aprobacion']);
  });

  /** @type {[string, Record<string, any>, number][]} */
  const CON_APROBACION = [
    ['pruebas que fallan', { ...PASA, veredicto: 'falla', codigoPruebas: 1 }, 1],
    ['sin pruebas', { ...PASA, veredicto: 'sin_pruebas', codigoPruebas: 5 }, 1],
    ['registro contradictorio', { ...PASA, codigoPruebas: 1 }, 1],
    ['fallo del entorno', { veredicto: 'infraestructura', comando: 'npm test' }, 4],
  ];
  for (const [nombre, datos, esperado] of CON_APROBACION) {
    test(`con aprobación y ${nombre}: sale con ${esperado}`, async () => {
      const { dir, home } = nuevo();
      aprobar(dir, home);
      registrar(dir, home, datos);
      const { codigo, j } = await datosDe(dir, home);
      assert.equal(codigo, esperado, JSON.stringify(j.impedimentos));
      assert.equal(j.codigoSalida, esperado);
      assert.deepEqual(j.impedimentos.map((/** @type {any} */ x) => x.clave), ['resultado']);
    });
  }

  test('con el proveedor de pruebas no sale con 0 aunque pase y esté aprobado', async () => {
    const { dir, home } = nuevo();
    aprobar(dir, home);
    registrar(dir, home, PASA, { modelos: [{ proveedor: 'stub', modelo: 'doble', llamadas: 1 }] });
    const { codigo, j } = await datosDe(dir, home);
    assert.equal(codigo, 1);
    assert.deepEqual(j.impedimentos.map((/** @type {any} */ x) => x.clave), ['sin-modelo-real']);
  });

  test('la referencia, la cadena de evidencia y el contrato publican la tabla', () => {
    const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), 'utf8').replace(/\r\n/g, '\n');
    for (const archivo of ['docs/referencia-cli.md', 'docs/cadena-de-evidencia.md', 'docs/contrato/LEEME.md']) {
      const t = leer(archivo);
      assert.match(t, /--informe-entrega`[^\n]*\|[^\n]*0[^\n]*aprobación/, `${archivo}: falta la fila del 0`);
      assert.match(t, /--informe-entrega`[^\n]*\|[^\n]*4[^\n]*entorno/, `${archivo}: falta la fila del 4`);
      assert.doesNotMatch(t, /código de salida no es el veredicto|0 informe generado/, `${archivo}: queda la regla antigua`);
    }
  });
});

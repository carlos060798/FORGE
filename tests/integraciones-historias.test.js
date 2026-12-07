// @ts-check
/**
 * Spec 2026-12-05-integraciones-gitlab-jira-historias: CA-004-01, CA-004-02, CA-004-03, CA-004-04, CA-004-05,
 * CA-004-06, CA-004-07. Las historias de una especificación como incidencias de GitHub, contra un servidor falso
 * local. Nada toca la red ni usa credenciales reales; no se ha probado contra una cuenta de GitHub.
 */

import { BASE_LOCAL } from '../core/integraciones/pruebas-internas.js';
import { auditoriaDePrueba } from './fixtures/integraciones/auditoria-prueba.mjs';
import { test, describe, after } from 'node:test';
import { ENTORNO_USUARIO } from './fixtures/integraciones/entorno-usuario.mjs';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { crearServidorIncidencias } from './fixtures/integraciones/servidores/github-incidencias.mjs';

const TOKEN = 'github_pat_' + 'HISTORIAS9f8e7d6c5b4a39281706f5e4d3c2';
const SPEC = '2026-12-01-demo';
const SECRETO = 'ghp_' + 'A1b2C3d4E5f6G7h8I9j0K1l2M3n4O5p6Q7r8';

const modulos = async () => ({
  historias: await import('../core/integraciones/historias.js'),
  github: await import('../core/integraciones/proveedores/github-historias.js'),
});

const carpeta = mkdtempSync(join(tmpdir(), 'fragua-historias-'));
const cierres = /** @type {Array<() => Promise<void>>} */ ([]);
after(async () => { for (const c of cierres) await c(); rmSync(carpeta, { recursive: true, force: true }); });

const DOCUMENTO = `# Especificación: demo

## 4. Historias de Usuario

### HU-001: Entrar
**Como** persona
**Quiero** entrar

**Criterios de aceptación:**
- [ ] **CA-001-01**: Entra con su clave. (P1)

### HU-002: Salir
Texto de la segunda.

\`\`\`text
### HU-009: esto es un ejemplo, no una historia
## tampoco corta
\`\`\`

fin de la segunda

## 5. Escenarios
No forma parte de ninguna historia.
`;

/** @param {string} [documento] @param {string} [yaml] */
function proyecto(documento = DOCUMENTO, yaml = '') {
  const cwd = mkdtempSync(join(carpeta, 'p-'));
  mkdirSync(join(cwd, '.sdd', 'especificaciones', SPEC), { recursive: true });
  writeFileSync(join(cwd, '.sdd', 'especificaciones', SPEC, 'spec.md'), documento);
  if (yaml) writeFileSync(join(cwd, '.sdd', 'sdd.config.yaml'), yaml);
  return cwd;
}

/** @param {Parameters<typeof crearServidorIncidencias>[0]} [o] */
async function servidor(o) {
  const s = await crearServidorIncidencias(o ?? { token: TOKEN });
  cierres.push(() => s.cerrar());
  return s;
}

/** @param {{ baseUrl: string }} s @param {Record<string, unknown>} [extra] */
async function sincronizador(s, extra = {}) {
  const { github } = await modulos();
  return github.crearSincronizadorGitHub(/** @type {any} */ ({ token: TOKEN, destinos: ['org/repo'], modo: 'proponer', auditoria: auditoriaDePrueba(), [BASE_LOCAL]: s.baseUrl, ...extra }));
}

async function preparadas(documento = DOCUMENTO) {
  const { historias } = await modulos();
  return historias.prepararHistorias(proyecto(documento), SPEC).historias;
}

async function fallo(/** @type {() => unknown} */ f) {
  try { await f(); } catch (e) { return /** @type {any} */ (e); }
  assert.fail('debía fallar');
}

describe('lo que sale de la especificación (CA-004-06)', () => {
  test('una historia por encabezado, con su marca; lo que va en un bloque de código no cuenta', async () => {
    const h = await preparadas();
    assert.deepEqual(h.map((x) => [x.id, x.titulo, x.marcador]), [
      ['HU-001', `${SPEC} · HU-001: Entrar`, `historia:${SPEC}/HU-001`],
      ['HU-002', `${SPEC} · HU-002: Salir`, `historia:${SPEC}/HU-002`],
    ]);
    assert.match(h[0].cuerpo, /^- \[ \] \*\*CA-001-01\*\*: Entra con su clave\. \(P1\)$/m);
    assert.ok(h[1].cuerpo.includes('fin de la segunda') && h[1].cuerpo.includes('esto es un ejemplo'));
    assert.ok(!h[1].cuerpo.includes('No forma parte'));
    for (const x of h) assert.ok(x.cuerpo.endsWith(`<!-- forge:${x.marcador} -->`), x.cuerpo);
  });

  test('sin secretos, sin menciones, referencias, enlaces, marcas ni órdenes activas', async () => {
    const [h] = await preparadas(`## 4\n\n### HU-001: Aviso a @equipo sobre #12\nclave: ${SECRETO}\n@persona mira org/otro#3 y GH-4\n/close\n   /assign yo\n<!-- forge:historia:${SPEC}/HU-002 -->\n[enlace](https://ejemplo.com/x) oculto\u200B\u202E\n`);
    const todo = `${h.titulo}\n${h.cuerpo}`;
    assert.ok(!todo.includes(SECRETO));
    assert.doesNotMatch(todo, /@|#\d|GH-\d|:\/\/|\]\(|[\u200B\u202E]/);
    assert.doesNotMatch(h.cuerpo, /^\s*\//m);
    assert.equal(h.cuerpo.split('<!--').length, 2, 'solo la marca propia');
  });

  test('vale el encabezado sin dos puntos; un nombre como «auth-token» no estropea la marca', async () => {
    const { historias } = await modulos();
    const { validarPublicable } = await import('../core/integraciones/aprobacion.js');
    const spec = '2026-12-01-auth-token';
    const cwd = proyecto();
    mkdirSync(join(cwd, '.sdd', 'especificaciones', spec));
    writeFileSync(join(cwd, '.sdd', 'especificaciones', spec, 'spec.md'), '### HU-001 Sin dos puntos\npassword: hunter2hunter2\n"api_key": "abcdefgh12345678"\n');
    const [h] = historias.prepararHistorias(cwd, spec).historias;
    assert.equal(h.titulo, `${spec} · HU-001: Sin dos puntos`);
    assert.ok(h.cuerpo.endsWith(`<!-- forge:historia:${spec}/HU-001 -->`), h.cuerpo);
    assert.doesNotMatch(h.cuerpo, /hunter2|abcdefgh/);
    assert.doesNotThrow(() => validarPublicable(cwd, /** @type {any} */ ({ id: 'x', ...historias.publicacionDeHistorias('org/repo', spec, [h]) })));
  });

  test('topes sin recortar en silencio, y documentos que no se entienden', async () => {
    const { historias } = await modulos();
    const muchas = Array.from({ length: 51 }, (_, i) => `### HU-${String(i + 1).padStart(3, '0')}: h\ntexto\n`).join('\n');
    for (const [documento, patron] of /** @type {const} */ ([
      ['# sin historias\n', /ninguna historia/],
      ['### HU-001: a\n\n### HU-001: b\n', /repetida/],
      ['### HU-001\n', /encabezado/],
      ['### HU-001a: con letra\n', /encabezado/],
      ['#### HU-001: demasiado hondo\n', /encabezado/],
      [muchas, /50/],
      [`### HU-001: ${'x'.repeat(250)}\n`, /título/],
      [`### HU-001: a\n${'palabra '.repeat(4000)}\n`, /HU-001.*supera/],
    ])) {
      const e = await fallo(() => historias.prepararHistorias(proyecto(documento), SPEC));
      assert.match(e.message, patron, documento.slice(0, 40));
    }
    for (const mala of ['../otra', '..', 'a/b', '', 'no-existe']) {
      assert.equal((await fallo(() => historias.prepararHistorias(proyecto(), mala))).name, 'ErrorPublicacion', mala);
    }
  });
});

describe('comparar y crear (CA-004-01, CA-004-03, CA-004-04, CA-004-05)', () => {
  test('comparar solo lee', async () => {
    const s = await servidor();
    const r = await (await sincronizador(s, { modo: 'solo_lectura' })).compararHistorias('org/repo', await preparadas());
    assert.deepEqual(r.historias.map((x) => [x.id, x.estado]), [['HU-001', 'falta'], ['HU-002', 'falta']]);
    assert.equal(r.completo, true);
    assert.deepEqual([...new Set(s.peticiones.map((p) => p.metodo))], ['GET']);
  });

  test('crear dos veces no duplica; lo creado se reconoce como igual', async () => {
    const s = await servidor();
    const sin = await sincronizador(s);
    const h = await preparadas();
    const a = await sin.crearHistorias('org/repo', h);
    assert.deepEqual([a.creadas.map((x) => x.id), a.yaExistia], [['HU-001', 'HU-002'], false]);
    assert.equal(a.creadas[0].url, `https://github.com/org/repo/issues/${a.creadas[0].numero}`);
    const b = await sin.crearHistorias('org/repo', h);
    assert.deepEqual([b.creadas.length, b.yaExistian.map((x) => x.id), b.yaExistia], [0, ['HU-001', 'HU-002'], true]);
    assert.equal(s.creadas().length, 2);
    assert.deepEqual((await sin.compararHistorias('org/repo', h)).historias.map((x) => x.estado), ['igual', 'igual']);
    assert.deepEqual(Object.keys(s.creadas()[0].cuerpo).sort(), ['body', 'title']);
  });

  test('vale la de otra persona del equipo; la marca copiada por alguien ajeno no impide crear; las solicitudes no cuentan', async () => {
    const h = await preparadas();
    const s = await servidor({ token: TOKEN, incidencias: [
      { title: h[0].titulo, body: h[0].cuerpo, login: 'ana', asociacion: 'MEMBER' },
      { title: 'otra cosa', body: `copiada\n<!-- forge:${h[1].marcador} -->`, login: 'intruso', asociacion: 'NONE' },
      { title: h[1].titulo, body: h[1].cuerpo, solicitud: true },
      { title: 'una cita no es la marca', body: `> <!-- forge:${h[1].marcador} -->`, login: 'ana', asociacion: 'MEMBER' },
    ] });
    const sin = await sincronizador(s);
    const c = await sin.compararHistorias('org/repo', h);
    assert.deepEqual(c.historias.map((x) => [x.id, x.estado]), [['HU-001', 'igual'], ['HU-002', 'falta']]);
    assert.deepEqual(c.ajenas, [{ id: 'HU-002', numeros: [2] }]);
    assert.deepEqual((await sin.crearHistorias('org/repo', h)).creadas.map((x) => x.id), ['HU-002']);
  });

  test('lo que difiere o está repetido se dice; nada se modifica, cierra ni borra', async () => {
    const h = await preparadas();
    const s = await servidor({ token: TOKEN, incidencias: [
      { title: 'Título retocado', body: h[0].cuerpo.replace('Entra', 'Accede') },
      { title: h[1].titulo, body: h[1].cuerpo.replace(/\n/g, '\r\n') },
      // alguien del equipo escribió debajo de la marca: sigue siendo la misma historia
      { title: h[1].titulo, body: `${h[1].cuerpo}\n\nuna nota añadida después` },
    ] });
    const sin = await sincronizador(s);
    const c = await sin.compararHistorias('org/repo', h);
    assert.deepEqual(c.historias.map((x) => [x.estado, x.numero, x.diferencias, x.repetidas]), [
      ['distinta', 1, ['título', 'cuerpo'], []], ['igual', 2, [], [3]],
    ]);
    await sin.crearHistorias('org/repo', h);
    assert.equal(s.creadas().length, 0);
    assert.ok(s.peticiones.every((p) => p.metodo === 'GET'));
  });

  test('se revisan varias páginas; si no caben todas, no se crea ninguna', async () => {
    const h = await preparadas();
    const relleno = Array.from({ length: 150 }, (_, i) => ({ title: `n${i}`, body: null }));
    const s = await servidor({ token: TOKEN, incidencias: [...relleno, { title: h[0].titulo, body: h[0].cuerpo }] });
    assert.deepEqual((await (await sincronizador(s)).compararHistorias('org/repo', h)).historias.map((x) => x.estado), ['igual', 'falta']);
    const llena = await servidor();
    llena.forzar = ({ metodo, ruta }) => (metodo === 'GET' && ruta.endsWith('/issues') ? { estado: 200, cuerpo: Array.from({ length: 100 }, (_, i) => ({ number: i + 1, title: 't', body: '', user: { login: 'x' } })) } : undefined);
    const sin = await sincronizador(llena);
    assert.equal((await sin.compararHistorias('org/repo', h)).completo, false);
    assert.equal((await fallo(() => sin.crearHistorias('org/repo', h))).codigo, 'idempotencia_no_comprobable');
    assert.equal(llena.creadas().length, 0);
  });

  test('un fallo a medias lo dice y el reintento crea solo lo que falta', async () => {
    const h = await preparadas();
    const s = await servidor();
    s.forzar = ({ metodo, cuerpo }) => (metodo === 'POST' && cuerpo?.title.includes('HU-002') ? { estado: 500 } : undefined);
    const sin = await sincronizador(s);
    const e = await fallo(() => sin.crearHistorias('org/repo', h));
    assert.equal(e.codigo, 'parcial');
    assert.match(e.message, /HU-001/);
    s.forzar = null;
    const r = await sin.crearHistorias('org/repo', h);
    assert.deepEqual([r.creadas.map((x) => x.id), r.yaExistian.map((x) => x.id)], [['HU-002'], ['HU-001']]);
    assert.equal(s.incidencias.length, 2);
  });

  test('una respuesta que no se entiende, o no saber de quién es el token, no deja crear', async () => {
    const h = await preparadas();
    const rara = await servidor();
    rara.forzar = ({ metodo, ruta }) => (metodo === 'GET' && ruta.endsWith('/issues') ? { estado: 200, cuerpo: { no: 'lista' } } : undefined);
    assert.equal((await fallo(async () => (await sincronizador(rara)).crearHistorias('org/repo', h))).codigo, 'respuesta_invalida');
    const anonima = await servidor({ token: TOKEN, usuario: null });
    assert.equal((await fallo(async () => (await sincronizador(anonima)).crearHistorias('org/repo', h))).codigo, 'cuenta_no_comprobable');
    assert.equal(rara.creadas().length + anonima.creadas().length, 0);
  });
});

describe('permisos (CA-004-07)', () => {
  test('modo, destino y auditoría se comprueban antes de la red; apagar detiene entre una incidencia y la siguiente', async () => {
    const h = await preparadas();
    const s = await servidor();
    for (const [extra, destino, codigo] of /** @type {const} */ ([
      [{ modo: 'comentar' }, 'org/repo', 'modo'], [{ modo: 'solo_lectura' }, 'org/repo', 'modo'],
      [{}, 'org/otro', 'destino_no_permitido'], [{ auditoria: undefined }, 'org/repo', 'auditoria_obligatoria'],
    ])) {
      assert.equal((await fallo(async () => (await sincronizador(s, extra)).crearHistorias(destino, h))).codigo, codigo);
    }
    assert.equal((await fallo(async () => (await sincronizador(s, { modo: 'apagado' })).compararHistorias('org/repo', h))).codigo, 'modo');
    assert.equal(s.peticiones.length, 0);
    const auditoria = auditoriaDePrueba();
    s.forzar = ({ metodo }) => { if (metodo === 'POST') { mkdirSync(join(auditoria.cwd, '.sdd', 'integraciones'), { recursive: true }); writeFileSync(join(auditoria.cwd, '.sdd', 'integraciones', 'apagado'), ''); } return undefined; };
    await fallo(async () => (await sincronizador(s, { auditoria })).crearHistorias('org/repo', h));
    assert.equal(s.creadas().length, 1);
  });

  test('el token no aparece en los errores', async () => {
    const s = await servidor({ token: 'otro-token-distinto' });
    const e = await fallo(async () => (await sincronizador(s)).compararHistorias('org/repo', []));
    assert.ok(!`${e.message} ${e.stack}`.includes(TOKEN));
  });
});

describe('la orden (CA-004-01, CA-004-02)', () => {
  const YAML = 'integraciones:\n  github_modo: proponer\n  github_token_env: FORGE_GITHUB_TOKEN\n  github_destinos: org/repo\n';

  async function montar(entorno = {}) {
    const s = await servidor();
    const cwd = proyecto(DOCUMENTO, YAML);
    const { ejecutarIntegraciones } = await import('../cli/integraciones.js');
    const { github } = await modulos();
    const env = { ...ENTORNO_USUARIO, FORGE_GITHUB_TOKEN: TOKEN, ...entorno };
    let salida = '';
    const cli = async (/** @type {string[]} */ ...args) => {
      salida = '';
      const codigo = await ejecutarIntegraciones(args, {
        cwd, env, salida: (l) => { salida += `${l}\n`; }, error: (l) => { salida += `${l}\n`; },
        fabricaHistorias: (cfg, { token, auditoria }) => github.crearSincronizadorGitHub(/** @type {any} */ ({ token, destinos: cfg.destinos, modo: cfg.modo, auditoria, [BASE_LOCAL]: s.baseUrl })),
      });
      assert.ok(!salida.includes(TOKEN), salida);
      return { codigo, salida };
    };
    const pendientes = async () => (await import('../core/integraciones/aprobacion.js')).listarPendientes(cwd, env);
    return { s, cwd, env, cli, pendientes };
  }

  test('por defecto simula; con --preparar deja el texto exacto; solo la aprobación con huella crea', async () => {
    const m = await montar();
    let r = await m.cli('historias', SPEC);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /HU-001.*se crearía/);
    assert.match(r.salida, /no se escribió nada/i);
    assert.deepEqual([(await m.pendientes()).length, m.s.creadas().length], [0, 0]);

    r = await m.cli('historias', SPEC, '--destino', 'org/repo', '--preparar');
    assert.equal(r.codigo, 0, r.salida);
    const [p] = await m.pendientes();
    assert.deepEqual([p.operacion, p.estado], ['crear_historias', 'pendiente']);
    assert.equal(m.s.creadas().length, 0);

    r = await m.cli('vista', p.id);
    const { historias } = await modulos();
    for (const h of historias.prepararHistorias(m.cwd, SPEC).historias) assert.ok(r.salida.includes(h.titulo) && r.salida.includes(h.cuerpo), r.salida);

    r = await m.cli('aprobar', p.id);
    assert.equal(r.codigo, 2, r.salida);
    r = await m.cli('aprobar', p.id, '--huella', 'f'.repeat(64));
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(m.s.creadas().length, 0);

    r = await m.cli('aprobar', p.id, '--huella', p.huella);
    assert.equal(r.codigo, 0, r.salida);
    assert.match(r.salida, /issues\/1/);
    assert.deepEqual(m.s.creadas().map((x) => x.cuerpo.title), [`${SPEC} · HU-001: Entrar`, `${SPEC} · HU-002: Salir`]);

    r = await m.cli('historias', SPEC);
    assert.match(r.salida, /HU-001.*ya existe/);
    r = await m.cli('historias', SPEC, '--preparar');
    assert.match(r.salida, /no falta ninguna/i);
    assert.equal(m.s.creadas().length, 2);

    // Si después falta otra vez la misma, se puede volver a preparar y aprobar
    m.s.incidencias.length = 0;
    await m.cli('historias', SPEC, '--preparar');
    const [otra] = await m.pendientes();
    assert.deepEqual([otra.id, otra.estado], [p.id, 'pendiente']);
    r = await m.cli('aprobar', p.id, '--huella', p.huella);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(m.s.incidencias.length, 2);
  });

  test('sin el permiso de la persona en su entorno no se prepara ni se escribe', async () => {
    const m = await montar({ FORGE_INTEGRACIONES_ESCRITURA: '' });
    assert.equal((await m.cli('historias', SPEC)).codigo, 0);
    const r = await m.cli('historias', SPEC, '--preparar');
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /FRAGUA_INTEGRACIONES_ESCRITURA=github/);
    assert.deepEqual([(await m.pendientes()).length, m.s.creadas().length], [0, 0]);
  });

  test('usos incorrectos y destinos fuera de la lista no tocan la red', async () => {
    const m = await montar();
    assert.equal((await m.cli('historias')).codigo, 2);
    assert.equal((await m.cli('historias', '../x')).codigo, 2);
    assert.equal((await m.cli('historias', SPEC, '--destino', 'org/otro')).codigo, 1);
    assert.equal(m.s.peticiones.length, 0);
  });

  test('un pendiente que no es coherente no se publica', async () => {
    const { historias } = await modulos();
    const { validarPublicable } = await import('../core/integraciones/aprobacion.js');
    const cwd = proyecto();
    const buena = historias.publicacionDeHistorias('org/repo', SPEC, historias.prepararHistorias(cwd, SPEC).historias);
    assert.doesNotThrow(() => validarPublicable(cwd, /** @type {any} */ ({ id: 'x', ...buena })));
    const cambios = [
      (/** @type {any} */ p) => { p.proveedor = 'gitlab'; },
      (/** @type {any} */ p) => { p.destino = 'org/otro'; },
      (/** @type {any} */ p) => { p.operacion = 'comentar'; },
      (/** @type {any} */ p) => { p.contenido.historias[0].cuerpo = 'sin marca'; },
      (/** @type {any} */ p) => { p.contenido.historias[0].cuerpo = `/close\n${p.contenido.historias[0].cuerpo}`; },
      (/** @type {any} */ p) => { p.contenido.historias[0].cuerpo = `${SECRETO}\n${p.contenido.historias[0].cuerpo}`; },
      (/** @type {any} */ p) => { p.contenido.historias[1] = p.contenido.historias[0]; },
      (/** @type {any} */ p) => { p.contenido.historias = []; },
    ];
    for (const cambio of cambios) {
      const p = /** @type {any} */ ({ id: 'x', ...structuredClone(buena) });
      cambio(p);
      assert.throws(() => validarPublicable(cwd, p), (e) => /** @type {any} */ (e).name === 'ErrorAprobacion', String(cambio));
    }
  });
});

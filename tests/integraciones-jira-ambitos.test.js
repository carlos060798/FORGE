// @ts-check
/**
 * Spec 2026-12-05-integraciones-gitlab-jira-historias: CA-003-01, CA-003-02, CA-003-03, CA-003-04, CA-003-05,
 * CA-003-06. Tokens de API de Jira limitados por permisos («con ámbitos»), contra el servidor falso local y
 * contra un cliente HTTP de prueba. Nada toca la red: la forma de las respuestas sale de la documentación de
 * Atlassian y no se ha comprobado contra una cuenta real.
 */

import { BASE_LOCAL } from '../core/integraciones/pruebas-internas.js';
import { auditoriaDePrueba } from './fixtures/integraciones/auditoria-prueba.mjs';
import { test, describe, after, beforeEach } from 'node:test';
import './fixtures/integraciones/entorno-usuario.mjs';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { crearProveedorJira } from '../core/integraciones/proveedores/jira.js';
import { adfParrafo, crearServidorJiraFalso } from './fixtures/integraciones/servidores/jira.mjs';
import { ErrorConfigIntegraciones, interpretarIntegraciones, leerToken, leerUsuario } from '../core/integraciones/config.js';
import { diagnosticarIntegraciones } from '../core/integraciones/doctor.js';
import { fabricaPorDefecto } from '../cli/integraciones.js';
import { pedir } from '../core/integraciones/http.js';
import { escribirConfig } from './fixtures/integraciones/estado-ciclo.mjs';

const USUARIO = 'forge-bot@ejemplo.com';
const TOKEN = 'ATSTT3xFfGF0' + 'ZZcentinelaAcotado9876543210abcdef';
const BASE64 = Buffer.from(`${USUARIO}:${TOKEN}`, 'utf8').toString('base64');
const SITIO = 'ejemplo.atlassian.net';
const ENTRADA = 'api.atlassian.com';
const ID = '11111111-2222-4333-8444-555555555555';
const ENV = { FRAGUA_INTEGRACIONES_HOSTS: SITIO };

const TICKETS = () => ({ 'ABC-1': { summary: 'Un ticket', description: adfParrafo('cuerpo'), labels: [], comments: [] } });
const srv = await crearServidorJiraFalso({ usuario: USUARIO, token: TOKEN, tickets: TICKETS(), cloudId: ID });
const carpeta = mkdtempSync(join(tmpdir(), 'fragua-jira-ambitos-'));
after(async () => { await srv.cerrar(); rmSync(carpeta, { recursive: true, force: true }); });
beforeEach(() => {
  srv.peticiones.length = 0;
  srv.forzar = null;
  for (const k of Object.keys(srv.tickets)) delete srv.tickets[k];
  Object.assign(srv.tickets, TICKETS());
});

const sinEspera = (/** @type {any} */ o) => pedir({ ...o, _esperar: async () => {} });

/** @param {Record<string, unknown>} [extra] */
const local = (extra = {}) => crearProveedorJira(/** @type {any} */ ({
  modo: 'comentar', auditoria: auditoriaDePrueba(), sitio: SITIO, usuario: USUARIO, token: TOKEN, destinos: ['ABC'],
  conAmbitos: true, http: sinEspera, [BASE_LOCAL]: srv.baseUrl, ...extra,
}));

/** Cliente HTTP de prueba: anota cada petición y responde lo que se le diga. @param {(o: any) => { estado: number, texto: string }} responder */
function espia(responder) {
  /** @type {any[]} */
  const vistas = [];
  const http = async (/** @type {any} */ o) => {
    vistas.push(o);
    const r = responder(o);
    return { estado: r.estado, ok: r.estado >= 200 && r.estado < 300, cabeceras: {}, texto: r.texto, intentos: 1 };
  };
  return { http, vistas };
}

const TICKET = JSON.stringify({ key: 'ABC-1', fields: { summary: 's', description: null, labels: [] } });
const SIN_COMENTARIOS = JSON.stringify({ startAt: 0, maxResults: 100, total: 0, comments: [] });
/** @param {{ estado: number, texto: string }} identificador */
const plataforma = (identificador) => (/** @type {any} */ o) => {
  if (o.ruta === '/_edge/tenant_info') return identificador;
  return { estado: 200, texto: o.ruta.includes('/comment') ? SIN_COMENTARIOS : TICKET };
};
/** @param {(o: any) => { estado: number, texto: string }} responder @param {Record<string, unknown>} [extra] */
const remoto = (responder, extra = {}) => {
  const e = espia(responder);
  const p = crearProveedorJira(/** @type {any} */ ({ modo: 'comentar', auditoria: auditoriaDePrueba(), sitio: SITIO, usuario: USUARIO, token: TOKEN, destinos: ['ABC'], conAmbitos: true, env: ENV, http: e.http, ...extra }));
  return { p, vistas: e.vistas };
};

async function fallo(/** @type {Promise<unknown>} */ promesa) {
  try { await promesa; } catch (e) { return /** @type {any} */ (e); }
  assert.fail('debía fallar');
}

function sinSecretos(/** @type {any} */ e) {
  const t = `${e?.message} ${e?.stack}`;
  assert.ok(!t.includes(TOKEN) && !t.includes(BASE64) && !t.includes(USUARIO), t);
}

describe('a dónde viaja cada cosa (CA-003-02)', () => {
  test('el identificador se pide sin credenciales al sitio autorizado; las credenciales, solo a la entrada de Atlassian', async () => {
    const { p, vistas } = remoto(plataforma({ estado: 200, texto: JSON.stringify({ cloudId: ID }) }));
    await p.leerElemento('ABC-1');
    await p.leerElemento('ABC-1');
    const [primera, ...resto] = vistas;
    assert.deepEqual([primera.host, primera.ruta, primera.metodo, primera.permitidos], [SITIO, '/_edge/tenant_info', 'GET', [SITIO]]);
    assert.deepEqual(Object.keys(primera.cabeceras).map((k) => k.toLowerCase()), ['accept']);
    assert.equal(resto.length, 4, 'el identificador se pregunta una sola vez');
    for (const v of resto) {
      assert.deepEqual([v.host, v.permitidos], [ENTRADA, [ENTRADA]]);
      assert.ok(v.ruta.startsWith(`/ex/jira/${ID}/rest/api/3/issue/ABC-1`), v.ruta);
      assert.equal(v.cabeceras.Authorization, `Basic ${BASE64}`);
    }
  });

  test('la URL que se enseña sigue siendo la del sitio', async () => {
    const e = await local({ modo: 'solo_lectura' }).leerElemento('ABC-1');
    assert.equal(/** @type {any} */ (e).url, `https://${SITIO}/browse/ABC-1`);
  });

  test('un sitio que la persona no autorizó: ni una petición', () => {
    const e = espia(() => ({ estado: 200, texto: '{}' }));
    assert.throws(() => crearProveedorJira({ modo: 'solo_lectura', sitio: SITIO, usuario: USUARIO, token: TOKEN, destinos: ['ABC'], conAmbitos: true, env: {}, http: e.http }), (x) => /** @type {any} */ (x).codigo === 'host_no_autorizado');
    assert.equal(e.vistas.length, 0);
  });

  test('declarar la entrada de Atlassian como sitio sigue sin admitirse: hace falta el sitio propio', async () => {
    const { p, vistas } = remoto(() => ({ estado: 200, texto: '{}' }), { sitio: ENTRADA, env: {} });
    const e = await fallo(p.leerElemento('ABC-1'));
    assert.equal(e.codigo, 'no_soportado');
    assert.match(e.message, /atlassian\.net/);
    assert.equal(vistas.length, 0);
  });
});

describe('sin identificador no viajan credenciales (CA-003-03)', () => {
  const MALAS = [
    { estado: 404, texto: '{}' }, { estado: 200, texto: 'no es json' }, { estado: 200, texto: '{}' }, { estado: 200, texto: 'null' },
    ...[12345678, '', 'corto', 'a'.repeat(65), '../../otra', `${ID}/x`, `${ID}?x=1`, `${ID} x`, `%2e%2e${ID}`].map((cloudId) => ({ estado: 200, texto: JSON.stringify({ cloudId }) })),
  ];
  test('ni al leer ni al comentar', async () => {
    for (const mala of MALAS) {
      const { p, vistas } = remoto(plataforma(mala));
      for (const operacion of [() => p.leerElemento('ABC-1'), () => p.comentar('ABC-1', 'texto', { marcador: 'm1' })]) {
        const e = await fallo(operacion());
        assert.equal(e.codigo, 'sitio_sin_identificador', mala.texto);
        sinSecretos(e);
      }
      assert.deepEqual([...new Set(vistas.map((v) => v.ruta))], ['/_edge/tenant_info'], mala.texto);
      assert.equal(vistas.length, 2, 'un fallo no se recuerda como respuesta');
      assert.ok(vistas.every((v) => v.cabeceras.Authorization === undefined));
    }
  });

  test('si el cliente falla al preguntar, el error no lleva credenciales ni se publica', async () => {
    const { p } = remoto(() => { throw new Error(`corte con ${TOKEN}`); });
    const e = await fallo(p.comentar('ABC-1', 'texto', { marcador: 'm1' }));
    assert.equal(e.codigo, 'sitio_sin_identificador');
    sinSecretos(e);
  });
});

describe('publicar y diagnosticar (CA-003-04, CA-003-05)', () => {
  test('leer y comentar una sola vez, de extremo a extremo contra el servidor falso', async () => {
    const p = local();
    assert.equal(/** @type {any} */ (await p.leerElemento('ABC-1')).titulo, 'Un ticket');
    const a = await p.comentar('ABC-1', 'hola', { marcador: 'tarea-1' });
    const b = await p.comentar('ABC-1', 'hola', { marcador: 'tarea-1' });
    assert.equal(/** @type {any} */ (a).yaExistia, false);
    assert.deepEqual([/** @type {any} */ (b).yaExistia, /** @type {any} */ (b).id], [true, /** @type {any} */ (a).id]);
    assert.equal(srv.tickets['ABC-1'].comments?.length, 1);
    assert.equal(srv.peticiones.filter((x) => x.ruta === '/_edge/tenant_info').length, 1);
  });

  test('sin permiso para saber de quién es el token no se publica, y se dice cuál falta', async () => {
    for (const estado of [401, 403]) {
      srv.forzar = ({ ruta }) => (ruta.endsWith('/rest/api/3/myself') ? { estado, texto: '{}' } : undefined);
      const e = await fallo(local().comentar('ABC-1', 'hola', { marcador: 'tarea-1' }));
      assert.equal(e.codigo, 'falta_permiso', String(estado));
      assert.match(e.message, /read:jira-user/);
      sinSecretos(e);
    }
    assert.equal(srv.peticiones.filter((x) => x.metodo === 'POST').length, 0);
  });

  test('los rechazos nombran los permisos que pueden faltar', async () => {
    srv.forzar = ({ ruta }) => (ruta.includes('/rest/api/3/issue/') ? { estado: 403, texto: '{}' } : undefined);
    const e = await fallo(local({ modo: 'solo_lectura' }).leerElemento('ABC-1'));
    assert.equal(e.codigo, 'sin_permiso');
    assert.match(e.message, /read:jira-work/);
    srv.forzar = ({ ruta }) => (ruta.includes('/rest/api/3/issue/') ? { estado: 401, texto: '{}' } : undefined);
    assert.match((await fallo(local({ modo: 'solo_lectura' }).leerElemento('ABC-1'))).message, /caducad/);
  });

  test('comprobarAlcance: no se puede consultar, dice qué pide cada modo y no pregunta nada', async () => {
    const a = /** @type {any} */ (await local().comprobarAlcance());
    assert.equal(a.estado, 'no_comprobable');
    for (const ambito of ['read:jira-work', 'write:jira-work', 'read:jira-user']) assert.ok(a.motivo.includes(ambito), a.motivo);
    assert.match(a.motivo, /solo_lectura/);
    assert.equal(srv.peticiones.length, 0);
  });

  const YAML = (/** @type {string} */ extra) => `integraciones:\n  jira_modo: comentar\n  jira_sitio: ${SITIO}\n  jira_usuario_env: FORGE_JIRA_USUARIO\n  jira_token_env: FORGE_JIRA_TOKEN\n  jira_destinos: ABC\n${extra}`;

  const diagnostico = async (/** @type {string} */ extra) => {
    const cwd = mkdtempSync(join(carpeta, 'p-'));
    escribirConfig(cwd, YAML(extra));
    const env = { FORGE_HOME: process.env.FORGE_HOME, FORGE_INTEGRACIONES_ESCRITURA: 'jira', ...ENV, FORGE_JIRA_USUARIO: USUARIO, FORGE_JIRA_TOKEN: TOKEN };
    return diagnosticarIntegraciones({ cwd, env, crearProveedor: (cfg) => fabricaPorDefecto(cfg, { token: String(leerToken(cfg, env)), usuario: leerUsuario(cfg, env), env }) });
  };

  test('doctor: con el tipo declarado, dice a dónde viaja y qué permisos pide cada modo, sin problemas ni red', async () => {
    const r = await diagnostico('  jira_token_tipo: con_ambitos\n  jira_alcance: token con ámbitos read:jira-work write:jira-work read:jira-user\n');
    const t = r.lineas.map((l) => l.texto).join('\n');
    assert.match(t, /api\.atlassian\.com/);
    for (const ambito of ['read:jira-work', 'write:jira-work', 'read:jira-user']) assert.ok(t.includes(ambito), t);
    assert.equal(r.problemas, 0, t);
    assert.ok(!t.includes(TOKEN) && !t.includes(USUARIO));
    assert.equal(srv.peticiones.length, 0);
  });

  test('doctor: si el alcance habla de ámbitos y el tipo no se declaró, es un problema y dice cómo declararlo', async () => {
    const r = await diagnostico('  jira_alcance: token con ámbitos write:jira-work\n');
    assert.ok(r.lineas.some((l) => l.nivel === 'aviso' && /jira_token_tipo: con_ambitos/.test(l.texto)));
    assert.ok(r.problemas >= 1);
  });
});

describe('configuración (CA-003-01, CA-003-06)', () => {
  const base = 'integraciones:\n  jira_modo: solo_lectura\n  jira_sitio: a.atlassian.net\n  jira_usuario_env: FORGE_JIRA_USUARIO\n  jira_token_env: FORGE_JIRA_TOKEN\n  jira_destinos: ABC\n';

  test('sin declarar nada, o declarando «sin_ambitos», la configuración es la de siempre', () => {
    for (const yaml of [base, `${base}  jira_token_tipo: sin_ambitos\n`]) {
      assert.equal('tokenConAmbitos' in interpretarIntegraciones(yaml).proveedores.jira, false);
    }
  });

  test('«con_ambitos» queda anotado, y la orden construye el adaptador con él', async () => {
    const cfg = interpretarIntegraciones(`${base}  jira_token_tipo: con_ambitos\n`).proveedores.jira;
    assert.equal(cfg.tokenConAmbitos, true);
    const a = /** @type {any} */ (await fabricaPorDefecto(cfg, { token: TOKEN, usuario: USUARIO, env: { FRAGUA_INTEGRACIONES_HOSTS: 'a.atlassian.net' } }).comprobarAlcance());
    assert.match(a.motivo, /read:jira-user/);
  });

  test('un tipo que no se entiende detiene la orden y dice cuáles valen', () => {
    for (const valor of ['ambitos', 'CON_AMBITOS', 'true', 'oauth']) {
      assert.throws(() => interpretarIntegraciones(`${base}  jira_token_tipo: ${valor}\n`),
        (e) => e instanceof ErrorConfigIntegraciones && /jira_token_tipo/.test(e.message) && /sin_ambitos/.test(e.message) && /con_ambitos/.test(e.message), valor);
    }
  });

  test('sin declarar el tipo, el adaptador no pregunta ningún identificador y habla con el sitio', async () => {
    const e = espia(plataforma({ estado: 500, texto: '{}' }));
    const p = crearProveedorJira({ modo: 'solo_lectura', sitio: SITIO, usuario: USUARIO, token: TOKEN, destinos: ['ABC'], env: ENV, http: e.http });
    await p.leerElemento('ABC-1');
    assert.deepEqual([...new Set(e.vistas.map((v) => v.host))], [SITIO]);
    assert.ok(e.vistas.every((v) => v.ruta.startsWith('/rest/api/3/issue/')));
  });
});

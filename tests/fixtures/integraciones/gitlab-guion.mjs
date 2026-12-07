// @ts-check
/**
 * Guion de caracterización del adaptador de GitLab: recorre el adaptador contra el servidor FALSO y anota,
 * por escenario, lo que devuelve o el error (nombre, código, mensaje y datos) y TODAS las peticiones que hizo
 * (método, ruta y cuerpo). La anotación se compara con `gitlab-caracterizacion.json`, tomada antes de
 * repartir la fábrica en funciones: cualquier cambio de orden, de mensaje o de petición se ve.
 *
 * No toca la red: solo 127.0.0.1.
 */

import { BASE_LOCAL } from '../../../core/integraciones/pruebas-internas.js';
import { crearProveedorGitLab, ErrorGitLab, NOMBRE, PREFIJO_BORRADOR, PREFIJO_RAMA } from '../../../core/integraciones/proveedores/gitlab.js';
import { derivarMarcador } from '../../../core/integraciones/marcador.js';
import { crearServidorGitLab } from './servidores/gitlab.mjs';

const TOKEN = 'glpat-' + 'CARACTERIZA0123456789ab';
const P = 'grupo/sub/proyecto';
const Q = 'grupo/otro';

const proyectos = () => ({
  [P]: {
    incidencias: {
      7: { title: 'Título', description: 'Cuerpo', labels: ['a', 'b'], notas: [{ id: 1, body: 'uno', author: { username: 'ana' } }, { id: 2, body: 'closed', system: true }, { id: 3, body: 'dos' }] },
      8: { title: 't', description: null, notas: [{ id: 4, body: `ajeno <!-- forge:copiado -->`, author: { username: 'mal' } }] },
      9: { title: 't', description: '', notas: Array.from({ length: 600 }, (_, i) => ({ id: 100 + i, body: i === 0 ? 'mía <!-- forge:antigua -->' : `n${i}`, author: { username: 'forge-bot-ejemplo' } })) },
    },
    archivos: { 'src/existente.js': 'x' },
    ramas: ['main', 'forge/ya-existe'],
  },
  [Q]: { archived: true, ramas: ['main'] },
});

/**
 * @returns {Promise<Array<Record<string, any>>>}
 */
export async function transcribirGitLab() {
  /** @type {Array<Record<string, any>>} */
  const salida = [];
  const srv = await crearServidorGitLab({ token: TOKEN, porPagina: 100, proyectos: proyectos() });
  /** @type {any[]} */
  let auditado = [];
  const auditoria = () => /** @type {any} */ ({
    comprobarInterruptor: () => { auditado.push('interruptor'); },
    ejecutar: async ({ proveedor, operacion, destino, accion }) => { auditado.push(`${proveedor}:${operacion}:${destino}`); return accion(); },
  });
  const crear = (extra = {}) => crearProveedorGitLab(/** @type {any} */ ({ token: TOKEN, destinos: [P, Q], modo: 'proponer', auditoria: auditoria(), [BASE_LOCAL]: srv.baseUrl, _esperar: async () => {}, ...extra }));
  const limpiar = (/** @type {unknown} */ v) => JSON.parse(JSON.stringify(v ?? null).replace(/127\.0\.0\.1:\d+/g, 'LOCAL').split(TOKEN).join('<TOKEN>'));

  /** @param {string} nombre @param {() => unknown} accion @param {Array<[(m: string, r: string) => boolean, number, any?, Record<string, string>?, string?]>} [fallos] */
  async function anotar(nombre, accion, fallos = []) {
    srv.peticiones.length = 0;
    srv.limpiarFallos();
    for (const f of fallos) srv.fallar(...f);
    auditado = [];
    /** @type {Record<string, any>} */
    const entrada = { escenario: nombre };
    try {
      entrada.resultado = await accion();
    } catch (e) {
      const x = /** @type {any} */ (e);
      entrada.error = { tipo: x?.constructor?.name, nombre: x?.name, esDeGitLab: x instanceof ErrorGitLab, mensaje: x?.message, datos: { ...x } };
    }
    entrada.peticiones = srv.peticiones.map((p) => ({ metodo: p.metodo, ruta: p.ruta, ...(p.cuerpo === null ? {} : { cuerpo: p.cuerpo }), conToken: p.cabeceras['private-token'] === TOKEN, accept: p.cabeceras.accept }));
    entrada.auditoria = auditado;
    salida.push(limpiar(entrada));
  }

  try {
    // ── Construcción: qué se comprueba primero y con qué mensaje ──
    const base = { token: TOKEN, destinos: [Q], modo: 'comentar', host: 'gitlab.com', env: {} };
    const casos = {
      'sin opciones': undefined,
      'todo mal': { token: '', destinos: [], modo: 'x' },
      'token con control': { ...base, token: 'a\nb', destinos: [] },
      'destinos y modo mal': { ...base, destinos: ['solo'], modo: 'x' },
      'modo y host mal': { ...base, modo: 'x', host: '' },
      'sin host': { ...base, host: '' },
      'host ajeno': { ...base, host: 'gitlab.ajeno.example' },
      'host vetado': { ...base, host: 'localhost' },
      'baseUrl': { ...base, baseUrl: 'http://127.0.0.1:1' },
      'base local mala': { ...base, [BASE_LOCAL]: 'http://example.com' },
      'correcta': { ...base, host: 'GitLab.com' },
      'host autorizado por el usuario': { ...base, host: 'gitlab.propio.example', env: { FRAGUA_INTEGRACIONES_HOSTS: 'gitlab.propio.example' } },
    };
    for (const [nombre, o] of Object.entries(casos)) {
      await anotar(`construir: ${nombre}`, () => {
        const p = crearProveedorGitLab(/** @type {any} */ (o));
        return { claves: Object.keys(p), congelado: Object.isFrozen(p), nombre: p.nombre, aridad: [p.leerElemento.length, p.comentar.length, p.proponerCambio.length, p.comprobarAlcance.length] };
      });
    }
    await anotar('exportaciones', () => ({ NOMBRE, PREFIJO_BORRADOR, PREFIJO_RAMA, e: { ...new ErrorGitLab('c', 'm', { rama: 'r' }) } }));

    // ── leerElemento ──
    await anotar('leer: completa', () => crear().leerElemento(`${P}#7`));
    await anotar('leer: mayúsculas', () => crear().leerElemento('GRUPO/Sub/Proyecto#8'));
    await anotar('leer: paginada y cortada', async () => { const e = await crear().leerElemento(`${P}#9`); return { comentarios: e.comentarios.length, primero: e.comentarios[0], ultimo: e.comentarios.at(-1) }; });
    await anotar('leer: url ajena', () => crear().leerElemento(`${P}#7`), [[(m, r) => /issues\/7$/.test(r), 200, { iid: 7, title: 't', web_url: 'https://otro.example/x' }]]);
    await anotar('leer: apagado antes que la referencia', () => crear({ modo: 'apagado' }).leerElemento('mal'));
    await anotar('leer: referencia', () => crear().leerElemento('mal'));
    await anotar('leer: destino', () => crear().leerElemento('otro/proyecto#1'));
    for (const estado of [401, 403, 404, 500]) {
      await anotar(`leer: estado ${estado}`, () => crear().leerElemento(`${P}#7`), [[(m, r) => /issues\/7$/.test(r), estado, { message: 'x' }]]);
    }
    await anotar('leer: estado de las notas', () => crear().leerElemento(`${P}#7`), [[(m, r) => r.includes('/notes?'), 502, {}]]);
    await anotar('leer: no es JSON', () => crear().leerElemento(`${P}#7`), [[(m, r) => /issues\/7$/.test(r), 200, undefined, {}, '<html>']]);
    await anotar('leer: forma', () => crear().leerElemento(`${P}#7`), [[(m, r) => /issues\/7$/.test(r), 200, { iid: 1, title: 't' }]]);
    await anotar('leer: notas no lista', () => crear().leerElemento(`${P}#7`), [[(m, r) => r.includes('/notes?'), 200, {}]]);
    await anotar('leer: nota rara', () => crear().leerElemento(`${P}#7`), [[(m, r) => r.includes('/notes?'), 200, [{ id: 1, system: 'sí' }]]]);
    await anotar('leer: paginación rara', () => crear().leerElemento(`${P}#7`), [[(m, r) => r.includes('/notes?'), 200, [{ id: 1, body: 'x' }], { 'x-next-page': '7' }]]);

    // ── comentar ──
    const c = (/** @type {any} */ ref, /** @type {any} */ texto, /** @type {any} */ marcador, extra = {}) => () => crear(extra).comentar(ref, texto, marcador === undefined ? /** @type {any} */ (undefined) : { marcador });
    await anotar('comentar: modo antes que auditoría', c('mal', '', undefined, { modo: 'solo_lectura', auditoria: undefined }));
    await anotar('comentar: auditoría antes que referencia', c('mal', '', undefined, { auditoria: undefined }));
    await anotar('comentar: referencia antes que marcador', c('mal', '', undefined));
    await anotar('comentar: marcador antes que texto', c(`${P}#7`, '', undefined));
    await anotar('comentar: texto vacío', c(`${P}#7`, ' ', 'm'));
    await anotar('comentar: marcador ajeno en el texto', c(`${P}#7`, '<!--forge:x-->', 'm'));
    await anotar('comentar: token en el texto', c(`${P}#7`, `a ${TOKEN}`, 'm'));
    await anotar('comentar: publica', c(`${P}#7`, 'hola', 'uno'));
    await anotar('comentar: repetido', c(`${P}#7`, 'hola', 'uno'));
    await anotar('comentar: marcador copiado', async () => ({ r: await crear().comentar(`${P}#8`, 'hola', { marcador: 'copiado' }), derivado: derivarMarcador('copiado') }));
    await anotar('comentar: sin cuenta propia', c(`${P}#7`, 'hola', 'uno'), [[(m, r) => r === '/api/v4/user', 404, {}]]);
    await anotar('comentar: cortado sin la mía', c(`${P}#9`, 'hola', 'nueva'));
    await anotar('comentar: cortado con la mía', c(`${P}#9`, 'hola', 'antigua'));
    await anotar('comentar: crear 403', c(`${P}#7`, 'x', 'dos'), [[(m) => m === 'POST', 403, {}]]);
    await anotar('comentar: nota sin id', c(`${P}#7`, 'x', 'tres'), [[(m) => m === 'POST', 201, {}]]);

    // ── proponerCambio ──
    const prop = (extra = {}) => ({ destino: P, base: 'main', rama: 'forge/una', archivos: [{ ruta: 'src/existente.js', contenido: 'y' }, { ruta: 'nuevo dir/a.md', contenido: 'a' }], titulo: 'WIP: Cambio', descripcion: 'Desc', marcador: 'm1', ...extra });
    const pr = (extra = {}, opciones = {}) => () => crear(opciones).proponerCambio(/** @type {any} */ (prop(extra)));
    await anotar('proponer: modo antes que auditoría', pr({ destino: 'x' }, { modo: 'comentar', auditoria: undefined }));
    await anotar('proponer: auditoría antes que destino', pr({ destino: 'x' }, { auditoria: undefined }));
    await anotar('proponer: sin objeto', () => crear().proponerCambio(/** @type {any} */ (null)));
    await anotar('proponer: destino antes que base', pr({ destino: 'otro/x', base: '' }));
    await anotar('proponer: base antes que rama', pr({ base: '..', rama: 'main' }));
    await anotar('proponer: prefijo antes que archivos', pr({ rama: 'main', archivos: [] }));
    await anotar('proponer: forma de rama', pr({ rama: 'forge/a/b', archivos: [] }));
    await anotar('proponer: archivos antes que marcador', pr({ archivos: [], marcador: '' }));
    await anotar('proponer: archivo sin forma', pr({ archivos: [{ ruta: 'a' }] }));
    await anotar('proponer: ruta vetada', pr({ archivos: [{ ruta: '.gitlab-ci.yml', contenido: '' }] }));
    await anotar('proponer: ruta repetida', pr({ archivos: [{ ruta: 'a', contenido: '' }, { ruta: 'A', contenido: '' }] }));
    await anotar('proponer: tamaño', pr({ archivos: [{ ruta: 'a', contenido: 'x'.repeat(262145) }] }));
    await anotar('proponer: nulo', pr({ archivos: [{ ruta: 'a', contenido: '\u0000' }] }));
    await anotar('proponer: demasiados', pr({ archivos: Array.from({ length: 21 }, (_, i) => ({ ruta: `f${i}`, contenido: '' })) }));
    await anotar('proponer: marcador antes que título', pr({ marcador: '', titulo: '' }));
    await anotar('proponer: título antes que descripción', pr({ titulo: '', descripcion: 5 }));
    await anotar('proponer: título solo prefijo', pr({ titulo: '[draft] (wip)' }));
    await anotar('proponer: descripción', pr({ descripcion: 5 }));
    await anotar('proponer: token', pr({ titulo: TOKEN }));
    await anotar('proponer: completa', pr());
    await anotar('proponer: rama existe', pr({ rama: 'forge/ya-existe' }));
    await anotar('proponer: archivado', pr({ destino: Q }));
    await anotar('proponer: proyecto raro', pr(), [[(m, r) => m === 'GET' && /projects\/[^/]+$/.test(r), 200, { archived: 'no' }]]);
    await anotar('proponer: proyecto 404', pr(), [[(m, r) => m === 'GET' && /projects\/[^/]+$/.test(r), 404, {}]]);
    await anotar('proponer: base inexistente', pr({ base: 'nada' }));
    await anotar('proponer: base rara', pr(), [[(m, r) => r.endsWith('/branches/main'), 200, { name: 'otra' }]]);
    await anotar('proponer: comprobar rama 403', pr({ rama: 'forge/dos' }), [[(m, r) => r.endsWith('/branches/forge%2Fdos'), 403, {}]]);
    await anotar('proponer: archivo 500', pr({ rama: 'forge/tres' }), [[(m) => m === 'HEAD', 500]]);
    for (const estado of [400, 409, 403]) {
      await anotar(`proponer: crear rama ${estado}`, pr({ rama: 'forge/cuatro' }), [[(m, r) => m === 'POST' && r.endsWith('/branches'), estado, {}]]);
    }
    await anotar('proponer: rama creada rara', pr({ rama: 'forge/cinco' }), [[(m, r) => m === 'POST' && r.endsWith('/branches'), 201, { name: 'z' }]]);
    await anotar('proponer: commit raro', pr({ rama: 'forge/seis' }), [[(m, r) => m === 'POST' && r.endsWith('/commits'), 201, {}]]);
    await anotar('proponer: commit 500', pr({ rama: 'forge/siete' }), [[(m, r) => m === 'POST' && r.endsWith('/commits'), 500, {}]]);
    await anotar('proponer: solicitud rara', pr({ rama: 'forge/ocho' }), [[(m, r) => m === 'POST' && r.endsWith('/merge_requests'), 201, { iid: 'x' }]]);
    await anotar('proponer: solicitud 409', pr({ rama: 'forge/nueve' }), [[(m, r) => m === 'POST' && r.endsWith('/merge_requests'), 409, {}]]);
    await anotar('proponer: no borrador', pr({ rama: 'forge/diez' }), [[(m, r) => m === 'POST' && r.endsWith('/merge_requests'), 201, { iid: 4, title: 't' }]]);
    await anotar('proponer: borrador antiguo y url ajena', pr({ rama: 'forge/once', descripcion: undefined }, { parametroBorrador: 'work_in_progress' }), [[(m, r) => m === 'POST' && r.endsWith('/merge_requests'), 201, { iid: 4, title: 't', work_in_progress: true, web_url: 'https://x.example/' }]]);

    // ── comprobarAlcance ──
    await anotar('alcance: apagado', () => crear({ modo: 'apagado' }).comprobarAlcance());
    for (const modo of ['solo_lectura', 'comentar', 'proponer']) await anotar(`alcance: ${modo}`, () => crear({ modo }).comprobarAlcance());
    for (const estado of [401, 404, 403]) await anotar(`alcance: ${estado}`, () => crear().comprobarAlcance(), [[() => true, estado, {}]]);
    await anotar('alcance: forma', () => crear().comprobarAlcance(), [[() => true, 200, { scopes: [1] }]]);
    await anotar('alcance: lectura con más ámbitos', () => crear({ modo: 'solo_lectura' }).comprobarAlcance(), [[() => true, 200, { scopes: ['read_user', 'read_api', 'read_api'] }]]);

    // ── Enmascarado y errores ajenos ──
    await anotar('enmascarar: error ajeno con el token', () => crear({ http: async () => { throw new Error(`falló ${TOKEN}`); } }).leerElemento(`${P}#7`));
    await anotar('enmascarar: no es un Error', () => crear({ http: async () => { throw 'texto suelto'; } }).leerElemento(`${P}#7`));
    await anotar('enmascarar: error ajeno limpio', () => crear({ http: async () => { throw new RangeError('limpio'); } }).leerElemento(`${P}#7`));
    await anotar('enmascarar: ErrorGitLab con el token', () => crear({ http: async () => { throw new ErrorGitLab('x', `a ${TOKEN} b ${TOKEN}`); } }).leerElemento(`${P}#7`));
    await anotar('enmascarar: sin auditoría al leer', () => crear({ auditoria: undefined }).leerElemento(`${P}#8`));
  } finally {
    await srv.cerrar();
  }
  return salida;
}

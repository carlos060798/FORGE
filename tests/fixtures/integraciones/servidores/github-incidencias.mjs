// @ts-check
/**
 * Servidor FALSO de las incidencias de GitHub, para la sincronización de historias. Escucha solo en 127.0.0.1.
 * Simula la cuenta del token (`GET /user`), la lista de incidencias paginada (que, como la real, incluye las
 * solicitudes de cambio) y la creación. La forma de las respuestas sale de la documentación: no son capturas.
 * Cualquier otra petición (modificar, cerrar, borrar) queda anotada y recibe 404.
 */

import { createServer } from 'node:http';

/**
 * @typedef {{ number?: number, title: string, body: string|null, login?: string, asociacion?: string, solicitud?: boolean }} Incidencia
 * @param {{ token: string, usuario?: string|null, incidencias?: Incidencia[], repo?: string }} o
 */
export async function crearServidorIncidencias(o) {
  const repo = o.repo ?? 'org/repo';
  let siguiente = 0;
  const estado = {
    /** @type {Required<Incidencia>[]} */
    incidencias: [],
    /** @type {Array<{ metodo: string, ruta: string, consulta: string, cuerpo: any }>} */
    peticiones: [],
    /** @type {((p: { metodo: string, ruta: string, cuerpo: any }) => ({ estado: number, cuerpo?: unknown } | undefined)) | null} */
    forzar: null,
    baseUrl: '',
    /** @param {Incidencia} i */
    sembrar(i) {
      const n = i.number ?? ++siguiente;
      siguiente = Math.max(siguiente, n);
      const completa = { number: n, title: i.title, body: i.body, login: i.login ?? 'forge-bot', asociacion: i.asociacion ?? 'COLLABORATOR', solicitud: i.solicitud === true };
      estado.incidencias.push(completa);
      return completa;
    },
    creadas() { return estado.peticiones.filter((p) => p.metodo === 'POST'); },
    async cerrar() {
      servidor.closeAllConnections();
      await new Promise((r) => servidor.close(() => r(undefined)));
    },
  };
  for (const i of o.incidencias ?? []) estado.sembrar(i);

  const enJson = (/** @type {Required<Incidencia>} */ i) => ({
    number: i.number, title: i.title, body: i.body, user: { login: i.login }, author_association: i.asociacion,
    html_url: `https://github.com/${repo}/issues/${i.number}`, state: 'open', ...(i.solicitud ? { pull_request: { url: 'x' } } : {}),
  });

  const servidor = createServer((req, res) => {
    const trozos = /** @type {Buffer[]} */ ([]);
    req.on('data', (c) => trozos.push(c));
    req.on('end', () => {
      const u = new URL(req.url ?? '/', 'http://local');
      const texto = Buffer.concat(trozos).toString('utf8');
      let cuerpo;
      try { cuerpo = texto ? JSON.parse(texto) : undefined; } catch { cuerpo = undefined; }
      const metodo = req.method ?? 'GET';
      estado.peticiones.push({ metodo, ruta: u.pathname, consulta: u.search, cuerpo });
      const responder = (/** @type {number} */ codigo, /** @type {unknown} */ objeto) => {
        res.writeHead(codigo, { 'content-type': 'application/json', connection: 'close' });
        res.end(typeof objeto === 'string' ? objeto : JSON.stringify(objeto));
      };
      const f = estado.forzar?.({ metodo, ruta: u.pathname, cuerpo });
      if (f) { responder(f.estado, f.cuerpo ?? {}); return; }
      if (req.headers.authorization !== `Bearer ${o.token}`) { responder(401, { message: 'Bad credentials' }); return; }
      if (u.pathname === '/user' && metodo === 'GET') {
        if (o.usuario === null) { responder(404, {}); return; }
        responder(200, { login: o.usuario ?? 'forge-bot' });
        return;
      }
      if (u.pathname !== `/repos/${repo}/issues`) { responder(404, { message: 'Not Found' }); return; }
      if (metodo === 'GET') {
        const por = Math.min(100, Number(u.searchParams.get('per_page') ?? 30));
        const pagina = Number(u.searchParams.get('page') ?? 1);
        const orden = [...estado.incidencias].sort((a, b) => a.number - b.number);
        responder(200, orden.slice((pagina - 1) * por, pagina * por).map(enJson));
        return;
      }
      if (metodo === 'POST') {
        if (typeof cuerpo?.title !== 'string' || typeof cuerpo?.body !== 'string') { responder(422, {}); return; }
        responder(201, enJson(estado.sembrar({ title: cuerpo.title, body: cuerpo.body, login: o.usuario ?? 'forge-bot' })));
        return;
      }
      responder(404, {});
    });
  });
  await new Promise((r) => servidor.listen(0, '127.0.0.1', () => r(undefined)));
  estado.baseUrl = `http://127.0.0.1:${/** @type {any} */ (servidor.address()).port}`;
  return estado;
}

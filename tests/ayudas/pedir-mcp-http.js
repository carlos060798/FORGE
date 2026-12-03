/**
 * pedir-mcp-http.js — Cliente HTTP mínimo para las pruebas del servidor MCP por red. Siempre conecta a 127.0.0.1; las cabeceras
 * (incluidas `Host` y `Origin`) se pueden fijar a mano.
 */
import { request } from "node:http";

/**
 * @param {{ puerto: number, token: string }} servidor
 * @param {object|undefined} cuerpo
 * @param {{ cabeceras?: Record<string,string>, ruta?: string, metodo?: string, token?: string|null, crudo?: string }} [o]
 * @returns {Promise<{ estado: number, texto: string, json: any, cabeceras: import("node:http").IncomingHttpHeaders }>}
 */
export function pedirMcp(servidor, cuerpo, o = {}) {
  const datos = o.crudo ?? (cuerpo === undefined ? undefined : JSON.stringify(cuerpo));
  const cabeceras = {
    "Content-Type": "application/json",
    Accept: "application/json, text/event-stream",
    ...(o.token === null ? {} : { Authorization: `Bearer ${o.token ?? servidor.token}` }),
    ...(o.cabeceras ?? {}),
  };
  return new Promise((resolver, rechazar) => {
    const req = request({ host: "127.0.0.1", port: servidor.puerto, path: o.ruta ?? "/mcp", method: o.metodo ?? "POST", headers: cabeceras }, (res) => {
      let texto = "";
      res.setEncoding("utf8");
      res.on("data", (d) => (texto += d));
      res.on("end", () => {
        let json = null;
        try { json = JSON.parse(texto); } catch { /* vacío o no JSON */ }
        resolver({ estado: res.statusCode ?? 0, texto, json, cabeceras: res.headers });
      });
    });
    req.on("error", rechazar);
    req.end(datos);
  });
}

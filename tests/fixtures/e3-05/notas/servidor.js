// Aplicación mínima de notas (E3-05): pantalla y servidor, en memoria y sin dependencias.
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { definitiva } from "./logica.js";

const publico = new URL("./public/", import.meta.url);
const ESTATICOS = { "/": ["index.html", "text/html"], "/app.js": ["app.js", "text/javascript"] };

export function crearServidor() {
  const estudiantes = [{ documento: "10", nombre: "Ana", grado: "5" }];
  const notas = { "10": { mat: [3.0, 3.5] } };
  return createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://local");
    const json = (codigo, cuerpo) => { res.writeHead(codigo, { "content-type": "application/json" }); res.end(cuerpo === undefined ? undefined : JSON.stringify(cuerpo)); };
    if (req.method === "GET" && ESTATICOS[url.pathname]) {
      const [archivo, tipo] = ESTATICOS[url.pathname];
      res.writeHead(200, { "content-type": tipo });
      return res.end(readFileSync(new URL(archivo, publico)));
    }
    if (req.method === "GET" && url.pathname === "/api/boletin") {
      const suyas = notas[url.searchParams.get("documento")];
      return suyas ? json(200, { definitiva: definitiva(suyas.mat) }) : json(404, { error: "no existe" });
    }
    if (req.method === "GET" && url.pathname === "/api/reprobando") {
      const lista = estudiantes.filter((e) => e.grado === url.searchParams.get("grado") && definitiva(notas[e.documento].mat) < 3.5);
      return json(200, { reprobando: lista.map((e) => e.nombre) });
    }
    if (req.method === "PUT" && url.pathname === "/api/notas") {
      let texto = "";
      req.on("data", (d) => { texto += d; });
      req.on("end", () => {
        const { documento, materiaId, nota } = JSON.parse(texto);
        if (!notas[documento]?.[materiaId]) return json(400, { error: "materia desconocida" });
        notas[documento][materiaId].push(Number(nota));
        return json(204);
      });
      return undefined;
    }
    return json(404, { error: "ruta desconocida" });
  });
}

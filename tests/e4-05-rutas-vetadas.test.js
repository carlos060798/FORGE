// @ts-check
/**
 * CA-001-08 (E4-05): al leer los manifiestos del proyecto para el mensaje al modelo, una ruta vetada no llega al mensaje.
 * Cubre el cambio ea5b61ae (la lectura pasó del detector de pila a `seccionProyecto`). Sin modelo y sin red.
 */
import "./helpers-sin-residuos.js";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ejecutarRol, escribir } from "./helpers-contexto.js";
import { crearEnlace, noVerificado } from "./helpers-enlaces.js";
import { seccionProyecto } from "../core/ciclo/nodos.js";

/** Cada manifiesto y lo que de él puede llegar al mensaje. */
const CASOS = [
  { manifiesto: "package.json", texto: JSON.stringify({ type: "module", scripts: { test: "guion-marcador" }, dependencies: { "dependencia-marcador": "1" } }), llega: [/dependencia-marcador/, /guion-marcador/] },
  { manifiesto: "pyproject.toml", texto: '[project]\ndependencies = ["django", "redis"]\n', llega: [/Lenguaje: python/, /Marco: Django/, /Datos: Redis/] },
  { manifiesto: "requirements.txt", texto: "flask==3.0.0\npsycopg2==2.9.0\n", llega: [/Lenguaje: python/, /Marco: Flask/, /Datos: PostgreSQL/] },
  { manifiesto: "go.mod", texto: "module ejemplo.test/modulo-marcador\n\nrequire github.com/gofiber/fiber v2.0.0\nrequire github.com/jackc/pgx v5.0.0\n", llega: [/Lenguaje: go/, /modulo-marcador/, /Marco: Fiber/, /Datos: PostgreSQL/] },
];

const carpeta = () => realpathSync(mkdtempSync(join(tmpdir(), "vet-")));
const con = (/** @type {Record<string, string>} */ archivos) => { const d = carpeta(); escribir(d, archivos); return d; };

describe("CA-001-08: los manifiestos vetados no llegan al mensaje", () => {
  for (const { manifiesto, texto, llega } of CASOS) {
    test(`${manifiesto}: sin veto llega`, () => {
      const mensaje = seccionProyecto(con({ [manifiesto]: texto }));
      for (const re of llega) assert.match(mensaje, re);
    });

    test(`${manifiesto}: vetado no llega nada de él`, () => {
      const mensaje = seccionProyecto(con({ [manifiesto]: texto }), [manifiesto]);
      for (const re of llega) assert.doesNotMatch(mensaje, re);
    });

    for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
      test(`${manifiesto}: tampoco en el mensaje entero de ${rol}`, async () => {
        const r = await ejecutarRol(rol, con({ [manifiesto]: texto }), {}, { extra: { vetadas: [manifiesto] } });
        assert.notEqual(r.mensaje, "", "control: el rol envió un mensaje");
        for (const re of llega) assert.doesNotMatch(r.mensaje, re);
      });
    }
  }

  test("vetar un manifiesto no calla el resto", () => {
    const d = con({ "requirements.txt": "flask==3.0.0\n", "pyproject.toml": '[project]\ndependencies = ["redis"]\n' });
    const mensaje = seccionProyecto(d, ["requirements.txt"]);
    assert.match(mensaje, /Datos: Redis/);
    assert.doesNotMatch(mensaje, /Flask/);
  });

  test("un manifiesto que es un enlace a un archivo de fuera del proyecto no se lee", (t) => {
    const fuera = con({ "otro.txt": "flask==3.0.0\n" });
    const d = carpeta();
    mkdirSync(d, { recursive: true });
    if (!crearEnlace(join(fuera, "otro.txt"), join(d, "requirements.txt"), "archivo").creado) return noVerificado(t, "symlink de archivo hacia fuera del proyecto requiere privilegio de enlaces");
    assert.doesNotMatch(seccionProyecto(d), /Flask|python/);
  });
});

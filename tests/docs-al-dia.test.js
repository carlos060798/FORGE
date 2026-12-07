// @ts-check
/**
 * Spec 2026-12-02-documentacion-al-dia: lo que la documentación TIENE que decir, derivado de la tabla de perfiles y de las
 * carpetas de especificaciones (lo que no debe decir está en `docs-sin-afirmaciones-retiradas.test.js`). No comprueba que un
 * texto sea verdad: comprueba que ninguna herramienta ni ninguna especificación se haya quedado fuera.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { CLAVES_HERRAMIENTA, CLAVES_PERFIL, PERFILES } from "../core/enrutador/perfiles.js";
import { LISTA, esNoPublicable, leerLista } from "../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

/** Apartado `## …` de un documento cuyo título casa con `titulo`. @param {string} texto @param {RegExp} titulo */
function apartado(texto, titulo) {
  const trozo = texto.split(/^(?=## )/m).find((t) => titulo.test(t.split("\n")[0]));
  assert.ok(trozo, `falta el apartado ${titulo}`);
  return trozo;
}
/** Filas de tabla de un texto. @param {string} texto */
const filas = (texto) => texto.split("\n").filter((l) => l.startsWith("|"));
/** ¿Hay una fila cuya primera celda nombra la herramienta? @param {string} texto @param {string} nombre */
const hayFila = (texto, nombre) => filas(texto).some((l) => l.split("|")[1]?.includes(nombre));

const CON_HOOK = CLAVES_HERRAMIENTA.filter((c) => PERFILES[c].hooks !== null);

describe("CA-001-02: las tablas por herramienta nombran todas las que existen", () => {
  const guia = leer("docs/USO-EN-OTRAS-HERRAMIENTAS.md");

  test("guía de otras herramientas: instalación con la clave y la carpeta de skills de cada perfil", () => {
    const t = apartado(guia, /Instalar para tu herramienta/);
    for (const clave of CLAVES_PERFIL.filter((c) => c !== "claude")) {
      const fila = filas(t).find((l) => l.includes(`\`${clave}\``));
      assert.ok(fila, `falta la fila de ${clave}`);
      const carpeta = PERFILES[clave].skills.proyecto;
      if (carpeta !== null) assert.ok(fila.includes(`\`${carpeta}\``), `${clave}: la fila no nombra ${carpeta}`);
    }
  });

  test("guía de otras herramientas: cómo se empieza en cada herramienta", () => {
    const t = apartado(guia, /Cómo se invoca/);
    for (const clave of CLAVES_HERRAMIENTA.filter((c) => c !== "claude")) assert.ok(hayFila(t, PERFILES[clave].nombre), `falta ${PERFILES[clave].nombre}`);
  });

  test("guía de otras herramientas: el archivo del guardián de cada herramienta con adaptador", () => {
    const t = apartado(guia, /guardián/i);
    for (const clave of CON_HOOK.filter((c) => c !== "claude")) {
      const archivo = /** @type {{ archivo: string }} */ (PERFILES[clave].hooks).archivo;
      assert.ok(filas(t).some((l) => l.includes(PERFILES[clave].nombre) && l.includes(archivo)), `falta ${PERFILES[clave].nombre} con ${archivo}`);
    }
  });

  test("garantías: la tabla del guardián fuera de Claude Code", () => {
    const t = apartado(leer("docs/GARANTIAS-Y-LIMITES.md"), /fuera de Claude Code/);
    for (const clave of CON_HOOK) assert.ok(hayFila(t, PERFILES[clave].nombre), `falta ${PERFILES[clave].nombre}`);
  });

  test("documentos del guardián: nombran cada herramienta con adaptador", () => {
    for (const doc of ["docs/hooks.md", "docs/RELACION-CON-CLAUDE-CODE.md", "docs/SEGURIDAD-PARA-NOTECNICOS.md", "docs/limitations.md", "docs/PROBLEMAS-CONOCIDOS.md"]) {
      const t = leer(doc);
      for (const clave of CON_HOOK) {
        const nombre = PERFILES[clave].nombre.replace(/ (CLI|Code)$/, "");
        assert.ok(t.includes(nombre), `${doc} no nombra ${nombre}`);
      }
    }
  });
});

describe("CA-002: registro de cambios e índice de especificaciones", () => {
  const carpetas = readdirSync(join(RAIZ, ".sdd", "especificaciones"), { withFileTypes: true })
    .filter((e) => e.isDirectory() && existsSync(join(RAIZ, ".sdd", "especificaciones", e.name, "spec.md")))
    .map((e) => e.name);
  const indice = leer(".sdd/INDICE.md");
  const filasDeSpecs = filas(indice).filter((l) => /^\| \[?20\d\d-/.test(l)).map((l) => l.split("|").map((c) => c.trim()));

  test("CA-002-01: toda especificación tiene una fila, y solo una", () => {
    const ids = filasDeSpecs.map((c) => c[1].replace(/^\[|\].*$/g, "").replaceAll("`", ""));
    assert.deepEqual(carpetas.filter((c) => !ids.includes(c)), [], "especificaciones sin fila");
    assert.deepEqual(ids.filter((c) => !carpetas.includes(c)), [], "filas sin carpeta");
    assert.equal(ids.length, new Set(ids).size, "filas repetidas");
  });

  test("CA-002-01: las estadísticas coinciden con el recuento", () => {
    const cifra = (/** @type {string} */ r) => Number(new RegExp(`^- ${r}: (\\d+)`, "m").exec(indice)?.[1]);
    const conEstado = (/** @type {string} */ e) => filasDeSpecs.filter((c) => c[3].replace(/^\*+/, "").startsWith(e)).length;
    assert.equal(cifra("Total"), carpetas.length);
    assert.equal(cifra("Completadas"), conEstado("completad"));
    assert.equal(cifra("En progreso"), conEstado("en_implementacion"));
    assert.equal(cifra("En borrador"), conEstado("borrador"));
    assert.equal(cifra("Aprobadas por delegación \\(pendientes de ratificar\\)"), conEstado("aprobada"));
  });

  test("CA-002-02: el registro de cambios recoge las correcciones y marca superada la frase del servidor por red", () => {
    const cambios = leer("CHANGELOG.md");
    for (const s of ["guardian-correcciones-de-auditoria", "skills-y-comandos-que-no-danan", "salidas-y-textos-instalados-honestos", "mcp-desplegable", "documentacion-al-dia"]) {
      assert.ok(cambios.includes(`2026-12-02-${s}`), `falta 2026-12-02-${s}`);
    }
    const http = cambios.split(/^(?=### )/m).find((t) => t.split("\n")[0].includes("2026-12-02-mcp-http"));
    assert.ok(http, "falta la entrada de mcp-http");
    assert.match(http, /superad[oa]/i);
  });
});

describe("CA-003: camino para quien no programa e índice de la documentación", () => {
  test("CA-003-01: la guía tiene el apartado y el camino ligero la enlaza", () => {
    const t = apartado(leer("docs/USO-EN-OTRAS-HERRAMIENTAS.md"), /Si no programas/);
    assert.match(t, /forge/);
    assert.match(t, /sin probar|no está probad|no se ha probado/i);
    assert.ok(leer("docs/CAMINO-LIGERO.md").includes("USO-EN-OTRAS-HERRAMIENTAS.md"));
  });

  test("CA-003-02: el índice enlaza todos los documentos de primer nivel que viajan", () => {
    const indice = leer("docs/0-INDICE.md");
    // Los documentos internos de docs/no-publicables.txt no viajan en el paquete y el índice no los enlaza (C0-10)
    const interno = leerLista(leer(LISTA));
    const faltan = readdirSync(join(RAIZ, "docs")).filter((n) => n.endsWith(".md") && n !== "0-INDICE.md" && !esNoPublicable(`docs/${n}`, interno) && !indice.includes(`](${n})`));
    assert.deepEqual(faltan, []);
  });
});

/**
 * Spec 2026-12-05-documentos-al-dia-de-la-beta: lo que los documentos vigentes dicen de la beta coincide con lo que
 * hace el programa o con una medición atada a un commit. Las acciones se pasan al guardián como texto; no se ejecutan.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { validarRuta } from "../core/ciclo/protocolo-archivos.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const SPEC = ".sdd/especificaciones/2026-12-05-documentos-al-dia-de-la-beta";

const problemas = () => leer("docs/PROBLEMAS-CONOCIDOS.md");

/** Texto de una entrada «### X-n · …» hasta la siguiente cabecera. */
function entrada(id) {
  const t = problemas();
  const i = t.indexOf(`### ${id} `);
  assert.ok(i >= 0, `falta la entrada ${id}`);
  const resto = t.slice(i + 4);
  const j = resto.search(/^##+ /m);
  return t.slice(i, j < 0 ? t.length : i + 4 + j);
}

/** Rutas entre comillas invertidas de la línea de la entrada que empieza por la etiqueta dada. */
function rutasDe(bloque, etiqueta) {
  const linea = bloque.split("\n").find((l) => l.startsWith(`- **${etiqueta}**`));
  assert.ok(linea, `falta la línea «${etiqueta}»`);
  const rutas = [...linea.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  assert.ok(rutas.length > 0, `la línea «${etiqueta}» no nombra ninguna ruta`);
  return rutas;
}

describe("R001: la lista de problemas conocidos describe esta versión", () => {
  test("CA-001-01: la cabecera nombra la beta y la fecha de revisión, no una rama anterior", () => {
    const cabecera = problemas().split("\n").slice(0, 12).join("\n");
    assert.match(cabecera, /Fecha: \*\*2026-12-\d{2}\*\*/);
    assert.match(cabecera, /5\.0\.0-beta\.1/);
    assert.doesNotMatch(cabecera, /Describe la rama `feature\/motor-agentico`/);
  });

  test("CA-001-02: nada recomienda instalar el paquete anterior", () => {
    const malos = [];
    for (const doc of ["docs/PROBLEMAS-CONOCIDOS.md", "docs/MIGRACION-5.0.md", "docs/TROUBLESHOOTING.md", "README.md", "README.en.md"]) {
      for (const l of leer(doc).split("\n")) {
        if (/(npm (install|i)\b[^`|]*\bforja-mvp\b|npx -p forja-mvp)/.test(l) && !/\bno\b|do not|don't/i.test(l)) malos.push(`${doc}: ${l.slice(0, 160)}`);
      }
    }
    assert.deepEqual(malos, []);
    const pl5 = entrada("PL-5");
    assert.match(pl5, /`fragua`/);
    assert.match(pl5, /npm install -g \./, "PL-5 da la vía desde el repositorio");
    assert.match(pl5, /No instales `forja-mvp`/);
  });

  test("CA-001-02: la guía de migración usa la orden que se instala", () => {
    const m = leer("docs/MIGRACION-5.0.md");
    const antiguas = [...m.matchAll(/(?:`|^)forge (run|resume|doctor|init|status|update|mcp|api|config|integraciones|step|validate|reset|verificar)\b/gm)].map((x) => x[0]);
    assert.deepEqual(antiguas, []);
    assert.match(m.split("\n").slice(0, 8).join("\n"), /5\.0\.0-beta\.1/);
  });

  test("CA-001-03: lo que dice GU-3 que se edita y que se protege es lo que responde el guardián", () => {
    const gu3 = entrada("GU-3");
    const editables = rutasDe(gu3, "Editables por el agente:");
    const protegidos = rutasDe(gu3, "Protegidos:");
    assert.ok(editables.includes(".mcp.json"));
    assert.ok(protegidos.includes(".cursor/mcp.json"));
    const base = mkdtempSync(join(tmpdir(), "docs-beta-guardian-"));
    try {
      mkdirSync(join(base, ".sdd"), { recursive: true });
      const env = { ...process.env, HOME: base, USERPROFILE: base, FRAGUA_HOME: join(base, "estado") };
      delete env.FRAGUA_EDITAR_GUARDIAN;
      delete env.FORGE_EDITAR_GUARDIAN;
      const evaluar = (ruta) => spawnSync(process.execPath, [join(ROOT, "cli", "index.js"), "guardian", "evaluar"], {
        cwd: base, env, encoding: "utf8",
        input: JSON.stringify({ cwd: base, tool_name: "Write", tool_input: { file_path: join(base, ruta), content: "{}" } }),
      }).status;
      for (const r of editables) assert.equal(evaluar(r), 0, `${r}: la lista lo da por editable`);
      for (const r of protegidos) assert.equal(evaluar(r), 2, `${r}: la lista lo da por protegido`);
    } finally { rmSync(base, { recursive: true, force: true }); }
  });

  test("CA-001-04: lo que dice C-4 que pausa y que se escribe sin preguntar es lo que valida el ciclo", () => {
    const c4 = entrada("C-4");
    const pausan = rutasDe(c4, "Pausan la tarea:");
    const sinPreguntar = rutasDe(c4, "Se escriben sin preguntar:");
    assert.ok(pausan.includes("tsconfig.json"));
    const base = mkdtempSync(join(tmpdir(), "docs-beta-rutas-"));
    try {
      for (const r of pausan) assert.ok(["configuracion", "dependencias"].includes(validarRuta(base, r).motivo), `${r}: la lista dice que pausa`);
      for (const r of sinPreguntar) assert.equal(validarRuta(base, r).ok, true, `${r}: la lista dice que se escribe sin preguntar`);
    } finally { rmSync(base, { recursive: true, force: true }); }
  });

  test("CA-001-05: identificadores únicos, corregidas marcadas y mediciones al día", () => {
    const ids = [...problemas().matchAll(/^### ([A-Z]+-\d+) /gm)].map((m) => m[1]);
    assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), [], "entradas repetidas");
    for (const id of ["G-7", "G-10"]) assert.match(entrada(id).split("\n")[0], /\(corregido/, `${id} ya está corregida`);
    assert.doesNotMatch(entrada("A-1").split("\n")[0], /nunca/);
    assert.match(entrada("A-1"), /4b8d66c/);
    assert.match(entrada("PL-1"), /f6e56c4/);
    for (const id of ["PL-3", "PL-4"]) assert.doesNotMatch(entrada(id), /\*\*No hay una pasada completa registrada sobre `82815b4`|en `82815b4`; eran/);
  });
});

describe("R002: la página de estado recoge las mediciones con su commit", () => {
  test("CA-002-01: Windows, Linux en contenedor y Docker real, y lo que queda fuera", () => {
    const t = leer("docs/ESTADO-ACTUAL.md");
    for (const cifra of ["f6e56c4", "7598", "7552", "7594", "7559", "4b8d66c", "625", "622"]) assert.ok(t.includes(cifra), `falta ${cifra}`);
    assert.match(t, /No consta una pasada completa sobre el árbol final/);
    assert.match(t, /correcciones posteriores/i);
  });
});

describe("R003: el resto de documentos describe la beta", () => {
  test("CA-003-01: lista de publicación, inventario, introducción y registro de cambios", () => {
    const lista = leer("RELEASE-CHECKLIST.md");
    assert.match(lista.split("\n")[0], /Fragua/);
    assert.match(lista, /La columna «Hoy» es el estado del 2026-12-05/);
    assert.doesNotMatch(lista, /al 2026-10-12 sobre `82815b4`/);
    const inventario = leer("docs/INVENTARIO-AGENTES-Y-SKILLS.md");
    assert.doesNotMatch(inventario, /\*\*no\*\* participan en el ciclo/);
    assert.match(inventario, /ADR-74/);
    assert.match(inventario, /apagad[oa]/);
    assert.doesNotMatch(leer("docs/introduction.md"), /CI de GitHub sigue en rojo/);
    const sueltas = leer("CHANGELOG.md").split("\n").filter((l) => /`forge` (y `sdd-es` siguen funcionando|sigue existiendo)/.test(l) && !/retir/i.test(l));
    assert.deepEqual(sueltas.map((l) => l.slice(0, 120)), []);
  });

  test("CA-003-02: ninguna medición atribuida a Windows 10", () => {
    const docs = ["README.md", "README.en.md", ...readdirSync(join(ROOT, "docs")).filter((f) => f.endsWith(".md")).map((f) => `docs/${f}`),
      "docs/anuncio/anuncio-es.md", "docs/anuncio/anuncio-en.md"].filter((d) => existsSync(join(ROOT, d)));
    const malos = [];
    for (const doc of docs) {
      for (const l of leer(doc).split("\n")) {
        if (/(se comprobaron|comprobad[oa]s? en|se prueba en|probad[oa]s?[^.|]{0,40}solo en|casi todo solo en|se ha probado)[^.|]{0,30}Windows 10/i.test(l.replace(/\*/g, ""))) malos.push(`${doc}: ${l.slice(0, 160)}`);
        if (/Windows 10 [uy] 11 \(el único en el que se ha probado\)/.test(l)) malos.push(`${doc}: ${l.slice(0, 160)}`);
      }
    }
    assert.deepEqual(malos, []);
    for (const doc of ["README.md", "docs/GARANTIAS-Y-LIMITES.md", "docs/PLAN-DE-MEJORAS.md", "docs/anuncio/anuncio-es.md"].filter((d) => existsSync(join(ROOT, d)))) {
      assert.match(leer(doc), /(solo|todas)[^.\n|]{0,60}Windows 11/i, `${doc} dice dónde se midió`);
    }
  });

  test("CA-003-03: estados de las decisiones dentro del vocabulario, y 72 y 73 siguen en propuesta", () => {
    const carpeta = join(ROOT, ".sdd", "arquitectura");
    for (const f of readdirSync(carpeta).filter((n) => /^ADR-\d+.*\.md$/.test(n))) {
      const estado = /^> Estado: (\S+)/m.exec(leer(`.sdd/arquitectura/${f}`))?.[1];
      if (estado !== undefined) assert.match(estado, /^(propuesta|aceptada|obsoleta|reemplazada-por-ADR-\d+)$/, f);
    }
    for (const n of ["ADR-72-veredicto-en-gitlab-y-tokens-de-jira-con-ambitos", "ADR-73-historias-como-incidencias"]) {
      assert.match(leer(`.sdd/arquitectura/${n}.md`), /^> Estado: propuesta\b/m);
    }
  });
});

describe("R004 y R005: lo no hecho y la revisión por agentes quedan escritos", () => {
  test("CA-004-01: la fase de calidad y plataformas dice lo que no se hizo", () => {
    const estado = leer("docs/ESTADO-ACTUAL.md");
    for (const x of [/main[^\n]*guardián[^\n]*doctor|guardián[^\n]*doctor[^\n]*sin partir/i, /918[^\n]*905[^\n]*891/, /guardian-reglas\.js/, /macOS[^\n]*(sin ejecutar|nunca)/i]) assert.match(estado, x);
    const f7 = leer("docs/PLAN-DE-MEJORAS.md").split("\n").find((l) => l.startsWith("| F7."));
    assert.match(f7, /No se ha hecho/);
    assert.match(f7, /macOS/);
  });

  test("CA-005-01: la revisión final por agentes queda registrada por rol, sin presentarse como aprobación", () => {
    const ruta = `${SPEC}/verificacion.md`;
    assert.ok(existsSync(join(ROOT, ruta)), "falta la verificación");
    const t = leer(ruta);
    for (const rol of ["Seguridad", "Líder de producto", "Dueño de producto", "Arquitecto", "Líder técnico", "Documentador"]) {
      assert.match(t, new RegExp(`^\\| ${rol} \\|`, "m"), `falta la fila de ${rol}`);
    }
    assert.match(t, /No es (una )?aprobación del dueño ni (una )?revisión humana/);
    assert.match(leer(`${SPEC}/spec.md`), /^> Estado: borrador/m);
  });
});

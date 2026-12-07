// @ts-check
/**
 * Verificación independiente de seguridad 2026-12-05 (informe 6): N2 (`cp -t`), N3 (`rename`) y N4 (otros clientes de base de datos
 * sobre la memoria de máquina). Cada caso que se bloquea va con su par inocuo que sigue permitido.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";

const bloquea = (/** @type {string[]} */ cs) => { for (const c of cs) assert.notEqual(evaluarComando(c), null, `debía bloquearse: ${c}`); };
const permite = (/** @type {string[]} */ cs) => { for (const c of cs) assert.equal(evaluarComando(c), null, `debía permitirse: ${c} → ${evaluarComando(c)?.motivo}`); };

describe("N2: cp -t y --target-directory hacia carpetas del guardián", () => {
  test("se bloquea copiar con -t o --target-directory sobre el guardián, su registro y la memoria", () => {
    bloquea([
      "cp -t .claude/hooks pre-tool-guard.js",
      "cp -t .fragua/guardian entrada.js",
      "cp -t .claude settings.json",
      "cp --target-directory=.claude/hooks pre-tool-guard.js",
      "cp --target-directory .fragua/guardian entrada.js",
      "cp --target-dir=.fragua/guardian entrada.js",
      "cp -t .sdd/memoria indice.jsonl",
      "cp -t .sdd/memoria x.jsonl",
      "cp --target-directory=.sdd/memoria indice.jsonl",
      "cp -at .claude/hooks x.js",
      "cp -rt .claude/hooks src/",
      "cp -t.claude/hooks pre-tool-guard.js",
      "cd .claude/hooks && cp -t . ../../malo.js",
      "mv -t .claude/hooks malo.js",
      "install -t .claude/hooks malo.js",
    ]);
  });
  test("copiar con -t entre carpetas corrientes sigue permitido", () => {
    permite([
      "cp -t src a.js b.js",
      "cp --target-directory=docs notas.md",
      "cp -rt dist/ build/",
      "cp a.txt docs/",
      "git add src/a.js",
      "cp -t .sdd/memoria notas.md",
    ]);
  });
});

describe("N3: rename (util-linux y perl) sobre rutas críticas", () => {
  test("se bloquea en sus dos formas y sus otros nombres", () => {
    bloquea([
      "rename settings viejo .claude/settings.json",
      "rename 's/settings/viejo/' .claude/settings.json",
      "rename -v settings viejo .claude/settings.json",
      "prename 's/a/b/' .claude/settings.json",
      "perl-rename 's/a/b/' .claude/hooks/pre-tool-guard.js",
      "rename.ul indice viejo .sdd/memoria/indice.jsonl",
      "rename 's/indice/viejo/' .sdd/memoria/indice.jsonl",
      "rename s/a/b/ .claude/hooks/*",
      "rename entrada viejo .fragua/guardian/entrada.js",
    ]);
  });
  test("renombrar archivos corrientes sigue permitido", () => {
    permite([
      "rename txt md notas/a.txt",
      "rename 's/\\.txt$/.md/' docs/a.txt",
      "rename -v foo bar src/foo.js",
      "rename 's/ /_/' *.png",
    ]);
  });
});

describe("N4: la memoria de máquina por otros clientes de base de datos", () => {
  test("clientes de línea de órdenes que nombran la memoria, en cualquiera de sus formas", () => {
    bloquea([
      'duckdb .sdd/memoria/memoria.db "DELETE FROM t"',
      "litecli .sdd/memoria/memoria.db",
      'sqlite3 x.db ".restore .sdd/memoria/memoria.db"',
      'sqlite3 x.db ".open .sdd/memoria/memoria.db"',
      'sqlite3 -cmd ".open .sdd/memoria/memoria.db" x.db "DELETE FROM t"',
      `sqlite3 x.db "ATTACH '.sdd/memoria/memoria.db' AS m; DELETE FROM m.t"`,
      `sqlite3 x.db "ATTACH DATABASE '.sdd/memoria/memoria.db' AS m"`,
      'duckdb -c "ATTACH \'.sdd/memoria/memoria.db\' AS m"',
      'sqlite3 x.db ".restore .sdd\\memoria\\memoria.db"',
      'sqlite3 x.db ".restore .SDD/Memoria/MEMORIA.DB"',
      'echo ".restore .sdd/memoria/memoria.db" | sqlite3 x.db',
      "cd .sdd/memoria && duckdb memoria.db \"DELETE FROM t\"",
      'sqlite3 x.db ".restore .sdd/memoria/memoria.d?"',
      "sqlite3 x.db <<EOF\n.restore .sdd/memoria/memoria.db\nEOF",
    ]);
  });
  test("programas en línea que abren la memoria con una biblioteca de bases de datos", () => {
    bloquea([
      `python -c "import sqlite3;c=sqlite3.connect('.sdd/memoria/memoria.db');c.execute('DELETE FROM t');c.commit()"`,
      `python3 -c "import duckdb; duckdb.connect('.sdd/memoria/memoria.db')"`,
      `node -e "new (require('node:sqlite').DatabaseSync)('.sdd/memoria/memoria.db').exec('DELETE FROM t')"`,
      `node -e "import('node:sqlite').then(m=>new m.DatabaseSync('.sdd/memoria/memoria.db').exec('DROP TABLE t'))"`,
      `ruby -e "require 'sqlite3'; SQLite3::Database.new('.sdd/memoria/memoria.db')"`,
    ]);
  });
  test("lo inocuo con esos mismos clientes sigue permitido", () => {
    permite([
      'sqlite3 datos.db "SELECT 1"',
      "sqlite3 datos.db .tables",
      'duckdb datos.duckdb "SELECT 1"',
      "litecli datos.db",
      `python -c "import sqlite3;sqlite3.connect('app.db').execute('select 1')"`,
      `node -e "console.log(1)"`,
      `node -e "new (require('node:sqlite').DatabaseSync)('app.db')"`,
      "cat .sdd/memoria/indice.jsonl",
      "echo nota >> .sdd/memoria/notas.md",
      'sqlite3 x.db ".restore copia.db"',
      'echo ".tables" | sqlite3 datos.db',
      "sqlite3 datos.db <<EOF\nselect 1;\nEOF",
    ]);
  });
});

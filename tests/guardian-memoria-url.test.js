// @ts-check
/**
 * Verificación de cierre 2026-12-05, V2-1: los clientes de base de datos aceptan la ruta con prefijo de URL
 * (`sqlite:`, `sqlite3://`, `sq:`, `file:`) y con parámetros (`?mode=rw`). El guardián los normaliza antes de
 * compararlos con la memoria de máquina. Límite declarado: una ruta armada con variables no se promete.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { evaluarComando } from "../core/evidencia/guardian-reglas.js";

describe("memoria de máquina con prefijo de URL", () => {
  test("se bloquea con sqlite:, sqlite3://, sq:, file:, mayúsculas, parámetros y codificación", () => {
    for (const c of [
      "usql sqlite:.sdd/memoria/memoria.db",
      'usql sqlite3://.sdd/memoria/memoria.db -c "delete from t"',
      "usql sq:.sdd/memoria/memoria.db",
      "usql file:.sdd/memoria/memoria.db",
      'sqlite3 file:.sdd/memoria/memoria.db "delete from t"',
      'sqlite3 file://.sdd/memoria/memoria.db "delete from t"',
      'sqlite3 "file:.sdd/memoria/memoria.db?mode=rw" "delete from t"',
      "usql SQLITE3://.sdd/memoria/memoria.db",
      "usql Sqlite:.sdd/memoria/memoria.db?mode=rwc&cache=shared",
      "usql sqlite:./.sdd/memoria/memoria.db",
      "usql sqlite:.sdd//memoria/memoria.db",
      "usql 'sqlite:.sdd/memoria/memoria.db'",
      "usql file:.sdd/memoria/memoria%2Edb",
      "usql sqlite:.sdd/memoria/indice.jsonl",
      "usql file:.sdd/memoria/memoria.d?",
      "usql sqlite:file:.sdd/memoria/memoria.db",
      "duckdb file:.sdd/memoria/memoria.db",
      'sqlite3 -cmd ".open file:.sdd/memoria/memoria.db" x.db',
      'sqlite3 x.db ".restore file:.sdd/memoria/memoria.db"',
      'echo ".open file:.sdd/memoria/memoria.db" | sqlite3 x.db',
      "cd .sdd/memoria && usql sqlite:memoria.db",
    ]) assert.notEqual(evaluarComando(c), null, c);
  });

  test("lo inocuo sigue permitido: otras bases, archivos propios, lectura y notas", () => {
    for (const c of [
      "usql sqlite:datos.db",
      "usql sqlite3://build/app.db -c 'select 1'",
      "usql sq:analitica.db",
      "usql file:datos.db",
      'sqlite3 file:datos.db "select 1"',
      'sqlite3 "file:build/app.db?mode=ro" ".tables"',
      "usql postgres://usuario@localhost:5432/mibase",
      "usql mysql://root@localhost/prueba",
      "sqlite3 x.db .tables",
      "cat .sdd/memoria/indice.jsonl",
      "wc -l < .sdd/memoria/indice.jsonl",
      "echo nota >> .sdd/memoria/notas.md",
      "cp borrador.md .sdd/memoria/notas.md",
      "usql sqlite:src/memoria/memoria.db",
      "usql file:docs/.sdd/otra/memoria.db",
    ]) assert.equal(evaluarComando(c), null, c);
  });
});

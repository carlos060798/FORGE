// @ts-check
/** D2-B7 (estudio de diseño 340 §6): `fragua diseno comprobar`, M1–M11 sin modelo, sin red y sin ejecutar el proyecto. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, copyFileSync, rmSync, readFileSync, symlinkSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { comprobarDiseno, BLOQUEAN_PRESENTAR, MAX_REGENERACIONES } from "../core/diseno/comprobar.js";
import { cmdDisenoComprobar, leerOpciones } from "../cli/comandos/diseno-comprobar.js";

const AQUI = dirname(fileURLToPath(import.meta.url));
const MUESTRA = join(AQUI, "fixtures", "d2", "muestra");
const CLI = join(AQUI, "..", "cli", "index.js");

function proyecto() {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-cli-"));
  const dir = join(raiz, ".sdd", "diseno", "direcciones");
  mkdirSync(dir, { recursive: true });
  for (const n of ["a", "b", "c"]) for (const ext of ["md", "html"]) copyFileSync(join(MUESTRA, `${n}.${ext}`), join(dir, `${n}.${ext}`));
  return raiz;
}
const conProyecto = async (fn) => { const r = proyecto(); try { return await fn(r); } finally { rmSync(r, { recursive: true, force: true }); } };
const PROHIBIDAS = [/accesible/i, /cumple wcag/i, /responsiv/i, /\búnic[oa]\b/i, /\bseguro\b/i];

describe("D2-B7 comprobar direcciones", () => {
  test("decisión: M1, M5 y M7 impiden presentar; dos regeneraciones como máximo", () => {
    for (const id of ["M1", "M5", "M7"]) assert.ok(BLOQUEAN_PRESENTAR.includes(id), id);
    assert.equal(MAX_REGENERACIONES, 2);
  });

  test("la muestra se puede presentar; el desborde queda para revisión humana, nunca aprobado", () => conProyecto(async (raiz) => {
    const r = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "facil" });
    assert.deepEqual(r.hallazgos.filter((h) => h.gravedad !== "sin-comprobar"), [], JSON.stringify(r.hallazgos, null, 1));
    for (const l of ["a", "b", "c"]) assert.equal(r.direcciones[l].estado, "presentable", l);
    const m11 = r.comprobaciones.filter((c) => c.id === "M11");
    assert.equal(m11.length, 3);
    assert.ok(m11.every((c) => c.estado === "sin-comprobar"));
    assert.ok(r.comprobaciones.filter((c) => c.id === "M6").every((c) => c.estado !== "pasa"), "M6 paleta (D2-05) no está hecha: no puede pasar");
    assert.ok(r.resumen.revisionHumana >= 3);
    assert.equal(r.resumen.pasan + r.resumen.fallan + r.resumen.revisionHumana, r.resumen.total);
  }));

  test("una dirección que falla M1, M5 o M7 no se presenta: regenerar y, tras 2 intentos, «no supera»", () => conProyecto(async (raiz) => {
    const b = join(raiz, ".sdd", "diseno", "direcciones", "b.html");
    writeFileSync(b, readFileSync(b, "utf8").replace(/<section data-estado="error">[\s\S]*?<\/section>/, ""));
    let r = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "facil" });
    assert.equal(r.direcciones.b.estado, "regenerar");
    assert.equal(r.direcciones.a.estado, "presentable");
    r = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "facil", intento: 2 });
    assert.equal(r.direcciones.b.estado, "no supera");
    assert.deepEqual(r.direcciones.b.motivos, ["DIS-M7-error"]);
  }));

  test("M5 es error en la ruta fácil y aviso en la técnica", () => conProyecto(async (raiz) => {
    const a = join(raiz, ".sdd", "diseno", "direcciones", "a.html");
    writeFileSync(a, readFileSync(a, "utf8").replace("body{", "body{background:linear-gradient(135deg,#7C3AED,#3B82F6);"));
    const f = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "facil" });
    assert.equal(f.hallazgos.find((h) => h.id === "M5")?.gravedad, "error");
    assert.notEqual(f.direcciones.a.estado, "presentable");
    const t = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "tecnica" });
    assert.equal(t.hallazgos.find((h) => h.id === "M5")?.gravedad, "aviso");
  }));

  test("M2 contraste y M9 sin red", () => conProyecto(async (raiz) => {
    const c = join(raiz, ".sdd", "diseno", "direcciones", "c.html");
    writeFileSync(c, readFileSync(c, "utf8").replace("</style>", "</style><link rel=\"stylesheet\" href=\"https://ejemplo.invalid/x.css\"><style>.flojo{color:#9AA3AE;background:#FAF7F2}</style>"));
    const r = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "facil" });
    const c2 = r.hallazgos.map((h) => h.codigo);
    assert.ok(c2.includes("DIS-M2-par"), c2.join());
    assert.ok(c2.includes("DIS-M9-externo"), c2.join());
    assert.notEqual(r.direcciones.c.estado, "presentable");
  }));

  test("archivos no confiables: enlaces simbólicos y archivos enormes no se leen", () => conProyecto(async (raiz) => {
    const dir = join(raiz, ".sdd", "diseno", "direcciones");
    writeFileSync(join(dir, "a.html"), "x".repeat(1024 * 1024 + 10));
    const fuera = join(raiz, "fuera.md");
    writeFileSync(fuera, readFileSync(join(dir, "b.md")));
    rmSync(join(dir, "b.md"));
    let enlazado = true;
    try { symlinkSync(fuera, join(dir, "b.md")); } catch { enlazado = false; }
    const r = await comprobarDiseno({ raiz, objetivo: "direcciones", ruta: "facil" });
    const c = r.hallazgos.map((h) => `${h.codigo}:${h.archivo}`);
    assert.ok(c.includes("DIS-ARCHIVO-grande:.sdd/diseno/direcciones/a.html"), c.join());
    if (enlazado) assert.ok(c.includes("DIS-ARCHIVO-enlace:.sdd/diseno/direcciones/b.md"), c.join());
    assert.notEqual(r.direcciones.a.estado, "presentable");
  }));
});

describe("D2-B7 orden de CLI", () => {
  test("opciones: objetivo obligatorio y conocido", () => {
    assert.ok("error" in leerOpciones([]));
    assert.ok("error" in leerOpciones(["cosas"]));
    assert.ok("error" in leerOpciones(["todo", "--ruta", "rara"]));
    const o = leerOpciones(["direcciones", "--json", "--ruta", "tecnica", "--intento", "1"]);
    assert.ok(!("error" in o) && o.objetivo === "direcciones" && o.json && o.ruta === "tecnica" && o.intento === 1);
  });

  test("JSON estable {id, codigo, archivo, detalle, gravedad} y texto honesto", () => conProyecto(async (raiz) => {
    /** @type {string[]} */ const salida = [];
    const codigo = await cmdDisenoComprobar(["direcciones", "--json", "--cwd", raiz], { escribir: (s) => salida.push(s) });
    assert.equal(codigo, 0);
    const j = JSON.parse(salida.join(""));
    for (const h of j.hallazgos) assert.deepEqual(Object.keys(h), ["id", "codigo", "archivo", "detalle", "gravedad"]);
    salida.length = 0;
    await cmdDisenoComprobar(["direcciones", "--cwd", raiz], { escribir: (s) => salida.push(s) });
    const texto = salida.join("");
    assert.match(texto, /[Pp]asa \d+ de \d+ comprobaciones automáticas; \d+ para revisión humana/);
    for (const p of PROHIBIDAS) assert.doesNotMatch(texto, p);
  }));

  test("sin .sdd/diseno sale 2; con errores sale 1", async () => {
    const vacio = mkdtempSync(join(tmpdir(), "fragua-d2-cli-"));
    try { assert.equal(await cmdDisenoComprobar(["todo", "--cwd", vacio], { escribir: () => {} }), 2); }
    finally { rmSync(vacio, { recursive: true, force: true }); }
    await conProyecto(async (raiz) => {
      writeFileSync(join(raiz, ".sdd", "diseno", "direcciones", "a.md"), "# Dirección A · x\n");
      assert.equal(await cmdDisenoComprobar(["direcciones", "--cwd", raiz], { escribir: () => {} }), 1);
    });
  });

  test("fragua diseno comprobar está registrada en el CLI", () => conProyecto(async (raiz) => {
    const r = spawnSync(process.execPath, [CLI, "diseno", "comprobar", "direcciones", "--json", "--cwd", raiz], { encoding: "utf8", env: { ...process.env, NO_COLOR: "1" } });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(r.stdout).objetivo, "direcciones");
  }));
});

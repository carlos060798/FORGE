// @ts-check
/** Spec 2026-12-29-volver-y-publicar, RF-001 a RF-004: `fragua versiones` y `fragua volver`, con y sin Git, con cortes reales. */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, statSync, symlinkSync, writeFileSync, chmodSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { ejecutar, escenario, escribirGuion, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
before(() => { process.env.FRAGUA_HOME = mkdtempSync(join(tmpdir(), "estado-")); });
const { cmdVersiones, cmdVolver } = await import("../cli/comandos/versiones.js");
const { guardarVersion, listarVersiones, leerVersion } = await import("../core/versiones/almacen.js");
const { destinoDeVersion, planificar, volver, resolverVueltaAMedias } = await import("../core/versiones/volver.js");
const { copiaDeSeguridad } = await import("../core/sitio/copia.js");

const CLAVE = ["sk", "ant", "api03", ["Zx8Qw3Er", "5Ty7Ui9O", "p1As2Df4", "Gh6Jk8Lz", "0Xc2Vb4N", "m6Qw8Er"].join("")].join("-"); // inventada, y partida para que el detector de secretos no la tome por una de verdad
/** @param {string} d @param {Record<string, string|null>} archivos  null: borrar */
function poner(d, archivos) {
  for (const [r, c] of Object.entries(archivos)) {
    if (c === null) { rmSync(join(d, r), { recursive: true }); continue; }
    mkdirSync(dirname(join(d, r)), { recursive: true });
    writeFileSync(join(d, r), c);
  }
}
/** @param {Record<string, string>} [archivos] */
function proyecto(archivos = { "index.html": "uno", "src/año nuevo.js": "a1" }) {
  const d = mkdtempSync(join(tmpdir(), "mi proyecto ñ-"));
  poner(d, archivos);
  return d;
}
/** Todo lo que hay fuera de .sdd y .git. @param {string} d */
function foto(d, rel = "") {
  /** @type {Record<string, string>} */ const r = {};
  for (const e of readdirSync(join(d, rel), { withFileTypes: true })) {
    const h = rel ? `${rel}/${e.name}` : e.name;
    if (h === ".sdd" || h === ".git") continue;
    if (e.isDirectory()) Object.assign(r, foto(d, h)); else if (e.isFile()) r[h] = readFileSync(join(d, h), "utf8");
  }
  return r;
}
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => {
  const r = spawnSync("git", ["-c", "user.name=x", "-c", "user.email=x@example.invalid", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
};
const guardar = (/** @type {string} */ d, descripcion = "punto", o = {}) => guardarVersion(d, { tipo: "a_mano", descripcion, ...o }).version.n;
/** @param {string} d @param {string[]} argv @param {object} [ctx] */
async function orden(f, d, argv, ctx = {}) {
  /** @type {string[]} */ const sal = [];
  const codigo = await f(argv, { cwd: d, env: {}, esTerminal: () => true, confirmar: async () => true, escribir: (/** @type {string} */ t) => sal.push(t), ...ctx });
  return { codigo, texto: sal.join("\n") };
}
const irA = (/** @type {string} */ d, /** @type {number|string} */ n, ctx = {}, extra = []) => orden(cmdVolver, d, [String(n), ...extra], ctx);

for (const conGit of [false, true]) {
  describe(`volver ${conGit ? "con" : "sin"} Git`, () => {
    test("tras dos cambios se vuelve al primero con una orden, y se puede deshacer", async () => {
      const d = proyecto();
      if (conGit) { git(d, "init", "-q", "-b", "mia"); git(d, "add", "-A"); git(d, "commit", "-qm", "c1"); }
      const uno = foto(d);
      assert.equal(guardar(d, "La primera"), 1);
      poner(d, { "index.html": "dos", "src/año nuevo.js": null, "nuevo/hondo/x.js": "x" });
      if (conGit) { git(d, "add", "index.html"); poner(d, { "index.html": "tres, sin preparar" }); }
      const ahora = foto(d);
      const antes = conGit ? [git(d, "rev-parse", "HEAD"), git(d, "symbolic-ref", "HEAD"), git(d, "ls-files", "-s"), git(d, "stash", "list"), git(d, "for-each-ref")] : [];
      const r = await irA(d, 1);
      assert.equal(r.codigo, 0, r.texto);
      assert.deepEqual(foto(d), uno);
      assert.ok(!existsSync(join(d, "nuevo")), "la carpeta que quedó vacía se quita");
      assert.match(r.texto, /Vuelven a como estaban \(1\):\n\s+index\.html/);
      assert.match(r.texto, /Aparecen otra vez \(1\):\n\s+src\/año nuevo\.js/);
      assert.match(r.texto, /Se quitan[^\n]*\(1\):\n\s+nuevo\/hondo\/x\.js/);
      assert.match(r.texto, /Para deshacerlo: fragua volver 2/);
      if (conGit) assert.deepEqual([git(d, "rev-parse", "HEAD"), git(d, "symbolic-ref", "HEAD"), git(d, "ls-files", "-s"), git(d, "stash", "list"), git(d, "for-each-ref")], antes);
      if (conGit) assert.doesNotMatch(git(d, "status", "--porcelain", "-uall"), /versiones/, "la carpeta de versiones no se ofrece a Git");
      const v = await irA(d, 2);
      assert.equal(v.codigo, 0, v.texto);
      assert.deepEqual(foto(d), ahora);
    });
  });
}

describe("qué se guarda", () => {
  test("nombrar una clave no es tenerla: el código que la lee se guarda; el que la lleva escrita, no", () => {
    const larga = "Zq8kLm2xP9vR4tW7yB3nC6dF";
    const nombran = {
      "api.sh": 'curl -H "Authorization: Bearer $API_TOKEN" --token="$API_TOKEN_DE_VERCEL"\nexport X_TOKEN="$(openssl rand -hex 32)"\n',
      "uso.js": "const u = { inputTokens: r?.inputTokens, outputTokens: r?.outputTokens };\nconst VARIABLE_TOKEN = 'MI_APP_TOKEN';\nconst k = process.env.API_KEY;\n",
      "ayuda.md": 'fetch(u, { headers: { "Authorization: Bearer ..." } })\nDATABASE_URL=postgres://user:password@localhost:5432/db\n',
    };
    const llevan = {
      "a.js": `const token = "${larga}";\n`,
      "b.sh": `export TOKEN="\${TOKEN:-${larga}}"\n`,
      "c.sh": `export X="$(echo ${CLAVE})"\n`,
      "d.js": `const t = r?.token; const clave = "${CLAVE}"; // ...\n`,
      "e.env.txt": `DATABASE_URL=postgres://user:${larga}@db.example.invalid/x\n`,
      "f.js": `${"const x = 1;\n".repeat(2000)}const token = "${larga}";\n`,
      "g.ps1": Buffer.from(`\ufeff$token = "${larga}"\r\n`, "utf16le"),
      "h.py": `password = "${["HOLA", "Mundo", "2026"].join("_")}"\n`,
    };
    const d = proyecto({ ...nombran, .../** @type {any} */ (llevan) });
    const v = leerVersion(d, guardar(d));
    assert.deepEqual(v?.archivos.map((x) => x.ruta).sort(), Object.keys(nombran).sort());
    assert.deepEqual(v?.omitidos.filter((x) => x.clase === "secreto").map((x) => x.ruta).sort(), Object.keys(llevan).sort());
  });
  test("ni claves, ni dependencias, ni generadas, ni bases de datos; y volver no los toca", async () => {
    const d = proyecto({
      "a.js": "1", "package.json": "{}", ".env": "X=1", "conf.js": `const k = "${CLAVE}";`, "utf16.txt": "", "node_modules/p/i.js": "p", "dist/a.js": "g", "datos.sqlite": "bd",
      "secrets/x.txt": "s", "sub/id_rsa": "k", ".claude/settings.json": "{}", "AGENTS.md": "a", "design-tokens.json": "{}", ".sdd/estado.json": "{}",
    });
    writeFileSync(join(d, "utf16.txt"), Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from(`clave ${CLAVE}`, "utf16le")]));
    guardar(d);
    assert.deepEqual(leerVersion(d, 1)?.archivos.map((a) => a.ruta), ["a.js", "design-tokens.json", "package.json"]);
    const guardado = readdirSync(join(d, ".sdd/versiones"), { recursive: true }).map(String).filter((f) => statSync(join(d, ".sdd/versiones", f)).isFile()).map((f) => readFileSync(join(d, ".sdd/versiones", f)));
    assert.ok(guardado.every((b) => !b.includes(CLAVE) && !b.includes(Buffer.from(CLAVE, "utf16le"))), "ningún byte de la clave en las versiones");
    poner(d, { "a.js": "2", ".env": "X=2", "datos.sqlite": "bd2", "dist/a.js": "g2", ".sdd/estado.json": '{"spec_aprobado":true}', ".sdd/aprobaciones.jsonl": "firma\n" });
    assert.equal((await irA(d, 1)).codigo, 0);
    const f = foto(d);
    assert.deepEqual([f["a.js"], f[".env"], f["datos.sqlite"], f["dist/a.js"]], ["1", "X=2", "bd2", "g2"]);
    assert.equal(readFileSync(join(d, ".sdd/estado.json"), "utf8"), '{"spec_aprobado":true}');
    assert.equal(readFileSync(join(d, ".sdd/aprobaciones.jsonl"), "utf8"), "firma\n");
  });

  test("lo que no se guardó en una versión no se quita, y lo que ahora no se puede guardar no se pisa", async () => {
    const d = proyecto({ "a.js": "1", "k.js": `"${CLAVE}"`, "z.js": "z1" });
    guardar(d);
    poner(d, { "a.js": "2", "k.js": "ya sin clave", "z.js": `trabajo nuevo "${CLAVE}"` });
    const r = await irA(d, 1);
    assert.equal(r.codigo, 0, r.texto);
    assert.deepEqual(foto(d), { "a.js": "1", "k.js": "ya sin clave", "z.js": `trabajo nuevo "${CLAVE}"` });
    assert.match(r.texto, /z\.js \(ahora parece contener una clave/);
    assert.match(r.texto, /k\.js \(no se guardó en esa versión\)/);
    assert.ok(!r.texto.includes(CLAVE));
  });

  test("con Git: lo ignorado se queda; una carpeta dist con seguimiento sí se guarda", async () => {
    const d = proyecto({ ".gitignore": "*.log\npriv/\n", "a.js": "1", "x.log": "l1", "priv/p.txt": "p1", "package.json": "{}", "dist/i.html": "h1" });
    git(d, "init", "-q"); git(d, "add", "-A"); git(d, "commit", "-qm", "c");
    guardar(d);
    poner(d, { "a.js": "2", "x.log": "l2", "priv/p.txt": "p2", "dist/i.html": "h2", "y.log": "nuevo" });
    assert.equal((await irA(d, 1)).codigo, 0);
    const f = foto(d);
    assert.deepEqual([f["a.js"], f["x.log"], f["priv/p.txt"], f["dist/i.html"], f["y.log"]], ["1", "l2", "p2", "h1", "nuevo"]);
  });

  test("un proyecto demasiado grande se niega y no deja nada a medias", () => {
    const d = proyecto({ "a": "1", "b": "2" });
    assert.throws(() => guardar(d, "x", { limites: { maxArchivos: 1 } }), /más de 1 archivos/);
    assert.equal(listarVersiones(d).versiones.length, 0);
  });

  test("los topes quitan primero las automáticas antiguas y sus contenidos; nunca las dos últimas", () => {
    const d = proyecto({ "a": "0" });
    guardar(d, "a mano");
    for (let i = 1; i <= 5; i++) { poner(d, { a: `v${i}` }); guardarVersion(d, { tipo: "automatica", descripcion: `t${i}`, topes: { maxVersiones: 3 } }); }
    assert.deepEqual(listarVersiones(d).versiones.map((v) => v.n), [6, 5, 1]);
    const objetos = readdirSync(join(d, ".sdd/versiones/objetos"), { recursive: true }).filter((f) => /[0-9a-f]{64}$/.test(String(f)));
    assert.equal(objetos.length, 3);
    poner(d, { a: "v6" });
    guardarVersion(d, { tipo: "automatica", descripcion: "t6", topes: { maxBytes: 1 } });
    assert.deepEqual(listarVersiones(d).versiones.map((v) => v.n), [7, 6]);
  });

  test("guardar a mano sin archivos no crea una versión vacía ni deja rastro", async () => {
    const d = proyecto({});
    const r = await orden(cmdVersiones, d, ["guardar", "nada"]);
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /No se guardó ninguna versión[\s\S]*carpeta de tu proyecto/);
    assert.deepEqual(readdirSync(d), [], "ni siquiera .sdd");

    poner(d, { "a.js": `const k = "${CLAVE}";` });
    const s = await orden(cmdVersiones, d, ["guardar"]);
    assert.equal(s.codigo, 1);
    assert.match(s.texto, /a\.js/);
    assert.ok(!s.texto.includes(CLAVE));
    assert.deepEqual(listarVersiones(d), { versiones: [], ilegibles: 0 });
  });

  test("la vacía que guarda Fragua sí vale: deshace hasta que no había nada", async () => {
    const d = proyecto({});
    guardarVersion(d, { tipo: "automatica", descripcion: "Antes de construir" });
    poner(d, { "index.html": "uno" });
    assert.equal((await irA(d, 1)).codigo, 0);
    assert.deepEqual(foto(d), {});
    assert.equal((await irA(d, 2)).codigo, 0);
    assert.deepEqual(foto(d), { "index.html": "uno" });
  });

  test("sin cambios no se crea otra", () => {
    const d = proyecto();
    assert.equal(guardar(d), 1);
    assert.equal(guardar(d), 1);
  });
});

describe("quién confirma", () => {
  test("ni sin terminal, ni un agente, ni la CI, ni con el código mal: enseña los cambios y no toca nada", async () => {
    const d = proyecto();
    guardar(d);
    poner(d, { "index.html": "dos" });
    const antes = foto(d);
    for (const ctx of [{ esTerminal: () => false }, { env: { CLAUDECODE: "1" } }, { env: { CI: "true" } }, { confirmar: undefined }, { confirmar: async () => false }]) {
      const r = await irA(d, 1, ctx);
      assert.equal(r.codigo, 1);
      assert.match(r.texto, /index\.html/);
      assert.match(r.texto, /No se cambió nada/);
      assert.deepEqual(foto(d), antes);
    }
    assert.equal(listarVersiones(d).versiones.length, 1, "sin confirmar no se guarda otra versión");
  });

  test("si algo cambia mientras se confirma, no sigue", async () => {
    const d = proyecto();
    guardar(d);
    poner(d, { "index.html": "dos" });
    const r = await irA(d, 1, { confirmar: async () => { poner(d, { "index.html": "tres" }); return true; } });
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /cambiaron mientras confirmabas/);
    assert.equal(foto(d)["index.html"], "tres");
  });

  test("una lista de versión manipulada o de otro equipo no se usa", async () => {
    const d = proyecto();
    guardar(d);
    poner(d, { "index.html": "dos" });
    const f = join(d, ".sdd/versiones/000001.json");
    writeFileSync(f, readFileSync(f, "utf8").replace("punto", "otro"));
    assert.equal((await irA(d, 1)).codigo, 1);
    assert.match((await orden(cmdVersiones, d, [])).texto, /1 versión\(es\) no se pueden usar/);
  });
});

describe("cortes y fallos", () => {
  const V1 = { "a.js": "a1", "b/c.js": "c1", "dir": "era un archivo", "quitado.js": "q1", "igual.js": "i" };
  const CAMBIO = { "a.js": "a2", "b/c.js": "c2", "dir": null, "dir/dentro.js": "d2", "quitado.js": null, "nuevo.js": "n2" };
  const PASOS = 6;
  /** Un proceso aparte que muere de golpe tras `k` cambios. */
  const cortar = (/** @type {string} */ d, /** @type {number} */ k) => {
    const mod = (/** @type {string} */ m) => JSON.stringify(pathToFileURL(join(RAIZ, m)).href);
    const guion = `const { destinoDeVersion, planificar, volver } = await import(${mod("core/versiones/volver.js")});
      const d = ${JSON.stringify(d)}; const v = destinoDeVersion(d, 1);
      volver(d, v, planificar(d, v).huella, { alCambiar: (n) => { if (n === ${k}) process.kill(process.pid, 'SIGKILL'); } });`;
    return spawnSync(process.execPath, ["--input-type=module", "-e", guion], { encoding: "utf8" });
  };

  for (let k = 1; k <= PASOS; k++) {
    test(`muerte del proceso tras el cambio ${k} de ${PASOS}: la siguiente orden lo deja como antes`, async () => {
      const d = proyecto(V1);
      guardar(d);
      poner(d, CAMBIO);
      const antes = foto(d);
      const r = cortar(d, k);
      assert.notEqual(r.status, 0);
      assert.ok(existsSync(join(d, ".sdd/versiones/en-curso.json")), r.stderr);
      assert.notDeepEqual(foto(d), antes, "el corte dejó el proyecto a medias");
      // Una orden cualquiera, en un proceso nuevo; el aviso va por stderr
      const s = spawnSync(process.execPath, [CLI, "status", "--json"], { cwd: d, encoding: "utf8" });
      assert.match(s.stderr, /se cortó a la mitad\. Tus archivos están otra vez como antes/);
      assert.doesNotThrow(() => JSON.parse(s.stdout));
      assert.deepEqual(foto(d), antes);
      assert.ok(!existsSync(join(d, ".sdd/versiones/en-curso.json")));
      assert.equal((await irA(d, 1)).codigo, 0);
      assert.deepEqual(foto(d), V1);
    });
  }

  test("tras un corte, lo que la persona cambió después no se pisa", async () => {
    const d = proyecto(V1);
    guardar(d);
    poner(d, CAMBIO);
    cortar(d, PASOS);
    poner(d, { "a.js": "mi arreglo" });
    const r = await orden(cmdVersiones, d, []);
    assert.match(r.texto, /No se tocó lo que cambiaste después: a\.js/);
    assert.equal(foto(d)["a.js"], "mi arreglo");
    assert.equal(foto(d)["b/c.js"], "c2");
  });

  test("una nota de vuelta a medias que no escribió esta persona no se obedece", () => {
    const d = proyecto({ "a.js": "1" });
    guardar(d);
    writeFileSync(join(d, ".sdd/versiones/en-curso.json"), JSON.stringify({ v: 1, previa: 1, hacia: "x", pasos: [{ ruta: "a.js", antes: null, despues: leerVersion(d, 1)?.archivos[0].sha }], sello: "0".repeat(64) }));
    assert.equal(resolverVueltaAMedias(d).estado, "ilegible");
    assert.deepEqual(foto(d), { "a.js": "1" });
  });

  test("un fallo a mitad deshace en el momento", () => {
    const d = proyecto(V1);
    guardar(d);
    poner(d, CAMBIO);
    const antes = foto(d);
    const v = /** @type {any} */ (destinoDeVersion(d, 1));
    const r = volver(d, v, planificar(d, v).huella, { alCambiar: (n) => { if (n === 4) throw Object.assign(new Error("x"), { code: "ENOSPC" }); } });
    assert.equal(r.ok, false);
    assert.deepEqual(foto(d), antes);
    assert.ok(!existsSync(join(d, ".sdd/versiones/en-curso.json")));
  });

  test("una copia guardada dañada se detecta antes de tocar nada", async () => {
    const d = proyecto();
    guardar(d);
    poner(d, { "index.html": "dos", "src/año nuevo.js": "a2" });
    const s = /** @type {string} */ (leerVersion(d, 1)?.archivos[0].sha);
    chmodSync(join(d, ".sdd/versiones/objetos", s.slice(0, 2), s), 0o600);
    writeFileSync(join(d, ".sdd/versiones/objetos", s.slice(0, 2), s), "basura");
    const antes = foto(d);
    const r = await irA(d, 1);
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /dañada/);
    assert.deepEqual(foto(d), antes);
  });

  test("donde iba un archivo hay una carpeta con algo que no se guarda: se niega", async () => {
    const d = proyecto({ "x": "archivo", "a.js": "1" });
    guardar(d);
    poner(d, { "x": null, "x/.env": "K=1", "a.js": "2" });
    const antes = foto(d);
    const r = await irA(d, 1);
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /en ese sitio hay ahora otra cosa/);
    assert.deepEqual(foto(d), antes);
  });

  test("con una construcción en marcha no se vuelve", async () => {
    const d = proyecto();
    guardar(d);
    poner(d, { "index.html": "dos" });
    mkdirSync(join(d, ".sdd/motor"), { recursive: true });
    writeFileSync(join(d, ".sdd/motor/proyecto.lock"), JSON.stringify({ pid: process.ppid, ts: Date.now() }));
    const r = await irA(d, 1);
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /ya está en curso/);
    assert.equal(foto(d)["index.html"], "dos");
  });

  test("un enlace a otro sitio no se sigue ni al guardar ni al volver", async () => {
    const d = proyecto({ "a.js": "1", "c/f.js": "f1" });
    const otro = proyecto({ "f.js": "ajeno" });
    guardar(d);
    rmSync(join(d, "c"), { recursive: true });
    symlinkSync(otro, join(d, "c"), "junction");
    poner(d, { "a.js": "2" });
    const r = await irA(d, 1);
    assert.equal(r.codigo, 0, r.texto);
    assert.match(r.texto, /c\/f\.js \(ahora es un enlace/);
    assert.deepEqual(foto(otro), { "f.js": "ajeno" });
  });

  test("Windows: un archivo abierto en exclusiva por otro programa no deja nada a medias", { skip: process.platform !== "win32" }, async () => {
    const d = proyecto({ "a.js": "a1", "m.js": "m1", "z.js": "z1" });
    guardar(d);
    poner(d, { "a.js": "a2", "m.js": "m2", "z.js": "z2" });
    const antes = foto(d);
    // Se deja leer (como hace un editor), pero no reemplazar
    const p = spawn("powershell.exe", ["-NoProfile", "-Command", `$f=[IO.File]::Open('${join(d, "m.js").replaceAll("'", "''")}','Open','Read','Read'); 'listo'; [Console]::In.ReadLine() | Out-Null; $f.Close()`], { stdio: ["pipe", "pipe", "inherit"] });
    try {
      await new Promise((ok) => p.stdout.once("data", ok));
      const r = await irA(d, 1);
      assert.equal(r.codigo, 1, r.texto);
      assert.match(r.texto, /«m\.js».*Todo quedó como estaba/s);
      assert.deepEqual(foto(d), antes);
    } finally { p.stdin.write("\n"); p.stdin.end(); await new Promise((ok) => p.once("exit", ok)); }
    assert.equal((await irA(d, 1)).codigo, 0);
  });

  test("cambiar solo las mayúsculas de un nombre también se recupera", async () => {
    const d = proyecto({ "Foto.txt": "f", "a": "1" });
    guardar(d);
    renameSync(join(d, "Foto.txt"), join(d, "tmp")); renameSync(join(d, "tmp"), join(d, "foto.txt"));
    assert.equal((await irA(d, 1)).codigo, 0);
    assert.deepEqual(readdirSync(d).filter((f) => /foto/i.test(f)), ["Foto.txt"]);
  });
});

describe("copias de la página y tareas", () => {
  test("una copia de comprobar-sitio se lista y se recupera sin tocar lo de fuera", async () => {
    const d = proyecto({ "web/index.html": "w1", "web/k.js": `"${CLAVE}"`, "otro.js": "o1" });
    const c = copiaDeSeguridad(d, { sitio: "web" });
    assert.ok(c.ok);
    const id = c.carpeta.split("/").pop() ?? "";
    poner(d, { "web/index.html": "w2", "web/nueva.html": "n", "web/k.js": "limpio", "otro.js": "o2" });
    assert.match((await orden(cmdVersiones, d, [])).texto, new RegExp(id));
    const r = await irA(d, id);
    assert.equal(r.codigo, 0, r.texto);
    assert.deepEqual(foto(d), { "web/index.html": "w1", "web/k.js": "limpio", "otro.js": "o2" });
    assert.equal((await irA(d, 1)).codigo, 0);
    assert.equal(foto(d)["web/nueva.html"], "n");
  });

  test("una copia antigua, sin nota, pide la carpeta y no quita nada", async () => {
    const d = proyecto({ "web/index.html": "w1" });
    const c = copiaDeSeguridad(d, { sitio: "web" });
    assert.ok(c.ok);
    rmSync(join(d, ".sdd/sitio/notas-de-copias"), { recursive: true });
    const id = c.carpeta.split("/").pop() ?? "";
    poner(d, { "web/index.html": "w2", "web/n.html": "n" });
    assert.match((await irA(d, id)).texto, /--carpeta/);
    assert.equal((await irA(d, id, {}, ["--carpeta", "web"])).codigo, 0);
    assert.deepEqual(foto(d), { "web/index.html": "w1", "web/n.html": "n" });
  });

  test("avisa de las tareas que seguirán dadas por hechas, y lo anota sin tocar lo anterior", async () => {
    const d = proyecto();
    guardarVersion(d, { tipo: "a_mano", descripcion: "p", ahora: new Date("2026-01-01T00:00:00Z") });
    const linea = JSON.stringify({ id: "1", type: "task_completed", ts: "2026-02-01T00:00:00Z", taskId: "T7", payload: {} }) + "\n";
    poner(d, { "index.html": "dos", ".sdd/events.jsonl": linea });
    const r = await irA(d, 1);
    assert.match(r.texto, /seguirá dando por hechas T7/);
    const log = readFileSync(join(d, ".sdd/events.jsonl"), "utf8");
    assert.ok(log.startsWith(linea));
    assert.match(log, /Vuelta a la versión 1/);
  });
});

describe("por terminal", () => {
  test("listar y guardar funcionan de verdad; volver sin terminal no cambia nada", () => {
    const d = proyecto();
    const f = (/** @type {string[]} */ ...a) => spawnSync(process.execPath, [CLI, ...a], { cwd: d, encoding: "utf8" });
    assert.match(f("versiones").stdout, /Todavía no hay ninguna/);
    assert.match(f("versiones", "guardar", "Con el menú").stdout, /Versión 1 guardada: Con el menú/);
    assert.match(f("versiones").stdout, /1 {3}\d\d\/\d\d\/\d{4} \d\d:\d\d {3}Con el menú {3}← así está ahora/);
    poner(d, { "index.html": "dos" });
    const r = f("volver", "1");
    assert.equal(r.status, 1);
    assert.match(r.stdout, /ejecuta tú: fragua volver 1/);
    assert.equal(foto(d)["index.html"], "dos");
    for (const a of [["volver"], ["volver", "9"], ["volver", "../x"], ["versiones", "borrar"], ["versiones", "--x"]]) assert.equal(f(...a).status, 1, a.join(" "));
  });
});

describe("durante la construcción", () => {
  after(() => matarPendientes());
  test("`run` guarda un punto antes y otro al terminar la tarea; volver al primero quita lo construido", async () => {
    const e = escenario({ mutacion: "no" });
    process.env.FRAGUA_HOME = e.home;   // el sello es de la misma persona que construyó
    escribirGuion(e);
    const antes = foto(e.dir);
    const r = await ejecutar(e, ["run", "--tasks", "tareas.json"]);
    assert.equal(r.codigo, 0, r.salida);
    const { versiones } = listarVersiones(e.dir);
    assert.deepEqual(versiones.map((v) => v.tipo), ["automatica", "automatica"], r.salida);
    assert.match(versiones[1].descripcion, /^Antes de construir /);
    assert.match(versiones[0].descripcion, /^Tarea \S+ terminada/);
    assert.notDeepEqual(foto(e.dir), antes);
    const v = await irA(e.dir, 1);
    assert.equal(v.codigo, 0, v.texto);
    assert.match(v.texto, /seguirá dando por hechas/);
    assert.deepEqual(foto(e.dir), antes);
  });
});

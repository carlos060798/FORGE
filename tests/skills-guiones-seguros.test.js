// @ts-check
/**
 * Spec 2026-12-02-skills-y-comandos-que-no-danan, R001 (hallazgo H03): los guiones de publicación de las skills, ejecutados de
 * verdad con `gh`, `vercel`, `git push`, `npm` y `curl` falsos en un PATH temporal. Nada sale del equipo. Sin bash (en Windows,
 * el de Git) las pruebas de ejecución se saltan y lo dicen.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync, unlinkSync } from "node:fs";
import { join } from "node:path";

import { CREDENCIAL, ROOT, bloquesBash, buscarBash, ejecutar, ejecutarTexto, entornoFalso } from "./ayudas/guiones-falsos.js";

const bash = buscarBash();
const salto = bash ? false : "no hay bash en este equipo: los guiones no se ejecutan";
const GITHUB = join(ROOT, "skills", "github-connect", "scripts", "github-connect.sh");
const DESPLIEGUE = join(ROOT, "skills", "vercel-deploy", "scripts", "deploy.sh");
const ENVOLTORIO = join(ROOT, "skills", "vercel-deploy", "scripts", "vercel-deploy.sh");

const ESTADO = '{\n  "pipeline_step": "done",\n  "aprobacion": { "spec": "x", "por": "persona" },\n  "proveedor": "ollama"\n}\n';
const CONFIG = 'idioma: español\nllm:\n  provider: ollama\npresupuesto:\n  tope_usd: 2.00\npuertas:\n  cobertura: "npm run cobertura"\n';

/** Un proyecto con estado y configuración propios, y un archivo de secretos sin ignorar. */
function proyectoGithub(o = {}) {
  const e = entornoFalso(o);
  e.git("init", "-q");
  e.escribir(".sdd/estado.json", ESTADO);
  e.escribir(".sdd/sdd.config.yaml", CONFIG);
  e.escribir("README.md", "# demo\n");
  e.escribir("src/mi archivo.js", "export const a = 1;\n");
  e.escribir(".env", "CLAVE=secreta\n");
  return e;
}

/** @param {ReturnType<typeof entornoFalso>} e */
function intactos(e) {
  assert.equal(e.leer(".sdd/estado.json"), ESTADO, "el estado del proyecto cambió");
  assert.equal(e.leer(".sdd/sdd.config.yaml"), CONFIG, "la configuración del proyecto cambió");
}

/** @param {string[]} llamadas */
const escrituras = (llamadas) => llamadas.filter((l) => /^(gh repo create|git push|vercel )/.test(l));

/** Vista previa y después confirmación con la huella que imprime. */
function publicarGithub(e, args = [], env = {}) {
  const previa = ejecutar(/** @type {string} */ (bash), e, GITHUB, args, env);
  const huella = /Huella: ([0-9a-f]{8,})/.exec(previa.salida)?.[1];
  assert.equal(previa.codigo, 3, previa.salida);
  assert.ok(huella, previa.salida);
  assert.deepEqual(escrituras(e.llamadas()), [], "la vista previa no publica nada");
  e.olvidar();
  return ejecutar(/** @type {string} */ (bash), e, GITHUB, [...args, "--confirmar", huella], env);
}

describe("R001: github-connect", { skip: salto }, () => {
  test("CA-001-04: sin confirmar muestra la vista previa, sale con 3 y no escribe nada fuera", () => {
    const e = proyectoGithub();
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB);
    assert.equal(r.codigo, 3, r.salida);
    assert.deepEqual(escrituras(e.llamadas()), []);
    assert.ok(!e.llamadas().some((l) => /^git (add|commit|remote add|branch -)/.test(l)), e.llamadas().join("\n"));
    assert.match(r.salida, /Visibilidad: private/);
    assert.match(r.salida, /persona\/proyecto/);
    assert.match(r.salida, /README\.md/);
    assert.match(r.salida, /excluid[\s\S]*\.env/i);
    assert.equal(e.git("rev-parse", "--verify", "-q", "HEAD").status, 1, "no se hizo ningún commit");
    intactos(e);
  });

  test("CA-001-01/03/05: confirmado, crea un repositorio PRIVADO, no versiona el secreto y no toca .sdd/estado.json ni la configuración", () => {
    const e = proyectoGithub();
    const r = publicarGithub(e);
    assert.equal(r.codigo, 0, r.salida);
    const llamadas = e.llamadas();
    const crear = llamadas.filter((l) => l.startsWith("gh repo create"));
    assert.equal(crear.length, 1, llamadas.join("\n"));
    assert.match(crear[0], / --private( |$)/);
    assert.ok(!llamadas.some((l) => /--public\b/.test(l)), llamadas.join("\n"));
    assert.ok(!llamadas.some((l) => /^git add (-A|--all|\.)( |$)/.test(l)), llamadas.join("\n"));
    assert.ok(llamadas.some((l) => l.startsWith("git push -u origin main")), llamadas.join("\n"));
    const versionados = e.git("ls-files").stdout.split("\n").filter(Boolean);
    assert.ok(versionados.includes("README.md") && versionados.includes("src/mi archivo.js"), versionados.join());
    assert.ok(!versionados.includes(".env"), "el secreto quedó versionado");
    intactos(e);
    assert.match(e.leer(".sdd/github.yaml"), /visibility: "private"/);
    assert.doesNotMatch(e.leer(".sdd/github.yaml"), new RegExp(CREDENCIAL));
    assert.ok(!r.salida.includes(CREDENCIAL), "la credencial apareció en la salida");
    assert.ok(!llamadas.some((l) => l.includes("--show-token")));
    assert.deepEqual(e.archivosTemporales(), [], "escribió en la carpeta temporal");
  });

  test("CA-001-03: una visibilidad desconocida sale con 2 antes de llamar a nada", () => {
    const e = proyectoGithub();
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB, ["demo", "d", "publico"]);
    assert.equal(r.codigo, 2, r.salida);
    assert.deepEqual(e.llamadas(), []);
    intactos(e);
  });

  test("CA-001-03: público solo si se pide, y la vista previa lo dice en su línea", () => {
    const e = proyectoGithub();
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB, ["--visibilidad", "public"]);
    assert.equal(r.codigo, 3, r.salida);
    assert.match(r.salida, /^\s*Visibilidad: public/m);
    assert.deepEqual(escrituras(e.llamadas()), []);
  });

  test("CA-001-04: una huella que no es la del contenido, o un archivo cambiado después, no publica", () => {
    const e = proyectoGithub();
    const previa = ejecutar(/** @type {string} */ (bash), e, GITHUB);
    const huella = /Huella: ([0-9a-f]+)/.exec(previa.salida)?.[1] ?? "";
    assert.ok(huella, previa.salida);
    e.escribir("README.md", "# cambiado después\n");
    for (const h of [huella, "0123456789ab"]) {
      e.olvidar();
      const r = ejecutar(/** @type {string} */ (bash), e, GITHUB, ["--confirmar", h]);
      assert.equal(r.codigo, 3, r.salida);
      assert.deepEqual(escrituras(e.llamadas()), []);
    }
    intactos(e);
  });

  for (const [titulo, env] of /** @type {const} */ ([["el push falla", { GIT_PUSH: "1" }], ["crear el repositorio falla", { GH_CREAR: "1" }], ["el commit falla", { GIT_COMMIT: "1" }]])) {
    test(`CA-001-06: si ${titulo}, sale con 1 sin anunciar éxito y conserva .sdd/`, () => {
      const e = proyectoGithub();
      const r = publicarGithub(e, [], env);
      assert.equal(r.codigo, 1, r.salida);
      assert.doesNotMatch(r.salida, /completad|éxito/i);
      if (!("GIT_PUSH" in env)) assert.ok(!e.llamadas().some((l) => l.startsWith("git push")), e.llamadas().join("\n"));
      assert.ok(!existsSync(join(e.proyecto, ".sdd", "github.yaml")), "anotó una conexión que no se hizo");
      intactos(e);
    });
  }

  test("CA-001-05: un secreto ya versionado detiene la publicación (código 1)", () => {
    const e = proyectoGithub();
    e.git("add", "-f", ".env");
    e.git("commit", "-qm", "con secreto");
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /\.env/);
    assert.deepEqual(escrituras(e.llamadas()), []);
  });

  test("CA-001-05: un secreto borrado pero presente en el historial también la detiene", () => {
    const e = proyectoGithub();
    e.git("add", "-f", ".env");
    e.git("commit", "-qm", "con secreto");
    e.git("rm", "-q", ".env");
    e.git("commit", "-qm", "sin secreto");
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB);
    assert.equal(r.codigo, 1, r.salida);
    assert.match(r.salida, /historial/i);
    assert.deepEqual(escrituras(e.llamadas()), []);
  });

  test("CA-001-05: un archivo con una credencial escrita dentro queda excluido", () => {
    const e = proyectoGithub();
    e.escribir("notas.txt", `mi clave es ${CREDENCIAL}\n`);
    const r = publicarGithub(e);
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(!e.git("ls-files").stdout.includes("notas.txt"));
    assert.ok(!r.salida.includes(CREDENCIAL));
  });

  test("CA-001-06: un origin hacia otro repositorio no se borra (código 1)", () => {
    const e = proyectoGithub();
    e.git("remote", "add", "origin", "https://github.com/otra/cosa.git");
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB);
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(e.git("remote", "get-url", "origin").stdout.trim(), "https://github.com/otra/cosa.git");
    assert.deepEqual(escrituras(e.llamadas()), []);
  });

  test("CA-001-06: si ya existe un repositorio PÚBLICO con ese nombre, no se le sube nada", () => {
    const e = proyectoGithub();
    const r = ejecutar(/** @type {string} */ (bash), e, GITHUB, [], { GH_VISIBILIDAD_REMOTA: "PUBLIC" });
    assert.equal(r.codigo, 1, r.salida);
    assert.deepEqual(escrituras(e.llamadas()), []);
    intactos(e);
  });

  test("CA-001-07: sin credencial o sin sesión, código 4", () => {
    const e = proyectoGithub();
    assert.equal(ejecutar(/** @type {string} */ (bash), e, GITHUB, [], { GITHUB_TOKEN: "" }).codigo, 4);
    assert.equal(ejecutar(/** @type {string} */ (bash), e, GITHUB, [], { GH_AUTH: "1" }).codigo, 4);
    assert.deepEqual(escrituras(e.llamadas()), []);
    intactos(e);
  });
});

/** Un proyecto ya versionado y limpio, listo para desplegar. */
function proyectoVercel({ estatico = false } = {}) {
  const e = entornoFalso();
  e.git("init", "-q");
  e.escribir(".sdd/estado.json", ESTADO);
  e.escribir(".sdd/sdd.config.yaml", CONFIG);
  e.escribir("index.html", "<!doctype html><title>x</title>\n");
  if (!estatico) e.escribir("package.json", '{ "name": "demo", "dependencies": { "next": "1" }, "scripts": { "test": "x", "build": "x" } }\n');
  e.git("add", "index.html", ".sdd/estado.json", ".sdd/sdd.config.yaml", ...(estatico ? [] : ["package.json"]));
  e.git("commit", "-qm", "base");
  return e;
}
const despliegues = (e) => e.leer(".sdd/despliegues.jsonl").trim().split("\n").map((l) => JSON.parse(l));

for (const [nombre, guion] of /** @type {const} */ ([["deploy.sh", DESPLIEGUE], ["vercel-deploy.sh", ENVOLTORIO]])) {
  describe(`R001: vercel-deploy (${nombre})`, { skip: salto }, () => {
    const correr = (e, args = [], env = {}) => ejecutar(/** @type {string} */ (bash), e, guion, args, env);

    test("CA-001-04: sin confirmar sale con 3 y no llama a vercel", () => {
      const e = proyectoVercel();
      const r = correr(e);
      assert.equal(r.codigo, 3, r.salida);
      assert.deepEqual(escrituras(e.llamadas()), []);
      assert.ok(!existsSync(join(e.proyecto, ".sdd", "despliegues.jsonl")));
      intactos(e);
    });

    test("CA-001-01/02: confirmado despliega, añade una línea por despliegue y no toca el estado ni la configuración", () => {
      const e = proyectoVercel();
      for (const n of [1, 2]) {
        const r = correr(e, ["--confirmar"]);
        assert.equal(r.codigo, 0, r.salida);
        assert.equal(despliegues(e).length, n);
        intactos(e);
        e.git("checkout", "-q", "--", ".");
      }
      const [d] = despliegues(e);
      assert.equal(d.url, "https://demo-abc123.vercel.app");
      assert.equal(d.estado, "OK");
      assert.deepEqual(e.archivosTemporales(), []);
    });

    test("CA-001-02: si la comprobación de salud falla, revierte, lo anota y sale con 1", () => {
      const e = proyectoVercel();
      const r = correr(e, ["--confirmar"], { CURL_CODIGO: "500" });
      assert.equal(r.codigo, 1, r.salida);
      assert.ok(e.llamadas().some((l) => l.startsWith("vercel rollback")), e.llamadas().join("\n"));
      assert.equal(despliegues(e).at(-1).estado, "REVERTIDO");
      intactos(e);
    });

    test("CA-001-06: si el despliegue o las pruebas fallan, sale con 1 sin anunciar éxito", () => {
      for (const env of [{ VERCEL_SALIDA: "1" }, { NPM_PRUEBAS: "1" }]) {
        const e = proyectoVercel();
        const r = correr(e, ["--confirmar"], env);
        assert.equal(r.codigo, 1, r.salida);
        assert.doesNotMatch(r.salida, /DESPLIEGUE COMPLETADO|éxito/i);
        if ("NPM_PRUEBAS" in env) assert.deepEqual(escrituras(e.llamadas()), []);
        intactos(e);
      }
    });

    test("CA-001-05: con cambios sin confirmar no añade ni hace commit por su cuenta, y no publica", () => {
      const e = proyectoVercel();
      e.escribir("index.html", "<!doctype html><title>cambiado</title>\n");
      const antes = e.git("rev-parse", "HEAD").stdout;
      const r = correr(e, ["--confirmar"]);
      assert.equal(r.codigo, 1, r.salida);
      assert.equal(e.git("rev-parse", "HEAD").stdout, antes);
      assert.ok(!e.llamadas().some((l) => /^git (add|commit)/.test(l)), e.llamadas().join("\n"));
      assert.deepEqual(escrituras(e.llamadas()), []);
      intactos(e);
    });

    test("sitio estático: se comprueba con fragua comprobar-sitio y no se llama a npm", () => {
      const e = proyectoVercel({ estatico: true });
      assert.equal(correr(e, ["--confirmar"], { FRAGUA_SALIDA: "1" }).codigo, 1);
      assert.deepEqual(escrituras(e.llamadas()), []);
      const r = correr(e, ["--confirmar"]);
      assert.equal(r.codigo, 0, r.salida);
      assert.ok(e.llamadas().some((l) => l.startsWith("fragua comprobar-sitio --exigir-revision")));
      assert.ok(!e.llamadas().some((l) => l.startsWith("npm ")), e.llamadas().join("\n"));
      intactos(e);
    });

    test("CA-001-07: sin credencial, código 4", () => {
      const e = proyectoVercel();
      assert.equal(correr(e, ["--confirmar"], { VERCEL_TOKEN: "" }).codigo, 4);
      assert.deepEqual(escrituras(e.llamadas()), []);
    });
  });
}

describe("R001: la referencia del procedimiento tampoco pisa el estado", { skip: salto }, () => {
  test("el paso de registro de references/pasos-del-flujo.md solo añade a su propio registro", () => {
    const texto = readFileSync(join(ROOT, "skills", "vercel-deploy", "references", "pasos-del-flujo.md"), "utf8");
    const paso = bloquesBash(texto).find((b) => b.includes("despliegues.jsonl"));
    assert.ok(paso, "no hay un bloque que registre en .sdd/despliegues.jsonl");
    const e = proyectoVercel();
    for (let i = 0; i < 2; i++) {
      const r = ejecutarTexto(/** @type {string} */ (bash), e, `DEPLOY_URL=https://demo.vercel.app\nESTADO=OK\n${paso}`);
      assert.equal(r.codigo, 0, r.salida);
    }
    assert.equal(despliegues(e).length, 2);
    intactos(e);
    unlinkSync(join(e.proyecto, ".sdd", "despliegues.jsonl"));
  });
});

/** @param {string} dir @returns {string[]} rutas absolutas */
function archivos(dir) {
  return readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? archivos(join(dir, n)) : [join(dir, n)]));
}

describe("CA-001-08: textos y guiones de las dos skills de publicación", () => {
  const todos = [...archivos(join(ROOT, "skills", "github-connect")), ...archivos(join(ROOT, "skills", "vercel-deploy")),
    join(ROOT, "commands", "sdd.constitucion.md"), join(ROOT, "commands", "sdd.canary.md")];
  /** @param {RegExp} re */
  const hallazgos = (re) => todos.flatMap((f) => readFileSync(f, "utf8").split("\n").flatMap((l, i) => (re.test(l) ? [`${f.slice(ROOT.length + 1)}:${i + 1}: ${l.trim()}`] : [])));

  test("nadie escribe encima del estado ni de la configuración, y las dos skills tampoco les añaden nada", () => {
    assert.deepEqual(hallazgos(/(?<![>-])>(?!>)\s*"?\.sdd\/(estado\.json|sdd\.config\.yaml)(?![.\w])/), []);
    assert.deepEqual(hallazgos(/>>\s*"?\.sdd\/(estado\.json|sdd\.config\.yaml)/).filter((h) => h.startsWith("skills")), []);
  });
  test("sin /tmp, sin --show-token, sin añadir todo de una vez y sin errores tragados en git o gh", () => {
    assert.deepEqual(hallazgos(/\/tmp\/|--show-token/), []);
    assert.deepEqual(hallazgos(/^\s*git add (-A|--all|\.)(\s|$)/), []);
    assert.deepEqual(hallazgos(/(git|gh) (commit|push|repo|remote)\b.*(\|\| *true|2>\/dev\/null)/), []);
  });
  test("ningún archivo declara público como valor por defecto", () => {
    assert.deepEqual(hallazgos(/(default|por defecto)[^\n]{0,20}["'«`]public["'»`]|:=public\b|:-public\b|visibility: "public"/i), []);
  });
});

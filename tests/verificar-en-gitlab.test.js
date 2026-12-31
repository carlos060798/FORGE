// @ts-check
/**
 * Spec 2026-12-05-integraciones-gitlab-jira-historias: CA-002-01, CA-002-02, CA-002-03, CA-002-04, CA-002-05
 * La plantilla de GitLab CI se comprueba como texto (no hay un GitLab donde ejecutarla) y los dos guiones que la
 * sostienen, con el Docker falso. El cambio de usuario real solo ocurre como root en Linux: aquí no se ejecuta.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, isAbsolute } from "node:path";
import { fileURLToPath } from "node:url";

import { principal as veredicto } from "../scripts/verificar-en-ci.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PLANTILLA = "templates/veredicto-fragua.yml";
const FALSO = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-gitlab-ci-test-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const PASA = `import {test} from "node:test"; import assert from "node:assert"; test("ok", () => assert.equal(1, 1));`;
const FALLA = `import {test} from "node:test"; import assert from "node:assert"; test("mal", () => assert.equal(1, 2));`;

const preparador = () => import("../scripts/verificar-en-gitlab.mjs");

/** @param {string} cuerpo */
function proyectoDeCi(cuerpo) {
  const dir = join(base, `c${++n}`);
  const proyecto = join(dir, "proyecto");
  mkdirSync(join(proyecto, "tests"), { recursive: true });
  mkdirSync(join(dir, "tmp"));
  writeFileSync(join(proyecto, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(proyecto, "tests", "a.test.js"), cuerpo);
  return { dir, proyecto };
}

/** El veredicto de verdad (guion y CLI) con el Docker falso, dentro de este proceso. @param {{ dir: string }} c */
function lanzadorFalso(c) {
  /** @type {{ env: Record<string, string|undefined>, usuario: unknown }[]} */
  const vistas = [];
  let registro = "";
  const lanzar = async (/** @type {{ env: Record<string, string|undefined>, usuario: unknown }} */ o) => {
    vistas.push(o);
    return veredicto(o.env, {
      escribir: (t) => { registro += t + "\n"; },
      ejecutar: (argumentos) => {
        const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
        const t = join(c.dir, "tmp");
        const r = spawnSync(process.execPath, [FALSO, ...argumentos], { encoding: "utf8", timeout: 120_000, env: { ...heredado, TEMP: t, TMP: t, TMPDIR: t } });
        return { codigo: r.status, salida: r.stdout, errores: r.stderr };
      },
    });
  };
  return { lanzar, vistas, registro: () => registro };
}

const dentroDe = (/** @type {string} */ padre, /** @type {string} */ hijo) => {
  const r = relative(padre, hijo);
  return r !== "" && !r.startsWith("..") && !isAbsolute(r);
};

describe("plantilla de GitLab CI", () => {
  const crudo = existsSync(join(RAIZ, PLANTILLA)) ? readFileSync(join(RAIZ, PLANTILLA), "utf8").replace(/\r\n/g, "\n") : "";
  const sinComentarios = crudo.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");
  const [cabecera = "", cuerpo = ""] = sinComentarios.split(/^---$/m);

  /** Líneas de una clave de lista del trabajo (`before_script`, `script`). @param {string} clave */
  const ordenesDe = (clave) => {
    const m = new RegExp(`^ {2}${clave}:\\n((?: {4}.*\\n)+)`, "m").exec(cuerpo + "\n");
    return (m?.[1] ?? "").split("\n").filter(Boolean);
  };

  test("CA-002-01: se incluye con la versión completa de Fragua y solo corre en solicitudes de fusión", () => {
    assert.ok(crudo, `falta ${PLANTILLA}`);
    assert.match(cabecera, /^spec:\n {2}inputs:\n/m);
    const ref = /^ {4}fragua-ref:\n((?: {6}.*\n)+)/m.exec(cabecera)?.[1] ?? "";
    assert.match(ref, /regex: \^\[0-9a-f\]\{40\}\$/);
    assert.doesNotMatch(ref, /default:/, "la referencia no puede tener valor por defecto");
    const reglas = /^ {2}rules:\n((?: {4}.*\n)+)/m.exec(cuerpo)?.[1] ?? "";
    assert.deepEqual(reglas.trim().split("\n"), ['- if: $CI_PIPELINE_SOURCE == "merge_request_event"']);
    assert.ok(ordenesDe("before_script").some((o) => /rev-parse HEAD.*=.*"\$FRAGUA_REF"/.test(o)), "no comprueba qué commit copió");
  });

  test("CA-002-03: ninguna entrada se pega en una orden; no usa credenciales del trabajo ni modelos", () => {
    const ordenes = [...ordenesDe("before_script"), ...ordenesDe("script")];
    assert.ok(ordenes.length >= 4, ordenes.join("\n"));
    for (const o of ordenes) assert.doesNotMatch(o, /\$\[\[/, `entrada pegada en una orden: ${o}`);
    assert.doesNotMatch(sinComentarios, /CI_JOB_TOKEN|CI_REGISTRY|_API_KEY|secrets:|id_tokens:/);
    const instalaciones = ordenes.filter((o) => /\bnpm\b.*\b(ci|install|i)\b/.test(o));
    assert.equal(instalaciones.length, 1);
    assert.match(instalaciones[0], /npm ci --omit=dev --ignore-scripts/);
    assert.match(cuerpo, /^ {2}inherit:\n {4}default: false$/m);
    assert.match(cuerpo, /^ {2}dependencies: \[\]$/m);
  });

  test("CA-002-02: el informe se guarda siempre y el veredicto queda como datos; el fallo no se permite", () => {
    assert.match(cuerpo, /^ {2}artifacts:\n {4}when: always$/m);
    assert.match(cuerpo, /^ {6}dotenv: fragua-veredicto\/veredicto\.env$/m);
    assert.doesNotMatch(cuerpo, /allow_failure/);
    assert.match(ordenesDe("script").join("\n"), /verificar-en-gitlab\.mjs/);
    assert.match(cuerpo, /^ {2}timeout: \$\[\[ inputs\.minutos \]\] minutes$/m);
  });

  test("todas las variables de veredicto que pone la plantilla las lee un guion", () => {
    const guiones = ["verificar-en-gitlab.mjs", "verificar-en-ci.mjs"].map((g) => (existsSync(join(RAIZ, "scripts", g)) ? readFileSync(join(RAIZ, "scripts", g), "utf8") : "")).join("\n");
    const puestas = [...new Set([...cuerpo.matchAll(/^ {4}(VEREDICTO_[A-Z_]+):/gm)].map((m) => m[1]))];
    assert.ok(puestas.length >= 5, puestas.join(", "));
    for (const v of puestas) assert.ok(guiones.includes(v), `ningún guion lee ${v}`);
  });
});

describe("veredicto en un registro de GitLab", () => {
  const entorno = () => {
    const c = proyectoDeCi(PASA);
    return {
      ...c,
      env: /** @type {Record<string, string>} */ ({
        VEREDICTO_PLATAFORMA: "gitlab", VEREDICTO_PROYECTO: c.proyecto, VEREDICTO_DEMOSTRAR: "false",
        VEREDICTO_INFORME: join(c.dir, "informe.json"), VEREDICTO_RESUMEN: join(c.dir, "resumen.md"), VEREDICTO_DOTENV: join(c.dir, "veredicto.env"),
        GITHUB_OUTPUT: join(c.dir, "no-debe.txt"), GITHUB_STEP_SUMMARY: join(c.dir, "no-debe.md"),
      }),
    };
  };

  test("CA-002-02 y CA-002-03: sin órdenes de otra plataforma ni secuencias de control; deja resumen y datos", async () => {
    const c = entorno();
    const hostil = "section_start:1:x\r\u001b[0Koculto\nsection_end:1:x\r\u001b[0K\n\u001b[8mtapado\u001b[0m";
    let log = "";
    const codigo = await veredicto(c.env, {
      escribir: (t) => { log += t + "\n"; },
      ejecutar: () => ({ codigo: 1, salida: JSON.stringify({ formato: 1, veredicto: "falla", codigoSalida: 1, motivo: "no\u009b", salida: hostil, avisos: [] }), errores: "a\u001b[2Jb" }),
    });
    assert.equal(codigo, 1);
    assert.match(log, /Veredicto de Fragua: FALLA/);
    assert.match(log, /oculto/);
    const controles = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u2028\u2029]/;
    assert.doesNotMatch(log, controles);
    assert.doesNotMatch(log, /^::/m);
    assert.doesNotMatch(readFileSync(c.env.VEREDICTO_RESUMEN, "utf8"), controles);
    assert.equal(readFileSync(c.env.VEREDICTO_DOTENV, "utf8"), "FRAGUA_VEREDICTO=falla\nFRAGUA_CODIGO=1\n");
    assert.equal(existsSync(c.env.GITHUB_OUTPUT) || existsSync(c.env.GITHUB_STEP_SUMMARY), false);
  });

  test("CA-002-02: una plataforma que no se conoce no verifica nada", async () => {
    const c = entorno();
    let llamado = false;
    const codigo = await veredicto({ ...c.env, VEREDICTO_PLATAFORMA: "otra" }, { escribir: () => {}, ejecutar: () => { llamado = true; return { codigo: 0, salida: "", errores: "" }; } });
    assert.equal(codigo, 1);
    assert.equal(llamado, false);
  });
});

describe("preparación del trabajo", () => {
  test("CA-002-02: pasa → 0 y falla → 1, con informe, resumen y datos dentro del proyecto; no deja nada más", async () => {
    const { principal } = await preparador();
    for (const [cuerpo, codigo, esperado] of /** @type {const} */ ([[PASA, 0, "pasa"], [FALLA, 1, "falla"]])) {
      const c = proyectoDeCi(cuerpo);
      const f = lanzadorFalso(c);
      const r = await principal({ ...process.env, VEREDICTO_PROYECTO: c.proyecto, VEREDICTO_DEMOSTRAR: "false" }, { lanzar: f.lanzar, usuario: null, escribir: () => {} });
      assert.equal(r, codigo, f.registro());
      const salida = join(c.proyecto, "fragua-veredicto");
      assert.deepEqual(readdirSync(salida).sort(), ["informe.json", "resumen.md", "veredicto.env"]);
      assert.equal(JSON.parse(readFileSync(join(salida, "informe.json"), "utf8")).veredicto, esperado);
      assert.match(readFileSync(join(salida, "veredicto.env"), "utf8"), new RegExp(`^FRAGUA_VEREDICTO=${esperado}$`, "m"));
      assert.equal(existsSync(join(c.proyecto, ".fragua-ci")), false);
      assert.equal(existsSync(String(f.vistas[0].env.VEREDICTO_PROYECTO)), false, "la copia del proyecto no se borró");
    }
  });

  test("CA-002-03 y CA-002-04: variables de una lista cerrada, copia fuera del proyecto y temporales dentro de él", async () => {
    const { principal } = await preparador();
    const c = proyectoDeCi(PASA);
    const certificados = join(c.dir, "certs");
    mkdirSync(certificados);
    for (const nombre of ["ca.pem", "cert.pem", "key.pem"]) writeFileSync(join(certificados, nombre), `contenido de ${nombre}`);
    /** @type {any} */
    let visto = null;
    await principal({
      PATH: process.env.PATH, VEREDICTO_PROYECTO: c.proyecto, VEREDICTO_COMANDO: "node --test", VEREDICTO_DIRECTORIO: ".",
      DOCKER_HOST: "tcp://docker:2376", DOCKER_TLS_VERIFY: "1", DOCKER_CERT_PATH: certificados,
      CI_JOB_TOKEN: "glpat-no-debe-pasar", CI_REGISTRY_PASSWORD: "x", CI_REPOSITORY_URL: "https://u:x@gitlab.example/p.git", OPENAI_API_KEY: "y", DESPLIEGUE: "z",
      VEREDICTO_INFORME: "/en/otra/parte", VEREDICTO_PLATAFORMA: "github",
    }, {
      usuario: null, escribir: () => {},
      lanzar: async ({ env }) => {
        visto = {
          env,
          copia: readFileSync(join(String(env.VEREDICTO_PROYECTO), "tests", "a.test.js"), "utf8"),
          clave: readFileSync(join(String(env.DOCKER_CERT_PATH), "key.pem"), "utf8"),
          temporal: existsSync(String(env.TMPDIR)),
        };
        return 4;
      },
    });
    assert.deepEqual(Object.keys(visto.env).sort(), [
      "DOCKER_CERT_PATH", "DOCKER_HOST", "DOCKER_TLS_VERIFY", "HOME", "PATH", "TMPDIR", "VEREDICTO_COMANDO", "VEREDICTO_DIRECTORIO",
      "VEREDICTO_DOTENV", "VEREDICTO_INFORME", "VEREDICTO_PLATAFORMA", "VEREDICTO_PROYECTO", "VEREDICTO_RESUMEN",
    ]);
    assert.equal(visto.env.VEREDICTO_PLATAFORMA, "gitlab");
    assert.equal(visto.copia, PASA);
    assert.equal(visto.temporal, true);
    assert.ok(dentroDe(c.proyecto, visto.env.TMPDIR), "los temporales deben quedar donde el servicio de aislamiento los ve");
    assert.ok(!dentroDe(c.proyecto, visto.env.VEREDICTO_PROYECTO), "la copia no puede estar dentro del proyecto");
    assert.ok(dentroDe(join(c.proyecto, "fragua-veredicto"), visto.env.VEREDICTO_INFORME));
    assert.notEqual(visto.env.DOCKER_CERT_PATH, certificados);
    assert.equal(visto.clave, "contenido de key.pem");
    assert.equal(existsSync(String(visto.env.DOCKER_CERT_PATH)), false, "la copia de los certificados no se borró");
  });

  test("CA-002-04: si el proyecto ya usa un nombre reservado, también como enlace, no se verifica y se dice", async (t) => {
    const { principal } = await preparador();
    for (const reservado of [".fragua-ci", "fragua-veredicto"]) {
      for (const forma of ["carpeta", "archivo", "enlace colgado"]) {
        const c = proyectoDeCi(PASA);
        const ruta = join(c.proyecto, reservado);
        if (forma === "carpeta") mkdirSync(ruta);
        else if (forma === "archivo") writeFileSync(ruta, "mío");
        else { try { symlinkSync(join(c.dir, "no-existe"), ruta, "junction"); } catch { t.diagnostic("sin enlaces en esta plataforma"); continue; } }
        let lanzado = false;
        let log = "";
        const r = await principal({ VEREDICTO_PROYECTO: c.proyecto }, { usuario: null, escribir: (x) => { log += x; }, lanzar: async () => { lanzado = true; return 0; } });
        assert.equal(r, 1, `${reservado} (${forma})`);
        assert.equal(lanzado, false);
        assert.ok(log.includes(reservado), log);
        if (forma === "archivo") assert.equal(readFileSync(ruta, "utf8"), "mío");
        assert.equal(existsSync(join(c.dir, "no-existe")), false);
      }
    }
  });

  test("CA-002-04: como root en Linux se verifica con un usuario sin privilegios; en lo demás, con el que haya", async () => {
    const { usuarioDelVerificador } = await preparador();
    assert.deepEqual(usuarioDelVerificador({ plataforma: "linux", uid: 0 }), { uid: 1000, gid: 1000 });
    assert.equal(usuarioDelVerificador({ plataforma: "linux", uid: 1001 }), null);
    assert.equal(usuarioDelVerificador({ plataforma: "win32", uid: undefined }), null);
  });

  test("CA-002-04: sin proyecto, o con un proyecto que no se puede copiar, no se lanza nada", async () => {
    const { principal } = await preparador();
    for (const env of [{}, { VEREDICTO_PROYECTO: join(base, "no-existe") }]) {
      let lanzado = false;
      const r = await principal(env, { usuario: null, escribir: () => {}, lanzar: async () => { lanzado = true; return 0; } });
      assert.equal(r, 1);
      assert.equal(lanzado, false);
    }
    assert.equal(existsSync(join(base, "no-existe")), false);
  });
});

describe("documentación", () => {
  test("CA-002-05: dice cómo se incluye, qué exige y que no se ha ejecutado en GitLab", () => {
    const doc = readFileSync(join(RAIZ, "docs", "verificar-en-ci.md"), "utf8");
    assert.match(doc, /templates\/veredicto-fragua\.yml/);
    assert.match(doc, /merge_request_event|solicitud(es)? de fusión/);
    assert.match(doc, /no se ha ejecutado (nunca )?en (ningún )?GitLab/i);
    assert.match(doc, /privilegi/i);
    assert.match(doc, /docs\.gitlab\.com\/ci\/inputs\//);
    assert.match(doc, /2026-12-05/);
  });
});

// @ts-check
/**
 * Spec 2026-12-04-publicacion-con-procedencia: CA-003-05, CA-003-06 y requisito 004 (lo que sale fuera).
 * La búsqueda de rutas personales y credenciales es por formas conocidas: no demuestra que no haya otra cosa.
 */
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { LISTA, esNoPublicable, leerLista, motivoDeOmision } from "../scripts/copia-publica.mjs";
import { PERFILES } from "../core/enrutador/perfiles.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const paquete = JSON.parse(leer("package.json"));
const lista = () => leerLista(leer(LISTA));

/** Todos los archivos del árbol salvo dependencias y carpetas locales. @param {string} dir @param {string[]} acc */
function arbol(dir = RAIZ, acc = []) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    if ([".git", "node_modules"].includes(e.name) || (dir === RAIZ && ["FORGE", "logs", "dist", "coverage"].includes(e.name))) continue;
    const ruta = join(dir, e.name);
    const r = relative(RAIZ, ruta).split(sep).join("/");
    // De .claude/ se publica lo versionado; las copias de trabajo y los ajustes locales no
    if (r === ".claude/worktrees" || r === ".claude/settings.local.json" || r === "evals/resultados" || r === ".sdd/motor") continue;
    if (e.isDirectory()) arbol(ruta, acc);
    else if (e.isFile()) acc.push(r);
  }
  return acc;
}

/** Nombres de usuario inventados que usan ejemplos y pruebas. */
const INVENTADOS = new Set(["x", "u", "yo", "a", "ana", "juan", "maria", "persona", "administrador", "runner", "alguien", "usuario-de-ejemplo"]);

/** Rutas de la carpeta personal de alguien cuyo nombre no es de ejemplo. @param {string} texto */
export function rutasPersonales(texto) {
  const salida = [];
  for (const m of texto.matchAll(/(?:\b[A-Za-z]:|(?<![\w.])\/[a-z])(?:\\{1,4}|\/)Users(?:\\{1,4}|\/)([A-Za-z0-9_][A-Za-z0-9._-]*)/gi)) {
    if (!INVENTADOS.has(m[1].toLowerCase())) salida.push(m[0]);
  }
  return salida;
}

const FORMAS_DE_CREDENCIAL = /sk-ant-[A-Za-z0-9_-]{20,}|sk-proj-[A-Za-z0-9_-]{30,}|ghp_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{60,}|npm_[A-Za-z0-9]{36}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|-----BEGIN (?:[A-Z]+ )?PRIVATE KEY-----\r?\n[A-Za-z0-9+/]{40}/g;
/** Los ejemplos se reconocen porque llevan el abecedario o lo dicen. */
const DE_EJEMPLO = /abcdefghij|ABCDEFGHIJ|EXAMPLE|EJEMPLO|FALSA/;

describe("CA-003-05: el paquete dice dónde reportar y cómo se publica", () => {
  test("CA-003-05: fallos, acceso público, etiqueta beta y sin exigir procedencia", () => {
    assert.equal(paquete.bugs?.url, "https://github.com/carlos060798/FORGE/issues");
    assert.equal(paquete.publishConfig?.access, "public");
    assert.equal(paquete.publishConfig?.tag, "beta");
    // npm falla al pedir procedencia fuera de una integración continua admitida: dejaría sin publicar desde el equipo
    assert.equal(paquete.publishConfig?.provenance, undefined);
    assert.equal(paquete.repository.url, "git+https://github.com/carlos060798/FORGE.git");
    assert.ok(paquete.keywords.includes("fragua"));
  });
});

describe("CA-003-06: la lista de publicación", () => {
  const t = leer("RELEASE-CHECKLIST.md");

  test("CA-003-06: dice que la primera publicación marca también la versión por defecto, con fuente fechada", () => {
    const i = t.indexOf("### Qué pasa con `latest`");
    assert.ok(i >= 0, "falta el apartado sobre latest");
    const s = t.slice(i, t.indexOf("\n### ", i + 5));
    assert.match(s, /primera publicación[^\n]*`latest`/i);
    assert.match(s, /https:\/\/docs\.npmjs\.com\//);
    assert.match(s, /https:\/\/github\.com\/npm\/registry\//);
    assert.match(s, /consultad[oa]s? el 2026-12-04/);
    assert.doesNotMatch(t, /`latest` se queda donde está|latest: '4\.2\.0'|el flujo \*\*no existe\*\*/);
  });

  test("CA-003-06: la secuencia de lo que hace el dueño, en orden", () => {
    const i = t.indexOf("### Secuencia del dueño");
    assert.ok(i >= 0, "falta la secuencia");
    const s = t.slice(i, t.indexOf("\n### ", i + 5));
    const pasos = [...s.matchAll(/^(\d+)\. \*\*([^*]+)\*\*/gm)];
    assert.deepEqual(pasos.map((p) => Number(p[1])), pasos.map((_, k) => k + 1));
    const orden = [/copia.*rama pública/i, /integración continua/i, /`main`/, /avisos privados/i, /publicar en npm/i, /publicación de confianza/i, /etiqueta y release/i, /anunciar/i];
    let desde = 0;
    for (const patron of orden) {
      const k = pasos.findIndex((p, n) => n >= desde && patron.test(p[2]));
      assert.ok(k >= desde, `falta o está fuera de orden: ${patron}`);
      desde = k + 1;
    }
    assert.match(s, /npm publish --tag beta --access public/);
    assert.match(s, /node scripts\/copia-publica\.mjs --padre origin\/main/);
  });
});

describe("CA-004-02: la copia pública no lleva informes internos", () => {
  test("CA-004-02: todo lo que haya en informes y análisis internos está excluido, también lo que se añada", () => {
    const l = lista();
    for (const r of ["docs/informes/uno-nuevo.md", "docs/analisis/otro-nuevo.md"]) assert.ok(esNoPublicable(r, l), r);
    assert.deepEqual(arbol().filter((a) => /^docs\/(informes|analisis)\//.test(a) && !esNoPublicable(a, l)), []);
  });
});

describe("CA-004-01: ni rutas personales ni credenciales", () => {
  test("CA-004-01: distingue lo personal de lo inventado (prueba de la prueba)", () => {
    const nombre = ["pe", "rez"].join("");
    assert.equal(rutasPersonales(`C:\\Users\\${nombre}\\x y c:/Users/${nombre} y /c/Users/${nombre}/y y "C:\\\\Users\\\\${nombre}"`).length, 4);
    assert.deepEqual(rutasPersonales("C:\\Users\\Ana\\Documentos C:/Users/x %USERPROFILE% https://api.test/Users/lista"), []);
  });

  test("CA-004-01: nada de lo publicable lleva la carpeta personal de alguien", () => {
    const l = lista();
    const malas = [];
    for (const a of arbol().filter((f) => !esNoPublicable(f, l) && /\.(md|js|mjs|cjs|json|ya?ml|html|css|sh|ps1|toml|txt)$/i.test(f))) {
      for (const r of rutasPersonales(readFileSync(join(RAIZ, a), "utf8"))) malas.push(`${a}: ${r}`);
    }
    assert.deepEqual(malas, []);
  });

  describe("el paquete", () => {
    /** @type {string[]} */
    let archivos = [];
    before(() => {
      const junto = dirname(process.execPath);
      const npm = [process.env.npm_execpath, join(junto, "node_modules", "npm", "bin", "npm-cli.js"), join(junto, "..", "lib", "node_modules", "npm", "bin", "npm-cli.js")]
        .find((c) => c && c.endsWith(".js") && existsSync(c));
      assert.ok(npm, "no se encontró npm junto a Node");
      const r = spawnSync(process.execPath, [npm, "pack", "--dry-run", "--ignore-scripts", "--json"], { cwd: RAIZ, encoding: "utf8", timeout: 180_000, maxBuffer: 32 * 1048576 });
      assert.equal(r.status, 0, r.stderr || String(r.error));
      archivos = JSON.parse(r.stdout)[0].files.map((/** @type {{ path: string }} */ f) => f.path);
    });

    test("CA-004-01: sin credenciales con forma real y sin más correo personal que el de los manifiestos del complemento", () => {
      assert.ok(archivos.length > 300);
      const credenciales = [];
      const correos = new Set();
      for (const a of archivos) {
        const texto = readFileSync(join(RAIZ, a), "utf8");
        for (const m of texto.matchAll(FORMAS_DE_CREDENCIAL)) if (!DE_EJEMPLO.test(m[0])) credenciales.push(`${a}: ${m[0].slice(0, 12)}…`);
        if (/[\w.+-]+@(gmail|hotmail|outlook|yahoo|icloud|proton|protonmail)\.\w+/i.test(texto)) correos.add(a);
      }
      assert.deepEqual(credenciales, []);
      // Cambiar o conservar ese correo es decisión del dueño
      assert.deepEqual([...correos].filter((a) => !/^\.claude-plugin\/(plugin|marketplace)\.json$/.test(a)), []);
    });

    test("la plantilla de hooks que el instalador lee de cada perfil viaja en el paquete y en la copia pública", () => {
      const l = lista();
      const plantillas = Object.values(PERFILES).map((p) => p.hooks?.plantillaPaquete).filter((r) => typeof r === "string");
      assert.ok(plantillas.length > 0, "ningún perfil declara plantillaPaquete");
      for (const r of plantillas) {
        assert.ok(archivos.includes(r), `el paquete no lleva ${r}, y la instalación la busca ahí`);
        assert.ok(!esNoPublicable(r, l), `${r} está en ${LISTA}: la copia pública no la llevaría`);
      }
    });

    test("C0-10: ninguno de los documentos internos viaja en el paquete", () => {
      const dentro = archivos.filter((a) => NO_VIAJAN.some((r) => (r.endsWith("/") ? a.startsWith(r) : a === r)));
      assert.deepEqual(dentro, []);
      // Lo que sí viaja del complemento y de la guía sigue ahí
      for (const a of [".claude-plugin/plugin.json", ".claude-plugin/marketplace.json", "docs/0-INDICE.md", "docs/guia-desde-cero/01-la-idea.md"]) assert.ok(archivos.includes(a), `falta ${a}`);
    });
  });
});

/**
 * Documentos y carpetas de la lista de exclusión del paquete (C0-10, decisión D8 del dueño). `docs/guia-desde-cero/` queda
 * dentro. Las carpetas acaban en «/».
 */
const NO_VIAJAN = [
  "docs/anuncio/", "docs/PRUEBAS-DEL-DUENO.md", "docs/LISTA-PREVIA-BETA.md", "docs/PRUEBA-MANUAL-F5.md", "docs/PLAN-AGNOSTICO.md",
  "docs/ADECUACION-DEL-CATALOGO.md", "docs/PUBLICO-OBJETIVO.md", "docs/MERCADO-CLASIFICACION.md", "docs/investigacion/",
];

describe("F-13: el contenido Apache-2.0 lleva su aviso", () => {
  test("si algún archivo de craft/ cita Apache, NOTICE existe, está en files, nombra cada archivo y no se omite de la copia pública", () => {
    const conApache = arbol().filter((a) => a.startsWith("craft/") && /Apache/.test(readFileSync(join(RAIZ, a), "utf8")));
    assert.ok(conApache.length > 0, "ningún archivo de craft/ cita Apache: si se retiró el contenido, esta prueba y NOTICE sobran");
    assert.ok(existsSync(join(RAIZ, "NOTICE")), "falta NOTICE en la raíz");
    assert.ok(paquete.files.includes("NOTICE"), "package.json «files» no incluye NOTICE");
    assert.ok(!esNoPublicable("NOTICE", lista()), "NOTICE está en la lista de lo que no se publica");
    const aviso = leer("NOTICE");
    assert.ok(aviso.includes("Apache License, Version 2.0"), "NOTICE no nombra la licencia");
    assert.ok(aviso.includes("https://www.apache.org/licenses/LICENSE-2.0"), "NOTICE no enlaza el texto de la licencia");
    for (const a of conApache) assert.ok(aviso.includes(a), `NOTICE no nombra ${a}`);
    // Informe 540, 3.1: la licencia pide entregar copia de su texto, no solo el enlace
    assert.ok(JSON.parse(leer("package.json")).files.includes("licencias/"), "package.json#files no lleva licencias/");
    assert.match(leer("licencias/Apache-2.0.txt"), /Apache License\s+Version 2\.0[\s\S]*END OF TERMS AND CONDITIONS/);
    assert.ok(aviso.includes("licencias/Apache-2.0.txt"), "NOTICE no nombra el archivo de la licencia");
    for (const a of ["anti-ai-slop", "accessibility-baseline", "color", "typography"]) assert.ok(aviso.includes(`craft/${a}.md`), a);
    // Cada archivo de craft/ que dice «Adoptado» o «adaptad» remite a NOTICE
    for (const a of arbol().filter((f) => f.startsWith("craft/") && f.endsWith(".md"))) {
      const t = leer(a);
      if (/adoptado de|adaptad[ao]s? de/i.test(t)) assert.match(t, /Ver NOTICE/, `${a} cita un origen pero no remite a NOTICE`);
    }
  });
});

describe("C0-10: la lista de lo que no viaja", () => {
  test("cada ruta existe en el árbol, está en docs/no-publicables.txt y fuera de `files` de package.json", () => {
    const l = lista();
    for (const r of NO_VIAJAN) {
      // En la copia pública lo que no viaja no está: solo se admite esa ausencia, dicha por el mecanismo de la copia
      assert.ok(existsSync(join(RAIZ, r)) || motivoDeOmision(RAIZ, r) !== null, `la ruta no existe: ${r}`);
      assert.ok(esNoPublicable(r, l), `${r} no está en ${LISTA}`);
      // Una carpeta nueva dentro de lo excluido también queda fuera
      if (r.endsWith("/")) assert.ok(esNoPublicable(`${r}nueva.md`, l), `${r} no cubre lo que se añada`);
      assert.ok(paquete.files.includes(`!${r}`), `package.json «files» no excluye ${r}`);
    }
  });

  test("lo que viaja no enlaza lo que no viaja", () => {
    const l = lista();
    const malos = [];
    for (const a of arbol().filter((f) => f.endsWith(".md") && !esNoPublicable(f, l) && !f.startsWith("docs/archivo/"))) {
      const t = readFileSync(join(RAIZ, a), "utf8");
      for (const r of NO_VIAJAN) {
        const sinBarra = r.replace(/\/$/, "");
        // «.claude» a secas también es el nombre de la carpeta del propio proyecto: de ese se compara la ruta entera
        const nombre = sinBarra.split("/").pop()?.startsWith(".") ? sinBarra : (sinBarra.split("/").pop() ?? r);
        const escapado = nombre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        if (new RegExp(`\\]\\([^)\\s]*${escapado}[^)]*\\)`).test(t)) malos.push(`${a} -> ${nombre}`);
      }
    }
    assert.deepEqual(malos, []);
  });
});

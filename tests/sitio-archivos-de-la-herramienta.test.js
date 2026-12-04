/**
 * Spec 2026-12-06-sitio-sin-archivos-de-la-herramienta: lo que instala Fragua no cuenta como parte del sitio, pero nada queda
 * fuera sin que el informe lo diga.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { comprobarSitio } from "../core/sitio/comprobar.js";
import { construirInforme, textoDelInforme } from "../core/sitio/informe.js";

const pagina = (cuerpo = "<p>hola</p>", cabeza = "") => `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mi sitio</title>${cabeza}</head>
<body>${cuerpo}</body>
</html>
`;

/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** @param {Record<string, string>} archivos */
function sitio(archivos) {
  const d = mkdtempSync(join(tmpdir(), "fragua-sit-"));
  creadas.push(d);
  for (const [n, c] of Object.entries(archivos)) {
    mkdirSync(dirname(join(d, n)), { recursive: true });
    writeFileSync(join(d, n), c);
  }
  return d;
}
const codigos = (/** @type {{codigo:string}[]} */ l) => l.map((x) => x.codigo);
const informeDe = (/** @type {string} */ d) => {
  const inf = construirInforme({ comprobado: comprobarSitio(d), manuales: { casillas: [], aviso: null } });
  return { inf, texto: textoDelInforme(inf) };
};
const INSTALADO = {
  ".claude/hooks/guardian.js": "process.exit(0);\n",
  ".claude/commands/forge.md": "# forge\n",
  ".claude/settings.json": "{}\n",
  ".agents/skills/x/SKILL.md": "# x\n",
  ".gemini/settings.json": "{}\n",
  ".codex/hooks.json": "{}\n",
  ".fragua/guardian/pre.js": "1;\n",
  ".github/skills/x/SKILL.md": "# x\n",
  ".sdd/docs/a.md": "# a\n",
  "AGENTS.md": "# agentes\n",
  "CLAUDE.md": "@AGENTS.md\n",
  "GEMINI.md": "# g\n",
  ".claudeignore": "dist\n",
  ".mcp.json": "{}\n",
};

describe("lo instalado no cuenta como parte del sitio (CA-001-01, CA-001-02)", () => {
  test("una página con la herramienta instalada cuenta 1 archivo y no avisa de programas", () => {
    const r = comprobarSitio(sitio({ "index.html": pagina(), ...INSTALADO }));
    assert.equal(r.archivos, 1);
    assert.equal(r.paginas, 1);
    assert.deepEqual(codigos(r.avisos), []);
    assert.deepEqual(codigos(r.errores), []);
  });

  test("el informe declara qué se dejó fuera, cuántos archivos y cuántos son programas o páginas", () => {
    const { inf, texto } = informeDe(sitio({ "index.html": pagina(), ...INSTALADO, ".claude/escondido.html": pagina(), ".claude/escondido.js": "alert(1)\n" }));
    const claude = inf.comprobado.excluido.find((x) => x.ruta === ".claude/");
    assert.equal(claude.archivos, 5);
    assert.equal(claude.programas, 3);
    assert.ok(inf.comprobado.excluido.some((x) => x.ruta === "CLAUDE.md"));
    assert.ok(inf.comprobado.excluido.some((x) => x.ruta === ".github/skills/"));
    assert.match(texto, /NO SE CONTÓ COMO PARTE DE TU SITIO/);
    assert.match(texto, /\.claude\/ — 5 archivo\(s\), 3 de programa o página/);
    assert.match(texto, /subes la carpeta entera/);
  });

  test("sin nada que excluir, el informe no añade ese bloque", () => {
    const { inf, texto } = informeDe(sitio({ "index.html": pagina() }));
    assert.deepEqual(inf.comprobado.excluido, []);
    assert.doesNotMatch(texto, /NO SE CONTÓ/);
  });
});

describe("excluir no es esconder", () => {
  test("un secreto o un archivo de credenciales dentro de lo instalado sigue siendo un error (CA-001-03)", () => {
    const r = comprobarSitio(sitio({ "index.html": pagina(), ".claude/x.js": 'var apiKey = "sk-abcdefghijklmnopqrstuvwxyz0123456789";\n', ".gemini/.env": "A=1\n" }));
    assert.ok(codigos(r.errores).includes("secreto"));
    assert.ok(codigos(r.errores).includes("archivo_sensible"));
    assert.equal(r.archivos, 1);
  });

  for (const [nombre, cuerpo, cabeza] of [
    ["un script con ruta directa", '<script src=".claude/mal.js"></script>', ""],
    ["una ruta codificada", '<script src="%2Eclaude/mal.js"></script>', ""],
    ["una carga desde un programa en línea", '<script>import("./.claude/mal.js")</script>', ""],
    ["una dirección base", '<script src="mal.js"></script>', '<base href=".claude/">'],
  ]) {
    test(`si la página usa la carpeta (${nombre}), se revisa entera y se avisa (CA-001-04)`, () => {
      const r = comprobarSitio(sitio({ "index.html": pagina(cuerpo, cabeza), ".claude/mal.js": "alert(1)\n", ".claude/otro.js": "alert(2)\n" }));
      assert.equal(r.archivos, 3);
      assert.ok(codigos(r.avisos).includes("usa_carpeta_de_herramienta"));
      assert.ok(codigos(r.avisos).includes("scripts_propios"));
      assert.deepEqual(r.excluido, []);
    });
  }

  test("un programa del sitio que carga de la carpeta también la incluye (CA-001-04)", () => {
    const r = comprobarSitio(sitio({ "index.html": pagina('<script src="app.js"></script>'), "app.js": "import('./.codex/mal.js');\n", ".codex/mal.js": "alert(1)\n" }));
    assert.equal(r.archivos, 3);
    assert.ok(codigos(r.avisos).includes("usa_carpeta_de_herramienta"));
  });

  test("una carpeta con ese nombre fuera de la raíz se revisa como cualquier otra (CA-001-05)", () => {
    const r = comprobarSitio(sitio({ "index.html": pagina(), "img/.claude/mal.js": "alert(1)\n", "docs/CLAUDE.md": "x\n" }));
    assert.equal(r.archivos, 3);
    assert.ok(codigos(r.avisos).includes("scripts_propios"));
    assert.deepEqual(r.excluido, []);
  });

  test("el resto de .github sigue siendo parte del sitio", () => {
    const r = comprobarSitio(sitio({ "index.html": pagina(), ".github/mal.js": "alert(1)\n" }));
    assert.equal(r.archivos, 2);
  });

  test("lo que ya se dejaba fuera se declara y enlazar ahí sigue fallando (CA-001-06)", () => {
    const r = comprobarSitio(sitio({ "index.html": pagina('<script src="node_modules/a/i.js"></script>'), "node_modules/a/i.js": "1\n", "sub/.sdd/b.json": "{}\n" }));
    assert.deepEqual(r.excluido.map((x) => x.ruta).sort(), ["node_modules/", "sub/.sdd/"]);
    const roto = r.errores.find((e) => e.codigo === "enlace_roto");
    assert.match(roto.mensaje, /no forma parte de la revisión/);
  });
});

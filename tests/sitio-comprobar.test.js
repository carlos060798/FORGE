// @ts-check
/**
 * Spec 2026-11-29-camino-ligero-sitio-estatico, RF-002 y RF-005: la comprobación solo lee, no sigue enlaces que salen
 * de la carpeta, no reproduce secretos y falla cerrado.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { crearEnlace, noVerificado } from "./helpers-enlaces.js";
import { analizarHtml } from "../core/sitio/html.js";
import { comprobarSitio } from "../core/sitio/comprobar.js";

const BUENA = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Mi sitio</title></head>
<body><h1>Hola</h1><p>Texto <a href="otra.html">otra</a></p><img src="img/foto.png" alt="Foto"></body>
</html>
`;

/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });

/** @param {Record<string, string|Buffer>} archivos */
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
const BASE = { "index.html": BUENA, "otra.html": BUENA, "img/foto.png": Buffer.alloc(100) };

describe("análisis básico de una página (CA-002-02)", () => {
  test("una página correcta no da hallazgos de estructura", () => {
    const a = analizarHtml(BUENA);
    assert.equal(a.doctype, true);
    assert.equal(a.lang, "es");
    assert.equal(a.titulo, "Mi sitio");
    assert.equal(a.viewport, true);
    assert.deepEqual(a.desbalance, []);
    assert.deepEqual(a.imagenesSinAlt, []);
  });

  test("detecta falta de idioma, título, vista móvil y tipo de documento", () => {
    const a = analizarHtml("<html><head></head><body><p>x</p></body></html>");
    assert.equal(a.doctype, false);
    assert.equal(a.lang, null);
    assert.equal(a.titulo, null);
    assert.equal(a.viewport, false);
  });

  test("un título vacío cuenta como sin título", () => {
    assert.equal(analizarHtml("<!doctype html><title>   </title>").titulo, null);
  });

  test("detecta etiquetas sin cerrar y cierres sobrantes, con su línea", () => {
    const a = analizarHtml("<!doctype html>\n<div>\n<span>texto\n</div>\n</section>\n");
    const tipos = a.desbalance.map((d) => `${d.tipo}:${d.etiqueta}:${d.linea}`);
    assert.ok(tipos.some((t) => t.startsWith("sin_cerrar:span:3")), tipos.join(","));
    assert.ok(tipos.some((t) => t.startsWith("sobrante:section:5")), tipos.join(","));
  });

  test("las etiquetas vacías (br, img, meta, link, input) no cuentan como sin cerrar, y los comentarios y scripts se ignoran", () => {
    const a = analizarHtml("<!doctype html><br><img src=a.png alt=x><meta charset=utf-8><link rel=stylesheet href=a.css><input name=q><!-- <div> --><script>if (a<b) { x = '<div>'; }</script>");
    assert.deepEqual(a.desbalance, []);
  });

  test("lista enlaces con atributo y línea, ids, formularios y scripts", () => {
    const a = analizarHtml('<!doctype html>\n<a href="x.html">x</a>\n<img src="i.png">\n<form action="https://ajeno.example/enviar"></form>\n<script src="https://cdn.example/a.js"></script>\n<script>var a=1;</script>\n<p id="arriba"></p>');
    assert.ok(a.enlaces.some((e) => e.valor === "x.html" && e.linea === 2 && e.atributo === "href"));
    assert.ok(a.enlaces.some((e) => e.valor === "i.png" && e.atributo === "src"));
    assert.deepEqual(a.imagenesSinAlt.length, 1);
    assert.ok(a.formularios.some((f) => f.action === "https://ajeno.example/enviar"));
    assert.ok(a.scripts.some((s) => s.src === "https://cdn.example/a.js"));
    assert.ok(a.scripts.some((s) => s.src === null));
    assert.ok(a.ids.includes("arriba"));
  });
});

describe("comprobación de un sitio (RF-002)", () => {
  test("CA-002-01 y CA-003-01: un sitio correcto no tiene errores", () => {
    const r = comprobarSitio(sitio(BASE), {});
    assert.deepEqual(r.errores, []);
    assert.equal(r.incompleto, false);
    assert.equal(r.paginas, 2);
    assert.match(r.huella, /^[0-9a-f]{64}$/);
  });

  test("sin página de inicio es un error", () => {
    const r = comprobarSitio(sitio({ "otra.html": BUENA }), {});
    assert.ok(codigos(r.errores).includes("sin_pagina_de_inicio"));
  });

  test("CA-002-02: título ausente y tipo de documento ausente son errores; idioma, vista móvil e imagen sin alt son avisos", () => {
    const r = comprobarSitio(sitio({ "index.html": '<html><body><img src="a.png"></body></html>', "a.png": Buffer.alloc(10) }), {});
    const e = codigos(r.errores);
    assert.ok(e.includes("sin_titulo") && e.includes("sin_doctype"), e.join(","));
    const a = codigos(r.avisos);
    assert.ok(a.includes("sin_idioma") && a.includes("sin_viewport") && a.includes("imagen_sin_alt"), a.join(","));
  });

  test("CA-002-03: un enlace local roto es un error con archivo y línea; una ancla inexistente es un aviso", () => {
    const html = BUENA.replace("</p>", '</p><a href="no-existe.html">x</a><a href="#nada">y</a>');
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html }), {});
    const roto = r.errores.find((x) => x.codigo === "enlace_roto");
    assert.ok(roto, JSON.stringify(r.errores));
    assert.equal(roto.archivo, "index.html");
    assert.equal(typeof roto.linea, "number");
    assert.ok(codigos(r.avisos).includes("ancla_inexistente"));
  });

  test("los enlaces externos, de correo y de teléfono no se siguen y no son errores", () => {
    const html = BUENA.replace("</p>", '</p><a href="https://example.org/x">e</a><a href="mailto:a@b.co">m</a><a href="tel:123">t</a><a href="//cdn.example/x">c</a>');
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html }), {});
    assert.deepEqual(r.errores, []);
  });

  test("un enlace a una carpeta resuelve a su página de inicio; la consulta y el ancla no cuentan para existir", () => {
    const html = BUENA.replace("</p>", '</p><a href="sec/">s</a><a href="otra.html?x=1#abajo">o</a>');
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html, "sec/index.html": '<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width"><title>Sección</title></head><body><p>sección</p></body></html>' }), {});
    assert.deepEqual(r.errores, []);
  });

  test("CA-002-04: un enlace que sale de la carpeta del sitio no se sigue y es un error", () => {
    const base = sitio({ "secreto-fuera.txt": "no debe leerse" });
    const dir = join(base, "web");
    mkdirSync(dir);
    writeFileSync(join(dir, "index.html"), BUENA.replace("</p>", '</p><a href="../secreto-fuera.txt">x</a><a href="/etc/passwd">y</a>'));
    writeFileSync(join(dir, "otra.html"), BUENA);
    mkdirSync(join(dir, "img"));
    writeFileSync(join(dir, "img", "foto.png"), Buffer.alloc(10));
    const r = comprobarSitio(base, { sitio: "web" });
    assert.ok(codigos(r.errores).filter((c) => c === "enlace_fuera_del_sitio").length >= 1, JSON.stringify(r.errores));
  });

  test("CA-005-01: una carpeta del sitio fuera del proyecto o inexistente se rechaza", () => {
    const d = sitio(BASE);
    assert.throws(() => comprobarSitio(d, { sitio: ".." }), (e) => /** @type {any} */ (e).code === "fuera_del_proyecto");
    assert.throws(() => comprobarSitio(d, { sitio: "no-existe" }), (e) => /** @type {any} */ (e).code === "carpeta_inexistente");
  });

  test("CA-005-01: un enlace del sistema de archivos que sale del sitio no se sigue (si la plataforma deja crearlo)", (t) => {
    const base = sitio({ "fuera.txt": "x" });
    const dir = join(base, "web");
    mkdirSync(dir);
    writeFileSync(join(dir, "index.html"), BUENA);
    if (!crearEnlace(join(base, "fuera.txt"), join(dir, "enlace.txt"), "archivo").creado) return noVerificado(t, "esta plataforma no deja crear un symlink de archivo");
    const r = comprobarSitio(base, { sitio: "web" });
    assert.ok(codigos(r.errores).includes("enlace_fuera_del_sitio"), JSON.stringify(r.errores));
  });

  test("CA-002-05: una imagen pesada es un aviso y una enorme es un error, con los umbrales de la opción", () => {
    const d = sitio({ ...BASE, "img/foto.png": Buffer.alloc(3000) });
    const aviso = comprobarSitio(d, { limites: { imagenAvisoBytes: 1000, imagenMaxBytes: 5000 } });
    assert.ok(codigos(aviso.avisos).includes("imagen_grande"));
    assert.deepEqual(aviso.errores, []);
    const error = comprobarSitio(d, { limites: { imagenAvisoBytes: 1000, imagenMaxBytes: 2000 } });
    assert.ok(codigos(error.errores).includes("imagen_pesada"));
  });

  test("CA-002-06: un secreto en cualquier archivo de texto es un error y NUNCA se reproduce su valor", () => {
    const valor = "sk-abcdefghijklmnopqrstuvwxyz0123456789";
    const html = BUENA.replace("</body>", `<script>const apiKey = "${valor}";</script></body>`);
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html, "datos.json": `{"password": "abcdef12345"}` }), {});
    assert.ok(codigos(r.errores).filter((c) => c === "secreto").length >= 2, JSON.stringify(r.errores));
    assert.ok(!JSON.stringify(r).includes(valor), "el valor del secreto salió en el resultado");
    assert.ok(!JSON.stringify(r).includes("abcdef12345"));
  });

  test("CA-002-06: un archivo de entorno o de credenciales dentro del sitio es un error", () => {
    const r = comprobarSitio(sitio({ ...BASE, ".env": "A=1\n", "id_rsa": "x" }), {});
    const sens = r.errores.filter((e) => e.codigo === "archivo_sensible").map((e) => e.archivo);
    assert.ok(sens.includes(".env") && sens.includes("id_rsa"), sens.join(","));
  });

  test("un atributo de integridad de un script o una clase larga no se toman por secretos", () => {
    const html = BUENA.replace("</body>", '<script src="https://cdn.example/a.js" integrity="sha384-oqVuAfXRKap7fdgcCY5uykM6+R9GqQ8K/uxy9rx7HNQlGYl1kPzQho1wx4JwY8wC" crossorigin="anonymous"></script><div class="contenedor-principal-grande"></div></body>');
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html }), {});
    assert.ok(!codigos(r.errores).includes("secreto"), JSON.stringify(r.errores));
  });

  test("CA-002-07: un formulario con destino externo y un script externo son avisos", () => {
    const html = BUENA.replace("</body>", '<form action="https://ajeno.example/enviar" method="post"></form><script src="https://cdn.example/a.js"></script></body>');
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html }), {});
    const a = codigos(r.avisos);
    assert.ok(a.includes("formulario_externo") && a.includes("script_externo"), a.join(","));
  });

  test("CA-002-08: los scripts propios generan un aviso de que el navegador los ejecutará sin aislamiento del marco", () => {
    const html = BUENA.replace("</body>", "<script>console.log(1)</script></body>");
    const r = comprobarSitio(sitio({ ...BASE, "index.html": html }), {});
    const aviso = r.avisos.find((x) => x.codigo === "scripts_propios");
    assert.ok(aviso);
    assert.match(aviso.mensaje, /navegador/);
    assert.match(aviso.mensaje, /aisl/i);
  });

  test("CA-002-09: si se supera el tope de archivos, la comprobación es incompleta y da error (falla cerrado)", () => {
    const r = comprobarSitio(sitio(BASE), { limites: { maxArchivos: 2 } });
    assert.equal(r.incompleto, true);
    assert.ok(codigos(r.errores).includes("limite_superado"));
  });

  test("CA-002-10: un archivo de texto que no se puede comprobar por tamaño se informa y es error", () => {
    const r = comprobarSitio(sitio({ ...BASE, "grande.js": "a".repeat(5000) }), { limites: { maxBytesTexto: 1000 } });
    assert.equal(r.incompleto, true);
    assert.ok(r.errores.some((e) => e.codigo === "archivo_no_comprobado" && e.archivo === "grande.js"), JSON.stringify(r.errores));
  });

  test("CA-005-03: la comprobación no modifica, crea ni borra nada del sitio", () => {
    const d = sitio({ ...BASE, "index.html": BUENA.replace("</p>", '</p><a href="roto.html">x</a>') });
    const foto = () => readdirSync(d, { recursive: true }).map(String).sort().map((n) => { try { return `${n}:${readFileSync(join(d, n)).length}`; } catch { return n; } }).join("|");
    const antes = foto();
    comprobarSitio(d, {});
    assert.equal(foto(), antes);
  });

  test("las carpetas .sdd, .git y node_modules no se consideran parte del sitio", () => {
    const r = comprobarSitio(sitio({ ...BASE, ".sdd/x.json": '{"password":"abcdef12345"}', "node_modules/a/index.js": 'var apiKey = "sk-abcdefghijklmnopqrstuvwxyz0123456789"' }), {});
    assert.deepEqual(r.errores, []);
  });

  test("la huella cambia cuando cambia el contenido y no cuando solo se vuelve a comprobar", () => {
    const d = sitio(BASE);
    const h1 = comprobarSitio(d, {}).huella;
    assert.equal(comprobarSitio(d, {}).huella, h1);
    writeFileSync(join(d, "otra.html"), BUENA + "<!-- cambio -->");
    assert.notEqual(comprobarSitio(d, {}).huella, h1);
  });
});

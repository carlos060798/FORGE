// @ts-check
/** M2 sobre reglas CSS simples (crítica 531, M10): color y fondo en reglas distintas, heredados o por defecto. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { comprobarContrasteDeHtml } from "../core/diseno/contraste.js";

const pagina = (/** @type {string} */ css, /** @type {string} */ cuerpo) => `<!doctype html><html lang="es"><head><style>${css}</style></head><body>${cuerpo}</body></html>`;
const fallos = (/** @type {string} */ html) => comprobarContrasteDeHtml(html).hallazgos.filter((h) => h.codigo === "DIS-M2-par");
const sinComprobar = (/** @type {string} */ html) => comprobarContrasteDeHtml(html).hallazgos.some((h) => h.gravedad === "sin-comprobar");

describe("M2: contraste en reglas simples", () => {
  const malos = [
    ["#aaa sin fondo declarado (blanco por defecto)", "p{color:#aaa}", "<p>Tus turnos de hoy</p>"],
    ["#ccc heredado de body, fondo en otra regla", "body{color:#ccc} .caja{background:#fafafa}", '<div class="caja"><p>Tus turnos de hoy</p></div>'],
    ["fondo claro en el antepasado y color en el hijo", ".hero{background:#fff} .hero p{color:#bbb}", '<section class="hero"><p>Reserva tu mesa</p></section>'],
    ["degradado claro: falla contra todos sus colores", ".h{background:linear-gradient(135deg,#ffffff,#f1f5f9)} h2{color:#ccc;font-size:20px}", '<div class="h"><h2>Reserva tu mesa</h2></div>'],
    ["variables de :root", ":root{--t:#aaa;--f:#fff} body{background:var(--f)} p{color:var(--t)}", "<p>Tus turnos</p>"],
    ["color en línea", "", '<p style="color:#bbb">Tus turnos</p>'],
    ["nombre de color", "p{color:silver}", "<p>Tus turnos</p>"],
    ["botón con texto blanco y fondo claro", "button{background:#ddd;color:#fff}", "<button>Reservar</button>"],
    ["texto oscuro por defecto sobre fondo oscuro", ".n{background:#111}", '<div class="n">Tus turnos</div>'],
  ];
  for (const [nombre, css, cuerpo] of malos) {
    test(`falla: ${nombre}`, () => assert.ok(fallos(pagina(css, cuerpo)).length > 0, JSON.stringify(comprobarContrasteDeHtml(pagina(css, cuerpo)))));
  }

  const sinFallo = [
    ["texto oscuro", "p{color:#222}", "<p>Hola</p>"],
    ["claro sobre oscuro del antepasado", ".n{background:#111;color:#ccc}", '<div class="n"><p>Hola</p></div>'],
    ["la regla de otro tema no se aplica", ".a .v{color:#222} .c{background:#0e1621} .c .v{color:#e8eef5}", '<div class="c"><p class="v">Hola</p></div><div class="a"><p class="v">Hola</p></div>'],
    ["gana la regla más específica", "p.x{color:#222} p{color:#ccc}", '<p class="x">Hola</p>'],
    ["texto grande con 3:1", "h1{color:#888;font-size:40px}", "<h1>Hola</h1>"],
    ["degradado con un extremo que sí contrasta", ".h{background:linear-gradient(#000,#fff);color:#ccc}", '<div class="h">Hola</div>'],
    ["fondo con imagen", ".h{background:url(x.png);color:#ccc}", '<div class="h">Hola</div>'],
    ["fondo translúcido", ".h{background:rgba(0,0,0,.4);color:#ddd}", '<div class="h">Hola</div>'],
    ["fondo desde una hoja local que no se lee", "p{color:#ccc}", '<link rel="stylesheet" href="e.css"><p>Hola</p>'],
    ["estado :hover no es el texto en reposo", "a{color:#222} a:hover{color:#ccc}", '<a href="#x">Hola</a>'],
    ["selector que no se entiende deja sin comprobar", ".n{background:#111} li:nth-child(1){background:#fff} .n li{color:#222}", '<ul class="n"><li>Hola</li></ul>'],
    ["adorno sin letras ni cifras", ".d{color:#eee}", '<div class="d">—</div>'],
    ["oculto para todos o deshabilitado", ".d{color:#ccc}", '<button class="d" disabled>Hola</button><p class="d" hidden>Hola</p><p class="d" aria-hidden="true">Hola</p>'],
    ["posicionado fuera de su antepasado", ".n{color:#ccc} .p{position:absolute}", '<div class="n"><span class="p">Hola</span></div>'],
    ["opacidad", ".n{color:#ccc;opacity:.5}", '<p class="n">Hola</p>'],
    ["sin colores declarados", "p{margin:0}", '<p>Hola <a href="#x">ir</a></p><button>Reservar</button>'],
    ["texto dentro de svg", "svg{color:#ccc}", "<svg><text>Hola</text></svg>"],
  ];
  for (const [nombre, css, cuerpo] of sinFallo) {
    test(`sin falso positivo: ${nombre}`, () => assert.deepEqual(fallos(pagina(css, cuerpo)), []));
  }

  test("lo que no se puede determinar queda para revisión humana, nunca aprobado", () => {
    assert.ok(sinComprobar(pagina(".h{background:url(x.png);color:#ccc}", '<div class="h">Hola</div>')));
    assert.ok(sinComprobar(pagina("p{margin:0}", "<p>Hola</p>")));
  });
});

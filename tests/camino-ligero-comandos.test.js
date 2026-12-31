// @ts-check
/**
 * Spec 2026-11-29-camino-ligero-sitio-estatico, requisito 008 (CA-008-01 a CA-008-06) y ADR-42.
 * Lo que dicen los comandos y las skills del camino ligero: enrutado, creación, modo guiado, publicar con confirmación,
 * guías de despliegue sin contradicción, y `/sdd.modo` sin tocar `motor.modo`.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ ruta) => readFileSync(join(RAIZ, ruta), "utf8").replaceAll("\r\n", "\n");

/** Bloques ```bash de un Markdown, en orden */
function bloquesBash(/** @type {string} */ texto) {
  return [...texto.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
}

const hayBash = spawnSync("bash", ["-c", "exit 0"]).status === 0;

describe("CA-008-06: /sdd.modo no altera motor.modo y sale con el código correcto", () => {
  const md = leer("commands/sdd.modo.md");
  const verificacion = bloquesBash(md).find((b) => /grep -q "\^sesion:"/.test(b));
  const cambio = bloquesBash(md).find((b) => /sed -i\.bak/.test(b));

  /** @param {string} configTexto @param {string} modo */
  function correr(configTexto, modo) {
    const dir = mkdtempSync(join(tmpdir(), "fragua-modo-"));
    try {
      mkdirSync(join(dir, ".sdd"));
      writeFileSync(join(dir, ".sdd", "sdd.config.yaml"), configTexto);
      assert.ok(verificacion && cambio, "el comando debe traer el bloque de comprobación y el de cambio");
      const guion = `${verificacion}\n${cambio.replaceAll("NUEVO_MODO", modo)}`;
      const r = spawnSync("bash", ["-c", guion], { cwd: dir, encoding: "utf8" });
      return { codigo: r.status, salida: r.stdout + r.stderr, config: readFileSync(join(dir, ".sdd", "sdd.config.yaml"), "utf8") };
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  }

  const CONFIG = 'motor:\n  modo: ciclo\n  nivel_maximo: alto\nsesion:\n  modo: "normal"\n  otro: 1\nmodo:\n  riesgo: bajo\n';

  test("con la sección sesion: presente, la comprobación no sale con 1", (t) => {
    if (!hayBash) return t.skip("no hay bash en este equipo");
    const r = correr(CONFIG, "rapido");
    assert.equal(r.codigo, 0, r.salida);
  });

  test("cambia sesion.modo y deja motor.modo como estaba", (t) => {
    if (!hayBash) return t.skip("no hay bash en este equipo");
    const r = correr(CONFIG, "rapido");
    assert.match(r.config, /sesion:\n {2}modo: "rapido"/);
    assert.match(r.config, /motor:\n {2}modo: ciclo\n/);
    assert.match(r.config, /\nmodo:\n {2}riesgo: bajo/);
  });

  test("sin la sección sesion: sale con 1 y no toca el archivo", (t) => {
    if (!hayBash) return t.skip("no hay bash en este equipo");
    const sin = "motor:\n  modo: ciclo\n";
    const r = correr(sin, "rapido");
    assert.equal(r.codigo, 1, r.salida);
    assert.equal(r.config, sin);
  });
});

describe("CA-008-01: el enrutado inicial no promete «yo me encargo del resto»", () => {
  const forge = leer("commands/forge.md");

  test("la bienvenida ya no dice «Yo me encargo del resto»", () => {
    assert.doesNotMatch(forge, /yo me encargo del resto/i);
  });

  test("la bienvenida dice qué mira el sistema y qué tiene que mirar la persona", () => {
    assert.match(forge, /qu[eé] (mira|comprueba) (el sistema|Fragua)/i);
    assert.match(forge, /tendr[aá]s que mirar|tiene que mirar|te toca mirar/i);
  });

  test("el enrutado lleva a quien pide un sitio simple al camino ligero", () => {
    assert.match(forge, /comprobar-sitio/);
    assert.match(forge, /sitio (est[aá]tico|simple|sencillo)/i);
  });
});

describe("CA-008-02: crear una app ofrece «sitio estático»", () => {
  const crear = leer("commands/sdd.crear-app.md");

  test("la tabla de stacks trae el sitio estático y la orden que lo comprueba", () => {
    assert.match(crear, /sitio est[aá]tico/i);
    assert.match(crear, /comprobar-sitio/);
  });

  test("el sitio estático no pasa por npm test ni arranca un servidor", () => {
    assert.match(crear, /sin (instalar|ejecutar)|no ejecuta|nada se ejecuta/i);
  });

  test("el informe se explica como «sin aprobación verificable» y con pruebas manuales", () => {
    assert.match(crear, /sin aprobaci[oó]n verificable/i);
    assert.match(crear, /pruebas manuales|--marcar/i);
  });
});

describe("CA-008-03: el modo guiado aclara qué no cambia en un sitio estático", () => {
  const guiado = leer("skills/modo-guiado/SKILL.md");
  const seccion = guiado.slice(guiado.indexOf("## Lo que NO cambia"), guiado.indexOf("## Cierre de cada interacci"));

  test("la sección dice cómo cambian los tests y el aislamiento en un sitio estático", () => {
    assert.match(seccion, /sitio est[aá]tico/i);
    assert.match(seccion, /sin aprobaci[oó]n verificable/i);
    assert.match(seccion, /sin aislamiento|nada se ejecuta/i);
  });

  test("lo demás del rigor se mantiene: secretos y confirmación antes de publicar o borrar", () => {
    assert.match(seccion, /secretos/i);
    assert.match(seccion, /publicar, borrar/i);
  });
});

describe("CA-008-04 y CA-008-05: publicar y las dos guías de despliegue", () => {
  const completa = leer("skills/vercel-deploy/SKILL.md");
  const alias = leer("skills/deploy-vercel/SKILL.md");

  test("las dos guías exigen confirmación explícita y bloquean con error automático o casilla pendiente", () => {
    for (const t of [completa, alias]) {
      assert.match(t, /confirmaci[oó]n expl[ií]cita/i);
      assert.match(t, /casilla/i);
      assert.match(t, /comprobar-sitio/);
    }
  });

  test("la guía completa no exige npm test ni build a un sitio estático", () => {
    assert.match(completa, /sitio est[aá]tico/i);
    assert.match(completa, /no (se )?(exige|pide|ejecuta)[^\n]*(npm test|compilaci[oó]n|build)/i);
  });

  test("ya no dicen que están separadas «a propósito hasta que el dueño decida»", () => {
    assert.doesNotMatch(completa, /separadas a prop[oó]sito/i);
    assert.match(alias, /vercel-deploy/);
  });

  test("hay copia de seguridad antes de cambiar un sitio", () => {
    assert.match(completa + alias, /--copia/);
  });
});

describe("CA-008-06: el resto de la documentación de modos dice lo mismo", () => {
  test("core-concepts, sdd.implementar y limitations describen sesion.modo como ajuste de texto sin efecto en el motor", () => {
    assert.match(leer("docs/core-concepts.md"), /sin efecto en el motor/);
    assert.match(leer("commands/sdd.implementar.md"), /sin efecto en el motor/);
    assert.match(leer("docs/limitations.md"), /sin efecto en el motor/);
  });

  test("sdd.qa aclara que no hay navegador que probar en un sitio estático sin servidor", () => {
    assert.match(leer("commands/sdd.qa.md"), /sitio est[aá]tico[^\n]*comprobar-sitio/i);
  });
});

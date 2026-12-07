// @ts-check
/**
 * Textos verdaderos (plan de cambios 2026-12-05, C0-07, C0-08, C0-09 documentos, C1-01, C1-02 y C1-05).
 * Cada prueba compara una afirmación de un documento con lo que hace el código o con otro texto que debe decir lo mismo.
 * Lo que dice cada documento sobre lo no verificado sigue siendo cosa de quien lo escribe: aquí solo se impide que
 * vuelvan las frases que ya se demostraron falsas.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { HERRAMIENTAS_CODER } from "../core/ciclo/perfiles.js";
import { forge } from "./instalacion-ayudas.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
/** Sin comillas de código, sin saltos y en minúsculas: para comparar una frase aunque cambie el formato. @param {string} t */
const plano = (t) => t.replace(/`/g, "").replace(/\s+/g, " ").toLowerCase();
const paquete = JSON.parse(leer("package.json"));
const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));

describe("C0-07: una sola frase sobre qué pasa si el guardián falla en Codex y Antigravity", () => {
  const FRASE = plano("la herramienta deja pasar si el hook falla; la orden de Fragua convierte error, demora o respuesta vacía en bloqueo; si la herramienta no llega a lanzar node, la acción pasa");

  for (const anfitrion of ["codex", "antigravity"]) {
    test(`la salida de init --integracion ${anfitrion} trae la frase y no dice «deja pasar la acción» sin matiz`, () => {
      const cwd = temporal("fragua-c007-"), home = temporal("fragua-c007-h-");
      const r = forge(cwd, home, "init", "--integracion", anfitrion);
      assert.equal(r.status, 0, r.salida);
      const t = plano(r.salida);
      assert.ok(t.includes(FRASE), `falta la frase única en la salida de ${anfitrion}`);
      assert.doesNotMatch(t, /falla abierto: un error del hook deja pasar la acción\./);
      // Quien lea «deja pasar la acción» tiene que ver en la misma salida lo que sí bloquea
      assert.match(t, /bloqueo/);
    });
  }

  for (const doc of ["SECURITY.md", "docs/hooks.md", "README.md", "docs/ANFITRIONES.md"]) {
    test(`${doc} usa la misma frase`, () => {
      assert.ok(plano(leer(doc)).includes(FRASE), `${doc} no trae la frase única`);
    });
  }

  // Se decide por frase, no por línea: una fila de tabla puede decir de Cursor que falla cerrado y de Codex otra cosa.
  const FRASES = /(?<=[.;!?])\s+|\n|\|/;
  const dice = (/** @type {string} */ frase) => /fallan? cerrados?/.test(frase) && /codex|antigravity/.test(frase);

  test("ningún documento que viaja dice que Codex o Antigravity «fallan cerrados» (F-03, N-S06)", () => {
    // Raíz y docs/, sin el registro de cambios (cuenta lo que se corrigió), los documentos de trabajo ni la historia (la lista de `docs/no-publicables.txt` y `docs/archivo/`).
    const FUERA = ["docs/informes/", "docs/analisis/", "docs/anuncio/", "docs/investigacion/", "docs/archivo/"];
    const recorrer = (/** @type {string} */ rel) => readdirSync(join(RAIZ, rel), { withFileTypes: true }).flatMap((e) => {
      const r = `${rel}/${e.name}`;
      return e.isDirectory() ? recorrer(r) : [r];
    });
    const docs = [...readdirSync(RAIZ).filter((n) => n.endsWith(".md") && n !== "CHANGELOG.md"), ...recorrer("docs").filter((r) => r.endsWith(".md") && !FUERA.some((p) => r.startsWith(p)))];
    assert.ok(docs.length > 40, `solo ${docs.length} documentos`);
    for (const doc of docs) {
      for (const frase of leer(doc).replace(/`/g, "").toLowerCase().split(FRASES)) {
        if (dice(frase)) assert.fail(`${doc}: «fallan cerrados» junto a Codex o Antigravity: ${frase.slice(0, 120)}`);
      }
    }
  });

  test("la comprobación de «fallan cerrados» detecta la frase prohibida y deja pasar una fila con otra herramienta", () => {
    assert.ok("insertado en un documento: en codex y antigravity los hooks fallan cerrados. y más.".split(FRASES).some(dice));
    assert.ok("| los hooks de gemini cli fallan abiertos. en codex y antigravity, la herramienta deja pasar; cursor y copilot fallan cerrados; opencode, también |".split(FRASES).every((f) => !dice(f)));
    assert.ok("| codex y antigravity: fallan cerrados |".split(FRASES).some(dice));
  });

  test("ningún documento de esos dice que Codex o Antigravity «fallan abiertos» sin la frase", () => {
    for (const doc of ["SECURITY.md", "docs/hooks.md", "README.md", "docs/ANFITRIONES.md"]) {
      const t = plano(leer(doc));
      assert.doesNotMatch(t, /en codex, gemini cli, antigravity y windsurf falla abierto/, doc);
    }
  });
});

describe("C0-08: las afirmaciones que se demostraron falsas no vuelven", () => {
  test("SEGURIDAD-AGENTICA.md: el motor sí tiene una dependencia de ejecución y las herramientas son las del perfil", () => {
    const t = leer("docs/SEGURIDAD-AGENTICA.md");
    assert.ok(Object.keys(paquete.dependencies ?? {}).length > 0, "la prueba presupone una dependencia obligatoria");
    assert.doesNotMatch(plano(t), /no tiene dependencias de ejecución obligatorias/);
    for (const d of Object.keys(paquete.dependencies)) assert.ok(t.includes(d), `ASI04 debe nombrar ${d}`);
    const numeros = { cinco: 5, seis: 6, siete: 7 };
    const n = Object.entries(numeros).find(([, v]) => v === HERRAMIENTAS_CODER.length)?.[0];
    assert.ok(n, "el perfil del implementador tiene un número de herramientas que la prueba no sabe escribir");
    assert.match(t, new RegExp(`${n} herramientas cerradas`));
  });

  test("CHANGELOG.md: solo existe la orden fragua y leer_skill no se apaga con esas dos claves", () => {
    const t = leer("CHANGELOG.md");
    assert.deepEqual(Object.keys(paquete.bin), ["fragua"]);
    assert.doesNotMatch(t, /`forge` y `sdd-es` siguen funcionando/);
    assert.doesNotMatch(t, /Las cuatro cosas gastan[^\n]*Se apagan con `motor\.compactacion: no` y `motor\.memoria_en_prompt: no`/);
    const linea = t.split("\n").find((l) => l.startsWith("- Implementador por turnos:")) ?? "";
    assert.match(linea, /leer_skill/);
    assert.match(linea, /leer_skill[^.]*no se apaga|no se apaga[^.]*leer_skill/);
  });

  test("limitations.md y roadmap.md no contradicen a ESTADO-ACTUAL.md sobre la integración continua en Linux", () => {
    const estado = leer("docs/ESTADO-ACTUAL.md");
    assert.match(estado, /pasada entera en verde el 2026-11-28/);
    for (const doc of ["docs/limitations.md", "docs/roadmap.md"]) {
      const t = plano(leer(doc));
      assert.doesNotMatch(t, /no ha estado verde en linux/, doc);
      assert.doesNotMatch(t, /que la ci de github salga \*\*verde\*\* en linux/, doc);
    }
    assert.match(leer("docs/limitations.md"), /2026-11-28/);
  });

  test("limitations.md no fija una cifra de pruebas omitidas que ESTADO-ACTUAL.md da de otra forma", () => {
    assert.doesNotMatch(leer("docs/limitations.md"), /deja 31 omitidas/);
  });
});

describe("C0-09 (documentos): lo que quedó a medias se declara", () => {
  const verificacion = leer(".sdd/especificaciones/2026-12-06-agnosticismo-y-contexto-medible/verificacion.md");

  test("verificacion.md: CA-002-02 está a medias", () => {
    const fila = verificacion.split("\n").find((l) => l.startsWith("| CA-002-02 |")) ?? "";
    assert.match(fila, /A medias/i);
    assert.doesNotMatch(fila, /^\| CA-002-02 \| Con prueba/);
  });

  test("verificacion.md: lista cada desviación", () => {
    const t = plano(verificacion);
    assert.match(t, /## desviaciones/);
    for (const [nombre, patron] of /** @type {[string, RegExp][]} */ ([
      ["OTel sin colector real", /otel[^.]*sin colector|sin colector[^.]*otel/],
      ["sin revisión de cierre", /sin revisión de cierre/],
      ["sin cifras de suite sobre el commit final", /sin cifras de la suite sobre el commit final|sin cifras de suite sobre el commit final/],
      ["fase 0 sin implementar", /fase 0[^.]*compactación ya existía|compactación ya existía[^.]*fase 0/],
      ["fallaAbierto", /fallaabierto/],
      ["medir no ejercita el ciclo", /medir.mjs[^.]{0,40}no ejercita el ciclo/],
      ["subagentes de opencode", /revisor[^.]*investigador[^.]*opencode|opencode[^.]*revisor[^.]*investigador/],
    ])) assert.match(t, patron, nombre);
  });

  test("PRUEBAS-DEL-DUENO.md §3: medir.mjs no ejercita el ciclo y cómo pasarle --eventos", () => {
    if (!existsSync(join(RAIZ, "docs/PRUEBAS-DEL-DUENO.md"))) return; // no viaja en la copia pública (docs/no-publicables.txt)
    const t = leer("docs/PRUEBAS-DEL-DUENO.md");
    const i = t.indexOf("## 3.");
    const s = t.slice(i, t.indexOf("\n## ", i + 5));
    assert.match(s, /no ejercita el ciclo/);
    assert.match(s, /--eventos/);
    assert.match(s, /events\.jsonl/);
  });

  test("ANFITRIONES.md declara el límite de revisor e investigador en opencode", () => {
    const t = plano(leer("docs/ANFITRIONES.md"));
    assert.match(t, /revisor[^|]*investigador[^|]*opencode|opencode[^|]*revisor[^|]*investigador/);
  });
});

describe("C1-01: una sola frase sobre Docker en los cinco documentos", () => {
  for (const doc of ["PREGUNTAS-FRECUENTES", "getting-started", "USO-EN-OTRAS-HERRAMIENTAS", "examples", "QUIERO-INTEGRARLO-EN-MI-EQUIPO"]) {
    test(`${doc}.md dice que Docker es opcional según la especificación y no dice «no implementado»`, () => {
      const t = leer(`docs/${doc}.md`);
      assert.match(t, /pruebas_en: equipo/);
      assert.doesNotMatch(plano(t), /especificado y no implementado/);
    });
  }
});

describe("C1-02: cifras y listas de los documentos contra el código", () => {
  test("referencia-cli.md: el código 2 lo dan también mapear-ir y comprobar-sitio; doctor y guardian son verdad", () => {
    const t = leer("docs/referencia-cli.md");
    const fila = t.split("\n").find((l) => l.startsWith("| 2 |")) ?? "";
    for (const orden of ["integraciones", "mantenimiento", "probar-modelo", "mapear-ir", "comprobar-sitio"]) assert.ok(fila.includes(`\`${orden}\``), `la fila del 2 debe nombrar ${orden}`);
    assert.doesNotMatch(plano(t), /no fija un código distinto de 0/);
    assert.match(t, /fragua guardian probar/);
  });

  test("configuration.md: config validate no avisa sobre la configuración que instala init y los presets fijan el modo", () => {
    const t = leer("docs/configuration.md");
    assert.doesNotMatch(plano(t), /todavía solo admite los alias/);
    assert.doesNotMatch(t, /sobre la configuración que instala `init` \(defecto abierto/);
    assert.match(t, /Los presets definen `preset`, `modo`, `agentes`, `comportamiento` y `calidad`/);
  });

  test("GLOSARIO.md: siete agentes de solo lectura, niveles de la cabecera y 38 comandos bien contados", () => {
    const t = leer("docs/GLOSARIO.md");
    const agentes = readdirSync(join(RAIZ, "agents")).filter((f) => f.endsWith(".md"));
    const sinEscribir = agentes.filter((f) => !/^herramientas:.*"escribir"/m.test(leer(`agents/${f}`)) && /^herramientas:.*"terminal"/m.test(leer(`agents/${f}`)));
    assert.equal(sinEscribir.length, 7);
    assert.match(t, /Siete tienen solo lectura/);
    assert.doesNotMatch(t, /Seis tienen solo lectura/);
    assert.doesNotMatch(t, /modelo \(`opus`, `sonnet` o `haiku`\)/);
    assert.match(t, /`nivel: alto`/);
    assert.doesNotMatch(plano(t), /sitúa ese cambio en la rama/);
  });

  test("las cifras de comandos cuentan /forge, /compact y /sdd aparte de las etapas /sdd.<nombre>", () => {
    const comandos = readdirSync(join(RAIZ, "commands")).filter((f) => f.endsWith(".md"));
    const etapas = comandos.filter((f) => /^sdd\..+\.md$/.test(f));
    assert.equal(comandos.length, 38);
    assert.equal(etapas.length, 35);
    for (const doc of ["docs/introduction.md", "docs/RELACION-CON-CLAUDE-CODE.md", "docs/mapa-de-modulos.md"]) {
      assert.doesNotMatch(leer(doc), /38 comandos `\/sdd\.\*`/, doc);
      assert.doesNotMatch(leer(doc), /Los 38 comandos `\/sdd\.\*` y `\/forge`/, doc);
    }
  });

  test("FORGE-5.0-GUIA.md avisa arriba de que es histórica", () => {
    const cabecera = leer("docs/FORGE-5.0-GUIA.md").split("\n").slice(0, 8).join("\n");
    assert.match(plano(cabecera), /guía histórica|documento histórico|es histórica/);
  });
});

describe("C1-05: el tutorial de la API REST avisa del perfil y nombra la aprobación", () => {
  const t = leer("docs/EJEMPLO-API-REST.md");
  test("aviso arriba con --perfil completo y fecha", () => {
    const cabecera = t.split("\n").slice(0, 12).join("\n");
    assert.match(cabecera, /--perfil completo/);
    assert.match(cabecera, /20\d\d-\d\d-\d\d/);
  });
  test("nombra fragua aprobar spec", () => {
    assert.match(t, /fragua aprobar spec/);
  });
});

// @ts-check
/**
 * Reglas de ingeniería de Fragua, I1–I8 (mapean a SSDF PO, PW y RV; no es una afirmación de cumplimiento).
 * Convención de resultados: tests/helpers-estandar.js. Sin modelo y sin red.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { RAIZ, archivos, exigirPruebas, leer, temporal } from "./helpers-estandar.js";
import { usarHomeDePrueba } from "./helpers-spec-aprobada.js";
import { dispensaVale, pasaSinDispensa } from "./helpers-mismo-arbol.js";
import { entornoDeEjecucion } from "../scripts/pruebas.mjs";

usarHomeDePrueba();

const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => spawnSync("git", ["-C", cwd, ...args], { encoding: "utf8", timeout: 60_000 });

/** Punta de la beta publicada: desde aquí se mira I1. En una copia sin esa historia no se puede comprobar. */
const BASE = "6933c7cd";
const sinHistoria = git(RAIZ, "merge-base", "--is-ancestor", BASE, "HEAD").status === 0 ? false : `no comprobable: la copia no trae la historia desde ${BASE}`;

describe("I1: cada cambio lleva una prueba que fallaba antes", () => {
  // Anteriores a que esta regla se comprobara (cuatro ajustes de tipos y un texto de doctor). La lista no crece.
  const ANTIGUOS = ["e5196b28", "f2289a8d", "6c444679", "2a2cde08", "e1b65792"];

  const DISPENSAS = "tests/i1-dispensas.json";
  /** @returns {{ commit: string, motivo: string, prueba: string, firma: string, fecha: string }[]} */
  const dispensas = () => JSON.parse(leer(DISPENSAS));
  const existe = (/** @type {string} */ r) => existsSync(join(RAIZ, r));

  test("cada dispensa nombra un commit entero, su motivo y una prueba que existe", () => {
    assert.deepEqual(dispensas().filter((d) => !/^[0-9a-f]{40}$/.test(d.commit) || !d.motivo || !existe(d.prueba)), []);
  });

  test("todo commit que toca código del producto toca tests/, no cambia su árbol o tiene dispensa firmada", { skip: sinHistoria }, () => {
    const commits = git(RAIZ, "rev-list", "--no-merges", `${BASE}..HEAD`).stdout.split("\n").filter((c) => c && !ANTIGUOS.some((a) => c.startsWith(a)));
    const faltan = commits.filter((c) => !pasaSinDispensa(RAIZ, c)).flatMap((c) => {
      const d = dispensas().find((x) => x.commit === c);
      if (d && dispensaVale(d, existe)) return [];
      const falta = d ? `falta la firma de la persona: rellena «firma» y «fecha» (AAAA-MM-DD) de su entrada en ${DISPENSAS}; prueba que lo cubre: ${d.prueba}` : `sin prueba y sin dispensa en ${DISPENSAS}`;
      return [`${git(RAIZ, "log", "-1", "--format=%h %s", c).stdout.trim()} -> ${falta}`];
    });
    assert.ok(faltan.length === 0, `I1: ${faltan.length} commit(s) sin eximir. La firma la pone la persona; ningún agente.\n${faltan.join("\n")}`);
  });

  test("la prueba de cada cambio fallaba antes del cambio", { skip: "no comprobable de forma automática: se revisa al integrar" }, () => {});
});

describe("I2: las puertas son automáticas, sin red y sin modelo", () => {
  test("la CI de pruebas no usa secretos y el flujo con modelo real es solo manual", () => {
    assert.doesNotMatch(leer(".github/workflows/ci.yml"), /\$\{\{\s*secrets\./);
    const modelo = leer(".github/workflows/evals-modelo-real.yml");
    assert.match(modelo, /^ {2}workflow_dispatch:/m);
    assert.doesNotMatch(modelo, /^ {2}(push|pull_request|schedule):/m);
  });

  const puerta = () => leer("tests/puerta.txt").split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));

  test("la lista de la puerta nombra archivos de prueba que existen y que la suite no aparta", () => {
    const lista = puerta();
    assert.ok(lista.length > 20);
    assert.deepEqual(lista.filter((f) => !/^tests\/[\w.-]+\.test\.js$/.test(f) || !existsSync(join(RAIZ, f))), []);
    assert.deepEqual(lista.filter((f) => leer("tests/cuarentena.txt").includes(f)), []);
  });

  test("toda prueba que el mapa de controles cita está en la puerta", () => {
    const mapa = leer("docs/SEGURIDAD-AGENTICA.md").split(/^(?=## )/m).find((s) => s.startsWith("## Mapa de controles")) ?? "";
    const citadas = [...mapa.matchAll(/`(tests\/[\w.-]+\.test\.js)`/g)].map((m) => m[1]);
    assert.ok(citadas.length > 20);
    assert.deepEqual(citadas.filter((f) => !puerta().includes(f)), []);
  });
});

/** Textos que se publican: raíz y docs/ sin documentos de trabajo ni historia, y la metodología. */
function textosPublicados() {
  const FUERA = ["docs/informes/", "docs/analisis/", "docs/anuncio/", "docs/investigacion/", "docs/archivo/"];
  return [
    "README.md", "README.en.md", "QUICK-START.md", "QUICK-START.en.md", "SECURITY.md", "AGENTS.md", "package.json",
    ...["docs", "commands", "agents", "skills"].flatMap(archivos).filter((f) => f.endsWith(".md") && !FUERA.some((p) => f.startsWith(p))),
  ];
}

describe("I3: los textos no prometen lo que no se prueba", () => {
  const MARCO = String.raw`(OWASP|NIST|SLSA|\bMCP\b)`;
  const AFIRMA = String.raw`(cumple[n]? (con )?|conforme[s]? (a|con) |certificad[oa]s? |alinead[oa]s? con )`;
  const re = new RegExp(`${AFIRMA}[^.|\\n]{0,40}${MARCO}`, "i");

  test("ningún texto publicado dice «cumple», «conforme», «certificado» ni «alineado con» un marco externo", () => {
    assert.match("Fragua cumple con OWASP", re, "control del patrón");
    assert.deepEqual(textosPublicados().filter((f) => re.test(leer(f))), []);
  });

  test("la lista de frases prohibidas cubre esas expresiones y «SDD-ES»", () => {
    const lista = leer("tests/textos-verdad-docs.test.js");
    for (const marca of [/SDD-ES/, /OWASP/, /certificad/]) assert.match(lista, marca);
  });

  test("las descripciones de comandos, agentes y skills no usan el nombre antiguo «SDD-ES»", () => {
    const con = ["commands", "agents", "skills"].flatMap(archivos).filter((f) => f.endsWith(".md") && /^description:.*SDD-ES/m.test(leer(f)));
    assert.deepEqual(con, []);
  });
});

describe("I4: contrato público versionado con copias congeladas", () => {
  test("P12: el código y los esquemas coinciden, y cada esquema tiene su copia congelada", () => exigirPruebas("contrato-publico.test.js"));
});

describe("I5: sin dependencia nueva sin ADR", () => {
  test("cada dependencia del manifiesto aparece nombrada en algún ADR (no comprueba que esté aceptado)", () => {
    const p = JSON.parse(leer("package.json"));
    const adr = archivos(".sdd/arquitectura").filter((f) => /\/ADR-\d+.*\.md$/.test(f)).map(leer).join("\n");
    const deps = ["dependencies", "optionalDependencies", "devDependencies", "peerDependencies"].flatMap((k) => Object.keys(p[k] ?? {}));
    assert.ok(deps.length > 0);
    assert.deepEqual(deps.filter((d) => !adr.includes(d)), []);
  });
});

describe("I6: las pruebas no tocan el estado real de la persona", () => {
  test("la suite aparta el estado de la persona (J-03)", () => exigirPruebas("pruebas-no-tocan-estado.test.js"));
});

describe("I7: suite verde en dos sistemas, demostrada en el remoto", () => {
  test("la CI define la suite completa en Linux y en Windows", () => {
    const y = leer(".github/workflows/ci.yml");
    assert.match(y, /runs-on: ubuntu-latest/);
    assert.match(y, /runs-on: windows-latest/);
    assert.ok([...y.matchAll(/run: npm test$/gm)].length >= 2);
  });

  test("hay una ejecución verde en el remoto", { skip: "no demostrado: no comprobable sin red; exige registro con fecha y enlace" }, () => {});
});

describe("I8: nada se integra con trabajo sin guardar", () => {
  const guion = join(RAIZ, "scripts", "arbol-limpio.mjs");
  const mirar = (/** @type {string} */ d) => spawnSync(process.execPath, [guion, d], { encoding: "utf8", timeout: 120_000 }).status;

  test("scripts/arbol-limpio.mjs distingue limpio (0), sucio (1) y no comprobable (2)", () => {
    const d = temporal("fragua-i8-");
    assert.equal(mirar(d), 2, "sin repositorio no se da por limpio");
    assert.equal(git(d, "init", "-q").status, 0);
    assert.equal(mirar(d), 0);
    writeFileSync(join(d, "a.txt"), "x");
    assert.equal(mirar(d), 1);
  });

  test("la CI exige el árbol limpio después de las pruebas, en Linux y en Windows", () => {
    const trabajos = leer(".github/workflows/ci.yml").split(/^(?= {2}[\w-]+:$)/m);
    for (const id of ["test", "test-windows"]) {
      const t = trabajos.find((x) => x.startsWith(`  ${id}:\n`)) ?? "";
      assert.ok(t.indexOf("node scripts/arbol-limpio.mjs") > t.indexOf("run: npm test"), id);
    }
  });

  test("antes de unir carriles locales alguien ejecuta la comprobación", { skip: "no automatizable aquí: los árboles de trabajo son locales; es disciplina de quien integra (node scripts/arbol-limpio.mjs)" }, () => {});
});

// @ts-check
/**
 * Spec 2026-12-04-configuracion-que-no-se-ignora. Una exigencia escrita en .sdd/sdd.config.yaml se cumple o la orden se
 * detiene: ninguna forma de escribir el archivo la hace desaparecer en silencio. Sin Docker y sin modelos.
 */
import "./helpers-sin-residuos.js";
import { crearEnlace, noVerificado } from "./helpers-enlaces.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { CLI, ROOT, escenario } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { nivelDePruebas } from "../core/ciclo/entorno-pruebas.js";
import { leerConfigCiclo, leerModelosDe, leerRutasProtegidas } from "../core/ciclo/config.js";
import { leerPerfilesDeProyecto } from "../core/ciclo/perfiles.js";
import { leerModoDelProyecto } from "../core/modos/proyecto.js";
import { escribirModoEnYaml } from "../core/modos/escritura.js";
import { leerModoDeYaml } from "../core/modos/lector.js";
import { leerPuertas } from "../core/puertas/config.js";
import { leerConfigLlm } from "../core/llm-providers/index.js";
import { leerConfigIntegraciones } from "../core/integraciones/config.js";
import { vetadasDelProyecto } from "../core/integraciones/publicacion.js";
import { crearHerramientaVerificar } from "../core/mcp/herramientas-verificar.js";
import { RunnerLocal } from "../core/sandbox/runner-local.js";

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });

function carpeta() {
  const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-cfg-")));
  temporales.push(d);
  mkdirSync(join(d, ".sdd"));
  return d;
}
const rutaConfig = (/** @type {string} */ d) => join(d, ".sdd", "sdd.config.yaml");
/** @param {string|Buffer} contenido */
function proyecto(contenido) {
  const d = carpeta();
  writeFileSync(rutaConfig(d), contenido);
  return d;
}

const BOM = "\uFEFF";
const utf16le = (/** @type {string} */ t) => Buffer.from(BOM + t, "utf16le");
const utf16be = (/** @type {string} */ t) => Buffer.from(BOM + t, "utf16le").swap16();
const cr = (/** @type {string} */ t) => t.replace(/\n/g, "\r");
const crlf = (/** @type {string} */ t) => t.replace(/\n/g, "\r\n");

/** Las formas de escribir un mismo archivo que no cambian su significado. @type {[string, (t: string) => string|Buffer][]} */
const EQUIVALENTES = [
  ["finales CRLF", crlf],
  ["finales solo CR", cr],
  ["marca de orden de bytes", (t) => BOM + t],
  ["dos marcas de orden de bytes", (t) => BOM + BOM + t],
  ["marca y solo CR", (t) => BOM + cr(t)],
  ["UTF-16 LE con marca", utf16le],
  ["UTF-16 BE con marca", utf16be],
];

const EXIGE = "sandbox:\n  requerido: true\n";

/** @type {[string, string|Buffer][]} */
const SE_CUMPLE = [
  ...EQUIVALENTES.map(([n, f]) => /** @type {[string, string|Buffer]} */ ([n, f(EXIGE)])),
  ["solo CR con un comentario en la primera línea", cr(`# exigencia del equipo\n${EXIGE}`)],
  ["sección entre comillas dobles", '"sandbox":\n  requerido: true\n'],
  ["sección y clave entre comillas", "'sandbox':\n  \"requerido\": true\n"],
  ["espacios antes de los dos puntos, comillas en el valor y comentarios", 'sandbox :   # exigencia\n  # otra nota\n  requerido : "true"   # sí\n'],
  ["marca de documento al principio", `---\n${EXIGE}`],
  ["dentro de un archivo con otras secciones", `idioma: español\nnotas: |\n  sandbox:\n    requerido: false\nmotor:\n  mutacion: no\n\n${EXIGE}presupuesto:\n  tope_usd: 1\n`],
  ["junto a textos y listas de varias líneas", `resumen: un texto largo\n  que continúa\ncita: "abre aquí\n  y: cierra aquí"\nlista: [uno,\n  dos]\nautor: alguien\n  # comentario sangrado\n${EXIGE}`],
];

/** @type {[string, string|Buffer][]} */
const DETIENE = [
  ["sección en una línea", "sandbox: { requerido: true }\n"],
  ["documento entero entre llaves", "{ sandbox: { requerido: true } }\n"],
  ["valor de la sección en la línea siguiente entre llaves", "sandbox:\n  {requerido: true}\n"],
  ["ancla en la sección", "sandbox: &base\n  requerido: true\n"],
  ["sección que es una referencia", "x: &x\n  requerido: true\nsandbox: *x\n"],
  ["fusión en el primer nivel", "x: &x\n  sandbox:\n    requerido: true\n<<: *x\n"],
  ["fusión dentro de la sección", "x: &x\n  requerido: true\nsandbox:\n  <<: *x\n"],
  ["todo el archivo sangrado", "  sandbox:\n    requerido: true\n"],
  ["sección dentro de motor", "motor:\n  modo: ciclo\n  sandbox:\n    requerido: true\n"],
  ["sección dentro de una sección ajena", "comportamiento:\n  sandbox:\n    requerido: true\n"],
  ["sección sangrada con tabulación", "idioma: es\n\tsandbox:\n\t\trequerido: true\n"],
  ["sección con mayúscula inicial", "Sandbox:\n  requerido: true\n"],
  ["sección en mayúsculas", "SANDBOX:\n  requerido: true\n"],
  ["clave con mayúscula", "sandbox:\n  Requerido: true\n"],
  ["clave con mayúscula y otra sangría", "sandbox:\n    Requerido: true\n"],
  ["clave con tabulación", "sandbox:\n\trequerido: true\n"],
  ["clave con cuatro espacios", "sandbox:\n    requerido: true\n"],
  ["clave con un espacio", "sandbox:\n requerido: true\n"],
  ["sangría con espacios duros", "sandbox:\n\u00A0\u00A0requerido: true\n"],
  ["carácter invisible antes de la sección", "\u200Bsandbox:\n  requerido: true\n"],
  ["marca de orden de bytes en mitad del archivo", `motor:\n  mutacion: no\n${BOM}sandbox:\n  requerido: true\n`],
  ["sección con escapes", '"sand\\x62ox":\n  requerido: true\n'],
  ["clave con escapes", 'sandbox:\n  "requer\\x69do": true\n'],
  ["sección y clave unidas por un punto", "sandbox.requerido: true\n"],
  ["sección y clave unidas por un guion bajo", "sandbox_requerido: true\n"],
  ["clave suelta sin su sección", "requerido: true\n"],
  ["lista en lugar de claves", "sandbox:\n  - requerido: true\n"],
  ["lista en la primera columna", "sandbox:\n- requerido: true\n"],
  ["el documento es una lista", "- sandbox:\n    requerido: true\n"],
  ["valor en la línea siguiente", "sandbox:\n  requerido:\n    true\n"],
  ["clave sin valor", "sandbox:\n  requerido:\n"],
  ["solo un comentario por valor", "sandbox:\n  requerido: # true\n"],
  ["valor en bloque", "sandbox:\n  requerido: |\n    true\n"],
  ...["True", "TRUE", "yes", "on", "1", "sí", "!!bool true", "&a true", "*a", "[true]"].map((v) => /** @type {[string, string]} */ ([`valor ${v}`, `sandbox:\n  requerido: ${v}\n`])),
  ["clave repetida", "sandbox:\n  requerido: true\n  requerido: false\n"],
  ["sección repetida", "sandbox:\n  requerido: true\nsandbox:\n  cpus: 2\n"],
  ["clave mal escrita", "sandbox:\n  requerid: true\n"],
  ["clave dentro de otra clave", "sandbox:\n  cpus: 1\n  limites:\n    requerido: true\n"],
  ["clave sangrada bajo otra que ya tiene valor", "sandbox:\n  cpus: 1\n    - requerido: true\n"],
  ["línea suelta que corta la sección", "sandbox:\n  cpus: 1\nfoo\n  requerido: true\n"],
  ["clave con valor metida en mitad de la sección", "sandbox:\nidioma: es\n  requerido: true\n"],
  ["clave entre comillas con valor metida en mitad de la sección", "sandbox:\n  cpus: 1\nidioma: \"es\"  # nota\n\n  requerido: true\n"],
  ["lista de una línea metida en mitad de la sección", "sandbox:\n  cpus: 1\netiquetas: [a, b]  # nota\n  requerido: true\n"],
  ["llaves de una línea metidas en mitad de la sección", "sandbox:\n  cpus: 1\nmeta: {a: [1]}\n  requerido: true\n"],
  ["nombre con espacios y valor metido en mitad de la sección", "sandbox:\n  cpus: 1\n\"mi nota\": x\n  requerido: true\n"],
  ["clave compleja", "? sandbox\n: requerido: true\n"],
  ["contenido tras la marca de documento", "--- sandbox:\n  requerido: true\n"],
  ["UTF-16 sin marca", Buffer.from(EXIGE, "utf16le")],
  ["separador de línea que no se lee", "sandbox:\u2028  requerido: true\n"],
];

describe("RF-001 y RF-002: la exigencia de aislamiento", () => {
  const e = escenario({ mutacion: "no" });
  temporales.push(e.base);
  const env = { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home };
  writeFileSync(join(e.dir, ".sdd", "especificaciones", "s1", "spec.md"), "---\nid: s1\npruebas_en: equipo\n---\n\n# spec de prueba\n");
  aprobarSpecDePrueba(e.dir, env);
  const nivel = () => nivelDePruebas(e.dir, JSON.parse(readFileSync(join(e.dir, ".sdd", "estado.json"), "utf8")), env);

  test("sin exigencia, la elección de la especificación se obedece (control)", () => {
    writeFileSync(rutaConfig(e.dir), "motor:\n  mutacion: no\nsandbox:\n  requerido: false\n");
    // La aprobación cubre la configuración que se aplica (ADR-66): la persona aprueba también este cambio
    aprobarSpecDePrueba(e.dir, env);
    assert.equal(nivel().nivel, "local");
  });

  for (const [nombre, contenido] of SE_CUMPLE) {
    test(`CA-001-01: se cumple con ${nombre}`, () => {
      writeFileSync(rutaConfig(e.dir), contenido);
      const r = nivel();
      assert.equal(r.nivel, "aislado");
      assert.match(String(r.aviso), /sandbox\.requerido/);
      assert.doesNotThrow(() => leerConfigCiclo(e.dir));
    });
  }

  for (const [nombre, contenido] of DETIENE) {
    test(`CA-002-01: detiene ante ${nombre}`, () => {
      writeFileSync(rutaConfig(e.dir), contenido);
      assert.throws(nivel, /sdd\.config\.yaml/, "nunca se pasa a probar en el equipo");
      assert.throws(() => leerConfigCiclo(e.dir), /sdd\.config\.yaml/, "y la orden de construir tampoco arranca");
    });
  }

  test("CA-002-01: el mensaje nombra el archivo, la línea y qué escribir", () => {
    writeFileSync(rutaConfig(e.dir), "idioma: es\nsandbox: { requerido: true }\n");
    assert.throws(nivel, (/** @type {Error} */ err) => /\.sdd\/sdd\.config\.yaml, línea 2/.test(err.message) && /sandbox:/.test(err.message));
  });

  test("CA-002-04: un archivo que existe y no se puede leer detiene", () => {
    rmSync(rutaConfig(e.dir), { force: true });
    mkdirSync(rutaConfig(e.dir));
    try {
      for (const f of [nivel, () => leerConfigCiclo(e.dir), () => leerRutasProtegidas(e.dir), () => leerModelosDe(e.dir), () => leerPerfilesDeProyecto(e.dir), () => leerConfigLlm(e.dir), () => leerConfigIntegraciones(e.dir, { env: {} }), () => leerModoDelProyecto(e.dir)]) {
        assert.throws(f, /sdd\.config\.yaml/);
      }
      assert.equal(leerPuertas(e.dir, { env: {} }).ok, false);
    } finally { rmSync(rutaConfig(e.dir), { recursive: true, force: true }); }
  });

  test("CA-002-04: un enlace roto en el lugar del archivo detiene", (t) => {
    rmSync(rutaConfig(e.dir), { force: true });
    if (!crearEnlace(join(e.base, "no-existe"), rutaConfig(e.dir), "dir").creado) {
      noVerificado(t, "este sistema no deja crear enlace simbólico ni unión que deje colgando la configuración");
      return;
    }
    try {
      assert.throws(nivel, /sdd\.config\.yaml/);
      assert.throws(() => leerConfigCiclo(e.dir), /sdd\.config\.yaml/);
      assert.equal(leerPuertas(e.dir, { env: {} }).ok, false);
    } finally { rmSync(rutaConfig(e.dir), { force: true, recursive: false }); }
  });

  for (const parecido of ["sdd.config.yml", "sdd.config.yaml.txt"]) {
    test(`CA-002-04: si solo existe ${parecido}, detiene y dice cómo llamarlo`, () => {
      rmSync(rutaConfig(e.dir), { force: true });
      writeFileSync(join(e.dir, ".sdd", parecido), EXIGE);
      try {
        for (const f of [nivel, () => leerConfigCiclo(e.dir), () => leerModoDelProyecto(e.dir)]) {
          assert.throws(f, (/** @type {Error} */ err) => err.message.includes(parecido) && /renómbralo/i.test(err.message));
        }
      } finally { rmSync(join(e.dir, ".sdd", parecido)); }
    });
  }

  test("sin archivo de configuración no se exige nada (control)", () => {
    rmSync(rutaConfig(e.dir), { force: true });
    aprobarSpecDePrueba(e.dir, env);
    assert.equal(nivel().nivel, "local");
  });
});

describe("RF-001: el resto de secciones que protegen se leen igual en cualquier forma", () => {
  const TODO = [
    "modo:", "  riesgo: mvp", "  datos: [personales]",
    "motor:", "  mutacion: exigir", "  mutacion_minima: 0.9",
    "sandbox:", "  requerido: true", "  timeout_s: 60",
    "presupuesto:", "  tope_usd: 0.5", "  sin_precio: rechazar",
    "puertas:", "  tipos: tsc --noEmit", "  seguridad: gitleaks detect",
    "perfiles:", "  coder_pasos_max: 5",
    "llm:", "  provider: ollama", "  model: medio",
    "protecciones:", "  no_tocar_archivos:", '    - "src/secreto/**"', '    - "*.pem"',
    "integraciones:", "  github_modo: apagado", "  topes_operaciones_por_sesion: 3",
    "",
  ].join("\n");
  const leerTodo = (/** @type {string} */ d) => ({
    ciclo: leerConfigCiclo(d), modo: leerModoDelProyecto(d), puertas: leerPuertas(d, { env: {} }),
    perfiles: leerPerfilesDeProyecto(d), llm: leerConfigLlm(d), rutas: leerRutasProtegidas(d),
    integraciones: leerConfigIntegraciones(d, { env: {} }),
  });
  const base = leerTodo(proyecto(TODO));

  test("control: la base se lee con lo que exige", () => {
    assert.equal(base.modo.riesgo, "mvp");
    assert.equal(base.ciclo.motor.mutacion_minima, 0.9);
    assert.equal(base.ciclo.presupuesto.tope_usd, 0.5);
    assert.equal(base.puertas.ok, true);
    assert.deepEqual(base.perfiles, { coder: { pasos_max: "5" } });
    assert.equal(base.llm.provider, "ollama");
    assert.deepEqual(base.rutas, ["src/secreto/**", "*.pem"]);
    assert.equal(base.integraciones.topes.operacionesPorSesion, 3);
  });

  for (const [nombre, f] of EQUIVALENTES) {
    test(`CA-001-02: igual con ${nombre}`, () => assert.deepEqual(leerTodo(proyecto(f(TODO))), base));
  }

  test("CA-001-02: igual con las secciones entre comillas", () => {
    const entreComillas = TODO.replace(/^([a-z_]+):$/gm, '"$1":');
    assert.deepEqual(leerTodo(proyecto(entreComillas)), base);
  });

  test("CA-001-02: igual con las claves del modelo entre comillas", () => {
    assert.deepEqual(leerConfigLlm(proyecto('llm:\n  "provider": ollama\n  \'model\': medio\n')), { provider: "ollama", model: "medio" });
  });
});

describe("RF-002: modo de riesgo, comprobaciones, modelo, perfiles, presupuesto y motor", () => {
  /** @type {[string, string][]} */
  const MODO = [
    ["con mayúscula", "Modo:\n  riesgo: mvp\n"],
    ["todo sangrado", "  modo:\n    riesgo: mvp\n"],
    ["dentro de otra sección", "proyecto:\n  modo:\n    riesgo: mvp\n"],
    ["unido por un punto", "modo.riesgo: mvp\n"],
    ["traído por una fusión", "x: &x\n  modo:\n    riesgo: mvp\n<<: *x\n"],
    ["entre llaves", "{ modo: { riesgo: mvp } }\n"],
    ["con datos que se perderían", 'modo:\n  riesgo: personal\n  datos: "personales", "pagos"\n'],
    ["con texto detrás del riesgo entrecomillado", 'modo:\n  riesgo: "personal" mvp\n'],
  ];
  for (const [nombre, yaml] of MODO) {
    test(`CA-002-01: modo ${nombre} detiene`, () => {
      const d = proyecto(yaml);
      assert.throws(() => leerModoDelProyecto(d), /sdd\.config\.yaml/);
      assert.throws(() => leerConfigCiclo(d), /sdd\.config\.yaml/);
      assert.equal(leerPuertas(d, { env: {} }).ok, false);
    });
  }

  for (const [nombre, yaml] of [
    ["con mayúscula", "Puertas:\n  tipos: tsc --noEmit\n"],
    ["unidas por un punto", "puertas.tipos: tsc --noEmit\n"],
    ["todo sangrado", "  puertas:\n    tipos: tsc --noEmit\n"],
    ["repetidas", "puertas:\n  tipos: tsc --noEmit\npuertas:\n  linter: eslint .\n"],
  ]) {
    test(`CA-002-01: comprobaciones ${nombre} no dan la lectura por buena`, () => {
      const r = leerPuertas(proyecto(yaml), { env: {} });
      assert.equal(r.ok, false);
    });
  }

  for (const [nombre, yaml] of [
    ["sección con mayúsculas", "LLM:\n  provider: ollama\n"],
    ["clave con mayúscula", "llm:\n  Provider: ollama\n"],
    ["clave con guion", "llm:\n  provider: openai\n  base-url: http://localhost:1\n"],
    ["lista en lugar de claves", "llm:\n  - provider: ollama\n"],
    ["valor en la línea siguiente", "llm:\n  provider:\n    ollama\n"],
    ["referencia", "x: &x\n  provider: ollama\nllm: *x\n"],
    ["clave repetida", "llm:\n  provider: ollama\n  provider: openai\n"],
    ["valor en bloque", "llm:\n  provider: >\n    ollama\n"],
    ["todo sangrado", "  llm:\n    provider: ollama\n"],
  ]) {
    test(`CA-002-01: modelo con ${nombre} detiene`, () => assert.throws(() => leerConfigLlm(proyecto(yaml)), /sdd\.config\.yaml/));
  }

  for (const [nombre, yaml] of [
    ["otra sangría", "perfiles:\n    coder_pasos_max: 1\n"],
    ["clave sin valor", "perfiles:\n  coder_pasos_max:\n"],
    ["mayúscula en la sección", "Perfiles:\n  coder_pasos_max: 1\n"],
    ["lista", "perfiles:\n  - coder_pasos_max: 1\n"],
  ]) {
    test(`CA-002-02: perfiles con ${nombre} detiene`, () => assert.throws(() => leerPerfilesDeProyecto(proyecto(yaml)), /sdd\.config\.yaml/));
  }

  for (const [nombre, yaml] of [
    ["presupuesto con coma decimal", "presupuesto:\n  tope_usd: 0,10\n"],
    ["presupuesto sin valor", "presupuesto:\n  tope_usd:\n"],
    ["presupuesto con clave mal escrita", "presupuesto:\n  tope_uds: 0.1\n"],
    ["presupuesto con mayúscula", "presupuesto:\n  Tope_usd: 0.1\n"],
    ["degradación mal escrita", "presupuesto:\n  degradar_a: Local\n"],
    ["motor sin valor", "motor:\n  mutacion:\n"],
    ["motor con clave mal escrita", "motor:\n  mutacion_minimo: 0.9\n"],
    ["motor con número que no se entiende", "motor:\n  max_iteraciones: dos\n"],
    ["aislamiento con tiempo que no se entiende", "sandbox:\n  timeout_s: 30s\n"],
    ["precios en lista", "precios:\n  - mi-modelo_entrada: 3\n"],
    ["precios con clave que no se lee", "precios:\n  org/modelo_entrada: 3\n"],
    ["modelos en lista", "modelos:\n  - opus: x\n"],
  ]) {
    test(`CA-002-02 y CA-002-06: ${nombre} detiene`, () => assert.throws(() => leerConfigCiclo(proyecto(yaml)), /sdd\.config\.yaml/));
  }
});

describe("CA-002-05: las rutas protegidas se leen enteras o la orden se detiene", () => {
  const leer = (/** @type {string} */ y) => leerRutasProtegidas(proyecto(y));
  const cab = "protecciones:\n  no_tocar_archivos:\n";

  test("con líneas en blanco dentro de la lista no se pierde ninguna", () => {
    assert.deepEqual(leer(`${cab}    - "a/**"\n\n    - "b/**"\n`), ["a/**", "b/**"]);
  });
  test("con finales solo CR y un comentario arriba no se pierde ninguna", () => {
    assert.deepEqual(leer(cr(`# rutas\n${cab}    - "a/**"\n`)), ["a/**"]);
  });
  test("un patrón sin comillas se toma entero", () => {
    assert.deepEqual(leer(`${cab}    - src/[id]/page.js\n    - **/*.{js,ts}\n    - a#b\n`), ["src/[id]/page.js", "**/*.{js,ts}", "a#b"]);
  });
  test("una lista en línea con almohadillas y comentario", () => {
    assert.deepEqual(leer('protecciones:\n  no_tocar_archivos: ["a #b", c/**]  # nota ]\n'), ["a #b", "c/**"]);
  });

  for (const [nombre, yaml] of [
    ["sección con mayúscula", 'Protecciones:\n  no_tocar_archivos:\n    - "a"\n'],
    ["clave con mayúsculas", 'protecciones:\n  No_Tocar_Archivos:\n    - "a"\n'],
    ["clave en singular", 'protecciones:\n  no_tocar_archivo:\n    - "a"\n'],
    ["un texto en lugar de una lista", 'protecciones:\n  no_tocar_archivos: ".env"\n'],
    ["lista en línea partida en dos", 'protecciones:\n  no_tocar_archivos: ["a",\n    "b"]\n'],
    ["lista en la línea siguiente", 'protecciones:\n  no_tocar_archivos:\n    ["a", "b"]\n'],
    ["referencia", 'x: &l\n  - "a"\nprotecciones:\n  no_tocar_archivos: *l\n'],
    ["referencia como elemento", `x: &lista\n  - "a"\n${cab}    - *lista\n`],
    ["ancla en un elemento", `${cab}    - &x ".env"\n`],
    ["dos patrones en un elemento", `${cab}    - a, b\n`],
    ["dos textos en un elemento", `${cab}    - "a" "b"\n`],
    ["elemento en bloque", `${cab}    - >-\n      secrets/**\n`],
    ["lista repetida", `${cab}    - "a"\n  no_tocar_archivos: []\n`],
  ]) {
    test(`detiene ante ${nombre}`, () => assert.throws(() => leer(yaml), /sdd\.config\.yaml/));
  }

  test("publicar no sigue sin la lista", () => {
    assert.throws(() => vetadasDelProyecto(proyecto('protecciones:\n  no_tocar_archivos: ".env"\n')), /sdd\.config\.yaml/);
  });

  test("la verificación para otras herramientas tampoco", async () => {
    const d = proyecto('protecciones:\n  no_tocar_archivos: "src/**"\n');
    mkdirSync(join(d, "src"));
    writeFileSync(join(d, "src", "a.js"), "export const a = 1;\n");
    let ejecutada = false;
    const herramienta = crearHerramientaVerificar({ cwd: d, env: { ...process.env, FRAGUA_HOME: carpeta(), FORGE_HOME: undefined }, verificarFn: async () => { ejecutada = true; return { veredicto: "pasa" }; } });
    const r = /** @type {any} */ (await herramienta.ejecutar({ mutacion_archivos: ["src/a.js"] }, new AbortController().signal));
    assert.equal(JSON.parse(r.texto).codigo, "configuracion_no_valida", r.texto);
    assert.equal(ejecutada, false);
  });
});

describe("CA-002-07: la orden que valida dice lo mismo que la ejecución", () => {
  test("config validate no da por bueno un archivo que detendría la ejecución", () => {
    const d = proyecto("agentes:\ncomportamiento:\nrutas:\nmemoria:\nsandbox: { requerido: true }\n");
    const r = spawnSync(process.execPath, [CLI, "config", "validate"], { cwd: d, encoding: "utf8" });
    const salida = `${r.stdout}${r.stderr}`;
    assert.doesNotMatch(salida, /sdd\.config\.yaml válido/);
    assert.match(salida, /línea 5/);
  });
});

describe("la escritura del modo sigue funcionando con las formas equivalentes", () => {
  for (const [nombre, f] of /** @type {[string, (t: string) => string][]} */ ([["solo CR", cr], ["marca", (t) => BOM + t], ["comillas", (t) => t.replace("modo:", '"modo":')]])) {
    test(`sube el modo sin duplicar la sección (${nombre})`, () => {
      const nuevo = escribirModoEnYaml(f("idioma: es\nmodo:\n  riesgo: personal\n"), { riesgo: "mvp" });
      assert.equal(leerModoDeYaml(nuevo).riesgo, "mvp");
      assert.equal(nuevo.match(/modo"?:/g)?.length, 1);
    });
  }
});

describe("CA-003-01: lo que el proyecto distribuye sigue valiendo", () => {
  const texto = (/** @type {string[]} */ ...p) => readFileSync(join(ROOT, ...p), "utf8").replace(/\r\n/g, "\n");
  const plantillas = readdirSync(join(ROOT, "presets", "templates"));
  const presets = readdirSync(join(ROOT, "presets")).filter((f) => f.endsWith(".yaml"));
  const ejemplos = readdirSync(join(ROOT, "configuracion-ejemplo")).filter((f) => /^sdd\.config.*\.yaml$/.test(f));
  /** @type {[string, string][]} */
  const distribuidas = [
    ...ejemplos.map((f) => /** @type {[string, string]} */ ([`configuracion-ejemplo/${f}`, texto("configuracion-ejemplo", f)])),
    ...presets.map((f) => /** @type {[string, string]} */ ([`presets/${f}`, texto("presets", f)])),
    ...plantillas.map((p) => /** @type {[string, string]} */ ([`presets/templates/${p}`, texto("presets", "templates", p, "sdd.config.yaml")])),
    // Como las combina la instalación: la configuración (o el preset) y detrás la plantilla
    ...[...ejemplos.map((f) => ["configuracion-ejemplo", f]), ...presets.map((f) => ["presets", f])].flatMap(([c, f]) => plantillas.map((p) => /** @type {[string, string]} */ ([`${f} + ${p}`, `${texto(c, f)}\n${texto("presets", "templates", p, "sdd.config.yaml")}`]))),
  ];

  test("hay configuraciones que comprobar", () => assert.ok(ejemplos.length >= 2 && presets.length >= 3 && plantillas.length >= 3));

  for (const [nombre, yaml] of distribuidas) {
    test(`${nombre} se lee entera y igual en todas las formas`, () => {
      const leerTodo = (/** @type {string|Buffer} */ c) => {
        const d = proyecto(c);
        return {
          ciclo: leerConfigCiclo(d), modo: leerModoDelProyecto(d), puertas: leerPuertas(d, { env: {} }), perfiles: leerPerfilesDeProyecto(d),
          llm: leerConfigLlm(d), rutas: leerRutasProtegidas(d), integraciones: leerConfigIntegraciones(d, { env: {} }),
        };
      };
      const base = leerTodo(yaml);
      // Los modos que exigen la puerta «seguridad» la piden declarada: es lo único que puede faltar
      if (base.puertas.ok === false) assert.ok(base.puertas.errores.every((x) => /exige la puerta/.test(x)), base.puertas.errores.join("\n"));
      for (const [forma, f] of EQUIVALENTES) assert.deepEqual(leerTodo(f(yaml)), base, forma);
    });
  }

  test("el ejemplo conserva sus rutas protegidas", () => {
    assert.ok(leerRutasProtegidas(proyecto(texto("configuracion-ejemplo", "sdd.config.yaml"))).includes(".env*"));
  });

  test("la configuración de este repositorio, si existe, se lee", () => {
    if (existsSync(join(ROOT, ".sdd", "sdd.config.yaml"))) assert.doesNotThrow(() => leerConfigCiclo(ROOT));
  });
});

describe("RF-004: credenciales en las pruebas que corren en el equipo", () => {
  /** Variables con apariencia de dato sensible que HOY siguen llegando (límite declarado en verificacion.md). */
  const SIGUEN_PASANDO = ["SENTRY_URL", "PGSERVICEFILE", "DOCKER_CONFIG", "NPM_CONFIG_USERCONFIG", "AWS_PROFILE", "AWS_CONFIG_FILE", "PGHOST", "PGUSER", "AZURE_CLIENT_ID"];
  const CERRADAS = ["DATABASE_URL", "TEST_DATABASE_URL", "database_url_ro", "PGPASSWORD", "MYSQL_PWD", "REDIS_URL",
    // Cerradas después (spec 2026-12-05-segunda-ronda-configuracion-y-forzados, CA-004-01)
    "DB_PASS", "SMTP_PASS", "SSH_PASSPHRASE", "PGPASSFILE", "DATABASE_URI", "ConnectionStrings__Default", "JDBC_URL", "KUBECONFIG", "NETRC"];

  test("CA-004-01 y CA-004-02: la cadena de conexión no llega a una prueba real; lo que sigue llegando queda escrito", async () => {
    const d = carpeta();
    const nombres = [...CERRADAS, ...SIGUEN_PASANDO];
    writeFileSync(join(d, "package.json"), JSON.stringify({ name: "p", scripts: { test: "node sonda.cjs" } }));
    writeFileSync(join(d, "sonda.cjs"), `console.log(JSON.stringify(${JSON.stringify(nombres)}.filter((n) => process.env[n] !== undefined)));\n`);
    const antes = Object.fromEntries(nombres.map((n) => [n, process.env[n]]));
    for (const n of nombres) process.env[n] = "valor-falso";
    try {
      const r = await new RunnerLocal({ runId: "r", dirMotor: join(d, ".sdd", "motor", "r"), lenguaje: "javascript", testCmd: "npm test" }).test(d);
      assert.equal(r.exitCode, 0, r.stderr);
      const llegaron = JSON.parse(r.stdout.trim().split(/\r?\n/).at(-1) ?? "[]");
      assert.deepEqual(llegaron.sort(), [...SIGUEN_PASANDO].sort());
    } finally {
      for (const [n, v] of Object.entries(antes)) { if (v === undefined) delete process.env[n]; else process.env[n] = v; }
    }
  });
});

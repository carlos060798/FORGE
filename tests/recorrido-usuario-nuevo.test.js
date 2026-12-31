// @ts-check
/**
 * Spec 2026-12-05-recorrido-de-usuario-nuevo: cada orden que Fragua propone se puede copiar y funciona, cada camino que
 * anuncia tiene salida y lo que no entiende lo dice antes de escribir nada. Se ejecuta la orden real en carpetas temporales.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { MIN_MOTIVO, hashDeArchivo, registrarAprobacion, specDeEstado } from "../core/aprobaciones-identidad.js";
import { ErrorProveedorNoConfigurado, leerConfigLlm } from "../core/llm-providers/index.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

const SIN_PROVEEDOR = ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY", "OLLAMA_BASE_URL", "FORGE_LLM_PROVIDER", "FRAGUA_LLM_PROVIDER"];

/** Proyecto y carpeta personal vacíos, sin proveedor ni claves y sin entorno aislado. */
function entorno() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-nuevo-")));
  const cwd = join(base, "proyecto"), home = join(base, "home");
  mkdirSync(cwd);
  mkdirSync(home);
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, FORGE_HOME: home, DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "", NO_COLOR: "1" };
  for (const k of [...SIN_PROVEEDOR, "CLAUDE_AGENT_NAME", "NODE_TEST_CONTEXT", "FORCE_COLOR"]) delete env[k];
  const fragua = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", input: "", timeout: 200_000 });
    return { codigo: r.status, out: r.stdout ?? "", salida: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
  };
  return { cwd, env, fragua };
}

// ─── Las órdenes en la terminal por defecto de Windows ───────────────────────

const GUIAS_ES = ["docs/QUIERO-CREAR-ALGO.md", "README.md", "QUICK-START.md", "docs/PRIMEROS-15-MINUTOS.md", "docs/PROBAR-EN-5-MINUTOS.md"];
const GUIAS_EN = ["README.en.md", "QUICK-START.en.md"];

describe("el aviso de la terminal de Windows llega antes que las órdenes (CA-001)", () => {
  for (const r of [...GUIAS_ES, ...GUIAS_EN]) {
    test(`CA-001-01 y 02: ${r}`, () => {
      const t = leer(r);
      const antes = t.slice(0, t.indexOf("```"));
      assert.ok(antes.length > 0, "no hay bloques de órdenes");
      for (const dicho of [/PowerShell/, /`npm\.cmd`/, /`fragua\.cmd`/, GUIAS_EN.includes(r) ? /Command Prompt/ : /Símbolo del sistema/]) assert.ok(dicho.test(antes), `antes del primer bloque falta ${dicho}`);
      assert.ok(!/ExecutionPolicy/.test(antes), "no se propone rebajar la política");
    });
  }
});

// ─── Las órdenes propuestas se pueden copiar ─────────────────────────────────

/** Archivos con órdenes que una persona puede copiar. */
function conOrdenes() {
  /** @type {string[]} */
  const salida = ["README.md", "README.en.md", "QUICK-START.md", "QUICK-START.en.md"];
  for (const dir of ["cli", "core", "commands", "skills"]) {
    for (const e of readdirSync(join(RAIZ, dir), { recursive: true, withFileTypes: true })) {
      if (e.isFile() && /\.(js|md)$/.test(e.name)) salida.push(join(e.parentPath ?? e.path, e.name).slice(RAIZ.length + 1));
    }
  }
  salida.push(...readdirSync(join(RAIZ, "docs")).filter((n) => n.endsWith(".md")).map((n) => `docs/${n}`));
  return salida;
}

describe("las órdenes con motivo se pueden copiar tal cual (CA-002-01)", () => {
  test("ningún motivo de ejemplo es más corto que el mínimo", () => {
    const cortos = [];
    for (const r of conOrdenes()) {
      leer(r).split("\n").forEach((l, i) => {
        // Un comentario del código no es una orden que alguien reciba para copiar
        if (r.endsWith(".js") && /^\s*(\*|\/\/|\/\*)/.test(l)) return;
        for (const m of l.matchAll(/--motivo[ =]\\?(["'])(.*?)\\?\1/g)) {
          if (!m[2].startsWith("${") && m[2].length < MIN_MOTIVO) cortos.push(`${r}:${i + 1} «${m[2]}»`);
        }
      });
    }
    assert.deepEqual(cortos, []);
  });

  test("el rechazo propone aprobar, no forzar (AY-07); el forzado de la ayuda sigue funcionando", () => {
    const e = entorno();
    mkdirSync(join(e.cwd, ".sdd", "especificaciones", "suma"), { recursive: true });
    writeFileSync(join(e.cwd, ".sdd", "especificaciones", "suma", "spec.md"), "# Suma\n\nHace falta sumar dos números.\n");
    writeFileSync(join(e.cwd, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "spec", spec_activa: "suma", spec_aprobado: false }));
    const rechazo = e.fragua("step", "plan");
    assert.equal(rechazo.codigo, 1, rechazo.salida);
    assert.match(rechazo.salida, /fragua aprobar spec/);
    assert.doesNotMatch(rechazo.salida, /--force/);
    const forzada = e.fragua("step", "plan", "--force", "--motivo", "escribe aquí el motivo");
    assert.equal(forzada.codigo, 0, forzada.salida);
  });
});

// ─── La plantilla deja un camino que termina ─────────────────────────────────

const PLANTILLAS = ["api-rest", "cli-tool", "saas-mvp"];
const estadoDe = (/** @type {string} */ cwd) => JSON.parse(readFileSync(join(cwd, ".sdd", "estado.json"), "utf8"));
const dice = (/** @type {string} */ texto, /** @type {RegExp[]} */ esperados) => {
  for (const x of esperados) assert.ok(x.test(texto), `no dice ${x}\n${texto.slice(-1500)}`);
};

describe("la plantilla deja un camino que termina (CA-003)", () => {
  test("CA-003-04: la especificación de cada plantilla dice dónde correrán las pruebas", () => {
    for (const p of PLANTILLAS) {
      const cabecera = leer(`presets/templates/${p}/spec.md`).split("\n---")[0];
      assert.ok(/^pruebas_en: equipo$/m.test(cabecera), p);
    }
  });

  test("CA-003-01 a 03: de instalar a planificar sin pasos que no existan", () => {
    const e = entorno();
    const init = e.fragua("init", "--template", "api-rest");
    assert.equal(init.codigo, 0, init.salida);

    assert.ok(existsSync(join(e.cwd, ".sdd", "estado.json")));
    const estado = estadoDe(e.cwd);
    assert.equal(estado.especificacion_activa, "template-api-rest");
    assert.equal(estado.pipeline_step, "spec");
    assert.equal(estado.spec_aprobado, false);
    assert.ok(!existsSync(join(e.cwd, ".sdd", "aprobaciones.jsonl")), "instalar no aprueba nada");
    dice(init.out, [/sin aprobar/i, /\.sdd\/especificaciones\/template-api-rest\/spec\.md/, /fragua aprobar spec/]);

    // Sin terminal no se aprueba, pero hay algo que aprobar
    const sinTerminal = e.fragua("aprobar", "spec");
    assert.notEqual(sinTerminal.codigo, 0, sinTerminal.salida);
    assert.match(sinTerminal.salida, /terminal/i);
    assert.doesNotMatch(sinTerminal.salida, /No hay spec activa|falta \.sdd\/estado\.json/);

    const pronto = e.fragua("step", "plan");
    assert.equal(pronto.codigo, 1, pronto.salida);
    assert.match(pronto.salida, /fragua aprobar spec/);

    // Lo que deja la aprobación de una persona, hecho aquí solo en el proyecto temporal de la prueba
    const { ruta, id } = specDeEstado(e.cwd, estado);
    const quien = { email: "dueno@ejemplo.test", nombre: "Dueño", usuarioSO: "dueno" };
    registrarAprobacion(e.cwd, { tipo: "spec", id, artefacto: ".sdd/especificaciones/template-api-rest/spec.md", sha256: hashDeArchivo(e.cwd, ruta) ?? "", quien }, { env: e.env });
    writeFileSync(join(e.cwd, ".sdd", "estado.json"), JSON.stringify({ ...estado, spec_aprobado: true }));
    const plan = e.fragua("step", "plan");
    assert.equal(plan.codigo, 0, plan.salida);
    assert.equal(estadoDe(e.cwd).pipeline_step, "plan");
  });

  test("CA-003-03: con otra herramienta pedida el cierre también lo dice, y anuncia las preguntas pendientes", () => {
    const e = entorno();
    const init = e.fragua("init", "--template", "saas-mvp", "--integracion", "agents");
    assert.equal(init.codigo, 0, init.salida);
    dice(init.out, [/sin aprobar/i, /template-saas-mvp\/spec\.md/, /fragua aprobar spec/, /NECESITA_ACLARACION/]);
  });

  test("CA-003-01 y 03: si el proyecto ya tenía estado, no se toca y se dice", () => {
    const e = entorno();
    mkdirSync(join(e.cwd, ".sdd"));
    const previo = JSON.stringify({ schemaVersion: "1.0", pipeline_step: "plan", spec_activa: "otra" });
    writeFileSync(join(e.cwd, ".sdd", "estado.json"), previo);
    const init = e.fragua("init", "--template", "cli-tool");
    assert.equal(init.codigo, 0, init.salida);
    assert.equal(readFileSync(join(e.cwd, ".sdd", "estado.json"), "utf8"), previo);
    dice(init.out, [/no se registró/i]);
  });
});

// ─── Fijar el proveedor de modelos ───────────────────────────────────────────

const EJEMPLO = leer("configuracion-ejemplo/sdd.config.esencial.yaml");
const BASE = `llm:
  # proveedor sin fijar
  cache: true

sesion:
  modo: "normal"  # cómo trabaja
  omitir_pasos: []
`;

/** Proyecto temporal con esta configuración. */
function conConfig(/** @type {string} */ yaml) {
  const e = entorno();
  mkdirSync(join(e.cwd, ".sdd"));
  const ruta = join(e.cwd, ".sdd", "sdd.config.yaml");
  writeFileSync(ruta, yaml);
  return { ...e, config: () => readFileSync(ruta, "utf8") };
}

const secciones = (/** @type {string} */ yaml, /** @type {string} */ nombre) => yaml.split(/\r?\n/).filter((l) => l.startsWith(`${nombre}:`)).length;

describe("fijar el proveedor de modelos (CA-004)", () => {
  test("CA-004-01: la clave que faltaba se crea dentro de su sección", () => {
    const e = conConfig(EJEMPLO);
    const r = e.fragua("config", "set", "llm.provider", "ollama");
    assert.equal(r.codigo, 0, r.salida);
    const despues = e.config();
    assert.equal(secciones(despues, "llm"), 1);
    assert.equal(leerConfigLlm(e.cwd).provider, "ollama");
    assert.equal(despues.replace("  provider: ollama\n", ""), EJEMPLO, "no toca nada más");
  });

  test("CA-004-01: con finales de línea de Windows y con la sección ausente", () => {
    const crlf = conConfig(BASE.replace(/\n/g, "\r\n"));
    assert.equal(crlf.fragua("config", "set", "llm.provider", "ollama").codigo, 0);
    assert.ok(crlf.config().includes("\r\n  provider: ollama\r\n"), JSON.stringify(crlf.config()));
    assert.ok(!/[^\r]\n/.test(crlf.config()), "quedan finales de línea mezclados");

    const sin = conConfig("idioma: español\n");
    const r = sin.fragua("config", "set", "llm.provider", "ollama");
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(sin.config(), "idioma: español\n\nllm:\n  provider: ollama\n");
  });

  test("CA-004-02: lo que no se conoce no se crea y una credencial no se escribe", () => {
    const e = conConfig(BASE);
    for (const [clave, valor] of [["llm.proveedor", "ollama"], ["llm.api_key", "valor-de-prueba"], ["llm", "ollama"], ["inventada.clave", "1"], ["llm.provider.mas", "x"]]) {
      const r = e.fragua("config", "set", clave, valor);
      assert.notEqual(r.codigo, 0, `${clave}\n${r.salida}`);
      assert.equal(e.config(), BASE, clave);
    }
    assert.match(e.fragua("config", "set", "llm.api_key", "valor-de-prueba").salida, /variable de entorno/i);
    assert.match(e.fragua("config", "set", "llm", "ollama").salida, /llm\.provider|sección/i);
  });

  test("CA-004-03: leer sin comillas ni comentario; cambiar conserva el comentario", () => {
    const e = conConfig(BASE);
    const leido = e.fragua("config", "get", "sesion.modo");
    assert.equal(leido.out.trim(), "sesion.modo: normal", leido.salida);
    const r = e.fragua("config", "set", "sesion.modo", "rapido");
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(e.config(), BASE.replace('modo: "normal"  # cómo trabaja', "modo: rapido  # cómo trabaja"));
  });

  test("CA-004-04: con la configuración ilegible, ejecutar dice dónde falla", () => {
    const e = conConfig(`${BASE}\nllm:\n  provider: ollama\n`);
    const r = e.fragua("run");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.notEqual(r.codigo, 12, r.salida);
    assert.match(r.salida, /sdd\.config\.yaml, línea \d+/);
    assert.doesNotMatch(r.salida, /No hay ningún proveedor|\n\s+at /);
  });

  test("CA-004-05: las guías y los mensajes dan la orden, sin invitar a repetir la sección", () => {
    for (const r of ["QUICK-START.md", "QUICK-START.en.md"]) {
      const t = leer(r);
      assert.ok(t.includes("fragua config set llm.provider ollama"), r);
      assert.ok(!/```yaml\nllm:\n/.test(t), `${r}: bloque «llm:» para pegar`);
    }
    assert.ok(new ErrorProveedorNoConfigurado().message.includes("fragua config set llm.provider"));
    assert.ok(entorno().fragua("config", "ayuda").out.includes("config set llm.provider"));
  });
});

// ─── Las opciones mal escritas ───────────────────────────────────────────────

describe("la instalación no ignora lo que no entiende (CA-005)", () => {
  test("CA-005-01: una opción o un argumento desconocidos detienen antes de escribir, y se nombran", () => {
    for (const args of [["--presset", "startup"], ["--globa"], ["--ui=si"], ["mi-proyecto"], ["--perfil", "esencial", "--con-hook"]]) {
      const e = entorno();
      const r = e.fragua("init", ...args);
      assert.equal(r.codigo, 7, `${args.join(" ")}\n${r.salida.slice(-800)}`);
      const malo = args.find((a) => ["--presset", "--globa", "--ui=si", "mi-proyecto", "--con-hook"].includes(a)) ?? "";
      assert.ok(r.salida.includes(malo), r.salida);
      assert.deepEqual(readdirSync(e.cwd), [], args.join(" "));
      assert.deepEqual(readdirSync(e.env.HOME ?? ""), [], args.join(" "));
    }
  });

  test("CA-005-02: lo que la ayuda ofrece, con sus dos formas de dar el valor, se sigue aceptando", async () => {
    const { argumentoDesconocido } = await import("../cli/comandos/argumentos-init.js");
    const ofrecidas = [...new Set(entorno().fragua("init", "--help").out.match(/(?<![\w-])--[a-z]+(?:-[a-z]+)*/g) ?? [])];
    assert.ok(ofrecidas.length >= 11, ofrecidas.join(" "));
    for (const o of ofrecidas) assert.equal(argumentoDesconocido([o]), null, o);
    assert.equal(argumentoDesconocido(["--preset", "lean", "--template=api-rest", "--integracion", "agents,codex", "--perfil=completo", "--carpeta-skills", "mis/skills", "--modo", "personal", "--persona=experto", "-g", "--guided", "--ui", "--con-hooks", "--sin-hooks", "--con-mcp"]), null);
  });

  test("CA-005-02: una instalación con opciones válidas sigue funcionando", () => {
    const e = entorno();
    const r = e.fragua("init", "--integracion=agents", "--perfil", "completo", "--con-hooks", "--ui");
    assert.equal(r.codigo, 0, r.salida.slice(-1500));
  });
});

// ─── Los juegos de configuración exigentes avisan ────────────────────────────

describe("un preset exigente dice al instalar lo que le falta (CA-006)", () => {
  for (const preset of ["startup", "enterprise"]) {
    test(`CA-006-01: --preset ${preset}`, () => {
      const e = entorno();
      const r = e.fragua("init", "--preset", preset);
      assert.equal(r.codigo, 0, r.salida.slice(-1500));
      // En la pantalla corta (15 líneas) y también al final del detalle, después del recuadro de cierre
      assert.ok(r.salida.trimEnd().split("\n").length <= 15, r.salida);
      const detalle = entorno().fragua("init", "--preset", preset, "--detalle").salida;
      assert.ok(detalle.includes("╚"));
      for (const texto of [r.salida, detalle.slice(detalle.lastIndexOf("╚"))]) dice(texto, [/puertas\.seguridad/, /«puertas:»/, /Docker/, /no dan nada por bueno/]);
    });
  }

  test("CA-006-01: el preset por defecto no lo dice", () => {
    const r = entorno().fragua("init", "--preset", "lean");
    assert.equal(r.codigo, 0, r.salida.slice(-1500));
    assert.doesNotMatch(r.salida, /no dan nada por bueno/);
  });

  test("CA-003-04: con un preset que exige contenedor, la especificación de la plantilla lo refleja", () => {
    const e = entorno();
    const r = e.fragua("init", "--template", "cli-tool", "--preset", "startup");
    assert.equal(r.codigo, 0, r.salida.slice(-1500));
    assert.match(readFileSync(join(e.cwd, ".sdd", "especificaciones", "template-cli-tool", "spec.md"), "utf8"), /^pruebas_en: docker\r?$/m);
  });

  test("CA-006-02: las guías que ofrecen esos presets lo advierten", () => {
    for (const r of ["README.md", "README.en.md", "docs/PRIMEROS-15-MINUTOS.md", "docs/getting-started.md"]) {
      const aviso = leer(r).split("\n\n").find((p) => /startup/.test(p) && /enterprise/.test(p) && /puertas\.seguridad/.test(p) && /Docker/.test(p));
      assert.ok(aviso !== undefined, r);
    }
  });
});

// ─── Detalles del recorrido ──────────────────────────────────────────────────

const problemas = (/** @type {string} */ s) => Number(/(\d+) problema\(s\) detectado/.exec(s)?.[1] ?? 0);

describe("detalles del recorrido (CA-007)", () => {
  test("CA-007-01: sin proveedor se sale con 12, sin su clave con 6, y la guía lo distingue", () => {
    const e = entorno();
    assert.equal(e.fragua("init").codigo, 0);
    assert.equal(e.fragua("run").codigo, 12);
    assert.equal(e.fragua("config", "set", "llm.provider", "anthropic").codigo, 0);
    assert.equal(e.fragua("run").codigo, 6);
    const fila = leer("docs/PRIMEROS-15-MINUTOS.md").split("\n").find((l) => l.startsWith("| Clave de Anthropic"));
    dice(fila ?? "", [/código 12/, /con el 6/]);
  });

  test("CA-007-02: el ejemplo del ciclo sin modelo dice qué hace falta", () => {
    // Desde la beta.4 el ejemplo está en la guía de prueba, y las portadas lo enlazan
    for (const r of ["README.md", "README.en.md"]) assert.ok(leer(r).includes("](docs/PROBAR-EN-5-MINUTOS.md#si-programas-el-ciclo-completo-sin-modelo)"), r);
    for (const r of ["docs/PROBAR-EN-5-MINUTOS.md"]) {
      const t = leer(r);
      assert.ok(t.includes("<!-- salida-real: ciclo-sin-modelo -->"), r);
      const antes = t.slice(0, t.indexOf("<!-- salida-real: ciclo-sin-modelo -->"));
      const parrafo = antes.trimEnd().split("\n\n").pop() ?? "";
      dice(parrafo, [/package\.json/, /pruebas_en: equipo/, /tareas\.json/, /FRAGUA_STUB_GUION/, /Docker/, /tests\/fixtures\/ciclo-guionizado\.mjs/]);
    }
  });

  test("CA-007-03: una carpeta vacía no se presenta como artefacto", () => {
    const e = entorno();
    mkdirSync(join(e.cwd, ".sdd", "arquitectura"), { recursive: true });
    mkdirSync(join(e.cwd, ".sdd", "observabilidad"));
    writeFileSync(join(e.cwd, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "idea" }));
    const vacias = e.fragua("status", "--detalle");
    assert.equal(vacias.codigo, 0, vacias.salida);
    assert.doesNotMatch(vacias.out, /Plan\/ADRs|Observabilidad/);
    writeFileSync(join(e.cwd, ".sdd", "arquitectura", "ADR-01.md"), "# ADR\n");
    assert.match(e.fragua("status", "--detalle").out, /Plan\/ADRs/);
  });

  test("CA-007-04: recién instalado el proveedor ausente se avisa y solo cuenta en estricto o tras ejecutar", () => {
    const e = entorno();
    assert.equal(e.fragua("init").codigo, 0);
    const normal = e.fragua("doctor");
    assert.equal(normal.codigo, 0, normal.salida);
    dice(normal.salida, [/Ningún proveedor configurado/, /fragua run/, /config set llm\.provider/]);
    const estricto = e.fragua("doctor", "--estricto");
    assert.equal(estricto.codigo, 1, estricto.salida);
    assert.equal(problemas(estricto.salida), problemas(normal.salida) + 1, `${normal.salida}\n${estricto.salida}`);
    mkdirSync(join(e.cwd, ".sdd", "motor"));
    assert.equal(problemas(e.fragua("doctor").salida), problemas(normal.salida) + 1);
  });

  test("CA-007-05: los metadatos de dependencias llevan el nombre actual", () => {
    const nombre = JSON.parse(leer("package.json")).name;
    const lock = JSON.parse(leer("package-lock.json"));
    assert.equal(lock.name, nombre);
    assert.equal(lock.packages[""].name, nombre);
    assert.equal(lock.packages[""].version, JSON.parse(leer("package.json")).version);
  });

  test("CA-007-06: la versión del paquete tiene un solo bloque, con su fecha", () => {
    const t = leer("CHANGELOG.md");
    const pendiente = t.split(/^## \[Unreleased\][^\n]*\n/m)[1]?.split(/^## /m)[0] ?? "";
    assert.doesNotMatch(pendiente, /^### /m, "hay entradas fuera del bloque de la versión");
    assert.equal([...t.matchAll(/^## \[5\.0\.0-beta\.4\] — \d{4}-\d{2}-\d{2}\s*$/gm)].length, 1);
  });

  test("CA-007-07: los enlaces del archivo histórico llevan a algo que existe", () => {
    const base = join(RAIZ, "docs", "archivo");
    const rotos = [...leer("docs/archivo/FABRICA.md").matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)]
      .map((m) => m[1]).filter((d) => !/^[a-z]+:/i.test(d) && !existsSync(join(base, d)));
    assert.deepEqual(rotos, []);
  });
});

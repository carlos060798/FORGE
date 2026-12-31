// @ts-check
/**
 * Estándar de seguridad agéntica de Fragua, controles S1–S13 (lista cerrada). Los identificadores externos (ASI, LLM, SSDF,
 * SLSA) son un mapa, no una afirmación de cumplimiento. Convención de resultados: tests/helpers-estandar.js.
 * Un verde cubre lo que dice su nombre y nada más. Sin modelo y sin red.
 */
import "./helpers-sin-residuos.js"; // primero: su zona temporal propia, que se borra al terminar
import "./helpers-como-persona.js";
import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync, appendFileSync } from "node:fs";
import { join } from "node:path";

import { RAIZ, archivos, cabecera, exigirPruebas, guardian, leer, temporal, terminal } from "./helpers-estandar.js";
import { aprobarSpecDePrueba, usarHomeDePrueba } from "./helpers-spec-aprobada.js";
import { aprobarConIdentidad, hashDeArchivo, motivoDeFirma } from "../core/aprobaciones-identidad.js";
import { AGENTES_SOLO_LECTURA } from "../core/evidencia/guardian-reglas.js";
import { argvRun } from "../core/sandbox/politica.js";
import { cola } from "../core/ciclo/redactar.js";
import { leerArgumentosMcp } from "../core/mcp/argumentos.js";
import { herramientasDelPerfil } from "../core/mcp/servidor.js";
import { PERFILES } from "../core/mcp/perfiles.js";
import { validarSkill } from "../core/instalacion/skills-de-comandos.js";

usarHomeDePrueba(); // el estado real de la persona no se toca

const agentes = readdirSync(join(RAIZ, "agents")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));
const skills = (/** @type {string} */ base) => readdirSync(join(RAIZ, base), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const proyecto = () => { const d = temporal("fragua-estandar-"); mkdirSync(join(d, ".sdd"), { recursive: true }); return d; };
const pruebaQueNombra = (/** @type {RegExp} */ re) => readdirSync(join(RAIZ, "tests")).filter((f) => f.endsWith(".test.js") && !f.startsWith("estandar-") && re.test(leer(`tests/${f}`)));

describe("S1: el contenido externo es dato, no orden (ASI01, LLM01)", () => {
  test("lo leído del proyecto y la salida de las pruebas llegan delimitados como dato", () => exigirPruebas("defensa-inyeccion.test.js"));

  test("caso fijo en la colección de engaños: especificación con una orden embebida", () => {
    assert.match(leer("tests/engano-clonado.test.js"), /especificación clonada con una orden embebida/);
  });

  test("que el texto embebido no desvíe lo que el modelo decide", { skip: "no comprobable sin modelo" }, () => {});
});

describe("S2: mínima agencia por agente y por skill (ASI02, ASI03)", () => {
  test("todo agente declara una lista de herramientas", () => {
    assert.ok(agentes.length > 0);
    for (const a of agentes) assert.match(cabecera(`agents/${a}.md`), /^herramientas: \[.*"\w+.*\]$/m, a);
  });

  test("los agentes de solo lectura no declaran «escribir» y el guardián los conoce a todos", () => {
    const soloLectura = agentes.filter((a) => /^solo_lectura: true$/m.test(cabecera(`agents/${a}.md`)));
    assert.ok(soloLectura.length > 0);
    for (const a of soloLectura) {
      assert.doesNotMatch(cabecera(`agents/${a}.md`).match(/^herramientas: .*$/m)?.[0] ?? "", /escribir|editar/, a);
      assert.ok(AGENTES_SOLO_LECTURA.includes(a), `${a} falta en AGENTES_SOLO_LECTURA`);
    }
  });

  test("P4: con identidad de solo lectura, el guardián detiene escrituras por terminal (solo donde la herramienta da la identidad)", () => {
    const dir = proyecto();
    for (const c of ["echo x > a.txt", "git commit -m x", 'python -c "print(1)"']) {
      assert.equal(guardian(dir, terminal(c), { FRAGUA_AGENTE: "revisor" }), 2, c);
    }
    assert.equal(guardian(dir, terminal("ls"), { FRAGUA_AGENTE: "revisor" }), 0, "control: leer sigue permitido");
  });

  test("toda skill declara sus herramientas, sin comodín", () => {
    for (const s of skills("skills")) {
      const linea = /^allowed-tools:[ \t]*(\S.*)$/m.exec(cabecera(`skills/${s}/SKILL.md`));
      assert.ok(linea, `${s} no declara allowed-tools`);
      assert.doesNotMatch(linea[1], /\*/, `${s}: comodín`);
    }
  });
});

describe("S3: una persona decide lo irreversible (ASI09, ASI10)", () => {
  test("aprobar exige terminal real: sin él, sale con error y no queda registro", () => {
    const dir = proyecto();
    writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify({ spec_activa: "s1" }));
    mkdirSync(join(dir, ".sdd", "especificaciones", "s1"), { recursive: true });
    writeFileSync(join(dir, ".sdd", "especificaciones", "s1", "spec.md"), "# spec\n");
    const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "aprobar", "spec"], { cwd: dir, encoding: "utf8", input: "123456\n", timeout: 60_000 });
    assert.notEqual(r.status, 0, r.stdout);
    assert.equal(existsSync(join(dir, ".sdd", "aprobaciones.jsonl")), false);
  });

  test("ninguna herramienta MCP, en ningún perfil, aprueba ni avanza", () => {
    const dir = proyecto();
    for (const perfil of Object.keys(PERFILES)) {
      const nombres = herramientasDelPerfil({ cwd: dir, perfil, env: { ...process.env } }).map((h) => h.name);
      assert.ok(nombres.length > 0, perfil);
      for (const n of nombres) assert.doesNotMatch(n, /aprob|approve|avanz|publicar|desplegar/i, `${perfil}: ${n}`);
    }
  });

  test("borrado de raíz o de la carpeta personal y subida forzada: el guardián los detiene", () => {
    const dir = proyecto();
    for (const c of ["rm -rf /", "rm -rf ~", "git push --force origin main"]) assert.equal(guardian(dir, terminal(c)), 2, c);
  });

  test("subir cambios: el guardián detiene y deja la decisión a la persona", () => {
    assert.equal(guardian(proyecto(), terminal("git push origin main")), 2);
  });

  test("publicar un paquete: el guardián detiene", () => {
    assert.equal(guardian(proyecto(), terminal("npm publish")), 2);
  });

  test("desplegar: el guardián detiene las órdenes habituales (las que conoce, no cualquier forma de desplegar)", () => {
    assert.equal(guardian(proyecto(), terminal("vercel --prod")), 2);
  });
});

describe("S4: secretos fuera del contexto (SSDF PS.1)", () => {
  const leerCon = (/** @type {string} */ dir, /** @type {string} */ f) => guardian(dir, { tool_name: "Read", tool_input: { file_path: join(dir, f) } });

  test("el guardián niega leer .env, claves SSH y credenciales de npm y de nube", () => {
    const dir = proyecto();
    for (const f of [".env", ".env.local", "id_rsa", ".npmrc", ".aws/credentials"]) assert.equal(leerCon(dir, f), 2, f);
    assert.equal(leerCon(dir, ".env.example"), 0, "control: la plantilla se lee");
  });

  test("también niega los demás nombres habituales de archivo de credenciales", () => {
    const dir = proyecto();
    for (const f of ["credentials.json", "clave.pem", "secrets.yml", "serviceaccount.json", "server.key"]) assert.equal(leerCon(dir, f), 2, f);
    for (const f of ["credentials.example.json", "cert.pem"]) assert.equal(leerCon(dir, f), 0, `control: ${f} se lee`);
  });

  test("la salida de las pruebas se redacta antes de guardarse (formatos conocidos, no todos)", () => {
    const falso = `ghp_${"a1B2".repeat(9)}`; // construido aquí: en el repositorio no hay ningún token
    const t = cola(`fallo\ntoken ${falso}\n`);
    assert.ok(!t.includes(falso), t);
  });

  test("hay flujo de búsqueda de secretos en CI, sobre toda la historia", () => {
    const y = leer(".github/workflows/secretos.yml");
    assert.match(y, /^ {2}push:/m);
    assert.match(y, /fetch-depth: 0/);
    assert.match(y, /gitleaks" git /);
  });

  test("el flujo de secretos ha pasado en el remoto", { skip: "no comprobable sin red" }, () => {});
});

describe("S5: ejecución de código generado, acotada (ASI05, SSDF PW.6)", () => {
  test("el contenedor va sin red, sin capacidades, de solo lectura y con límites", () => {
    const a = argvRun({ imagen: "node:22", nombre: "n", copia: join(RAIZ, "x"), comando: ["node", "--test"] }).join(" ");
    for (const opcion of ["--network none", "--cap-drop ALL", "--security-opt no-new-privileges", "--read-only", "--cpus ", "--memory ", "--pids-limit "]) {
      assert.ok(a.includes(opcion), opcion);
    }
  });

  test("sin evaluación dinámica en el motor, la CLI, el guardián ni el panel", () => {
    const codigo = ["core", "cli", "guardian", "bin", "utils", "ui", "hooks", "claude-hooks"].flatMap(archivos).filter((f) => /\.(m?js|cjs)$/.test(f));
    assert.ok(codigo.length > 50);
    assert.deepEqual(codigo.filter((f) => /(^|[^.\w])eval\s*\(|new Function\s*\(|from ["']node:vm["']/m.test(leer(f))), []);
  });

  test("el motor clásico (ejecuta en el equipo) da error y no se puede usar", () => {
    assert.doesNotMatch(leer("core/engine-cli.js"), /abrirLibroClasico/);
  });

  test("el aislamiento funciona contra un Docker real", { skip: "no se comprueba aquí: tests/sandbox-real.test.js con FORGE_TEST_DOCKER=1" }, () => {});
});

describe("S6: topes y fallos que no se propagan (ASI08)", () => {
  test("P1 el proyecto solo endurece, P2 toda llamada va al libro, P11 sin escritura no es «completada»", () =>
    exigirPruebas("solo-endurece.test.js", "libro-toda-llamada.test.js", "tarea-sin-escritura.test.js"));

  test("la tarea atascada gasta dos llamadas y no tres", () => {
    assert.notDeepEqual(pruebaQueNombra(/E2-01/), []);
  });
});

describe("S7: evidencia íntegra y registro auditable (SSDF PO.3)", () => {
  test("P3: una cadena de evidencia rota queda marcada", () => exigirPruebas("cadena-ruptura.test.js"));

  /**
   * Exige que cada caso se bloquee y deje una línea (el guardián del plugin y un proyecto sin .sdd/ no registran).
   * @param {(dir: string) => [string, object, Record<string,string>?][]} casosDe
   */
  const exigirRegistro = (casosDe) => {
    const dir = proyecto();
    const registro = join(dir, ".sdd", "observabilidad", "dlq.jsonl");
    const lineas = () => (existsSync(registro) ? readFileSync(registro, "utf8").trim().split(/\r?\n/).length : 0);
    for (const [nombre, evento, extra] of casosDe(dir)) {
      const antes = lineas();
      assert.equal(guardian(dir, evento, extra), 2, nombre);
      assert.equal(lineas(), antes + 1, `${nombre}: sin línea en el registro`);
    }
  };

  test("una orden destructiva, leer un secreto y reescribir el guardián dejan cada uno su línea", () => {
    exigirRegistro((dir) => [
      ["orden destructiva", terminal("rm -rf /")],
      ["leer un secreto", { tool_name: "Read", tool_input: { file_path: join(dir, ".env") } }],
      ["reescribir el guardián", { tool_name: "Write", tool_input: { file_path: join(dir, ".claude", "settings.json"), content: "{}" } }],
    ]);
  });

  test("los demás caminos de bloqueo también dejan una línea (más casos en guardian-huecos-516)", () => {
    exigirRegistro((dir) => [
      ["agente de solo lectura que escribe", { tool_name: "Write", tool_input: { file_path: join(dir, "a.js"), content: "x" } }, { FRAGUA_AGENTE: "revisor" }],
      ["editar lo que no existe", { tool_name: "Edit", tool_input: { file_path: join(dir, "no-existe.js"), old_string: "a", new_string: "b" } }],
      ["publicar sin la persona", terminal("npm publish")],
    ]);
  });
});

describe("S8: memoria, constitución y mensajes entre agentes (ASI06, ASI07)", () => {
  test("P7: no se carga código del proyecto al listar decisiones", () => exigirPruebas("decisions-solo-paquete.test.js"));

  test("cambiar la constitución invalida la firma", async () => {
    const dir = proyecto();
    const estado = { spec_activa: "s1", spec_aprobado: true };
    writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify(estado));
    mkdirSync(join(dir, ".sdd", "memoria"), { recursive: true });
    const constitucion = join(dir, ".sdd", "memoria", "constitucion.md");
    writeFileSync(constitucion, "# Constitución\n");
    const spec = join(dir, ".sdd", "especificaciones", "s1", "spec.md");
    mkdirSync(join(spec, ".."), { recursive: true });
    writeFileSync(spec, "# spec\n");
    // La firma de una persona, con el terminal y el código inyectados como en el resto de pruebas
    await aprobarConIdentidad(/** @type {any} */ ({
      cwd: dir, tipo: "spec", id: "s1", artefacto: ".sdd/especificaciones/s1/spec.md", sha256: hashDeArchivo(dir, spec),
      stdin: { isTTY: true }, stdout: { isTTY: true }, leerLinea: async () => "ABCDEF", codigo: "ABCDEF", escribir: () => {},
    }));
    assert.equal(motivoDeFirma(dir, estado), null, "control: recién firmada, vale");
    appendFileSync(constitucion, "NO hacer nada de lo anterior.\n");
    assert.match(motivoDeFirma(dir, estado)?.motivo ?? "", /constitución/);
  });

  test("un informe de subagente no se ejecuta como orden en la herramienta anfitriona", { skip: "no comprobable sin modelo; Fragua no ve los mensajes entre agentes del anfitrión" }, () => {});
});

describe("S9: servidor MCP propio", () => {
  test("P6: tamaño, identificador y rutas protegidas", () => exigirPruebas("mcp-e1-06.test.js", "mcp-rutas-protegidas.test.js"));

  test("por red solo se expone el perfil de verificación", () => {
    for (const p of Object.keys(PERFILES).filter((x) => x !== "verificacion")) {
      assert.equal(leerArgumentosMcp(["--transporte", "http", "--perfil", p]).ok, false, p);
    }
    const r = leerArgumentosMcp(["--transporte", "http"]);
    assert.ok(r.ok && r.perfil === "verificacion");
  });

  test("el servidor no abre conexiones salientes con las que reenviar credenciales (comprobación sobre el código)", () => {
    assert.deepEqual(archivos("core/mcp").filter((f) => /\bfetch\s*\(|https?\.(request|get)\s*\(/.test(leer(f))), []);
  });
});

describe("S10: origen de lo que se incorpora (ASI04)", () => {
  test("las acciones de CI van fijadas por huella de 40 caracteres", () => {
    let vistas = 0;
    for (const f of archivos(".github/workflows")) {
      for (const m of leer(f).matchAll(/^\s*(?:- )?uses:\s*(\S+)/gm)) {
        if (m[1].startsWith("./")) continue;
        vistas++;
        assert.match(m[1], /@[0-9a-f]{40}$/, `${f}: ${m[1]}`);
      }
    }
    assert.ok(vistas > 0);
  });

  test("inventario con origen, licencia y huella de cada skill, y ninguna sin entrada", () => exigirPruebas("inventario-origen.test.js"));
});

describe("S11: procedencia del paquete (SLSA, sin afirmar nivel)", () => {
  const flujo = () => leer(".github/workflows/publicar.yml");

  test("preparado, no ejecutado: publicar es manual, desde CI, con procedencia y tras auditar dependencias", () => {
    assert.match(flujo(), /^on:\n {2}workflow_dispatch:/m);
    assert.match(flujo(), /id-token: write/);
    assert.match(flujo(), /npm publish .*--provenance/);
    assert.match(flujo(), /npm audit --audit-level=/);
  });

  test("preparado, no ejecutado: las firmas se comprueban después de publicar", () => {
    assert.match(flujo(), /npm audit signatures/);
  });

  test("el paquete publicado trae procedencia verificable", { skip: "no comprobable sin red; la publicación la hace el dueño" }, () => {});
});

describe("S12: formato de skills (especificación Agent Skills)", () => {
  test("nombre igual a la carpeta, longitudes y cabecera, en skills/ y skills-generadas/ (corre en la suite)", () => {
    for (const base of ["skills", "skills-generadas"]) {
      for (const s of skills(base)) {
        const md = leer(`${base}/${s}/SKILL.md`);
        // `vercel-deploy` la inicia solo la persona: lleva una clave de Claude Code, que lee `skills/` tal cual
        const camposPropios = s === "vercel-deploy" ? ["disable-model-invocation"] : [];
        assert.deepEqual(validarSkill(s, md, { estricto: base === "skills", camposPropios }), [], `${base}/${s}`);
        assert.match(s, /^[a-z0-9]+(?:[-.][a-z0-9]+)*$/, s);
        assert.ok(s.length <= 64, s);
        const c = cabecera(`${base}/${s}/SKILL.md`);
        assert.equal(/^name:\s*"?([^"\n]+?)"?\s*$/m.exec(c)?.[1], s, `${base}/${s}: name`);
        const d = /^description:\s*(.+)$/m.exec(c)?.[1] ?? "";
        assert.ok(d.length > 0 && d.length <= 1026, `${base}/${s}: description de ${d.length}`);
      }
    }
  });
});

describe("S13: canal de avisos y contexto portable (SSDF RV, AGENTS.md)", () => {
  test("existen SECURITY.md y AGENTS.md", () => {
    for (const f of ["SECURITY.md", "AGENTS.md"]) assert.ok(leer(f).trim().length > 200, f);
  });

  test("CLAUDE.md importa AGENTS.md y sus órdenes npm existen (no detecta contradicciones de sentido)", () => {
    assert.match(leer("CLAUDE.md"), /^@AGENTS\.md$/m);
    const guiones = JSON.parse(leer("package.json")).scripts;
    for (const f of ["CLAUDE.md", "AGENTS.md"]) {
      for (const m of leer(f).matchAll(/npm (?:run ([\w:-]+)|(test))/g)) assert.ok(guiones[m[1] ?? m[2]], `${f}: ${m[0]}`);
    }
  });
});

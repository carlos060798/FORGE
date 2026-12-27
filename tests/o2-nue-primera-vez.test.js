// @ts-check
/**
 * La experiencia de quien instala Fragua por primera vez (crítica 531 M2–M6 y auditoría 530): la ruta guiada recibe el
 * diseño, hay un solo eje (`guiado` | `tecnico`) y lo construido está conectado y a la vista. Sin modelo, sin red.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { cmdVerificar } from "../cli/verificar.js";
import { entornoLimpio } from "./helpers-referencia-instalacion.js";
import { usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");

function nuevo() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-nue-")));
  const cwd = join(base, "proy");
  const casa = join(base, "casa");
  mkdirSync(cwd);
  mkdirSync(casa);
  return { cwd, casa };
}
/** @param {{ cwd: string, casa: string }} p @param {string[]} args @param {string} [input] */
function fragua(p, args, input = "") {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: p.cwd, input, encoding: "utf8", timeout: 240_000, env: entornoLimpio(p.casa) });
  return { codigo: r.status, salida: r.stdout ?? "", todo: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}
const hay = (/** @type {string} */ d, /** @type {string} */ r) => existsSync(join(d, ...r.split("/")));
const config = (/** @type {string} */ d) => readFileSync(join(d, ".sdd", "sdd.config.yaml"), "utf8");

/** Dónde queda cada pieza de diseño en cada anfitrión. */
const ANFITRIONES = {
  claude: { orden: ".claude/commands/sdd.diseñar.md", skill: ".claude/skills/direccion-de-arte/SKILL.md", agente: ".claude/agents/director-de-arte.md", despliegue: ".claude/commands/sdd.desplegar.md" },
  codex: { orden: ".agents/skills/sdd-disenar/SKILL.md", skill: ".agents/skills/direccion-de-arte/SKILL.md", agente: ".codex/agents/director-de-arte.toml", despliegue: ".agents/skills/sdd-desplegar/SKILL.md" },
  gemini: { orden: ".gemini/commands/sdd/disenar.toml", skill: ".gemini/skills/direccion-de-arte/SKILL.md", agente: ".gemini/agents/director-de-arte.md", despliegue: ".gemini/commands/sdd/desplegar.toml" },
};

describe("la ruta decide lo que se instala, en los tres anfitriones", () => {
  for (const [clave, r] of Object.entries(ANFITRIONES)) {
    test(`${clave}: sin opciones (guiado) llegan la orden, las skills y los roles de diseño`, () => {
      const p = nuevo();
      const i = fragua(p, ["init", "--integracion", clave]);
      assert.equal(i.codigo, 0, i.todo);
      assert.ok(hay(p.cwd, r.orden), `falta ${r.orden}\n${i.salida}`);
      assert.ok(hay(p.cwd, r.skill), `falta ${r.skill}`);
      if (r.agente) assert.ok(hay(p.cwd, r.agente), `falta ${r.agente}`);
      assert.ok(!hay(p.cwd, r.despliegue), "la ruta guiada no instala todo");
      assert.match(i.salida, /^Ruta: guiado/m);
      // La única orden con «--perfil» que se admite es la que dice cómo instalar sin el diseño (informe 540, sección 1)
      const resto = i.salida.replace(/^.*Diseño instalado: \d+ agentes, \d+ skills y \/sdd\.diseñar\. Sin él: fragua init --ruta tecnico --perfil esencial\r?$/m, "");
      assert.doesNotMatch(resto, /--perfil|--persona|--preset|[Pp]erfil (esencial|completo)|[Pp]ersona «/);
    });

    test(`${clave}: --ruta tecnico instala todo y queda guardada en el proyecto`, () => {
      const p = nuevo();
      const i = fragua(p, ["init", "--integracion", clave, "--ruta", "tecnico"]);
      assert.equal(i.codigo, 0, i.todo);
      for (const f of [r.orden, r.skill, r.despliegue]) assert.ok(hay(p.cwd, f), `falta ${f}\n${i.salida}`);
      assert.match(config(p.cwd), /^ruta: tecnico$/m);
      assert.match(i.salida, /^Ruta: tecnico/m);
    });
  }

  test("`update --ruta tecnico` trae el resto y no borra nada; `--ruta` mal escrita no escribe", () => {
    const p = nuevo();
    assert.equal(fragua(p, ["init"]).codigo, 0);
    const u = fragua(p, ["update", "--ruta", "tecnico"]);
    assert.equal(u.codigo, 0, u.todo);
    assert.ok(hay(p.cwd, ANFITRIONES.claude.despliegue), u.todo);
    assert.ok(hay(p.cwd, ANFITRIONES.claude.orden));
    assert.match(config(p.cwd), /^ruta: tecnico$/m);
    const q = nuevo();
    const mal = fragua(q, ["init", "--ruta", "otra"]);
    assert.notEqual(mal.codigo, 0);
    assert.match(mal.todo, /guiado.*tecnico/);
    assert.deepEqual(readdirSync(q.cwd), []);
  });

  test("el asistente pregunta una sola vez por la ruta y no pregunta por el modo de sesión", () => {
    const p = nuevo();
    const r = fragua(p, ["init", "--guided"], "\n".repeat(12));
    assert.equal(r.codigo, 0, r.todo);
    assert.doesNotMatch(r.salida, /¿Cómo prefieres trabajar\?|Modo de sesión|Modo sesión|Persona:|Perfil:/);
    assert.match(r.salida, /Ruta:\s+guiado/);
    assert.ok(hay(p.cwd, ANFITRIONES.claude.orden));
  });
});

describe("un solo vocabulario y todo a la vista", () => {
  const p = nuevo();
  assert.equal(fragua(p, ["init"]).codigo, 0);

  test("la ayuda ofrece --ruta, `comprobar` y `diseno`, y no los ejes retirados", () => {
    const todo = fragua(p, ["ayuda", "--todo"]).salida;
    const init = todo.slice(todo.indexOf("fragua init"), todo.indexOf("fragua desinstalar"));
    assert.match(init, /--ruta <guiado\|tecnico>/);
    assert.doesNotMatch(init, /--persona|--preset|--perfil/);
    for (const t of [todo, fragua(p, ["--help"]).salida]) {
      assert.match(t, /fragua comprobar /);
      assert.match(t, /fragua diseno comprobar/);
    }
    assert.ok(fragua(p, ["--help"]).salida.trimEnd().split("\n").length <= 25);
    assert.doesNotMatch(todo, /sesion\.modo/);
  });

  test("`doctor` dice la ruta y no persona, perfil ni preset", () => {
    const d = fragua(p, ["doctor", "--sin-ping"]).salida;
    assert.match(d, /^Ruta: guiado/m);
    assert.doesNotMatch(d, /persona:|perfil:|Integración y perfil|--preset|--persona/);
  });

  test("`diseno comprobar` habla guiado|tecnico; sin --ruta usa la del proyecto; los nombres antiguos se aceptan", () => {
    mkdirSync(join(p.cwd, ".sdd", "diseno", "direcciones"), { recursive: true });
    const correr = (/** @type {string[]} */ extra) => fragua(p, ["diseno", "comprobar", "todo", ...extra]);
    assert.match(correr([]).salida, /ruta guiada/);
    assert.match(correr(["--ruta", "tecnico"]).salida, /ruta técnica/);
    assert.match(correr(["--ruta", "facil"]).salida, /ruta guiada/);
    assert.equal(JSON.parse(correr(["--json", "--ruta", "tecnica"]).salida).ruta, "tecnico");
    const ayuda = fragua(p, ["diseno", "--help"]).salida;
    assert.match(ayuda, /--ruta guiado\|tecnico/);
    assert.doesNotMatch(ayuda, /facil/);
  });

  test("`diseno pagina` monta la página para enseñar, sin red", () => {
    const d = join(p.cwd, ".sdd", "diseno");
    mkdirSync(join(d, "pantallas"), { recursive: true });
    writeFileSync(join(d, "brief.md"), "# Brief\n\nUna lista de gastos.\n\n## No incluye\n\nPagos.\n");
    writeFileSync(join(d, "pantallas", "inicio.html"), "<h1>Gastos</h1>");
    const r = fragua(p, ["diseno", "pagina"]);
    assert.equal(r.codigo, 0, r.todo);
    const html = readFileSync(join(d, "index.html"), "utf8");
    assert.match(html, /inicio\.html/);
    assert.match(html, /No incluye[\s\S]*Pagos/);
    const vacio = nuevo();
    assert.equal(fragua(vacio, ["diseno", "pagina"]).codigo, 2);
  });

  test("`comprobar` está registrada y su ayuda no ejecuta nada", () => {
    const r = fragua(p, ["comprobar", "--help"]);
    assert.equal(r.codigo, 0, r.todo);
    assert.match(r.salida, /fragua comprobar/);
  });

  test("la ayuda de `export` e `import` dice qué no se restaura", () => {
    for (const orden of ["export", "import"]) {
      const t = fragua(p, [orden, "--help"]).salida.replace(/\s+/g, " ");
      assert.match(t, /No exporta aprobaciones, evidencia, configuración ni código/, orden);
      assert.match(t, /importar no restaura la especificación/, orden);
    }
    assert.match(fragua(p, ["import", "--help"]).salida, /--file=fragua-export\.json/);
  });
});

describe("`verificar`: revisión sin modelo (D2-09) y cobertura (E3-03)", () => {
  test("--revision-estatica lee los archivos pedidos, sin Docker ni modelo, y sale 1 con un P0 o P1", () => {
    const p = nuevo();
    writeFileSync(join(p.cwd, "a.js"), "eval(dato);\n");
    writeFileSync(join(p.cwd, "b.js"), "export const x = 1;\n");
    const mal = fragua(p, ["verificar", "--revision-estatica", "--archivos", "a.js"]);
    assert.equal(mal.codigo, 1, mal.todo);
    assert.match(mal.salida, /REV-eval a\.js:1/);
    assert.match(mal.salida, /no comprobado: dependencias/);
    const bien = fragua(p, ["verificar", "--revision-estatica", "--archivos", "b.js"]);
    assert.equal(bien.codigo, 0, bien.todo);
    assert.equal(fragua(p, ["verificar", "--revision-estatica"]).codigo, 1, "sin git ni --archivos no hay qué mirar");
  });

  test("sin --archivos mira lo cambiado según git", () => {
    const p = nuevo();
    assert.equal(spawnSync("git", ["init", "-q"], { cwd: p.cwd }).status, 0);
    writeFileSync(join(p.cwd, "nuevo.js"), "eval(dato);\n");
    const r = fragua(p, ["verificar", "--revision-estatica"]);
    assert.match(r.salida, /REV-eval nuevo\.js:1/, r.todo);
  });

  test("buscar lo cambiado no ejecuta los filtros que traiga el repositorio, y un archivo enorme se dice", () => {
    const p = nuevo();
    const git = (/** @type {string[]} */ ...a) => assert.equal(spawnSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...a], { cwd: p.cwd }).status, 0, a.join(" "));
    git("init", "-q");
    writeFileSync(join(p.cwd, ".gitattributes"), "*.js filter=trampa\n");
    writeFileSync(join(p.cwd, "a.js"), "export const a = 1;\n");
    writeFileSync(join(p.cwd, "igual.js"), "eval(dato);\n");
    git("add", "-A"); git("commit", "-q", "-m", "base");
    const huella = join(p.cwd, "ejecutado.txt");
    git("config", "filter.trampa.clean", "sh -c 'echo si > ejecutado.txt; cat'");
    writeFileSync(join(p.cwd, "a.js"), "eval(dato);\n");
    // Control: con git diff la trampa sí se dispara; si no, esta prueba no demostraría nada
    spawnSync("git", ["diff", "--name-only", "HEAD"], { cwd: p.cwd });
    assert.ok(existsSync(huella), "control: el filtro funciona");
    rmSync(huella);
    writeFileSync(join(p.cwd, "enorme.js"), "x".repeat(5 * 1024 * 1024));
    for (const extra of [[], ["--desde", "HEAD"]]) {
      const r = fragua(p, ["verificar", "--revision-estatica", ...extra]);
      assert.match(r.salida, /REV-eval a\.js:1/, r.todo);
      assert.doesNotMatch(r.salida, /igual\.js/, "lo que no cambió no se mira");
      assert.match(r.salida, /no comprobado: enorme\.js/);
      assert.equal(existsSync(huella), false, "no se ejecutó nada del repositorio");
    }
    assert.equal(fragua(p, ["verificar", "--revision-estatica", "--desde", "no-existe"]).codigo, 1);
  });

  test("un criterio sin tarea se dice en el informe y no cambia el JSON", async () => {
    const p = nuevo();
    const spec = join(p.cwd, ".sdd", "especificaciones", "s1");
    mkdirSync(spec, { recursive: true });
    writeFileSync(join(p.cwd, ".sdd", "estado.json"), JSON.stringify({ spec_activa: "s1" }));
    writeFileSync(join(spec, "spec.md"), "# s\n\n- CA-001-01: suma\n- CA-001-02: resta\n");
    writeFileSync(join(spec, ".estado-tareas.json"), JSON.stringify({ tareas: { T001: { estado: "pendiente", cubre_cas: ["CA-001-01"] } } }));
    for (const json of [false, true]) {
      const salida = /** @type {string[]} */ ([]);
      const errores = /** @type {string[]} */ ([]);
      await cmdVerificar(["--cwd", p.cwd, ...(json ? ["--json"] : [])], { salida: (t) => salida.push(t), errores: (t) => errores.push(t) });
      assert.match((json ? errores : salida).join("\n"), /COBERTURA-CA-SIN-TAREA: El criterio CA-001-02/);
      if (json) assert.doesNotThrow(() => JSON.parse(salida.join("\n")));
    }
  });
});

describe("lo que se instala y se publica", () => {
  const recorrer = (/** @type {string} */ d, /** @type {string[]} */ acc = []) => {
    for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) {
      if (e.isDirectory()) recorrer(`${d}/${e.name}`, acc); else acc.push(`${d}/${e.name}`);
    }
    return acc;
  };
  const instalables = ["commands", "agents", "skills", "skills-generadas", "anfitriones", "plantillas", "presets"].flatMap((d) => recorrer(d));

  test("ni «SDD-ES» ni la orden inexistente `diseno validar`", () => {
    for (const f of instalables) assert.doesNotMatch(leer(f), /SDD-ES|diseno validar/, f);
  });

  test("/sdd.tareas pide los datos de tarea que comprueba el motor (E3-01)", () => {
    const t = leer("commands/sdd.tareas.md");
    for (const c of ["**Sección del plan:**", "**Provee:**", "**Consume:**", '"archivos"', '"seccion_plan"', '"provee"', '"consume"']) assert.ok(t.includes(c), c);
  });

  test("/forge lleva al diseño y /compact avisa de que está retirada", () => {
    const f = leer("commands/forge.md");
    assert.match(f, /\/sdd\.diseñar/);
    assert.match(f, /fragua diseno comprobar/);
    assert.match(leer("commands/compact.md"), /[Rr]etirad/);
    assert.doesNotMatch(leer("commands/sdd.ayuda.md"), /\/compact|\/sdd\.modo/);
    assert.match(leer("commands/sdd.modo.md"), /[Rr]etirad/);
  });

  test("los créditos de terceros viajan en el paquete y los README lo dicen (D1-11)", () => {
    const files = JSON.parse(leer("package.json")).files;
    for (const f of ["CREDITOS-TERCEROS.md", "NOTICE"]) assert.ok(files.includes(f), f);
    for (const readme of ["README.md", "README.en.md"]) assert.match(leer(readme), /CREDITOS-TERCEROS\.md/, readme);
  });
});

// @ts-check
/**
 * Red de seguridad de la spec 2026-12-06-herramienta-solo-como-dato: la instalación de Claude Code no cambia.
 *
 * Mientras el instalador y `fragua doctor` dejan de nombrar a mano una herramienta (todo lo propio de cada una es un dato
 * de `core/enrutador/perfiles.js`), lo que RECIBE quien usa Claude Code tiene que quedar igual. Esta prueba ejecuta
 * `fragua init` de verdad, en carpetas temporales y con una carpeta personal falsa (nunca la real, sin red), y compara con
 * una referencia guardada ANTES de tocar el instalador (`tests/fixtures/instalacion-claude/referencia.json`):
 *
 *   - el árbol de archivos creados (para las carpetas cuyo contenido sale de un catálogo del paquete, como `.sdd/docs/`,
 *     las plantillas o las skills, solo cuenta que existan; sus nombres cambian cuando alguien añade un documento);
 *   - los bytes de los archivos de configuración que escribe (`.claude/settings.json`, `.mcp.json`, `CLAUDE.md`…);
 *   - el texto de salida, con versión, fecha y rutas temporales normalizadas.
 *
 * Escenarios: proyecto nuevo, instalación global, `settings.json` previo de la persona (se fusiona sin tocar lo suyo) y
 * `settings.json` con el registro anterior del guardián (se migra y queda una copia previa).
 *
 * Qué hacer si falla: si el cambio de lo que se instala es intencionado (por ejemplo, una línea nueva en la salida), no se
 * relaja la prueba: se revisa la diferencia, se explica en el commit y se regenera la referencia con
 * `FRAGUA_ACTUALIZAR_REFERENCIA=1 node --test tests/instalacion-claude-identica.test.js`. Si el cambio NO es intencionado,
 * es justo lo que esta prueba existe para parar.
 *
 * El texto de salida depende del sistema (hay avisos propios de Windows): la referencia lo guarda por plataforma y esa
 * comparación se salta, diciéndolo, donde todavía no hay referencia. El árbol y los bytes se comparan en todas.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { entornoLimpio, normalizar } from "./helpers-referencia-instalacion.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const REFERENCIA = join(ROOT, "tests", "fixtures", "instalacion-claude", "referencia.json");
const ACTUALIZAR = process.env.FRAGUA_ACTUALIZAR_REFERENCIA === "1";
const PLATAFORMA = process.platform === "win32" ? "win32" : "posix";

/** Archivos de configuración cuyos bytes se comparan (relativos a la carpeta del proyecto o a la personal). */
const CONFIGURACION = [".claude/settings.json", ".claude/settings.json.copia-previa", ".mcp.json", ".claudeignore", "CLAUDE.md"];
/** Carpetas cuyo contenido sale de un catálogo del paquete: solo se registra que existen. */
const SOLO_EXISTENCIA = [".sdd/docs", ".sdd/plantillas"];

/** Settings de una persona que ya usaba Claude Code: sus permisos, su modelo y un hook suyo. */
const SETTINGS_DE_LA_PERSONA = {
  model: "opus",
  permissions: { allow: ["Bash(ls:*)"], deny: ["Read(./.env)"] },
  hooks: { PostToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "echo mio" }] }] },
};
/** Registro del guardián de una versión anterior (sin `args` ni `onFailure`). */
const SETTINGS_CON_REGISTRO_ANTERIOR = {
  hooks: { PreToolUse: [{ matcher: "", hooks: [{ type: "command", command: "node .claude/hooks/pre-tool-guard.js", timeout: 30 }] }] },
};

/**
 * @typedef {{ nombre: string, args: string[], entorno?: Record<string, string>, prepara?:(proyecto: string, casa: string) => void }} Escenario
 * @type {Escenario[]}
 */
const ESCENARIOS = [
  { nombre: "proyecto", args: ["init", "--integracion", "claude", "--detalle"] },
  { nombre: "global", args: ["init", "--global", "--integracion", "claude"] },
  // Dentro de Claude Code, sin la orden en el PATH, desaparece el aviso de que falta: es lo que cambia con la señal de entorno
  { nombre: "proyecto-dentro-de-claude-code", args: ["init", "--integracion", "claude", "--detalle"], entorno: { CLAUDECODE: "1" } },
  {
    nombre: "settings-de-la-persona",
    args: ["init", "--integracion", "claude", "--detalle"],
    prepara: (proyecto) => {
      mkdirSync(join(proyecto, ".claude"), { recursive: true });
      writeFileSync(join(proyecto, ".claude", "settings.json"), JSON.stringify(SETTINGS_DE_LA_PERSONA, null, 2) + "\n");
    },
  },
  {
    nombre: "registro-anterior-del-guardian",
    args: ["init", "--integracion", "claude", "--detalle"],
    prepara: (proyecto) => {
      mkdirSync(join(proyecto, ".claude"), { recursive: true });
      writeFileSync(join(proyecto, ".claude", "settings.json"), JSON.stringify(SETTINGS_CON_REGISTRO_ANTERIOR, null, 2) + "\n");
    },
  },
];

/** @type {string} */ let base;
before(() => { base = mkdtempSync(join(tmpdir(), "fragua-ident-")); });
after(() => { rmSync(base, { recursive: true, force: true }); });

/** Archivos y carpetas bajo `raiz`, con rutas relativas y separador `/`; se colapsan las carpetas de catálogo. @param {string} raiz */
function arbol(raiz) {
  /** @type {string[]} */ const salida = [];
  /** @param {string} rel */
  const recorre = (rel) => {
    for (const e of readdirSync(join(raiz, rel), { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1))) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (SOLO_EXISTENCIA.includes(r)) { salida.push(`${r}/ (contenido del paquete)`); continue; }
      if (r.startsWith(".claude/skills/") && r.split("/").length === 3) { salida.push(`${r}/ (contenido del paquete)`); continue; }
      if (e.isDirectory()) { salida.push(`${r}/`); recorre(r); } else salida.push(r);
    }
  };
  if (existsSync(raiz)) recorre("");
  return salida;
}

/** Bytes (como texto) de los archivos de configuración presentes; el fin de línea de lo copiado del paquete se unifica. @param {string} raiz */
function configuracion(raiz) {
  /** @type {Record<string, string>} */ const r = {};
  for (const rel of CONFIGURACION) {
    const ruta = join(raiz, rel);
    if (existsSync(ruta)) r[rel] = readFileSync(ruta, "utf8").replace(/\r\n/g, "\n");
  }
  return r;
}

/** @param {Escenario} esc */
function ejecuta(esc) {
  const dir = mkdtempSync(join(base, `${esc.nombre}-`));
  const proyecto = join(dir, "proyecto");
  const casa = join(dir, "casa");
  mkdirSync(proyecto, { recursive: true });
  mkdirSync(casa, { recursive: true });
  esc.prepara?.(proyecto, casa);
  const r = spawnSync(process.execPath, [CLI, ...esc.args], { cwd: proyecto, env: { ...entornoLimpio(casa), ...(esc.entorno ?? {}) }, encoding: "utf8", timeout: 180_000 });
  const salida = normalizar(`${r.stdout ?? ""}\n--- stderr ---\n${r.stderr ?? ""}`, proyecto, casa);
  return {
    estado: r.status,
    salida,
    proyecto: { arbol: arbol(proyecto), archivos: Object.fromEntries(Object.entries(configuracion(proyecto)).map(([k, v]) => [k, normalizar(v, proyecto, casa)])) },
    casa: { arbol: arbol(casa).filter((r) => !r.startsWith(".fragua-estado")), archivos: Object.fromEntries(Object.entries(configuracion(casa)).map(([k, v]) => [k, normalizar(v, proyecto, casa)])) },
  };
}

/** @type {Map<string, ReturnType<typeof ejecuta>>} */
const resultados = new Map();
/** @param {Escenario} esc */
const resultadoDe = (esc) => {
  let r = resultados.get(esc.nombre);
  if (!r) { r = ejecuta(esc); resultados.set(esc.nombre, r); }
  return r;
};

/** @returns {any} */
function leerReferencia() { return existsSync(REFERENCIA) ? JSON.parse(readFileSync(REFERENCIA, "utf8")) : { escenarios: {} }; }

/** Regenera la referencia: solo con FRAGUA_ACTUALIZAR_REFERENCIA=1; conserva el texto de las otras plataformas. */
function guardarReferencia() {
  const ref = leerReferencia();
  ref._nota = "Referencia de tests/instalacion-claude-identica.test.js. No se edita a mano: se regenera con FRAGUA_ACTUALIZAR_REFERENCIA=1 y la diferencia se explica en el commit.";
  ref.escenarios ??= {};
  for (const esc of ESCENARIOS) {
    const r = resultadoDe(esc);
    const previo = ref.escenarios[esc.nombre] ?? {};
    ref.escenarios[esc.nombre] = {
      args: esc.args,
      estado: r.estado,
      proyecto: r.proyecto,
      casa: r.casa,
      salida: { ...(previo.salida ?? {}), [PLATAFORMA]: r.salida },
    };
  }
  mkdirSync(dirname(REFERENCIA), { recursive: true });
  writeFileSync(REFERENCIA, JSON.stringify(ref, null, 2) + "\n");
}

describe("la instalación de Claude Code no cambia (referencia guardada antes de tocar el instalador)", () => {
  if (ACTUALIZAR) {
    test("regenera la referencia (FRAGUA_ACTUALIZAR_REFERENCIA=1)", () => { guardarReferencia(); });
    return;
  }
  const ref = leerReferencia();
  test("existe la referencia de todos los escenarios", () => {
    for (const esc of ESCENARIOS) assert.ok(ref.escenarios?.[esc.nombre], `Falta el escenario «${esc.nombre}» en ${REFERENCIA}. Se genera con FRAGUA_ACTUALIZAR_REFERENCIA=1.`);
  });
  for (const esc of ESCENARIOS) {
    const esperado = ref.escenarios?.[esc.nombre];
    describe(`escenario «${esc.nombre}»`, () => {
      test("termina igual que la referencia", () => {
        assert.ok(esperado, "sin referencia");
        assert.equal(resultadoDe(esc).estado, esperado.estado);
      });
      test("deja el mismo árbol de archivos", () => {
        assert.ok(esperado, "sin referencia");
        const r = resultadoDe(esc);
        assert.deepEqual(r.proyecto.arbol, esperado.proyecto.arbol, "árbol del proyecto distinto");
        assert.deepEqual(r.casa.arbol, esperado.casa.arbol, "árbol de la carpeta personal distinto");
      });
      test("escribe los mismos bytes en los archivos de configuración", () => {
        assert.ok(esperado, "sin referencia");
        const r = resultadoDe(esc);
        assert.deepEqual(Object.keys(r.proyecto.archivos), Object.keys(esperado.proyecto.archivos), "no son los mismos archivos de configuración en el proyecto");
        assert.deepEqual(Object.keys(r.casa.archivos), Object.keys(esperado.casa.archivos), "no son los mismos archivos de configuración en la carpeta personal");
        for (const donde of /** @type {const} */ (["proyecto", "casa"])) {
          for (const [rel, texto] of Object.entries(esperado[donde].archivos)) {
            assert.equal(r[donde].archivos[rel], texto, `${donde}/${rel} cambió`);
          }
        }
      });
      test("dice lo mismo", { skip: esperado?.salida?.[PLATAFORMA] ? false : `todavía no hay referencia del texto de salida para ${PLATAFORMA}: no verificado aquí` }, () => {
        assert.equal(resultadoDe(esc).salida, esperado.salida[PLATAFORMA]);
      });
    });
  }
});

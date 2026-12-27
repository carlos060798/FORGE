// @ts-check
/**
 * E4-02: una sola tabla de elección de tecnología, en la skill `eleccion-tecnologia`, con las preguntas de necesidad (hasta
 * cinco, una por mensaje, con «no lo sé») en guiado y una sola pregunta, ninguna de las cinco, en el modo técnico.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, mdFiles, skillNamesAll, stem } from "./helpers.js";
import { IMAGENES_BASE } from "../core/sandbox/preparar-imagen.js";
import { SKILLS_DE_RUTA, AGENTES_DE_RUTA } from "../core/instalacion/perfiles.js";

const leer = (/** @type {string[]} */ ...r) => readFileSync(join(ROOT, ...r), "utf8").replace(/\r\n/g, "\n");
const skill = () => leer("skills", "eleccion-tecnologia", "SKILL.md");
const apartado = (/** @type {string} */ titulo) => skill().split(/^(?=## )/m).find((t) => t.startsWith(`## ${titulo}`))?.replace(/^[^\n]*\n/, "") ?? "";
const QUIEN_LA_USA = ["commands/sdd.constitucion.md", "commands/sdd.crear-app.md", "agents/architecture-designer.md"];

describe("E4-02: la skill", () => {
  test("guiado: como mucho cinco preguntas, una por mensaje, con «No lo sé» en cada una", () => {
    const g = apartado("Modo guiado");
    const preguntas = g.split(/^### /m).slice(1);
    assert.equal(preguntas.length, 5, "cinco preguntas");
    for (const p of preguntas) assert.match(p, /No lo sé/, p.slice(0, 40));
    assert.match(g, /una por mensaje/i);
    assert.match(g, /suposici[oó]n/i);
    assert.match(g, /ya (la )?conteste/i);
  });
  test("técnico: una sola pregunta y ninguna de las cinco; decide la persona", () => {
    const t = apartado("Modo técnico");
    assert.ok(t, "falta el apartado del modo técnico");
    assert.match(t, /ninguna de las cinco/i);
    assert.equal(t.split(/^### /m).length, 1);
    assert.doesNotMatch(t, /¿Quién lo va a usar|¿Desde dónde|¿Cuánta información|¿Qué es lo que más|¿Cómo lo vas a instalar/);
    assert.match(t, /no (se )?cambia(s)? (la|su) elecci[oó]n/i);
  });
  test("la tabla nombra todos los lenguajes que el entorno aislado cubre, y dice qué no está probado", () => {
    const tabla = apartado("Tabla de decisión");
    const nombres = { javascript: "JavaScript", typescript: "TypeScript", python: "Python", go: "Go" };
    for (const l of Object.keys(IMAGENES_BASE)) assert.match(tabla + apartado("Modo técnico"), new RegExp(nombres[/** @type {keyof typeof nombres} */ (l)] ?? l), l);
    assert.match(tabla, /sin (una )?construcci[oó]n completa probada|no (hay|tiene)[^\n]*construcci[oó]n completa probada/i);
    assert.doesNotMatch(skill(), /--motor clasico/);
  });
});

/*
 * Detector de pilas por defecto: una línea (o una sección cuyo título lo dice) que nombra un lenguaje, marco o base de datos
 * y además lo da por hecho (por defecto, para todo un tipo de app, «siempre», una fila «tipo de app → tecnología»).
 * Límites: mira línea a línea (una orden partida en dos líneas se escapa); solo conoce las tecnologías de TECNOLOGIA y
 * las formas de decirlo de SENALES (no entiende la frase: una redacción nueva puede escaparse, como «Usa Next.js.» o
 * «Tu pila: React»); una línea con «no se usa…» o «nunca propongas…» se salta entera; el alojamiento (Vercel, Railway) no cuenta: la skill
 * solo elige lenguaje, marco y datos.
 */
const TECNOLOGIA = /\b(Next(\.js|js)?|React|Vue|Svelte|Angular|Nuxt|Remix|Astro|Vite|Express|NestJS|Fastify|Django|Flask|FastAPI|Rails|Laravel|Spring|Tailwind|MongoDB|PostgreSQL|Postgres|MySQL|SQLite|Redis|Supabase|Firebase|Prisma|Drizzle|Node(\.js)?|TypeScript|JavaScript|Python|Rust|Java|PHP|Ruby|Flutter|Electron|Streamlit)\b|\bGo\b/;
const APP = "(apps?|aplicaci[oó]n(es)?|webs?|proyectos?|apis?|bots?|clis?|servicios?|sitios?|tiendas?|mvps?|dashboards?|backends?|frontends?)";
const APP_O_TIPO = `${APP}( (app|web|online|nuev[oa]|m[oó]vil))?`;
const HECHO = "(se (hacen?|construyen?|escriben?|montan?) (con|en)\\b|van? (con|en)\\b|usan?\\b|llevan?\\b)";
const POR_DEFECTO = /por (defecto|omisi[oó]n)|predeterminad|\bdefault\b|(pila|stack) (base|est[aá]ndar|recomendad[oa])|si no (hay|tiene|menciona|dice|indica) (una )?(preferencia|nada)|salvo que [^.]{0,30}\botr[oa]\b/i;
const SENALES = [
  POR_DEFECTO,
  new RegExp(`\\b(para|en) (tod[oa]s?|cualquier|cada)\\b[^.|]{0,25}\\b${APP}\\b`, "i"),
  /\b(usa|elige|prop[oó]n|recomienda|empieza)\b[^.]{0,20}\bsiempre\b|\bsiempre (se )?(usa|elige|prop[oó]n|recomienda|empieza)/i,
  new RegExp(`\\bpara (las?|los?|una?) ${APP}\\b.*\\b(usa|elige|emplea|prop[oó]n|recomienda)\\b|\\b(usa|elige|emplea|prop[oó]n|recomienda)\\b.*\\bpara (las?|los?|una?) ${APP}\\b`, "i"),
  new RegExp(`\\b(tod[oa]( la| el)?|tod[oa]s (las|los)|cada|cualquier) ${APP_O_TIPO}\\s*([:,→]|->|${HECHO})`, "i"),
  new RegExp(`\\b(las|los) ${APP_O_TIPO} ${HECHO}`, "i"),
  new RegExp(`\\bpara (las?|los?|una?) ${APP_O_TIPO}\\s*[:,→]`, "i"),
  new RegExp(`\\bsi [^.,]{0,20}\\b(es|son) (una? )?(web|api|bot|cli|tienda)\\b[^.,]{0,20}, (usa|elige|prop[oó]n|recomienda)\\b`, "i"),
  new RegExp(`^\\s*(\\||[-*]|\\d+\\.)\\s*\\**(apps? (web|m[oó]vil)|webs?|apis?|bots?|clis?|mvps?|dashboards?|tiendas?)( app| online| web)?\\**\\s*(\\||:|→|->)`, "i"),
  /Vite \+|\+ SQLite|\+ Express|\+ PostgreSQL|Empieza con\.\.\./i,
];
const DE_PILA = /stack|pila|tecnolog|lenguaje|marco|framework|datos/i;
const NEGADA = /\b(no|nunca) (se )?(usa|uses|propongas|propone|impongas|asumas|des por)/i;
/** Devuelve las líneas que proponen una pila. */
const pilas = (/** @type {string} */ texto) => {
  let seccion = false;
  return texto.split("\n").filter((l) => {
    if (/^#{1,6} /.test(l)) seccion = POR_DEFECTO.test(l) && DE_PILA.test(l) && !NEGADA.test(l);
    return TECNOLOGIA.test(l) && !NEGADA.test(l) && (seccion || SENALES.some((s) => s.test(l)));
  });
};

describe("E4-02: el detector de pilas", () => {
  const SI = [
    "usa Next.js y MongoDB para toda app web",
    "Para cualquier proyecto, PostgreSQL.",
    "Por defecto, React.",
    "Si no hay preferencia, usa Django.",
    "Usa siempre TypeScript.",
    "Para las APIs elige FastAPI.",
    "| Web app | Next.js |",
    "- **Bot**: Python",
    "## Stack por defecto\n\n- SQLite",
    "Web: Vite + React",
    "Toda app web se hace con Next.js y MongoDB.",
    "Cada API va con FastAPI.",
    "Cualquier tienda online: Next.js.",
    "Las apps web se construyen con React.",
    "Si la app es web, usa Next.js.",
    "Para una web, Next.js.",
    "Arranca con Next.js y MongoDB salvo que pidan otra cosa.",
    "| Tienda online | Next.js |",
  ];
  const NO = [
    "[ -f package.json ] && grep -oE '\"(react|vue|next|express)\":' package.json",
    "Si el proyecto ya usa Next.js, respétalo.",
    "Alternativas: MongoDB, Firebase.",
    "Usa sed o Python para edición segura sin romper el yaml",
    "Agnóstico al framework (React, Vue, Svelte).",
    "- **Python**: usa type hints",
    "- **Si el frontend es Next.js**: Vercel para todo",
    "- BD: PostgreSQL 15 via Prisma 5.x",
    "No propongas React por defecto.",
    "Cada proyecto de Python trae sus pruebas.",
    "Si la app usa PostgreSQL, revisa las migraciones.",
    "Para la API que ya existe en Express, añade pruebas.",
    "### Gate modo guiado (el default)\n\n  ✦ JavaScript y SQLite",
    "## Stack por defecto\n\nNinguno.\n\n## Ejemplos de Python\n\n- Python: pytest",
  ];
  for (const t of SI) test(`marca: ${JSON.stringify(t)}`, () => assert.ok(pilas(t).length > 0));
  for (const t of NO) test(`no marca: ${JSON.stringify(t)}`, () => assert.deepEqual(pilas(t), []));
});

describe("E4-02: no queda otra tabla de tecnología", () => {
  const fuentes = [
    ...mdFiles("commands").map((f) => ["commands", `${stem(f)}.md`]),
    ...mdFiles("agents").map((f) => ["agents", `${stem(f)}.md`]),
    ...skillNamesAll().filter((s) => s !== "eleccion-tecnologia" && existsSync(join(ROOT, "skills", s, "SKILL.md"))).map((s) => ["skills", s, "SKILL.md"]),
  ];
  test("ningún otro comando, agente ni skill propone una pila por defecto", () => {
    assert.ok(fuentes.length > 60);
    const con = fuentes.flatMap((r) => pilas(leer(...r)).map((l) => `${r.join("/")}: ${l}`));
    assert.deepEqual(con, []);
  });
  for (const r of QUIEN_LA_USA) test(`${r} usa la skill`, () => assert.match(leer(r), /eleccion-tecnologia/));
  test("crear-app no repite la pregunta de quién la usa: la hace la skill, y solo en guiado", () => {
    assert.doesNotMatch(leer("commands", "sdd.crear-app.md"), /¿Quién (la|lo) (usa|va a usar)\?/);
    assert.match(apartado("Modo guiado"), /¿Quién lo va a usar\?/);
  });
});

describe("E4-02: la publicación sale de lo elegido", () => {
  test("ni la constitución ni crear-app proponen un alojamiento por defecto", () => {
    // Los nombres de archivo de configuración y de la skill de publicar no proponen nada: se apartan antes de mirar
    const sinNombres = (/** @type {string} */ t) => t.replace(/vercel-deploy|\b(vercel|railway|netlify)\.(json|toml)\b|\bfly\.toml\b/g, "");
    for (const archivo of ["sdd.constitucion.md", "sdd.crear-app.md"]) {
      const con = sinNombres(leer("commands", archivo)).split("\n").filter((l) => /vercel|railway|netlify|heroku|fly\.io|\bRender\b/i.test(l));
      assert.deepEqual(con, [], archivo);
    }
  });
  test("el apartado Deploy del agente de arquitectura no propone marco ni proveedor", () => {
    const a = leer("agents", "architecture-designer.md");
    const deploy = a.split(/^(?=##)/m).find((t) => t.startsWith("### Deploy")) ?? "";
    assert.match(deploy, /según (la tecnología elegida|lo elegido)/);
    assert.doesNotMatch(deploy, /Next\.js|Vercel|Railway|Heroku/);
    assert.doesNotMatch(a, /prioriza Vercel|"\[Vercel/);
  });
});

test("la detección de tecnología no recomienda un proveedor concreto para publicar", () => {
  assert.doesNotMatch(leer("skills", "deteccion-stack", "SKILL.md"), /recomendar[^\n]*(Vercel|Railway|Netlify|Heroku)/i);
});

describe("E4-02: la constitución no repite las preguntas de la skill", () => {
  const c = () => leer("commands", "sdd.constitucion.md");
  test("no pregunta quién la usa: en guiado reutiliza lo contestado y en técnico no lo pregunta", () => {
    assert.doesNotMatch(c(), /¿Quién (usa esto|la usa|lo usa|lo va a usar|la va a usar)|para quién es/i);
    const audiencia = c().split("\n").find((l) => /\*\*Audiencia\*\*/.test(l)) ?? "";
    assert.match(audiencia, /sin pregunta propia/);
    assert.match(audiencia, /guiado[^.]*P1/);
    assert.match(audiencia, /(experto|técnico)[^.]*por aclarar/);
  });
});

describe("E4-02: instalación", () => {
  test("la ruta guiada, que instala el agente de arquitectura, instala la skill", () => {
    assert.ok(AGENTES_DE_RUTA.guiado.includes("architecture-designer"));
    assert.ok(SKILLS_DE_RUTA.guiado.includes("eleccion-tecnologia"));
    assert.ok(readdirSync(join(ROOT, "skills")).includes("eleccion-tecnologia"));
  });
});

// @ts-check
/**
 * Variantes por anfitrión: marcadores neutrales, generador de skills, comandos y agentes por perfil, validador y matriz
 * (spec 2026-12-03-enrutador-de-anfitriones, R003, R004 parte de validación y R005; ADR-48, propuesta).
 *
 * No prueba que lo generado funcione en una herramienta real: mide texto contra el estándar, contra el perfil y contra el
 * lector de TOML de las pruebas. Lo que se comprobó contra Gemini CLI está en `verificacion.md`.
 */
import { apartadosDe } from '../core/instalacion/construcciones-claude.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './helpers.js';
import { leerTomlMinimo } from './ayudas/toml-minimo.js';
import { PERFILES, CLAVES_PERFIL, tieneComandosPropios } from '../core/enrutador/perfiles.js';
import { resolverMarcadores, marcadoresSinResolver } from '../core/enrutador/marcadores.js';
import { variantePorSkill, varianteDeRol, varianteDeComando, varianteDeSkillDeComando, varianteDeAgente, rutaDeComandoGemini } from '../core/enrutador/variantes.js';
import { validarVariante } from '../core/enrutador/validar.js';
import { variantesDePerfil, validarMatriz } from '../core/enrutador/matriz.js';
import { separarCabecera } from '../core/instalacion/skills-de-comandos.js';
import { divergencias as divergenciasAnfitriones } from '../scripts/generar-anfitriones.mjs';

const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), 'utf8').replace(/\r\n/g, '\n');
const nombres = (/** @type {string} */ dir, /** @type {string} */ ext) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(ext)).map((f) => f.slice(0, -ext.length)).sort();

const COMANDOS = nombres('commands', '.md');
const AGENTES = nombres('agents', '.md');
const SKILLS = readdirSync(join(ROOT, 'skills'), { withFileTypes: true }).filter((e) => e.isDirectory() && existsSync(join(ROOT, 'skills', e.name, 'SKILL.md'))).map((e) => e.name).sort();
const GENERADAS = readdirSync(join(ROOT, 'skills-generadas'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort();

const fuentes = {
  skills: SKILLS.map((n) => ({ nombre: n, texto: leer(`skills/${n}/SKILL.md`) })),
  generadas: GENERADAS.map((n) => ({ nombre: n, texto: leer(`skills-generadas/${n}/SKILL.md`) })),
  comandos: COMANDOS.map((n) => ({ nombre: n, texto: leer(`commands/${n}.md`) })),
  agentes: AGENTES.map((n) => ({ nombre: n, texto: leer(`agents/${n}.md`) })),
};
const ctx = { comandos: COMANDOS };

describe('CA-003-05: marcadores neutrales en la fuente', () => {
  const todos = [
    ...COMANDOS.map((n) => `commands/${n}.md`), ...SKILLS.map((n) => `skills/${n}/SKILL.md`), ...AGENTES.map((n) => `agents/${n}.md`),
  ];
  test('ningún archivo conserva los tokens de Claude Code ni los marcadores antiguos de la raíz del paquete', () => {
    /** @type {string[]} */ const malos = [];
    for (const f of todos) {
      const t = leer(f);
      for (const re of [/\[PLUGIN_DIR\]/, /\{PLUGIN_DIR\}/, /\$\{?PLUGIN_DIR\b/, /CLAUDE_PLUGIN_ROOT/, /\$ARGUMENTS/]) if (re.test(t)) malos.push(`${f}: ${re}`);
    }
    assert.deepEqual(malos, []);
  });
  test('los comandos ya no usan $1 ni rutas relativas a $0', () => {
    for (const n of COMANDOS) assert.doesNotMatch(leer(`commands/${n}.md`), /"\$1"|\$\(dirname "?\$0/, n);
  });
  test('los marcadores están donde estaban los tokens (commands, skills y agents)', () => {
    const con = (/** @type {string} */ m) => todos.filter((f) => leer(f).includes(m));
    assert.deepEqual(con('{{argumentos}}'), ['commands/sdd.constitucion.md']);
    const raiz = con('{{raiz-paquete}}');
    for (const esperado of ['commands/sdd.configurar.md', 'commands/sdd.construir.md', 'commands/sdd.diseñar.md', 'commands/sdd.exportar.md', 'agents/product-designer.md']) {
      assert.ok(raiz.includes(esperado), `${esperado} debe usar {{raiz-paquete}}`);
    }
    // Las skills fuente las lee crudas el plugin: no llevan marcadores, piden la raíz a la CLI neutral
    for (const f of todos.filter((x) => x.startsWith('skills/'))) assert.doesNotMatch(leer(f), /\{\{(argumentos|raiz-paquete)\}\}/, f);
    for (const n of ['cache-audit', 'critica-diseno', 'elegir-direccion', 'wireframe-mvp']) assert.match(leer(`skills/${n}/SKILL.md`), /\$\(fragua ruta-paquete\)/, n);
  });
  test('ningún marcador queda en la cabecera (la descripción no se sustituye en todas las herramientas)', () => {
    for (const f of todos) assert.doesNotMatch(separarCabecera(leer(f)).campos.get('description') ?? '', /\{\{/, f);
  });
});

describe('CA-003-05: cada perfil resuelve los marcadores a su sintaxis', () => {
  const R = '{{raiz-paquete}}', A = '{{argumentos}}';
  test('Claude Code (plugin): ${CLAUDE_PLUGIN_ROOT} y $ARGUMENTS', () => {
    assert.equal(resolverMarcadores(`cat ${R}/x`, PERFILES.claude, { tipo: 'comando' }), 'cat ${CLAUDE_PLUGIN_ROOT}/x');
    assert.equal(resolverMarcadores(`dice ${A}`, PERFILES.claude, { tipo: 'comando' }), 'dice $ARGUMENTS');
    assert.equal(resolverMarcadores(`dice ${A}`, PERFILES.claude, { tipo: 'skill' }), 'dice $ARGUMENTS');
  });
  test('Claude Code instalado en el proyecto no tiene ${CLAUDE_PLUGIN_ROOT}: usa la CLI', () => {
    assert.equal(resolverMarcadores('`cat ' + R + '/x`', PERFILES.claude, { tipo: 'comando', modo: 'proyecto' }), '`cat $(fragua ruta-paquete)/x`');
  });
  test('un instalador puede fijar la ruta ya resuelta', () => {
    assert.equal(resolverMarcadores('`cat ' + R + '/x`', PERFILES.codex, { raizPaquete: '/opt/fragua' }), '`cat /opt/fragua/x`');
  });
  test('Gemini CLI: {{args}} en los comandos y frase neutral en las skills', () => {
    assert.equal(resolverMarcadores(`dice ${A}`, PERFILES.gemini, { tipo: 'comando' }), 'dice {{args}}');
    assert.equal(resolverMarcadores(`dice ${A}`, PERFILES.gemini, { tipo: 'skill' }), 'dice lo que la persona escribió a continuación');
  });
  for (const clave of ['codex', 'antigravity', 'cursor', 'copilot', 'windsurf', 'opencode', 'kiro', 'zed', 'goose', 'agents', 'generica']) {
    test(`${clave}: sin variable propia → frase neutral y CLI fragua, en código y en prosa`, () => {
      const p = PERFILES[clave];
      assert.equal(resolverMarcadores(`pide ${A}`, p, { tipo: 'comando' }), 'pide lo que la persona escribió a continuación');
      assert.equal(resolverMarcadores('```bash\n' + `echo "${A}"; cat "${R}/craft/a.md"\n` + '```', p), '```bash\necho "<texto de la persona>"; cat "$(fragua ruta-paquete)/craft/a.md"\n```');
      assert.equal(resolverMarcadores(`lee \`${R}/craft/a.md\``, p), 'lee `$(fragua ruta-paquete)/craft/a.md`');
      const prosa = resolverMarcadores(`lee ${R}/craft/a.md`, p);
      assert.match(prosa, /fragua ruta-paquete/);
      assert.deepEqual(marcadoresSinResolver(prosa), []);
    });
  }
  test('marcadoresSinResolver encuentra {{…}} y los tokens heredados; permite los que el perfil admite', () => {
    assert.deepEqual(marcadoresSinResolver('a {{raiz-paquete}} b {PLUGIN_DIR} c $ARGUMENTS d [PLUGIN_DIR] e ${PLUGIN_DIR}').sort(), ['$ARGUMENTS', '${PLUGIN_DIR}', '[PLUGIN_DIR]', '{PLUGIN_DIR}', '{{raiz-paquete}}'].sort());
    assert.deepEqual(marcadoresSinResolver('x $ARGUMENTS', { permitir: ['$ARGUMENTS'] }), []);
    assert.deepEqual(marcadoresSinResolver('x {{args}}', { permitir: ['{{args}}'] }), []);
    assert.deepEqual(marcadoresSinResolver('x {{args}}'), ['{{args}}']);
  });
});

describe('CA-003-01 y CA-003-06: variante de una skill', () => {
  const skillMd = [
    '---', 'name: mi-skill', 'description: "Hace algo útil."', 'compatibility: "Diseñada para Claude Code; la función X exige esa herramienta."',
    'allowed-tools: Read, Write Bash', 'model: opus', 'metadata:', '  forge-nivel: "alto"', '---', '',
    '# Mi skill', '', 'Lee `{{raiz-paquete}}/craft/a.md` y usa `/sdd.planificar`. TodoWrite.', '',
  ].join('\n');
  test('Claude Code conserva allowed-tools (normalizado a espacios), quita lo que no es del perfil y resuelve el marcador', () => {
    const v = variantePorSkill(skillMd, PERFILES.claude, ctx);
    assert.equal(v.ruta, '.claude/skills/mi-skill/SKILL.md');
    const { campos } = separarCabecera(v.contenido);
    assert.equal(campos.get('allowed-tools'), 'Read Write Bash');
    assert.equal(campos.get('model'), undefined);
    assert.match(v.contenido, /\$\{CLAUDE_PLUGIN_ROOT\}\/craft\/a\.md/);
    assert.match(v.contenido, /`\/sdd\.planificar`/, 'el texto de Claude Code no se reescribe');
    assert.doesNotMatch(v.contenido, /Nota de anfitrión/);
  });
  test('Codex: sin allowed-tools, con nota de anfitrión, órdenes como skills y compatibility intacto', () => {
    const v = variantePorSkill(skillMd, PERFILES.codex, ctx);
    assert.equal(v.ruta, '.agents/skills/mi-skill/SKILL.md');
    const { campos } = separarCabecera(v.contenido);
    assert.equal(campos.get('allowed-tools'), undefined);
    assert.match(campos.get('compatibility') ?? '', /Diseñada para Claude Code/);
    assert.match(v.contenido, /Nota de anfitrión/);
    assert.match(v.contenido, /\$sdd-planificar/);
    assert.match(v.contenido, /mostrar_lista_de_tareas/);
    assert.match(v.contenido, /\$\(fragua ruta-paquete\)\/craft\/a\.md/);
  });
  test('Gemini CLI: solo name y description; compatibility y metadata sobreviven como líneas del cuerpo', () => {
    const v = variantePorSkill(skillMd, PERFILES.gemini, ctx);
    const { campos, bloques, cuerpo } = separarCabecera(v.contenido);
    assert.deepEqual([...campos.keys(), ...bloques.keys()].sort(), ['description', 'name']);
    assert.match(cuerpo, /Compatibilidad: Diseñada para Claude Code; la función X exige esa herramienta\./);
    assert.match(cuerpo, /forge-nivel/);
    assert.deepEqual(validarVariante({ tipo: 'skill', ruta: v.ruta, contenido: v.contenido }, PERFILES.gemini, ctx).errores, []);
  });
  test('Antigravity conserva compatibility y metadata (los admite el perfil)', () => {
    const { campos, bloques } = separarCabecera(variantePorSkill(skillMd, PERFILES.antigravity, ctx).contenido);
    assert.ok(campos.has('compatibility') && bloques.has('metadata'));
  });
  test('CA-003-09: una descripción o un cuerpo sobre el tope del perfil es un error, no se recorta', () => {
    const largo = skillMd.replace('Hace algo útil.', 'x'.repeat(1600));
    const e1 = variantePorSkill(largo, PERFILES.claude, ctx).errores.join(' ');
    assert.match(e1, /descripción/i);
    const gordo = skillMd + 'línea de relleno con acentos áéíóú\n'.repeat(900);
    const v = variantePorSkill(gordo, PERFILES.antigravity, ctx);
    assert.match(v.errores.join(' '), /24000 bytes/);
    assert.ok(v.contenido.length > 24000, 'no se recortó');
    assert.deepEqual(variantePorSkill(gordo, PERFILES.codex, ctx).errores, [], 'el perfil sin tope no lo señala');
  });
});

describe('CA-003-02 y CA-003-07: variante de un comando', () => {
  test('rutaDeComandoGemini: el punto es espacio de nombres y las tildes se pliegan', () => {
    assert.equal(rutaDeComandoGemini('sdd.planificar'), 'sdd/planificar');
    assert.equal(rutaDeComandoGemini('sdd.diseñar'), 'sdd/disenar');
    assert.equal(rutaDeComandoGemini('sdd.crear-app'), 'sdd/crear-app');
    assert.equal(rutaDeComandoGemini('forge'), 'forge');
    assert.equal(rutaDeComandoGemini('sdd'), 'sdd');
  });
  test('los perfiles cuya vía de comandos son las skills no tienen archivo de comando', () => {
    for (const clave of CLAVES_PERFIL) if (!tieneComandosPropios(PERFILES[clave])) assert.equal(varianteDeComando('forge', leer('commands/forge.md'), PERFILES[clave], ctx), null, clave);
  });
  test('Claude Code: la fuente con los marcadores resueltos y nada más', () => {
    for (const n of COMANDOS) {
      const v = varianteDeComando(n, leer(`commands/${n}.md`), PERFILES.claude, ctx);
      assert.ok(v, n);
      assert.equal(v.ruta, `.claude/commands/${n}.md`);
      const sin = apartadosDe(leer(`commands/${n}.md`).replace(/\r\n/g, '\n'), 'claude').replaceAll('{{raiz-paquete}}', '${CLAUDE_PLUGIN_ROOT}').replaceAll('{{argumentos}}', '$ARGUMENTS');
      assert.equal(v.contenido, sin, n);
    }
  });
  test('Gemini CLI: .toml con description y prompt, órdenes /sdd:x, {{args}} y nota de anfitrión', () => {
    const v = varianteDeComando('sdd.constitucion', leer('commands/sdd.constitucion.md'), PERFILES.gemini, ctx);
    assert.ok(v);
    assert.equal(v.ruta, '.gemini/commands/sdd/constitucion.toml');
    const t = leerTomlMinimo(v.contenido);
    assert.deepEqual(Object.keys(t).sort(), ['description', 'prompt']);
    assert.ok(t.description.length > 10 && !t.description.includes('\n'));
    assert.match(t.prompt, /\{\{args\}\}/);
    assert.doesNotMatch(t.prompt, /\{\{argumentos\}\}|\$1\b/);
    assert.match(t.prompt, /Nota de anfitrión/);
    const sinNota = t.prompt.slice(t.prompt.indexOf('\n\n# ') + 2);
    const conocidos = COMANDOS.filter((c) => c.includes('.')).map((c) => c.replace(/\./g, '\\.')).join('|');
    assert.doesNotMatch(sinNota, new RegExp(`(?<![\\w./-])/(${conocidos})(?![\\w-])`), 'las órdenes /sdd.x de comandos que existen pasan a /sdd:x');
    assert.match(t.prompt, /\/sdd:[a-z]/);
  });
  test('Gemini CLI: los 38 comandos dan un TOML legible, con rutas distintas y sin sintaxis de Gemini ajena', () => {
    const rutas = new Set();
    for (const n of COMANDOS) {
      const v = varianteDeComando(n, leer(`commands/${n}.md`), PERFILES.gemini, ctx);
      assert.ok(v, n);
      assert.ok(!rutas.has(v.ruta), `ruta repetida ${v.ruta}`);
      rutas.add(v.ruta);
      assert.match(v.ruta, /^\.gemini\/commands\/[a-z0-9/_.-]+\.toml$/, n);
      const t = leerTomlMinimo(v.contenido);
      assert.ok(t.prompt.trim().length > 100, n);
      assert.doesNotMatch(t.prompt, /!\{|@\{/, `${n}: sintaxis de Gemini sin escapar`);
      assert.deepEqual(marcadoresSinResolver(t.prompt, { permitir: ['{{args}}'] }), [], n);
    }
    assert.equal(rutas.size, 38);
  });
  test('Gemini CLI: !{, @{ y {{args}} literales del texto se rompen y se avisa (Gemini los ejecutaría)', () => {
    const fuente = '---\ndescription: prueba\n---\n\nUsa `git log HEAD@{1}` y !{rm -rf x} y {{args}} literal. Y {{argumentos}}.\n';
    const v = varianteDeComando('sdd.prueba', fuente, PERFILES.gemini, { comandos: ['sdd.prueba'] });
    assert.ok(v);
    const t = leerTomlMinimo(v.contenido);
    assert.doesNotMatch(t.prompt, /!\{|@\{/);
    assert.equal((t.prompt.match(/\{\{args\}\}/g) ?? []).length, 1, 'solo queda el {{args}} que puso el generador');
    assert.ok(v.avisos.some((a) => /sintaxis de Gemini/.test(a)), v.avisos.join('|'));
  });
  test('Gemini CLI: un cuerpo con \'\'\', comillas y barras invertidas sigue siendo un TOML legible y fiel', () => {
    const cuerpo = "Comillas ''' triples, \"\"\" dobles, \\ barra y \\n literal.\n```bash\necho \"a\\\\b\"\n```\n";
    const v = varianteDeComando('sdd.t', `---\ndescription: "dice \\"hola\\""\n---\n\n${cuerpo}`, PERFILES.gemini, { comandos: ['sdd.t'] });
    assert.ok(v);
    const t = leerTomlMinimo(v.contenido);
    assert.ok(t.prompt.includes(cuerpo.trim()), 'el cuerpo viaja intacto');
    assert.equal(t.description, 'dice "hola"');
  });
  test('un comando skill con perfil de skills: varianteDeSkillDeComando da una skill válida con name = carpeta', () => {
    const v = varianteDeSkillDeComando('sdd.diseñar', leer('commands/sdd.diseñar.md'), PERFILES.codex, ctx);
    assert.equal(v.ruta, '.agents/skills/sdd-disenar/SKILL.md');
    assert.deepEqual(validarVariante({ tipo: 'skill', ruta: v.ruta, contenido: v.contenido }, PERFILES.codex, ctx).errores, []);
  });
});

describe('variante de un agente', () => {
  test('Claude Code: el agente generado resuelve la raíz del paquete', () => {
    const v = varianteDeAgente('product-designer', leer('agents/product-designer.md'), PERFILES.claude, ctx);
    assert.ok(v);
    assert.equal(v.ruta, '.claude/agents/product-designer.md');
    assert.match(v.contenido, /\$\{CLAUDE_PLUGIN_ROOT\}\/craft\/anti-ai-slop\.md/);
    assert.deepEqual(marcadoresSinResolver(v.contenido), []);
  });
  test('el rol (skill rol-x) existe para cualquier perfil y es válido', () => {
    for (const clave of CLAVES_PERFIL) {
      const v = varianteDeRol('arquitecto', leer('agents/arquitecto.md'), PERFILES[clave], ctx);
      assert.match(v.ruta, /\/rol-arquitecto\/SKILL\.md$/, clave);
    }
  });
  test('un perfil sin formato nativo de agentes no genera archivo de agente', () => {
    assert.equal(varianteDeAgente('arquitecto', leer('agents/arquitecto.md'), PERFILES.zed, ctx), null);
  });
});

describe('CA-004-03: validarVariante', () => {
  const ok = (/** @type {string} */ nombre, /** @type {string} */ extra = '', /** @type {string} */ cuerpo = 'Hola.\n') =>
    `---\nname: ${nombre}\ndescription: "Hace algo."\n${extra}---\n\n${cuerpo}`;
  const val = (/** @type {string} */ carpeta, /** @type {string} */ md, clave = 'codex', c = {}) =>
    validarVariante({ tipo: 'skill', ruta: `.agents/skills/${carpeta}/SKILL.md`, contenido: md }, PERFILES[clave], { ...ctx, ...c }).errores.join(' | ');
  test('acepta una skill correcta', () => assert.equal(val('mi-skill', ok('mi-skill')), ''));
  test('nombre distinto de la carpeta, con mayúsculas, con -- o de más de 64', () => {
    assert.match(val('otra', ok('mi-skill')), /no coincide con la carpeta/);
    assert.match(val('Mi-Skill', ok('Mi-Skill')), /name inválido/);
    assert.match(val('mi--skill', ok('mi--skill')), /name inválido/);
    assert.match(val('a'.repeat(65), ok('a'.repeat(65))), /name inválido/);
  });
  test('descripción vacía o de más de 1024; compatibility de más de 500; metadata que no es texto; allowed-tools con comas', () => {
    assert.match(val('x', ok('x').replace('"Hace algo."', '""')), /description/);
    assert.match(val('x', ok('x').replace('Hace algo.', 'y'.repeat(1025))), /description/);
    assert.match(val('x', ok('x', `compatibility: "${'c'.repeat(501)}"\n`)), /compatibility/);
    assert.match(val('x', ok('x', 'metadata:\n  n: 3\n')), /metadata\.n no es un texto/);
    assert.match(val('x', ok('x', 'allowed-tools: Read, Write\n'), 'claude'), /allowed-tools debe separarse por espacios/);
  });
  test('campos que el perfil no admite (Gemini: solo name y description; Codex: sin allowed-tools)', () => {
    assert.match(val('x', ok('x', 'metadata:\n  a: "b"\n'), 'gemini'), /campo que el perfil gemini no admite: "metadata"/);
    assert.match(val('x', ok('x', 'allowed-tools: Read\n'), 'codex'), /campo que el perfil codex no admite: "allowed-tools"/);
    assert.equal(val('x', ok('x', 'allowed-tools: Read Write\n'), 'claude'), '');
  });
  test('marcadores sin resolver y tokens de Claude Code en un perfil que no los tiene', () => {
    assert.match(val('x', ok('x', '', 'Lee {{raiz-paquete}}/a\n')), /marcador sin resolver/);
    assert.match(val('x', ok('x', '', 'Lee {PLUGIN_DIR}/a\n')), /marcador sin resolver/);
    assert.match(val('x', ok('x', '', 'Usa ${CLAUDE_PLUGIN_ROOT}/a\n')), /CLAUDE_PLUGIN_ROOT/);
    assert.equal(val('x', ok('x', '', 'Usa ${CLAUDE_PLUGIN_ROOT}/a\n'), 'claude'), '', 'en Claude Code es legítimo');
  });
  test('rutas de otra herramienta: .claude/ en Codex es error; la línea del guardián queda exenta; en Claude es propia', () => {
    assert.match(val('x', ok('x', '', 'Mira .claude/agents/a.md\n')), /carpeta de otra herramienta: \.claude\//);
    assert.match(val('x', ok('x', '', 'Mira .gemini/skills/a\n')), /carpeta de otra herramienta: \.gemini\//);
    assert.equal(val('x', ok('x', '', 'El guardián protege .claude/ y .codex/ de escrituras.\n'), 'codex'), '');
    assert.equal(val('x', ok('x', '', 'Mira .claude/agents/a.md\n'), 'claude'), '');
  });
  test('un archivo de instrucciones de otra herramienta es un aviso, no un error', () => {
    const r = validarVariante({ tipo: 'skill', ruta: '.agents/skills/x/SKILL.md', contenido: ok('x', '', 'Edita CLAUDE.md\n') }, PERFILES.codex, ctx);
    assert.deepEqual(r.errores, []);
    assert.ok(r.avisos.some((a) => /CLAUDE\.md/.test(a)));
  });
  test('referencias cruzadas rotas: skill que no existe y orden de Claude Code sin reescribir', () => {
    const universo = { skills: ['sdd-planificar', 'forge'] };
    assert.match(val('x', ok('x', '', 'Usa `$sdd-inventada` ya.\n'), 'codex', universo), /skill inexistente: sdd-inventada/);
    assert.equal(val('x', ok('x', '', 'Usa $sdd-planificar y $forge.\n'), 'codex', universo), '');
    assert.match(val('x', ok('x', '', 'Pide la skill `sdd-nueva`.\n'), 'gemini', universo), /skill inexistente: sdd-nueva/);
    assert.match(val('x', ok('x', '', 'Ejecuta /sdd.planificar ahora.\n'), 'codex', universo), /orden de Claude Code sin reescribir: \/sdd\.planificar/);
    assert.equal(val('x', ok('x', '', 'Ejecuta /sdd.planificar ahora.\n'), 'claude', { comandos: ['sdd.planificar'] }), '');
    assert.match(val('x', ok('x', '', 'Ejecuta /sdd.inventado ahora.\n'), 'claude', { comandos: ['sdd.planificar'] }), /comando inexistente: \/sdd\.inventado/);
  });
  test('comando de Gemini: exige prompt, rechaza claves ajenas y marcadores', () => {
    const c = (/** @type {string} */ contenido) => validarVariante({ tipo: 'comando', ruta: '.gemini/commands/x.toml', contenido }, PERFILES.gemini, ctx).errores.join(' | ');
    assert.equal(c('description = "d"\nprompt = "p {{args}}"\n'), '');
    assert.match(c('description = "d"\n'), /prompt/);
    assert.match(c('prompt = "p"\nextra = "x"\n'), /clave ajena/);
    assert.match(c('prompt = "p {{raiz-paquete}}"\n'), /marcador sin resolver/);
    assert.match(c('prompt = "p !{ls}"\n'), /sintaxis de Gemini/);
    assert.match(c('esto no es toml'), /TOML/);
  });
});

describe('CA-003-03 y CA-003-04: la matriz completa supera la validación', () => {
  const claves = CLAVES_PERFIL;
  test('hay 30 skills fuente, 38 generadas, 38 comandos y 14 roles', () => {
    assert.deepEqual([SKILLS.length, GENERADAS.length, COMANDOS.length, AGENTES.length], [30, 38, 38, 14]);
  });
  for (const clave of claves) {
    test(`${clave}: todas las skills, las generadas y los roles superan la validación`, () => {
      const vs = variantesDePerfil(fuentes, PERFILES[clave]);
      const esperadas = 30 + 38 + 14 + (tieneComandosPropios(PERFILES[clave]) ? 38 : 0) + (PERFILES[clave].agentes.formato ? 14 : 0);
      assert.ok(vs.length >= esperadas - 14, `${vs.length} variantes`);
      /** @type {string[]} */ const malos = [];
      for (const v of vs) for (const e of v.errores) malos.push(`${v.origen} → ${v.ruta}: ${e}`);
      assert.deepEqual(malos, []);
      assert.equal(vs.filter((v) => v.tipo === 'skill').length, 30 + (tieneComandosPropios(PERFILES[clave]) ? 0 : 0) + 38, 'skills fuente + generadas');
      assert.equal(vs.filter((v) => v.tipo === 'rol').length, 14);
      assert.equal(vs.filter((v) => v.tipo === 'comando').length, tieneComandosPropios(PERFILES[clave]) ? 38 : 0);
      const permitidos = [PERFILES[clave].comandos.argumentos, PERFILES[clave].sustituciones.argumentosEnSkill].filter((x) => typeof x === 'string');
      for (const v of vs) assert.deepEqual(marcadoresSinResolver(v.contenido, { permitir: permitidos }), [], v.origen);
    });
  }
  test('validarMatriz sobre el disco: sin errores, y el total cuenta cada variante', () => {
    const r = validarMatriz(fuentes);
    assert.deepEqual(r.errores, []);
    assert.ok(r.total > 1000, `${r.total} variantes validadas`);
  });
  test('validarMatriz señala el archivo, el perfil y el motivo', () => {
    const rota = { ...fuentes, skills: [{ nombre: 'rota', texto: '---\nname: rota\ndescription: "d"\n---\n\nLee {{raiz-paquete}}/x y .claude/skills/y\n'.replace('{{raiz-paquete}}', '{{otra}}') }] };
    const r = validarMatriz(rota, ['codex']);
    assert.ok(r.errores.some((e) => /rota/.test(e) && /codex/.test(e) && /marcador sin resolver/.test(e)), r.errores.join('\n'));
  });
  test('el compatibility honesto de las fuentes sobrevive en todos los perfiles', () => {
    const conCompat = fuentes.skills.filter((s) => separarCabecera(s.texto).campos.has('compatibility'));
    assert.ok(conCompat.length >= 3);
    for (const clave of claves) for (const s of conCompat) {
      const dicho = (separarCabecera(s.texto).campos.get('compatibility') ?? '').replace(/^["']|["']$/g, '');
      const v = variantePorSkill(s.texto, PERFILES[clave], ctx);
      assert.ok(v.contenido.includes(dicho.slice(0, 60)), `${clave}/${s.nombre}: se perdió el compatibility`);
    }
  });
});

describe('CA-003-08: Claude Code lee sus comandos generados', () => {
  const carpeta = join(ROOT, 'anfitriones', 'claude', 'commands');
  test('anfitriones/claude/commands/ tiene los 38 comandos, sin marcadores, y las puertas de CI están al día', () => {
    assert.ok(existsSync(carpeta), 'falta anfitriones/claude/commands/ (node scripts/generar-anfitriones.mjs)');
    assert.deepEqual(readdirSync(carpeta).sort(), COMANDOS.map((n) => `${n}.md`).sort());
    for (const f of readdirSync(carpeta)) assert.doesNotMatch(readFileSync(join(carpeta, f), 'utf8'), /\{\{(argumentos|raiz-paquete)\}\}/, f);
    assert.deepEqual(divergenciasAnfitriones(ROOT), []);
  });
  test('plugin.json lee los comandos de ahí y sigue declarando skills y agentes', () => {
    const plugin = JSON.parse(leer('.claude-plugin/plugin.json'));
    assert.deepEqual(plugin.commands, ['./anfitriones/claude/commands/']);
    assert.deepEqual(plugin.skills, ['./skills/']);
  });
  test('el instalador genera los comandos de cada herramienta con el mismo generador (sin ramas por herramienta)', () => {
    assert.match(leer('cli/comandos/instalar.js'), /comandosPropios\(p, elegidos, todos, \{ conHooks: /);
    assert.match(leer('core/instalacion/plan-instalacion.js'), /varianteDeComando\(c\.nombre, c\.texto, perfil, \{ comandos: todos, modo: 'proyecto', \.\.\.nota \}\)/);
  });
  test('fragua ruta-paquete imprime la raíz del paquete (lo que usan las variantes sin variable propia)', async () => {
    const { spawnSync } = await import('node:child_process');
    const r = spawnSync(process.execPath, [join(ROOT, 'cli', 'index.js'), 'ruta-paquete'], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    // Con `/` también en Windows: las skills la usan dentro de comillas de guion, donde una barra invertida sería un escape
    assert.equal(r.stdout.trim(), ROOT.replace(/\\/g, '/').replace(/\/$/, ''));
  });
});

describe('referencias rotas conocidas (trinquete)', () => {
  test('cada comando de la lista sigue citado en la fuente sin existir; si se arregla la prosa hay que quitarlo de REFERENCIAS_ROTAS_CONOCIDAS', async () => {
    const { REFERENCIAS_ROTAS_CONOCIDAS } = await import('../core/enrutador/matriz.js');
    const prosa = [...fuentes.comandos, ...fuentes.skills, ...fuentes.agentes].map((f) => f.texto).join('\n') + readdirSync(join(ROOT, 'skills')).filter((d) => existsSync(join(ROOT, 'skills', d, 'CHECKLIST.md'))).map((d) => leer(`skills/${d}/CHECKLIST.md`)).join('\n');
    for (const c of REFERENCIAS_ROTAS_CONOCIDAS) {
      assert.ok(!COMANDOS.includes(c), `/${c} ya existe: quítalo de la lista`);
      assert.ok(prosa.includes(`/${c}`), `/${c} ya no se cita: quítalo de la lista`);
    }
    assert.equal(REFERENCIAS_ROTAS_CONOCIDAS.length, 0, 'la lista no crece: una referencia nueva a un comando inexistente es un error');
  });
});

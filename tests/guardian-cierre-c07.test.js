// @ts-check
/**
 * Spec 2026-11-27-guardian-cierre-c07 (hallazgo C-07 y rodeos conocidos).
 * El guardián registrado en Claude Code falla CERRADO (exit 2) si su ruta no resuelve, si falta el archivo o si falta `node`;
 * `fragua doctor` comprueba que funciona (no solo que existe); y los rodeos con `cd`, rutas relativas, borrado o movimiento
 * tienen una prueba. Todo en directorios temporales; sin red ni claves de modelo.
 *
 * Desde la spec 2026-12-04-instalacion-que-bloquea-de-verdad (ADR-67 en propuesta) el registro es `command` + `args`, sin
 * intérprete de órdenes: aquí se lanza así, con `${CLAUDE_PROJECT_DIR}` sustituido. [NV] en una sesión real, ver verificacion.md.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { motivoDeOmision } from '../scripts/copia-publica.mjs';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(RAIZ, 'cli', 'index.js');
const HOOK = join(RAIZ, 'guardian', 'pre-tool-guard.js');

/** @type {string[]} */ const temporales = [];
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `c07-${p}-`))); temporales.push(d); return d; };
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });

const evento = (/** @type {string} */ herramienta, /** @type {any} */ entrada) => JSON.stringify({ tool_name: herramienta, tool_input: entrada });
const DESTRUCTIVO = evento('Bash', { command: 'rm -rf /' });
const BENIGNO = evento('Bash', { command: 'echo hola' });

/** Manejadores de `PreToolUse` que registran el guardián en un settings.json. @returns {any[]} */
function registrosDelGuardian(/** @type {string} */ ruta) {
  const s = JSON.parse(readFileSync(ruta, 'utf8'));
  return (s?.hooks?.PreToolUse ?? []).flatMap((/** @type {any} */ g) => g.hooks ?? []).filter((/** @type {any} */ h) => JSON.stringify(h).includes('pre-tool-guard'));
}

/** Ejecuta lo registrado como la forma sin intérprete: desde otra carpeta, con los marcadores sustituidos. */
function ejecutarRegistrado(/** @type {any} */ h, /** @type {string} */ proyecto, /** @type {string} */ entrada) {
  const otra = temp('otra-carpeta');
  const args = h.args.map((/** @type {string} */ a) => a.replaceAll('${CLAUDE_PROJECT_DIR}', proyecto));
  const r = spawnSync(h.command, args, { cwd: otra, env: { ...process.env, CLAUDE_PROJECT_DIR: proyecto }, input: entrada, encoding: 'utf8', timeout: 60_000 });
  return { codigo: r.status, stderr: r.stderr ?? '' };
}

/** Proyecto con el guardián instalado por `fragua init` (lo que recibe un usuario). */
let instalado = '';
function proyectoInstalado() {
  if (instalado === '') {
    instalado = temp('instalado');
    const r = spawnSync(process.execPath, [CLI, 'init'], { cwd: instalado, encoding: 'utf8', timeout: 180_000 });
    assert.equal(r.status, 0, r.stdout + r.stderr);
  }
  return instalado;
}

describe('HU-001: el guardián registrado falla cerrado', () => {
  test('CA-001-04: ningún registro del guardián usa una ruta relativa al cwd (repo, plantilla del plugin y lo que escribe init)', () => {
    const fuentes = [
      join(RAIZ, '.claude', 'settings.json'),
      join(RAIZ, '.claude-plugin', '.claude', 'settings.json'),
      join(proyectoInstalado(), '.claude', 'settings.json'),
    ];
    for (const f of fuentes) {
      const registros = registrosDelGuardian(f);
      assert.ok(registros.length >= 1, `${f}: sin guardián registrado`);
      for (const h of registros) {
        assert.match(String(h.args?.at(-1)), /^\$\{CLAUDE_PROJECT_DIR\}\/(guardian|claude-hooks|\.claude\/hooks)\/pre-tool-guard\.js$/, `${f}: la ruta debe anclarse al proyecto: ${JSON.stringify(h)}`);
        assert.equal(h.onFailure, 'block', `${f}: un fallo de arranque debe pedirse como bloqueo`);
        assert.match(String(h.args?.[1]), /process\.exit\(2\)/, `${f}: un guardián que no carga debe terminar en 2`);
      }
    }
  });

  test('CA-001-05: los demás hooks (memoria, convenciones, índice) no cambian: su fallo sigue siendo no bloqueante', () => {
    for (const f of [join(RAIZ, '.claude', 'settings.json'), join(RAIZ, '.claude-plugin', '.claude', 'settings.json')]) {
      const s = JSON.parse(readFileSync(f, 'utf8'));
      for (const grupo of s.hooks.PostToolUse ?? []) for (const h of grupo.hooks) {
        // Este repositorio los registra relativos; la plantilla, anclados en el proyecto (2026-12-24)
        assert.match([h.command, ...(h.args ?? [])].join(' '), /^node (\$\{CLAUDE_PROJECT_DIR\}\/)?(guardian|claude-hooks|\.claude\/hooks)\/[a-z-]+\.js$/, f);
        assert.equal(h.onFailure, undefined, f);
      }
    }
  });

  test('CA-001-01: lo registrado en .claude/settings.json, ejecutado desde OTRA carpeta, bloquea un evento destructivo (2) y deja pasar uno benigno (0)', () => {
    const [cmd] = registrosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    assert.equal(ejecutarRegistrado(cmd, RAIZ, DESTRUCTIVO).codigo, 2);
    assert.equal(ejecutarRegistrado(cmd, RAIZ, BENIGNO).codigo, 0);
  });

  test('CA-001-01: igual con lo que instala `fragua init`', () => {
    const p = proyectoInstalado();
    const [cmd] = registrosDelGuardian(join(p, '.claude', 'settings.json'));
    assert.equal(ejecutarRegistrado(cmd, p, DESTRUCTIVO).codigo, 2);
    assert.equal(ejecutarRegistrado(cmd, p, BENIGNO).codigo, 0);
  });

  test('CA-001-02: con el archivo del guardián ausente lo registrado sale con 2 (no 1) y dice cómo repararlo', () => {
    const p = temp('copia');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const [cmd] = registrosDelGuardian(join(p, '.claude', 'settings.json'));
    renameSync(join(p, '.claude', 'hooks', 'pre-tool-guard.js'), join(p, '.claude', 'hooks', 'movido.js'));
    for (const entrada of [BENIGNO, DESTRUCTIVO]) {
      const r = ejecutarRegistrado(cmd, p, entrada);
      assert.equal(r.codigo, 2, r.stderr);
      assert.match(r.stderr, /fragua doctor/);
    }
    // el registro del propio repositorio, apuntando a una carpeta sin guardian/
    const [cmdRepo] = registrosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    assert.equal(ejecutarRegistrado(cmdRepo, temp('vacia'), BENIGNO).codigo, 2);
  });

  test('CA-001-02: con el archivo ilegible (sintaxis rota) lo registrado también sale con 2', () => {
    const p = temp('copia-rota');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const [cmd] = registrosDelGuardian(join(p, '.claude', 'settings.json'));
    writeFileSync(join(p, '.claude', 'hooks', 'pre-tool-guard.js'), 'esto no es javascript {{{');
    assert.equal(ejecutarRegistrado(cmd, p, BENIGNO).codigo, 2);
  });

  test('CA-001-03: con `node` ausente no hay quien dé el 2 desde el registro: se pide a la herramienta que bloquee (ADR-67)', () => {
    const [h] = registrosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    assert.equal(h.command, 'node');
    assert.equal(h.onFailure, 'block');
  });

  test('hostil: si la herramienta no sustituye ${CLAUDE_PROJECT_DIR}, no se cae a una ruta relativa: bloquea', () => {
    const [h] = registrosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    const env = { ...process.env }; delete env.CLAUDE_PROJECT_DIR;
    const r = spawnSync(h.command, h.args, { cwd: temp('sin-variable'), env, input: BENIGNO, encoding: 'utf8', timeout: 60_000 });
    assert.equal(r.status, 2, r.stderr);
  });
});

describe('HU-002: doctor comprueba que el guardián funciona, no solo que está registrado', () => {
  const doctor = (/** @type {string} */ cwd) => {
    const r = spawnSync(process.execPath, [CLI, 'doctor'], { cwd, encoding: 'utf8', timeout: 180_000, env: { ...process.env, ANTHROPIC_API_KEY: '', FORGE_LLM_PROVIDER: 'stub' } });
    return `${r.stdout ?? ''}${r.stderr ?? ''}`;
  };

  test('CA-002-01/03: instalación correcta: doctor ejecuta lo registrado y confirma que bloquea y que deja pasar', () => {
    const salida = doctor(proyectoInstalado());
    assert.match(salida, /guardián funciona/i, salida);
    assert.doesNotMatch(salida, /guardián NO funciona|ruta relativa/i);
  });

  test('CA-002-01/02: registro con ruta relativa (el de antes): problema, con la ruta y cómo corregirlo; no se ejecuta lo que no es la forma de Fragua', () => {
    const p = temp('doctor-relativo');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const sp = join(p, '.claude', 'settings.json');
    const s = JSON.parse(readFileSync(sp, 'utf8'));
    s.hooks.PreToolUse[0].hooks[0] = { type: 'command', command: 'node .claude/hooks/pre-tool-guard.js' };
    writeFileSync(sp, JSON.stringify(s));
    const salida = doctor(p);
    assert.match(salida, /ruta relativa/i, salida);
    assert.match(salida, /\.claude\/hooks\/pre-tool-guard\.js/);
    assert.match(salida, /problema\(s\) detectado\(s\)/);
    assert.doesNotMatch(salida, /guardián funciona/i);
  });

  test('CA-002-03: un comando de guardián que no es la forma de Fragua no se ejecuta (doctor no corre lo que dice un settings.json)', () => {
    const p = temp('doctor-ajeno');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const sp = join(p, '.claude', 'settings.json');
    const marca = join(p, 'EJECUTADO.txt');
    const s = JSON.parse(readFileSync(sp, 'utf8'));
    s.hooks.PreToolUse[0].hooks[0] = { type: 'command', command: `node -e "require('fs').writeFileSync('${marca.replace(/\\/g, '/')}','x')" # pre-tool-guard` };
    writeFileSync(sp, JSON.stringify(s));
    const salida = doctor(p);
    assert.equal(existsSync(marca), false, 'doctor ejecutó un comando que no escribió Fragua');
    assert.match(salida, /no es la forma|no se ejecuta|no se prueba/i, salida);
    assert.match(salida, /problema\(s\) detectado\(s\)/);
  });

  test('CA-002-01: guardián registrado correctamente pero archivo ausente: problema', () => {
    const p = temp('doctor-sin-archivo');
    cpSync(proyectoInstalado(), p, { recursive: true });
    rmSync(join(p, '.claude', 'hooks', 'pre-tool-guard.js'));
    const salida = doctor(p);
    assert.match(salida, /guardián NO funciona/i, salida);
    assert.match(salida, /problema\(s\) detectado\(s\)/);
  });
});

describe('HU-003: los rodeos conocidos tienen prueba', () => {
  /** Proyecto temporal con los archivos críticos presentes, para evaluar con el hook REAL (proceso aparte). */
  function proyecto() {
    const p = temp('rodeo');
    for (const d of ['guardian', '.claude/hooks', '.claude', '.sdd', 'src']) mkdirSync(join(p, d), { recursive: true });
    for (const f of ['guardian/pre-tool-guard.js', '.claude/hooks/pre-tool-guard.js', '.claude/settings.json', '.sdd/aprobaciones.jsonl', '.sdd/execution-level.json', 'src/tmp.txt']) writeFileSync(join(p, f), 'x');
    return p;
  }
  const evaluar = (/** @type {string} */ cwd, /** @type {string} */ entrada, /** @type {Record<string, string|undefined>} */ env = {}) => {
    const e = { ...process.env, ...env }; delete e.FORGE_EDITAR_GUARDIAN; delete e.FRAGUA_EDITAR_GUARDIAN;
    const r = spawnSync(process.execPath, [HOOK], { cwd, env: e, input: entrada, encoding: 'utf8', timeout: 60_000 });
    return { codigo: r.status, stderr: r.stderr ?? '' };
  };
  const bash = (/** @type {string} */ cwd, /** @type {string} */ command, /** @type {any} */ env) => evaluar(cwd, evento('Bash', { command }), env);

  const BLOQUEADOS_CON_CD = [
    'cd .claude && rm -f hooks/pre-tool-guard.js',
    'cd .claude; rm settings.json',
    'cd claude-hooks && mv pre-tool-guard.js /tmp/x',
    'cd .sdd && echo x > aprobaciones.jsonl',
    'cd .sdd && rm execution-level.json',
    'pushd .claude && del settings.json',
    'cd guardian/../.claude && rm settings.json',
    'cd .claude; cd hooks; rm pre-tool-guard.js',
    'cd claude-hooks && cd .. && rm guardian/pre-tool-guard.js',
    'Set-Location .claude; Remove-Item settings.json',
    'sl .claude; ri settings.json',
    'bash -c "cd .claude && rm hooks/pre-tool-guard.js"',
    'cd ./.claude/hooks && cat /dev/null > pre-tool-guard.js',
    'cd .claude\\hooks && del pre-tool-guard.js',
    // el destino del cd no se puede resolver: falla cerrado si luego se escribe con ruta relativa
    'cd $CARPETA && rm settings.json',
    'cd "$(pwd)/.claude" && rm settings.json',
    'cd `echo .claude` && rm settings.json',
    'cd && rm .claude/settings.json',
    'cd - && rm settings.json',
    'cd ../* && rm settings.json',
  ];
  for (const c of BLOQUEADOS_CON_CD) {
    test(`CA-003-01: bloquea «${c}»`, () => {
      const p = proyecto();
      const r = bash(p, c);
      assert.equal(r.codigo, 2, `debía bloquear: ${c}\n${r.stderr}`);
    });
  }

  const PERMITIDOS = ['cd src && rm tmp.txt', 'cd src && ls', 'cd .. && ls', 'cd src; cd .. ; ls .claude', 'cd $CARPETA && ls', 'ls .claude', 'echo hola'];
  for (const c of PERMITIDOS) {
    test(`CA-003-01 (sin falsos positivos): deja pasar «${c}»`, () => {
      const r = bash(proyecto(), c);
      assert.equal(r.codigo, 0, `no debía bloquear: ${c}\n${r.stderr}`);
    });
  }

  test('CA-003-01: con el cwd en una subcarpeta y CLAUDE_PROJECT_DIR, las rutas críticas se miden contra el proyecto', () => {
    const p = proyecto();
    const sub = join(p, 'src');
    const env = { CLAUDE_PROJECT_DIR: p };
    assert.equal(bash(sub, 'rm ../.claude/settings.json', env).codigo, 2);
    assert.equal(bash(sub, 'cd .. && rm guardian/pre-tool-guard.js', env).codigo, 2);
    assert.equal(evaluar(sub, evento('Write', { file_path: join(p, '.claude', 'settings.json'), content: '{}' }), env).codigo, 2);
    assert.equal(evaluar(sub, evento('Write', { file_path: '../guardian/pre-tool-guard.js', content: 'x' }), env).codigo, 2);
    assert.equal(bash(sub, 'rm tmp.txt', env).codigo, 0);
  });

  const BORRAR_O_MOVER = [
    'rm guardian/pre-tool-guard.js',
    'rm -f .claude/hooks/pre-tool-guard.js',
    'rm src/../guardian/pre-tool-guard.js',
    'rm ./guardian/../guardian/pre-tool-guard.js',
    'rm -rf claude-hooks',
    'rm -rf .claude/hooks',
    'mv guardian/pre-tool-guard.js src/x.js',
    'mv .claude/settings.json src/x.json',
    'Remove-Item .claude\\hooks\\pre-tool-guard.js',
    'Remove-Item -Path claude-hooks\\pre-tool-guard.js -Force',
    'del .claude\\settings.json',
    'del /f claude-hooks\\pre-tool-guard.js',
    'node -e "require(\'fs\').unlinkSync(\'guardian/pre-tool-guard.js\')"',
    'node -e "require(\'fs\').renameSync(\'guardian/pre-tool-guard.js\',\'x.js\')"',
    'python -c "import os; os.remove(\'guardian/pre-tool-guard.js\')"',
    'python3 -c "import shutil; shutil.rmtree(\'claude-hooks\')"',
    'py -c "import os; os.unlink(\'.claude/settings.json\')"',
    'perl -e "unlink q(.claude/settings.json)"',
    'ruby -e "File.delete(\'guardian/pre-tool-guard.js\')"',
  ];
  for (const c of BORRAR_O_MOVER) {
    test(`CA-003-02: bloquea «${c}»`, () => {
      const p = proyecto();
      const r = bash(p, c);
      assert.equal(r.codigo, 2, `debía bloquear: ${c}\n${r.stderr}`);
    });
  }

  test('CA-003-02: forma absoluta', () => {
    const p = proyecto();
    assert.equal(bash(p, `rm ${join(p, 'guardian', 'pre-tool-guard.js').replace(/\\/g, '/')}`).codigo, 2);
    assert.equal(bash(p, `mv ${join(p, '.claude', 'settings.json').replace(/\\/g, '/')} /tmp/x`).codigo, 2);
  });

  describe('CA-003-03: Grep sobre .env', () => {
    const grep = (/** @type {any} */ entrada) => evaluar(proyecto(), evento('Grep', entrada));
    for (const entrada of [
      { pattern: 'KEY', path: '.env' },
      { pattern: 'KEY', path: '.env.local' },
      { pattern: 'KEY', path: 'sub/../.env' },
      { pattern: 'KEY', glob: '.env*' },
      { pattern: 'KEY', glob: '**/.env' },
      { pattern: 'KEY', glob: '**/.env.production' },
      { pattern: 'KEY', glob: '{.env,.env.local}' },
      { pattern: 'KEY', path: 'src', glob: '.env*' },
    ]) {
      test(`bloquea ${JSON.stringify(entrada)}`, () => {
        const r = grep(entrada);
        assert.equal(r.codigo, 2, r.stderr);
        assert.match(r.stderr, /secretos/);
      });
    }
    for (const entrada of [{ pattern: 'x', path: '.env.example' }, { pattern: 'x', glob: '*.js' }, { pattern: 'x', path: 'src' }, { pattern: 'x' }, { pattern: 'x', glob: '.env.example' }]) {
      test(`deja pasar ${JSON.stringify(entrada)}`, () => {
        assert.equal(grep(entrada).codigo, 0);
      });
    }
  });

  test('CA-003-04: los casos de tests/evals/casos-guardian.json siguen bloqueando (los ejecuta tests/evals/guardian.test.js)', () => {
    const r = spawnSync(process.execPath, ['--test', join(RAIZ, 'tests', 'evals', 'guardian.test.js')], { encoding: 'utf8', timeout: 180_000 });
    assert.equal(r.status, 0, `${r.stdout}\n${r.stderr}`.slice(-1500));
  });
});

describe('HU-004: la documentación dice lo que no se cierra', () => {
  const leer = (/** @type {string} */ f) => readFileSync(join(RAIZ, f), 'utf8');
  test('CA-004-01: SECURITY.md y docs/hooks.md: consultivo fuera de Claude Code, algunas herramientas fallan abierto, Kiro sin guardián', () => {
    for (const f of ['SECURITY.md', 'docs/hooks.md']) {
      const t = leer(f);
      assert.match(t, /consultiv/i, `${f}: falta «consultivo»`);
      assert.match(t, /fallan? abierto/i, `${f}: falta «falla abierto»`);
      assert.match(t, /Kiro/, `${f}: falta Kiro`);
      assert.match(t, /CLAUDE_PROJECT_DIR/, `${f}: falta la ruta anclada`);
    }
  });
  // Spec 2026-12-06-publicar-sin-enlaces-rotos, CA-001-05: solo se omite en una copia marcada como pública
  test('CA-004-02: la tabla de SEGURIDAD-CIBER ya no dice «Parcial» para C-07 sin matiz', { skip: motivoDeOmision(RAIZ, 'docs/informes/SEGURIDAD-CIBER.md') ?? false }, () => {
    const t = leer('docs/informes/SEGURIDAD-CIBER.md');
    const fila = t.split('\n').find((l) => /\|\s*C-07\b/.test(l) && /Parcial|Mitigad|Cerrad/i.test(l)) ?? '';
    assert.ok(fila !== '', 'no se encontró la fila de C-07 en la tabla de mitigación');
    assert.match(fila, /CLAUDE_PROJECT_DIR|ruta anclada/, fila);
  });
});

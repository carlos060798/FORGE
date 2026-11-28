// @ts-check
/**
 * Spec 2026-11-27-guardian-cierre-c07 (hallazgo C-07 y rodeos conocidos).
 * El guardián registrado en Claude Code falla CERRADO (exit 2) si su ruta no resuelve, si falta el archivo o si falta `node`;
 * `fragua doctor` comprueba que funciona (no solo que existe); y los rodeos con `cd`, rutas relativas, borrado o movimiento
 * tienen una prueba. Todo en directorios temporales; sin red ni claves de modelo.
 *
 * El comando registrado lo ejecuta el intérprete de comandos de Claude Code (bash; en Windows, Git Bash). Si no hay `bash`
 * en el PATH las pruebas que lo ejecutan se saltan (y lo dicen): [NV] cómo lo interpreta cada anfitrión, ver verificacion.md.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(RAIZ, 'cli', 'index.js');
const HOOK = join(RAIZ, 'claude-hooks', 'pre-tool-guard.js');

/** @type {string[]} */ const temporales = [];
const temp = (/** @type {string} */ p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), `c07-${p}-`))); temporales.push(d); return d; };
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });

const HAY_BASH = (() => { try { return spawnSync('bash', ['-c', 'exit 0']).status === 0; } catch { return false; } })();
const conBash = { skip: HAY_BASH ? false : 'no hay bash en el PATH: no se puede ejecutar el comando registrado' };

const evento = (/** @type {string} */ herramienta, /** @type {any} */ entrada) => JSON.stringify({ tool_name: herramienta, tool_input: entrada });
const DESTRUCTIVO = evento('Bash', { command: 'rm -rf /' });
const BENIGNO = evento('Bash', { command: 'echo hola' });

/** Comandos que registra `PreToolUse` para el guardián en un settings.json. */
function comandosDelGuardian(/** @type {string} */ ruta) {
  const s = JSON.parse(readFileSync(ruta, 'utf8'));
  /** @type {string[]} */ const out = [];
  for (const grupo of s?.hooks?.PreToolUse ?? []) for (const h of grupo.hooks ?? []) if (String(h.command).includes('pre-tool-guard')) out.push(String(h.command));
  return out;
}

/** Ejecuta el comando registrado como lo haría el anfitrión: shell, desde otra carpeta, con CLAUDE_PROJECT_DIR. */
function ejecutarRegistrado(/** @type {string} */ comando, /** @type {string} */ proyecto, /** @type {string} */ entrada, /** @type {Record<string, string|undefined>} */ extraEnv = {}) {
  const otra = temp('otra-carpeta');
  const env = { ...process.env, CLAUDE_PROJECT_DIR: proyecto, ...extraEnv };
  const r = spawnSync('bash', ['-c', comando], { cwd: otra, env, input: entrada, encoding: 'utf8', timeout: 60_000 });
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
      const cmds = comandosDelGuardian(f);
      assert.ok(cmds.length >= 1, `${f}: sin guardián registrado`);
      for (const c of cmds) {
        assert.match(c, /"\$CLAUDE_PROJECT_DIR\/(claude-hooks|\.claude\/hooks)\/pre-tool-guard\.js"/, `${f}: la ruta debe anclarse al proyecto: ${c}`);
        assert.doesNotMatch(c, /^\s*node\s+(?!")/, `${f}: ruta relativa al cwd: ${c}`);
        assert.match(c, /exit 2/, `${f}: un fallo de arranque debe equivaler a bloquear (exit 2): ${c}`);
      }
    }
  });

  test('CA-001-05: los demás hooks (memoria, convenciones, índice) no cambian: su fallo sigue siendo no bloqueante', () => {
    for (const f of [join(RAIZ, '.claude', 'settings.json'), join(RAIZ, '.claude-plugin', '.claude', 'settings.json')]) {
      const s = JSON.parse(readFileSync(f, 'utf8'));
      for (const grupo of s.hooks.PostToolUse ?? []) for (const h of grupo.hooks) {
        assert.match(h.command, /^node (claude-hooks|\.claude\/hooks)\/[a-z-]+\.js$/, `${f}: ${h.command}`);
      }
    }
  });

  test('CA-001-01: el comando de .claude/settings.json, ejecutado desde OTRA carpeta, bloquea un evento destructivo (2) y deja pasar uno benigno (0)', conBash, () => {
    const [cmd] = comandosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    assert.equal(ejecutarRegistrado(cmd, RAIZ, DESTRUCTIVO).codigo, 2);
    assert.equal(ejecutarRegistrado(cmd, RAIZ, BENIGNO).codigo, 0);
  });

  test('CA-001-01: igual con lo que instala `fragua init` (plantilla del plugin reescrita)', conBash, () => {
    const p = proyectoInstalado();
    const [cmd] = comandosDelGuardian(join(p, '.claude', 'settings.json'));
    assert.equal(ejecutarRegistrado(cmd, p, DESTRUCTIVO).codigo, 2);
    assert.equal(ejecutarRegistrado(cmd, p, BENIGNO).codigo, 0);
  });

  test('CA-001-02: con el archivo del guardián ausente el comando registrado sale con 2 (no 1) y dice cómo repararlo', conBash, () => {
    const p = temp('copia');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const [cmd] = comandosDelGuardian(join(p, '.claude', 'settings.json'));
    renameSync(join(p, '.claude', 'hooks', 'pre-tool-guard.js'), join(p, '.claude', 'hooks', 'movido.js'));
    for (const entrada of [BENIGNO, DESTRUCTIVO]) {
      const r = ejecutarRegistrado(cmd, p, entrada);
      assert.equal(r.codigo, 2, r.stderr);
      assert.match(r.stderr, /fragua doctor/);
    }
    // el registro del propio repositorio, apuntando a una carpeta sin claude-hooks/
    const [cmdRepo] = comandosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    assert.equal(ejecutarRegistrado(cmdRepo, temp('vacia'), BENIGNO).codigo, 2);
  });

  test('CA-001-02: con el archivo ilegible (sintaxis rota) el comando también sale con 2', conBash, () => {
    const p = temp('copia-rota');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const [cmd] = comandosDelGuardian(join(p, '.claude', 'settings.json'));
    writeFileSync(join(p, '.claude', 'hooks', 'pre-tool-guard.js'), 'esto no es javascript {{{');
    assert.equal(ejecutarRegistrado(cmd, p, BENIGNO).codigo, 2);
  });

  test('CA-001-03: con `node` ausente del PATH el comando sale con 2 (no 127)', conBash, () => {
    const [cmd] = comandosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    // El PATH se vacía DENTRO del shell (si se vaciara al lanzarlo, ni bash se encontraría): node no se resuelve y el código sería 127
    const sinNode = ejecutarRegistrado(`PATH=/ruta/que/no/existe; ${cmd}`, RAIZ, BENIGNO);
    assert.equal(sinNode.codigo, 2, sinNode.stderr);
    assert.match(sinNode.stderr, /fragua doctor/);
    // y el mismo comando sin vaciar el PATH sí deja pasar (la prueba no da 2 por otra causa)
    assert.equal(ejecutarRegistrado(cmd, RAIZ, BENIGNO).codigo, 0);
  });

  test('hostil: sin CLAUDE_PROJECT_DIR (el anfitrión no la define) no se cae a una ruta relativa: bloquea', conBash, () => {
    const [cmd] = comandosDelGuardian(join(RAIZ, '.claude', 'settings.json'));
    const otra = temp('sin-variable');
    const env = { ...process.env }; delete env.CLAUDE_PROJECT_DIR;
    const r = spawnSync('bash', ['-c', cmd], { cwd: otra, env, input: BENIGNO, encoding: 'utf8', timeout: 60_000 });
    assert.equal(r.status, 2, r.stderr);
  });
});

describe('HU-002: doctor comprueba que el guardián funciona, no solo que está registrado', () => {
  const doctor = (/** @type {string} */ cwd) => {
    const r = spawnSync(process.execPath, [CLI, 'doctor'], { cwd, encoding: 'utf8', timeout: 180_000, env: { ...process.env, ANTHROPIC_API_KEY: '', FORGE_LLM_PROVIDER: 'stub' } });
    return `${r.stdout ?? ''}${r.stderr ?? ''}`;
  };

  test('CA-002-01/03: instalación correcta: doctor ejecuta el comando y confirma que bloquea y que deja pasar', conBash, () => {
    const salida = doctor(proyectoInstalado());
    assert.match(salida, /guardián funciona/i, salida);
    assert.doesNotMatch(salida, /guardián NO funciona|ruta relativa/i);
  });

  test('CA-002-01/02: registro con ruta relativa (el de antes): problema, con la ruta y cómo corregirlo; no se ejecuta lo que no es la forma de Fragua', () => {
    const p = temp('doctor-relativo');
    cpSync(proyectoInstalado(), p, { recursive: true });
    const sp = join(p, '.claude', 'settings.json');
    const s = JSON.parse(readFileSync(sp, 'utf8'));
    s.hooks.PreToolUse[0].hooks[0].command = 'node .claude/hooks/pre-tool-guard.js';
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
    s.hooks.PreToolUse[0].hooks[0].command = `node -e "require('fs').writeFileSync('${marca.replace(/\\/g, '/')}','x')" # pre-tool-guard`;
    writeFileSync(sp, JSON.stringify(s));
    const salida = doctor(p);
    assert.equal(existsSync(marca), false, 'doctor ejecutó un comando que no escribió Fragua');
    assert.match(salida, /no es la forma|no se ejecuta|no se prueba/i, salida);
    assert.match(salida, /problema\(s\) detectado\(s\)/);
  });

  test('CA-002-01: guardián registrado correctamente pero archivo ausente: problema', conBash, () => {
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
    for (const d of ['claude-hooks', '.claude/hooks', '.claude', '.sdd', 'src']) mkdirSync(join(p, d), { recursive: true });
    for (const f of ['claude-hooks/pre-tool-guard.js', '.claude/hooks/pre-tool-guard.js', '.claude/settings.json', '.sdd/aprobaciones.jsonl', '.sdd/execution-level.json', 'src/tmp.txt']) writeFileSync(join(p, f), 'x');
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
    'cd claude-hooks/../.claude && rm settings.json',
    'cd .claude; cd hooks; rm pre-tool-guard.js',
    'cd claude-hooks && cd .. && rm claude-hooks/pre-tool-guard.js',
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
    assert.equal(bash(sub, 'cd .. && rm claude-hooks/pre-tool-guard.js', env).codigo, 2);
    assert.equal(evaluar(sub, evento('Write', { file_path: join(p, '.claude', 'settings.json'), content: '{}' }), env).codigo, 2);
    assert.equal(evaluar(sub, evento('Write', { file_path: '../claude-hooks/pre-tool-guard.js', content: 'x' }), env).codigo, 2);
    assert.equal(bash(sub, 'rm tmp.txt', env).codigo, 0);
  });

  const BORRAR_O_MOVER = [
    'rm claude-hooks/pre-tool-guard.js',
    'rm -f .claude/hooks/pre-tool-guard.js',
    'rm src/../claude-hooks/pre-tool-guard.js',
    'rm ./claude-hooks/../claude-hooks/pre-tool-guard.js',
    'rm -rf claude-hooks',
    'rm -rf .claude/hooks',
    'mv claude-hooks/pre-tool-guard.js src/x.js',
    'mv .claude/settings.json src/x.json',
    'Remove-Item .claude\\hooks\\pre-tool-guard.js',
    'Remove-Item -Path claude-hooks\\pre-tool-guard.js -Force',
    'del .claude\\settings.json',
    'del /f claude-hooks\\pre-tool-guard.js',
    'node -e "require(\'fs\').unlinkSync(\'claude-hooks/pre-tool-guard.js\')"',
    'node -e "require(\'fs\').renameSync(\'claude-hooks/pre-tool-guard.js\',\'x.js\')"',
    'python -c "import os; os.remove(\'claude-hooks/pre-tool-guard.js\')"',
    'python3 -c "import shutil; shutil.rmtree(\'claude-hooks\')"',
    'py -c "import os; os.unlink(\'.claude/settings.json\')"',
    'perl -e "unlink q(.claude/settings.json)"',
    'ruby -e "File.delete(\'claude-hooks/pre-tool-guard.js\')"',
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
    assert.equal(bash(p, `rm ${join(p, 'claude-hooks', 'pre-tool-guard.js').replace(/\\/g, '/')}`).codigo, 2);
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
  test('CA-004-02: la tabla de SEGURIDAD-CIBER ya no dice «Parcial» para C-07 sin matiz', () => {
    const t = leer('docs/informes/SEGURIDAD-CIBER.md');
    const fila = t.split('\n').find((l) => /\|\s*C-07\b/.test(l) && /Parcial|Mitigad|Cerrad/i.test(l)) ?? '';
    assert.ok(fila !== '', 'no se encontró la fila de C-07 en la tabla de mitigación');
    assert.match(fila, /CLAUDE_PROJECT_DIR|ruta anclada/, fila);
  });
});

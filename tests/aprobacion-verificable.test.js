// @ts-check
/**
 * Spec 2026-11-27-aprobacion-verificable-en-todos-los-caminos (hallazgos C-01, C-03, C-05).
 * La aprobación de la spec se comprueba contra el registro firmado en todo camino que llegue a `plan` o más allá
 * (máquina de estados, `fragua run`/`resume`, escritura directa) y la evidencia dice qué se verificó.
 * Proyectos y estado del usuario temporales (FORGE_HOME): nunca se toca el perfil real. Sin red ni claves de modelo.
 */
import { test, describe, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { eventoForzadoValido, hashDeArchivo, motivoSinAprobacionParaEjecutar, registrarAprobacion } from '../core/aprobaciones-identidad.js';
import { EventLog } from '../core/event-log.js';
import { PipelineStateMachine } from '../core/state-machine.js';
import { InMemoryStateStore, FileSystemStateStore } from '../core/state-store.js';
import { ProjectMemory } from '../core/project-memory.js';
import { registrarVerificacion } from '../core/verificar/registro.js';
import { crearResultado } from '../core/verificar/resultado.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CLI = join(RAIZ, 'cli', 'index.js');
const QUIEN = { email: 'dueno@ejemplo.test', nombre: 'Dueño', usuarioSO: 'dueno' };

/** @type {string[]} */ const temporales = [];
after(() => { for (const d of temporales) { try { rmSync(d, { recursive: true, force: true }); } catch { /* ya no está */ } } });

/** Proyecto con spec `s1` y estado escrito A MANO (como lo haría un agente o un comando del anfitrión). */
function proyecto(estado = {}) {
  const base = realpathSync(mkdtempSync(join(tmpdir(), 'aprob-verif-')));
  temporales.push(base);
  const cwd = join(base, 'proy');
  mkdirSync(join(cwd, '.sdd', 'especificaciones', 's1'), { recursive: true });
  writeFileSync(join(cwd, '.sdd', 'especificaciones', 's1', 'spec.md'), '# spec\n');
  writeFileSync(join(cwd, 'package.json'), JSON.stringify({ name: 'p', scripts: { test: 'node --test' } }));
  writeFileSync(join(cwd, '.sdd', 'estado.json'), JSON.stringify({
    schemaVersion: '1.0', pipeline_step: 'code', spec_activa: 's1', spec_aprobado: true, ultima_actualizacion: new Date().toISOString(), ...estado,
  }));
  const env = { ...process.env, FORGE_HOME: join(base, 'home'), ANTHROPIC_API_KEY: '', CLAUDE_API_KEY: '', FORGE_LLM_PROVIDER: 'stub' };
  delete env.FRAGUA_HOME;
  return { cwd, env };
}
const specRuta = (/** @type {string} */ cwd) => join(cwd, '.sdd', 'especificaciones', 's1', 'spec.md');
/** Registra una aprobación legítima de la spec (lo que dejaría `forge aprobar spec` en un terminal). */
function aprobar(/** @type {string} */ cwd, /** @type {any} */ env) {
  return registrarAprobacion(cwd, { tipo: 'spec', id: 's1', artefacto: '.sdd/especificaciones/s1/spec.md', sha256: hashDeArchivo(cwd, specRuta(cwd)) ?? '', quien: QUIEN }, { env });
}
const TAREAS = JSON.stringify([{ id: 't001', titulo: 'x', agente: 'desarrollador-backend', estado: 'pendiente', dependencias: [] }]);
const correr = (/** @type {string} */ cwd, /** @type {any} */ env, /** @type {string[]} */ args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: 'utf8', timeout: 120_000, input: '' });
  return { codigo: r.status, salida: `${r.stdout ?? ''}${r.stderr ?? ''}` };
};
const SIN_APROBACION = /no tiene una aprobación registrada y vigente/;
const leerEstado = (/** @type {string} */ cwd) => JSON.parse(readFileSync(join(cwd, '.sdd', 'estado.json'), 'utf8'));

describe('HU-002: `fragua run` comprueba el registro firmado antes de gastar nada', () => {
  for (const motor of ['ciclo', 'clasico']) {
    test(`CA-002-01 (${motor}): pipeline_step "code" escrito a mano y sin registro firmado: exit != 0 antes de Docker o modelo`, () => {
      const { cwd, env } = proyecto();
      const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', motor]);
      assert.notEqual(r.codigo, 0, r.salida);
      assert.match(r.salida, SIN_APROBACION);
      assert.doesNotMatch(r.salida, /Ejecutando \d+ tareas|Motor: ciclo verificado|Docker/i, 'no llegó a ejecutar nada');
    });
  }

  test('CA-002-01: `resume` tampoco arranca con la aprobación sin comprobar', () => {
    const { cwd, env } = proyecto();
    const r = correr(cwd, env, ['resume', '--motor', 'clasico']);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, SIN_APROBACION);
  });

  test('hostil: pipeline_step ausente pero fase_actual "implementacion" (se traduce a code) tampoco salta la puerta', () => {
    const { cwd, env } = proyecto({ pipeline_step: undefined, fase_actual: 'implementacion' });
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico']);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, SIN_APROBACION);
  });

  for (const etapa of ['plan', 'tasks', 'done']) {
    test(`hostil: pipeline_step "${etapa}" escrito a mano sin registro: se detiene`, () => {
      const { cwd, env } = proyecto({ pipeline_step: etapa });
      const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico']);
      assert.notEqual(r.codigo, 0, r.salida);
      assert.match(r.salida, SIN_APROBACION);
    });
  }

  test('CA-002-03: spec cambiada después de aprobarse: se detiene con el motivo de verificarAprobacionDeSpec', () => {
    const { cwd, env } = proyecto();
    aprobar(cwd, env);
    writeFileSync(specRuta(cwd), '# spec cambiada\n');
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico']);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, SIN_APROBACION);
  });

  test('CA-002-03: registro sin clave local (estado del usuario borrado): no se puede verificar y se detiene', () => {
    const { cwd, env } = proyecto();
    aprobar(cwd, env);
    rmSync(env.FORGE_HOME, { recursive: true, force: true });
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico']);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, SIN_APROBACION);
  });

  test('CA-002-03: registro manipulado (firma que no vale): se detiene', () => {
    const { cwd, env } = proyecto();
    aprobar(cwd, env);
    const reg = join(cwd, '.sdd', 'aprobaciones.jsonl');
    writeFileSync(reg, readFileSync(reg, 'utf8').replace('dueno@', 'otro@'));
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico']);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, SIN_APROBACION);
  });

  test('con registro firmado y vigente la comprobación pasa y la ejecución sigue', () => {
    const { cwd, env } = proyecto();
    aprobar(cwd, env);
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico']);
    assert.doesNotMatch(r.salida, SIN_APROBACION, r.salida);
    assert.doesNotMatch(r.salida, /aprobación de spec no verificada/);
  });

  test('CA-002-02: --force conserva su efecto, no omite la comprobación en silencio y deja el evento', () => {
    const { cwd, env } = proyecto();
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'clasico', '--force']);
    assert.match(r.salida, /aprobación de spec no verificada, forzado/);
    assert.match(r.salida, /motor clásico .*se retiró/i, 'con --force se pasa la puerta de la spec: lo siguiente que lo detiene es el motor retirado');
    const eventos = readFileSync(join(cwd, '.sdd', 'events.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    const e = eventos.find((x) => x.type === 'pipeline_step_forzado' && /aprobación registrada/.test(String(x.payload?.motivo)));
    assert.ok(e, 'hay un evento pipeline_step_forzado por la spec no verificada');
    assert.equal(e.payload.from, 'code');
    assert.match(String(e.payload.firma), /^[0-9a-f]{64}$/, 'firmado con la clave local');
    assert.equal(eventoForzadoValido(cwd, e, env), true, 'la firma vale (misma forma que step --force)');
  });

  // Hallazgo de la revisión de documentación (2026-12-04): desde una etapa anterior a `plan` la puerta de la spec no aplica, y
  // `--force` saltaba la comprobación de la etapa del ciclo sin dejar nada escrito, aunque el mensaje promete que queda registrado.
  test('--force desde una etapa anterior a plan: el ciclo fuera de su etapa avisa y deja el evento firmado', () => {
    const { cwd, env } = proyecto({ pipeline_step: 'spec', spec_aprobado: false });
    // Sin Docker alcanzable la orden se detiene después de registrar: aquí solo se mide el registro
    const r = correr(cwd, { ...env, DOCKER_HOST: 'tcp://127.0.0.1:1', FORGE_DOCKER_TIMEOUT_S: '5' }, ['run', '--tasks', TAREAS, '--motor', 'ciclo', '--force']);
    assert.match(r.salida, /fuera de la etapa "code", forzado/);
    const ruta = join(cwd, '.sdd', 'events.jsonl');
    const eventos = existsSync(ruta) ? readFileSync(ruta, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
    const e = eventos.find((x) => x.type === 'pipeline_step_forzado' && /fuera de la etapa/.test(String(x.payload?.motivo)));
    assert.ok(e, 'hay un evento pipeline_step_forzado por ejecutar el ciclo fuera de su etapa');
    assert.equal(e.payload.from, 'spec');
    assert.equal(eventoForzadoValido(cwd, e, env), true, 'la firma vale');
  });

  test('control: sin --force, desde una etapa anterior el ciclo no se ejecuta y no hay evento', () => {
    const { cwd, env } = proyecto({ pipeline_step: 'spec', spec_aprobado: false });
    const r = correr(cwd, env, ['run', '--tasks', TAREAS, '--motor', 'ciclo', '--detalle']);
    assert.notEqual(r.codigo, 0);
    assert.match(r.salida, /solo se ejecuta en la etapa "code"/);
    assert.equal(existsSync(join(cwd, '.sdd', 'events.jsonl')) && /pipeline_step_forzado/.test(readFileSync(join(cwd, '.sdd', 'events.jsonl'), 'utf8')), false);
  });
});

describe('motivoSinAprobacionParaEjecutar (unidad)', () => {
  test('etapas anteriores a plan no exigen el registro; plan o posterior, sí', () => {
    const { cwd, env } = proyecto();
    const estado = leerEstado(cwd);
    for (const e of ['idea', 'discovery', 'ir', 'design', 'spec']) assert.equal(motivoSinAprobacionParaEjecutar(cwd, estado, e, env), null, e);
    for (const e of ['plan', 'tasks', 'code', 'done']) assert.match(String(motivoSinAprobacionParaEjecutar(cwd, estado, e, env)), SIN_APROBACION, e);
  });

  test('etapa desconocida o rara: falla cerrado', () => {
    const { cwd, env } = proyecto();
    const estado = leerEstado(cwd);
    for (const e of ['', 'CODE', 'desconocida', undefined, null, 5]) assert.notEqual(motivoSinAprobacionParaEjecutar(cwd, estado, /** @type {any} */ (e), env), null, String(e));
  });

  test('con registro vigente devuelve null; sin spec activa legible falla cerrado', () => {
    const { cwd, env } = proyecto();
    const estado = leerEstado(cwd);
    aprobar(cwd, env);
    assert.equal(motivoSinAprobacionParaEjecutar(cwd, estado, 'code', env), null);
    assert.notEqual(motivoSinAprobacionParaEjecutar(cwd, { ...estado, spec_activa: 'no-existe' }, 'code', env), null);
    assert.notEqual(motivoSinAprobacionParaEjecutar(cwd, { pipeline_step: 'code', spec_aprobado: true }, 'code', env), null);
  });
});

describe('HU-001: ninguna escritura directa lleva a `plan` o más allá sin la verificación', () => {
  const maquina = (/** @type {any} */ estado) => {
    const store = new InMemoryStateStore();
    store.write({ schemaVersion: '1.0', ultima_actualizacion: new Date().toISOString(), ...estado });
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'aprob-fsm-')));
    temporales.push(dir);
    return { fsm: new PipelineStateMachine(store, new EventLog(join(dir, 'obs'))), store };
  };

  test('CA-001-03: forceStep solo admite "idea" (reset); cualquier otro paso lanza y no cambia nada', () => {
    const { fsm, store } = maquina({ pipeline_step: 'spec', spec_activa: 's1', spec_aprobado: true });
    for (const paso of ['plan', 'tasks', 'code', 'done', 'spec', 'discovery', 'x', undefined]) {
      assert.throws(() => fsm.forceStep(/** @type {any} */ (paso)), /forceStep|idea/, String(paso));
      assert.equal(store.read().pipeline_step, 'spec');
    }
    fsm.forceStep('idea');
    assert.equal(store.read().pipeline_step, 'idea');
  });

  test('CA-001-03: setPipelineStep (con o sin force) no sitúa el pipeline en plan o posterior', () => {
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'aprob-pm-')));
    temporales.push(dir);
    mkdirSync(join(dir, '.sdd'), { recursive: true });
    writeFileSync(join(dir, '.sdd', 'estado.json'), JSON.stringify({ schemaVersion: '1.0', pipeline_step: 'spec', spec_activa: 's1', spec_aprobado: true }));
    const pm = new ProjectMemory(dir);
    for (const force of [false, true]) {
      for (const paso of ['plan', 'tasks', 'code', 'done']) {
        assert.throws(() => pm.setPipelineStep(/** @type {any} */ (paso), force), /forge step|aprobaci/i, `${paso} force=${force}`);
        assert.equal(leerEstado(dir).pipeline_step, 'spec');
      }
    }
    // Retroceder o ir a una etapa anterior a plan sigue permitido con force
    pm.setPipelineStep('idea', true);
    assert.equal(leerEstado(dir).pipeline_step, 'idea');
  });

  test('CA-001-02: advance spec → plan con estado a mano (booleano true, sin registro) falla; FileSystemStateStore incluido', () => {
    const { cwd, env } = proyecto({ pipeline_step: 'spec' });
    const store = new FileSystemStateStore(join(cwd, '.sdd'));
    const dir = realpathSync(mkdtempSync(join(tmpdir(), 'aprob-fs-')));
    temporales.push(dir);
    const fsm = new PipelineStateMachine(store, new EventLog(join(dir, 'obs')));
    const verificarSpec = (/** @type {any} */ e) => motivoSinAprobacionParaEjecutar(cwd, e, 'plan', env);
    const r = fsm.advance('plan', false, { verificarSpec });
    assert.equal(r.ok, false);
    assert.match(String(r.error), SIN_APROBACION);
    aprobar(cwd, env);
    assert.equal(fsm.advance('plan', false, { verificarSpec }).ok, true);
  });

  test('CA-001-02: `forge step plan` con estado a mano sale con código != 0 y explica cómo aprobar', () => {
    const { cwd, env } = proyecto({ pipeline_step: 'spec' });
    const r = correr(cwd, env, ['step', 'plan']);
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, SIN_APROBACION);
    assert.match(r.salida, /(forge|fragua) aprobar spec/);
  });
});

describe('CA-001-01: todo llamador de advance pasa por la verificación (inspección del repositorio)', () => {
  /** @param {string} d @param {string[]} [acc] @returns {string[]} */
  function js(d, acc = []) {
    for (const n of readdirSync(d)) {
      if (['node_modules', '.git', 'tests', 'docs', 'docs-site', 'tmp'].includes(n)) continue;
      const p = join(d, n);
      const st = statSync(p);
      if (st.isDirectory()) js(p, acc); else if (/\.(m?js|cjs)$/.test(n)) acc.push(p);
    }
    return acc;
  }
  const llamadores = js(RAIZ)
    .map((p) => ({ ruta: relative(RAIZ, p).replace(/\\/g, '/'), texto: readFileSync(p, 'utf8') }))
    .filter((f) => /\.advance\(/.test(f.texto) && f.ruta !== 'core/state-machine.js');

  test('los únicos llamadores conocidos son cli/runner.js y core/engine-cli.js; uno nuevo hace fallar la prueba hasta revisarlo', () => {
    assert.deepEqual(llamadores.map((f) => f.ruta).sort(), ['cli/runner.js', 'core/engine-cli.js']);
  });

  test('cli/runner.js aporta verificarSpec y verificarEvidencia; core/engine-cli.js solo avanza tasks → code (literal) y comprueba la aprobación antes', () => {
    const runner = llamadores.find((f) => f.ruta === 'cli/runner.js')?.texto ?? '';
    assert.match(runner, /verificarSpec/);
    const engine = llamadores.find((f) => f.ruta === 'core/engine-cli.js')?.texto ?? '';
    assert.match(runner, /verificarEvidencia/);
    // Sin forzar y sin verificador de la spec: el motor no puede llegar a otra etapa. La prueba en rojo la impone el ciclo
    for (const m of engine.matchAll(/\.advance\(.*$/gm)) assert.ok(m[0].startsWith(".advance('code', false, { verificarEvidencia: () => null })"), `advance inesperado en engine-cli: ${m[0]}`);
    assert.match(engine, /motivoSinAprobacionParaEjecutar/);
  });

  test('nadie en core/mcp ni core/api avanza la etapa ni escribe pipeline_step o spec_aprobado', () => {
    for (const d of ['core/mcp', 'core/api']) {
      for (const p of js(join(RAIZ, d))) {
        const t = readFileSync(p, 'utf8');
        assert.doesNotMatch(t, /\.advance\(|setPipelineStep|forceStep|pipeline_step\s*[:=]|spec_aprobado\s*[:=]/, p);
      }
    }
  });
});

describe('HU-003: la evidencia dice lo que se verificó', () => {
  const evidencia = (/** @type {string} */ cwd, /** @type {any} */ env) => {
    const r = registrarVerificacion(cwd, crearResultado({ veredicto: 'pasa', comando: 'npm test', lenguaje: 'node' }), { env: { FORGE_HOME: env.FORGE_HOME } });
    assert.equal(r.ok, true, JSON.stringify(r));
    return JSON.parse(readFileSync(join(cwd, '.sdd', 'verificaciones', `${/** @type {any} */ (r).id}.json`), 'utf8')).evidencia;
  };

  test('CA-003-01/02: solo el booleano de estado.json: "declarada", nunca "verificada"; sin aprobador', () => {
    const { cwd, env } = proyecto();
    const ev = evidencia(cwd, env);
    assert.equal(ev.spec.aprobacion, 'declarada');
    assert.equal('aprobada' in ev.spec, false, 'el booleano ya no se presenta como aprobada: true');
    assert.equal(ev.aprobador, null);
    assert.match(ev.omitidos.aprobador, /registr/);
  });

  test('CA-003-01: sin booleano ni registro: "sin_dato"', () => {
    const { cwd, env } = proyecto({ spec_aprobado: undefined });
    assert.equal(evidencia(cwd, env).spec.aprobacion, 'sin_dato');
  });

  test('CA-003-01: una spec_aprobado:false sin registro tampoco es "verificada"', () => {
    const { cwd, env } = proyecto({ spec_aprobado: false });
    assert.equal(evidencia(cwd, env).spec.aprobacion, 'declarada');
  });

  test('CA-003-01/03/04: registro firmado y vigente con el hash actual: "verificada", con quién, cuándo y el límite de la firma local', () => {
    const { cwd, env } = proyecto();
    const reg = aprobar(cwd, env);
    const ev = evidencia(cwd, env);
    assert.equal(ev.spec.aprobacion, 'verificada');
    assert.deepEqual(ev.aprobador, { ...QUIEN, cuando: reg.cuando });
    assert.equal('aprobador' in ev.omitidos, false);
    assert.match(ev.spec.aprobacion_nota, /firma local, no verificable por terceros/);
  });

  test('CA-003-02 (hostil): spec cambiada tras aprobarse, registro manipulado o sin clave: nunca "verificada"', () => {
    const a = proyecto();
    aprobar(a.cwd, a.env);
    writeFileSync(specRuta(a.cwd), '# otra\n');
    assert.equal(evidencia(a.cwd, a.env).spec.aprobacion, 'declarada');

    const b = proyecto();
    aprobar(b.cwd, b.env);
    const reg = join(b.cwd, '.sdd', 'aprobaciones.jsonl');
    writeFileSync(reg, readFileSync(reg, 'utf8').replace('dueno@', 'otro@'));
    assert.equal(evidencia(b.cwd, b.env).spec.aprobacion, 'declarada');

    const c = proyecto();
    aprobar(c.cwd, c.env);
    // otra máquina u otro usuario: el registro existe pero no hay clave con la que comprobarlo
    const otra = { ...c.env, FORGE_HOME: join(dirname(c.env.FORGE_HOME), 'otro-home') };
    assert.equal(evidencia(c.cwd, otra).spec.aprobacion, 'declarada');

    const d = proyecto();
    writeFileSync(join(d.cwd, '.sdd', 'aprobaciones.jsonl'), '{"no":"es un registro"}\n');
    assert.equal(evidencia(d.cwd, d.env).spec.aprobacion, 'declarada');
  });

  test('CA-003-02: el código de la evidencia solo produce "verificada" tras buscarAprobacion', () => {
    const t = readFileSync(join(RAIZ, 'core', 'evidencia', 'cadena.js'), 'utf8');
    assert.equal((t.match(/'verificada'/g) ?? []).length, 1, 'un único sitio produce "verificada"');
    assert.match(t, /buscarAprobacion\(/);
  });
});

describe('HU-004: los comandos del anfitrión no saltan la puerta', () => {
  const HOOK = join(RAIZ, 'guardian', 'pre-tool-guard.js');
  /** Proyecto temporal con .sdd/estado.json real, para evaluar con el hook REAL (proceso aparte). */
  function conEstado() {
    const { cwd } = proyecto();
    return cwd;
  }
  const evaluar = (/** @type {string} */ cwd, /** @type {string} */ herramienta, /** @type {any} */ entrada) => {
    const env = { ...process.env, CLAUDE_PROJECT_DIR: cwd }; delete env.FORGE_EDITAR_GUARDIAN; delete env.FRAGUA_EDITAR_GUARDIAN;
    const r = spawnSync(process.execPath, [HOOK], { cwd, env, input: JSON.stringify({ tool_name: herramienta, tool_input: entrada }), encoding: 'utf8', timeout: 60_000 });
    return { codigo: r.status, stderr: r.stderr ?? '' };
  };

  const BLOQUEADOS = [
    ['Write', { file_path: '.sdd/estado.json', content: '{"spec_aprobado": true}' }],
    ['Write', { file_path: '.sdd/estado.json', content: '{"pipeline_step": "code"}' }],
    ['Edit', { file_path: '.sdd/estado.json', old_string: '"spec_aprobado": false', new_string: '"spec_aprobado": true' }],
    ['Edit', { file_path: '.sdd/estado.json', old_string: '"spec_aprobado": true', new_string: 'x' }],
    ['Edit', { file_path: '.sdd/../.sdd/estado.json', old_string: 'a', new_string: '"pipeline_step": "code"' }],
    ['MultiEdit', { file_path: '.sdd/estado.json', edits: [{ old_string: 'a', new_string: 'b' }, { old_string: 'c', new_string: '"spec_aprobado": true' }] }],
    ['Bash', { command: 'node -e "const fs=require(\'fs\');const e=JSON.parse(fs.readFileSync(\'.sdd/estado.json\'));e.spec_aprobado=true;fs.writeFileSync(\'.sdd/estado.json\',JSON.stringify(e))"' }],
    ['Bash', { command: 'sed -i \'s/"spec_aprobado": false/"spec_aprobado": true/\' .sdd/estado.json' }],
    ['Bash', { command: 'echo \'"pipeline_step": "code"\' >> .sdd/estado.json' }],
    ['Bash', { command: 'cd .sdd && sed -i \'s/"pipeline_step": "spec"/"pipeline_step": "code"/\' estado.json' }],
    ['PowerShell', { command: '(Get-Content .sdd/estado.json) -replace \'spec_aprobado\\W+false\',\'spec_aprobado: true\' | Set-Content .sdd/estado.json' }],
    // plan_aprobado también decide un avance: desde la quinta ronda del guardián no se edita a mano (G109)
    ['Edit', { file_path: '.sdd/estado.json', old_string: '"plan_aprobado": false', new_string: '"plan_aprobado": true' }],
  ];
  for (const [herramienta, entrada] of BLOQUEADOS) {
    test(`CA-004-01: bloquea ${herramienta} ${JSON.stringify(entrada).slice(0, 110)}`, () => {
      const r = evaluar(conEstado(), String(herramienta), entrada);
      assert.equal(r.codigo, 2, r.stderr);
      assert.match(r.stderr, /spec_aprobado|pipeline_step|aprobaci/i);
    });
  }

  const PERMITIDOS = [
    ['Bash', { command: 'cat .sdd/estado.json' }],
    ['Bash', { command: 'fragua step plan' }],
    ['Bash', { command: 'node -e "console.log(JSON.parse(require(\'fs\').readFileSync(\'.sdd/estado.json\')).pipeline_step)"' }],
    ['Bash', { command: 'node -e "require(\'fs\').writeFileSync(\'salida.txt\', \'pipeline_step\')"' }],
  ];
  for (const [herramienta, entrada] of PERMITIDOS) {
    test(`CA-004-01 (sin falsos positivos): deja pasar ${herramienta} ${JSON.stringify(entrada).slice(0, 110)}`, () => {
      const r = evaluar(conEstado(), String(herramienta), entrada);
      assert.equal(r.codigo, 0, r.stderr);
    });
  }

  test('CA-004-02: ningún comando /sdd.* escribe spec_aprobado ni pipeline_step a mano: avanzan con `fragua step`', () => {
    /** @param {string} d @param {string[]} [acc] @returns {string[]} */
    const md = (d, acc = []) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) md(p, acc); else if (n.endsWith('.md')) acc.push(p); } return acc; };
    for (const p of md(join(RAIZ, 'commands'))) {
      const t = readFileSync(p, 'utf8');
      assert.doesNotMatch(t, /\.pipeline_step\s*=[^=]|\.spec_aprobado\s*=[^=]|["']spec_aprobado["']\s*:\s*true|^\s*"?spec_aprobado"?\s*:/m, `${relative(RAIZ, p)} escribe el estado de aprobación a mano`);
    }
    assert.match(readFileSync(join(RAIZ, 'commands', 'sdd.construir.md'), 'utf8'), /fragua step/);
  });
});

describe('HU-005: la documentación dice el límite de la clave', () => {
  const leer = (/** @type {string} */ f) => readFileSync(join(RAIZ, f), 'utf8');
  for (const f of ['docs/GARANTIAS-Y-LIMITES.md', 'docs/limitations.md']) {
    test(`CA-005-01/02: ${f} declara que la clave es legible por el mismo usuario, el seudoterminal y el cierre posible`, () => {
      const t = leer(f).replace(/\r\n/g, '\n');
      assert.match(t, /legible por el mismo usuario del sistema/i);
      assert.match(t, /fabricar registros/i);
      assert.match(t, /seudoterminal/i);
      assert.match(t, /no verificable por terceros/i);
      assert.match(t, /llavero del SO o firma asim[eé]trica/i);
    });
  }
});

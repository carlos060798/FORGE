// @ts-check
/**
 * Spec 2026-12-28-beta4-tanda-2 (borrador), CA-001-05: los bloques de planificar, tareas e implementar se pueden seguir al pie de
 * la letra. Se ejecutan en un proyecto temporal con una orden `fragua` sustituida por un doble, sin modelo ni red.
 */
import './helpers-sin-residuos.js';
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { evaluarComando } from '../core/evidencia/guardian-reglas.js';

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const leer = (/** @type {string} */ f) => readFileSync(join(RAIZ, f), 'utf8').replaceAll('\r\n', '\n');
const bloques = (/** @type {string} */ md) => [...md.matchAll(/```bash\n([\s\S]*?)```/g)].map((m) => m[1]);
const hayBash = spawnSync('bash', ['-c', 'exit 0']).status === 0;
/** El texto entre un encabezado y el siguiente del mismo nivel. */
const apartado = (/** @type {string} */ md, /** @type {RegExp} */ titulo) => md.split(/^(?=## )/m).find((p) => titulo.test(p.split('\n')[0])) ?? '';

/** Un proyecto con la especificación activa, su plan y sus tareas, como quedan al preparar. */
function proyecto() {
  const dir = mkdtempSync(join(tmpdir(), 'fragua-ordenes-'));
  const spec = join(dir, '.sdd', 'especificaciones', 's1');
  mkdirSync(spec, { recursive: true });
  mkdirSync(join(dir, '.sdd', 'memoria'), { recursive: true });
  writeFileSync(join(dir, '.sdd', 'estado.json'), '{\n  "especificacion_activa": "s1",\n  "plan_aprobado": true\n}\n');
  writeFileSync(join(dir, '.sdd', 'sdd.config.yaml'), 'perfil: guiado\n');
  writeFileSync(join(dir, '.sdd', 'memoria', 'constitucion.md'), '# Constitución\n');
  writeFileSync(join(spec, 'spec.md'), '# spec\n');
  writeFileSync(join(spec, 'plan.md'), ['---', 'spec_id: s1', 'estado: pendiente_aprobacion', '---', '## 2. Verificación de Constitución', '## 4. Decisiones Técnicas', '## 6. Archivos Afectados', '## 11. Riesgos Técnicos', '## 12. Plan de Implementación', ''].join('\n'));
  writeFileSync(join(spec, 'tareas.md'), '## T001 — una\n\n### Criterio de verificación\n\n## Matriz de Cobertura de CAs\n');
  writeFileSync(join(spec, '.estado-tareas.json'), '{"tareas":{}}');
  return dir;
}

/** Ejecuta un bloque tal cual, con `fragua` sustituida. */
const correr = (/** @type {string} */ dir, /** @type {string} */ bloque) => spawnSync('bash', ['-c', `fragua() { echo "fragua $*"; }\n${bloque}`], { cwd: dir, encoding: 'utf8' });

const ORDENES = ['commands/sdd.planificar.md', 'commands/sdd.tareas.md', 'commands/sdd.implementar.md'];

for (const f of ORDENES) {
  test(`cada bloque de ${f} termina bien y sin mensajes de error cuando todo está en orden`, { skip: !hayBash }, () => {
    for (const bloque of bloques(leer(f))) {
      // El bloque que escribe el plan es una plantilla con un hueco que rellena quien lo sigue
      if (bloque.includes('[contenido generado]') || bloque.includes('case "$CODIGO"') || bloque.startsWith('# Comando ejecutable')) continue;
      const r = correr(proyecto(), bloque);
      assert.equal(r.status, 0, `${bloque}\n${r.stdout}${r.stderr}`);
      assert.doesNotMatch(`${r.stdout}${r.stderr}`, /integer expression|syntax error|command not found|^(FALTA|ERROR|ADVERTENCIA)/m, bloque);
    }
  });
  test(`el guardián no detiene ningún bloque de ${f}`, () => {
    for (const bloque of bloques(leer(f))) assert.equal(evaluarComando(bloque), null, bloque.slice(0, 200));
  });
}

describe('el modo preparación no se contradice', () => {
  test('planificar: el bloque que avanza de etapa es aparte y se salta al preparar', () => {
    const md = leer('commands/sdd.planificar.md');
    const conPaso = bloques(md).filter((b) => /^fragua step plan$/m.test(b));
    assert.equal(conPaso.length, 1);
    assert.doesNotMatch(conPaso[0], /spec\.md/);
    assert.match(apartado(md, /VERIFICACIONES PRE/), /fuera del modo preparación[\s\S]*?```bash\nfragua step plan/i);
  });
  test('tareas: comprobar la aprobación del plan y avanzar de etapa van en bloques que se saltan al preparar', () => {
    const md = leer('commands/sdd.tareas.md');
    for (const b of bloques(md).filter((x) => /plan_aprobado|fragua step tasks/.test(x))) assert.doesNotMatch(b, /spec\.md"$/m);
    assert.match(apartado(md, /PASO 1 /), /fuera del modo preparación/i);
    assert.match(apartado(md, /PASO 7 /), /fuera del modo preparación/i);
  });
});

describe('implementar: construir y cerrar', () => {
  const md = leer('commands/sdd.implementar.md');
  test('lanza en segundo plano y lee el código según la terminal', () => {
    assert.match(md, /segundo plano/);
    assert.match(md, /\$LASTEXITCODE/);
    const lanzar = bloques(md).find((b) => /^fragua run$/m.test(b));
    assert.match(String(lanzar), /^CODIGO=\$\?$/m);
  });
  test('cierra verificando y anotando el paso', () => {
    assert.match(md, /^fragua verificar --registrar$/m);
    assert.match(md, /^fragua step done$/m);
  });
});

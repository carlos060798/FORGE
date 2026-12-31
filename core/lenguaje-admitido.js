// @ts-check
/**
 * lenguaje-admitido.js — Decir al empezar que un proyecto está en un lenguaje sin verificación, no al ir a comprobarlo.
 * Sin modelo y sin ejecutar nada. Lo admitido lo decide `lenguajeCubierto` (core/sandbox/preparar-imagen.js).
 */
import { readdirSync } from 'node:fs';
import { extname, join } from 'node:path';
import { lenguajeCubierto } from './sandbox/preparar-imagen.js';
import { detectStack } from './stack-detector.js';

const NOMBRES = /** @type {Record<string, string>} */ ({ java: 'Java', ruby: 'Ruby', php: 'PHP', rust: 'Rust', kotlin: 'Kotlin', csharp: 'C#', swift: 'Swift', c: 'C o C++' });
/** Para proyectos sin manifiesto reconocido: el código que hay dice el lenguaje. */
const EXTENSIONES = /** @type {Record<string, string>} */ ({ '.java': 'java', '.kt': 'kotlin', '.cs': 'csharp', '.rb': 'ruby', '.php': 'php', '.rs': 'rust', '.swift': 'swift', '.c': 'c', '.cpp': 'c' });
const ADMITIDAS = new Set(['.js', '.mjs', '.cjs', '.jsx', '.ts', '.tsx', '.py', '.go']);
const SIN_MIRAR = new Set(['node_modules', 'vendor', 'dist', 'build', 'target', 'out']);

/** El primer archivo de un lenguaje sin soporte, mirando pocos niveles y con tope. @param {string} cwd @returns {string|null} */
function porArchivos(cwd) {
  let vistos = 0;
  /** @type {string|null} */ let ajeno = null;
  /** @type {[string, number][]} */ const cola = [[cwd, 0]];
  while (cola.length > 0) {
    const [dir, nivel] = /** @type {[string, number]} */ (cola.shift());
    let entradas;
    try { entradas = readdirSync(dir, { withFileTypes: true }); } catch { continue; }
    for (const e of entradas) {
      if (++vistos > 2000) return null;

      if (e.name.startsWith('.') || SIN_MIRAR.has(e.name)) continue;
      if (e.isDirectory()) { if (nivel < 3) cola.push([join(dir, e.name), nivel + 1]); continue; }
      const extension = extname(e.name).toLowerCase();
      // Con código admitido, un archivo auxiliar de otro lenguaje no cambia el del proyecto
      if (e.isFile() && ADMITIDAS.has(extension)) return null;
      if (e.isFile()) ajeno ??= EXTENSIONES[extension] ?? null;
    }
  }
  return ajeno;
}

/**
 * @param {string} cwd
 * @returns {{ lenguaje: string, texto: string, hacer: string }|null} `null`: el lenguaje se admite o no se puede saber
 */
export function avisoDeLenguaje(cwd) {
  let detectado;
  try { detectado = detectStack(cwd).lenguaje; } catch { return null; }
  if (lenguajeCubierto(detectado)) return null;
  const lenguaje = Object.hasOwn(NOMBRES, detectado) ? detectado : porArchivos(cwd);
  if (!lenguaje) return null;
  return {
    lenguaje,
    texto: `Fragua no puede verificar un proyecto ${NOMBRES[lenguaje]}: solo JavaScript/TypeScript, Python y Go. verificar, comprobar y run no darán veredicto, ni con --comando.`,
    hacer: 'usa Fragua para la especificación, la firma y el guardián, y ejecuta las pruebas con las herramientas de tu lenguaje.',
  };
}

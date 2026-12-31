// @ts-check
/**
 * defecto/documento.js — La especificación corta de un fallo: qué pasa, qué debería pasar y desde qué commit se compara
 *
 * Es un `spec.md` como cualquier otro, con un criterio: lo leen igual la firma, el cierre y `fragua vigente`. No lleva «Estado»: lo
 * dice la firma, y cambiar una línea después de firmar la dejaría sin valor.
 */

import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { MARCA_DE_FABRICA } from '../aclaraciones.js';
import { redactar } from '../ciclo/redactar.js';
import { crearDirectorio, crearArchivo, leerArchivo } from '../escritura-segura.js';

const MAX_FRASE = 400;
const MARCA = /^>[ \t]*Recorrido:[ \t]*defecto[ \t]*$/im;
const RE_ANTES = /^>[ \t]*Antes del cambio:[ \t]*([0-9a-f]{40,64})[ \t]*$/im;

/** @typedef {{ id: string, texto: string, titulo: string, antes: string|null }} Defecto */

/** Lo que escribió alguien, en una línea, sin secretos y sin nada que cambie la forma del documento. @param {unknown} t */
export const frase = (t) => redactar(String(t ?? '').replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ')).replace(/<!--|-->/g, ' ').replace(/\s+/g, ' ').replace(/^[\s#>*+|-]+/, '').trim().slice(0, MAX_FRASE);

/** @param {string} t */
function paraCarpeta(t) {
  const s = t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
  return (s.length > 48 ? s.slice(0, 48).replace(/-[^-]*$/, '') : s) || 'fallo';
}

/** @param {{ pasa: string, esperado: string, area: string, antes: string, fecha: string }} d */
const textoDe = (d) => `# Defecto: ${d.pasa}

> Fecha: ${d.fecha}
> Recorrido: defecto
> Antes del cambio: ${d.antes}
${d.area ? `> Área: ${d.area}\n` : ''}
## Qué pasa hoy

${d.pasa}

## Qué debería pasar

- **CA-001-01** ${d.esperado || `${MARCA_DE_FABRICA} Escribe aquí, en una frase, qué debería pasar.`}

## Cómo se sabrá que está arreglado

Una prueba falla con el código de antes y pasa con el cambio, y las demás siguen pasando. Se cierra con \`fragua defecto cerrar\`.
`;

/**
 * Escribe el documento en una carpeta nueva; nunca sobre otra.
 * @param {string} cwd @param {{ pasa: string, esperado?: string, area?: string, antes: string, ahora?: Date }} d
 * @returns {string} el identificador
 */
export function escribirDefecto(cwd, d) {
  const hoy = d.ahora ?? new Date();
  const fecha = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  const pasa = frase(d.pasa);
  const texto = textoDe({ pasa, esperado: frase(d.esperado), area: frase(d.area), antes: d.antes, fecha });
  const raiz = `${fecha}-defecto-${paraCarpeta(pasa)}`;
  for (let n = 1; n < 100; n++) {
    const id = n === 1 ? raiz : `${raiz}-${n}`;
    const dir = join(cwd, '.sdd', 'especificaciones', id);
    crearDirectorio(cwd, dir);
    if (crearArchivo(cwd, join(dir, 'spec.md'), texto)) return id;
  }
  throw new Error(`Ya hay demasiados defectos con ese nombre hoy (${raiz}). Descríbelo con otras palabras.`);
}

/** @param {string} cwd @param {string} id @returns {Defecto|null}  null si no es un defecto */
export function leerDefecto(cwd, id) {
  const texto = leerArchivo(cwd, join(cwd, '.sdd', 'especificaciones', id, 'spec.md'), { maxBytes: 4 * 1024 * 1024 });
  if (texto === null || !MARCA.test(texto)) return null;
  return { id, texto, titulo: frase(/^#[ \t]+(?:Defecto:[ \t]*)?(.+)$/m.exec(texto)?.[1] ?? id), antes: RE_ANTES.exec(texto)?.[1] ?? null };
}

/** Los defectos del proyecto, por fecha. @param {string} cwd @returns {Defecto[]} */
export function listarDefectos(cwd) {
  let nombres;
  try { nombres = readdirSync(join(cwd, '.sdd', 'especificaciones'), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name).sort(); } catch (e) {
    if (/** @type {NodeJS.ErrnoException} */ (e).code === 'ENOENT') return [];
    throw e;
  }
  return nombres.map((id) => leerDefecto(cwd, id)).filter((d) => d !== null);
}

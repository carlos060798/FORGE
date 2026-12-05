// @ts-check
/**
 * documentos-usuario.js — Qué documentación copia `init` a `.sdd/docs/` y cómo quedan sus enlaces (spec
 * 2026-12-02-salidas-y-textos-instalados-honestos, CA-004).
 *
 * La copia lleva solo documentos para quien USA Fragua. Los internos (mercado, público objetivo, lista previa a la beta, planes,
 * cobertura, estado del repositorio, arquitectura para quien la desarrolla) se quedan en el repositorio. Un enlace a algo que
 * no se copia no puede quedar roto: pasa a texto que dice dónde está en el repositorio.
 *
 * Funciones y datos puros: no leen ni escriben archivos.
 */
import { posix } from 'node:path';

/** Documentos de `docs/` que reciben los proyectos. Añadir uno aquí es decidir que lo lee quien usa Fragua. */
export const DOCUMENTOS_DE_USUARIO = Object.freeze([
  // Empezar
  'PRIMEROS-15-MINUTOS.md', 'getting-started.md', 'CAMINO-LIGERO.md', 'introduction.md', 'core-concepts.md',
  'examples.md', 'EJEMPLO-API-REST.md',
  // Usar y consultar
  'workflows.md', 'configuration.md', 'referencia-cli.md', 'agents.md', 'tools.md', 'GLOSARIO.md',
  'ANFITRIONES.md', 'USO-EN-OTRAS-HERRAMIENTAS.md', 'hooks.md', 'ciclo-verificado.md', 'puertas-de-calidad.md',
  'servidor-mcp.md', 'mcp-verificar.md', 'api-http.md', 'integraciones-externas.md', 'INTEGRACIONES.md',
  // Garantías, límites y cuando algo falla
  'GARANTIAS-Y-LIMITES.md', 'SEGURIDAD-PARA-NOTECNICOS.md', 'limitations.md', 'PROBLEMAS-CONOCIDOS.md',
  'TROUBLESHOOTING.md', 'QUE-PASA-SI-FALLA.md', 'MIGRACION-5.0.md',
]);

const EN_REPOSITORIO = 'en el repositorio de Fragua';
/** Un enlace o una imagen en línea: `[texto](destino "título")`; el texto admite un nivel de corchetes. */
const ENLACE = /(!?)\[((?:[^[\]]|\[[^[\]]*\])*)\]\(\s*<?([^)\s>]+)>?(?:\s+"[^"]*")?\s*\)/g;

/** @param {string} linea @returns {[number, number][]} tramos de la línea que son código en línea */
const tramosDeCodigo = (linea) => [...linea.matchAll(/(`+)[\s\S]*?\1/g)].map((m) => [m.index, m.index + m[0].length]);

/**
 * @param {string} texto  el del enlace
 * @param {string} destino  tal como estaba escrito (relativo a `docs/`)
 * @param {ReadonlySet<string>} copiados
 * @returns {string|null} lo que lo sustituye; null: se deja como estaba
 */
function sustituto(texto, destino, copiados) {
  if (/^([a-z][a-z0-9+.-]*:|#)/i.test(destino)) return null;
  const [camino, ancla] = destino.split('#');
  const ruta = posix.normalize(posix.join('docs', camino));
  const nombre = posix.basename(ruta);
  if (posix.dirname(ruta) === 'docs' && copiados.has(nombre)) {
    const corto = ancla === undefined ? nombre : `${nombre}#${ancla}`;
    return corto === destino ? null : `[${texto}](${corto})`;
  }
  const donde = ruta.startsWith('..') ? camino : ruta;
  const limpio = texto.replaceAll('`', '').replace(/\/$/, '');
  const esLaRuta = [destino, camino, donde, posix.basename(donde)].some((x) => x.replace(/\/$/, '') === limpio);
  return esLaRuta ? `\`${donde}\` (${EN_REPOSITORIO})` : `${texto} (${EN_REPOSITORIO}: \`${donde}\`)`;
}

/**
 * Reescribe los enlaces relativos de un documento de `docs/` para la copia en la que solo están `copiados`. No toca lo que va
 * dentro de bloques o fragmentos de código.
 * @param {string} texto
 * @param {readonly string[]} copiados  nombres de archivo que sí están en la copia
 */
export function reescribirEnlaces(texto, copiados) {
  const conjunto = new Set(copiados);
  let cerca = '';
  return texto.split('\n').map((linea) => {
    const marca = /^\s*(```|~~~)/.exec(linea)?.[1];
    if (marca) {
      if (!cerca) cerca = marca;
      else if (cerca === marca) cerca = '';
      return linea;
    }
    if (cerca) return linea;
    const codigo = tramosDeCodigo(linea);
    return linea.replace(ENLACE, (todo, imagen, etiqueta, destino, posicion) => {
      if (codigo.some(([a, b]) => posicion >= a && posicion < b)) return todo;
      const nuevo = sustituto(etiqueta, destino, conjunto);
      if (nuevo === null) return todo;
      return nuevo.startsWith('[') ? imagen + nuevo : nuevo;
    });
  }).join('\n');
}

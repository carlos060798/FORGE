// @ts-check
/**
 * core/diseno/pagina-ensenar.js — Monta la página para enseñar el diseño antes de construir (330 D2-07). Sin modelo,
 * sin red y sin la librería Mermaid: los flujos se muestran como texto y como lista legible.
 *
 * Todo lo que entra es texto no confiable: se escapa, y cada boceto HTML va aislado en un `iframe sandbox` sin permisos.
 * La política de contenido de la página no deja cargar nada de fuera. Funciones puras: quien llama lee y escribe.
 */

const MAX_PIEZA = 512 * 1024;

const escapar = (/** @type {string} */ s) => String(s ?? "").slice(0, MAX_PIEZA)
  .replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;");

/**
 * Nodos y aristas del subconjunto `flowchart` de Mermaid: «a[Texto] -->|etiqueta| b» y «a -- etiqueta --> b».
 * @param {string} texto
 */
export function leerFlujo(texto) {
  /** @type {Map<string, string>} */ const nodos = new Map();
  /** @type {{ de: string, a: string, texto: string }[]} */ const aristas = [];
  const NODO = /(\w[\w-]*)(\(\[[^\]]*\]\)|\[\([^)]*\)\]|\(\([^)]*\)\)|\[[^\]]*\]|\([^)]*\)|\{[^}]*\})/g;
  for (const cruda of String(texto).split(/\r?\n/).slice(0, 2000)) {
    let linea = cruda.trim().slice(0, 500);
    if (!linea || /^(flowchart|graph|subgraph|end\b|style|classDef|class\b|click|linkStyle|%%)/.test(linea)) continue;
    linea = linea.replace(NODO, (_, id, forma) => {
      nodos.set(id, forma.replace(/^[([{]+|[)\]}]+$/g, "").replace(/^"|"$/g, ""));
      return id;
    });
    // Trozos: nodo, etiqueta «-- x -->», etiqueta «-->|x|», nodo…
    const trozos = linea.split(/\s*(?:--\s+([^>|]+?)\s+-->|-->(?:\s*\|([^|]*)\|)?|---)\s*/);
    for (let i = 0; i + 3 < trozos.length; i += 3) {
      const de = trozos[i].trim(), a = trozos[i + 3].trim();
      if (/^\w[\w-]*$/.test(de) && /^\w[\w-]*$/.test(a)) aristas.push({ de, a, texto: (trozos[i + 1] ?? trozos[i + 2] ?? "").trim() });
    }
  }
  return { nodos, aristas };
}

/** Sección «## No incluye» del brief. @param {string} brief */
function noIncluye(brief) {
  const m = /^##\s+No incluye\b[^\n]*\n([\s\S]*?)(?=^##\s|(?![\s\S]))/m.exec(brief.replace(/\r\n?/g, "\n"));
  return m ? m[1].trim() : "";
}

const CSS = `:root{color-scheme:light}body{font-family:system-ui,sans-serif;max-width:48rem;margin:0 auto;padding:1rem;color:#1F2A37;background:#fff}
pre{white-space:pre-wrap;overflow-wrap:anywhere;background:#F4F4F5;padding:.75rem}iframe{width:100%;height:32rem;border:1px solid #71717A}
@page{size:A4;margin:15mm}@media print{body{max-width:none;padding:0}section{break-inside:avoid}iframe{height:22rem}}`;

/**
 * @param {{ brief?: string, flujos?: string, pantallas: Record<string, string>, direcciones: Record<string, string> }} p
 * @returns {string} HTML autocontenido
 */
export function paginaParaEnsenar(p) {
  const seccion = (/** @type {string} */ titulo, /** @type {string} */ cuerpo) => `<section>\n<h2>${titulo}</h2>\n${cuerpo}\n</section>`;
  const bocetos = (/** @type {Record<string, string>} */ m) => Object.keys(m).sort()
    .map((n) => `<h3>${escapar(n)}</h3>\n<iframe sandbox="" title="${escapar(n)}" srcdoc="${escapar(m[n])}"></iframe>`).join("\n");
  const flujos = [...String(p.flujos ?? "").matchAll(/^```mermaid[ \t]*\r?\n([\s\S]*?)^```/gm)].map((m) => {
    const f = leerFlujo(m[1]);
    const nombre = (/** @type {string} */ id) => escapar(f.nodos.get(id) ?? id);
    const lista = f.aristas.map((a) => `<li>${nombre(a.de)} → ${nombre(a.a)}${a.texto ? ` (${escapar(a.texto)})` : ""}</li>`).join("");
    return `<ul>${lista}</ul>\n<pre>${escapar(m[1])}</pre>`;
  });
  const fuera = noIncluye(String(p.brief ?? ""));
  return `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data:; frame-src 'self'">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Diseño para revisar</title>
<style>${CSS}</style>
</head>
<body>
<h1>Diseño para revisar antes de construir</h1>
${seccion("De qué trata", p.brief ? `<pre>${escapar(p.brief)}</pre>` : "<p>Falta el brief.</p>")}
${seccion("Cómo se usa", flujos.length ? flujos.join("\n") : "<p>Faltan los flujos.</p>")}
${seccion("Direcciones", Object.keys(p.direcciones).length ? bocetos(p.direcciones) : "<p>No hay direcciones.</p>")}
${seccion("Pantallas", Object.keys(p.pantallas).length ? bocetos(p.pantallas) : "<p>Faltan los bocetos.</p>")}
${seccion("No incluye", fuera ? `<pre>${escapar(fuera)}</pre>` : "<p>No hay «No incluye» escrito: decide qué queda fuera antes de firmar.</p>")}
</body>
</html>
`;
}

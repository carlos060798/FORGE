# Verificación: los textos de la beta pública experimental

> **Autoevaluación de Claude, sin revisión independiente.** La especificación está en borrador y sin aprobar; ninguna persona ha revisado estos textos.

## Criterios y cómo se comprobaron

| Criterio | Cómo | Resultado |
|---|---|---|
| CA-001-01 y CA-001-02 | `tests/textos-beta-publica.test.js`: ningún documento ni descripción vigente la presenta cerrada, por invitación o previa; las puertas y las descripciones dicen pública y experimental | Pasan. La búsqueda es por patrones: no detecta una frase que lo diga de otra forma. No se miran el historial, `docs/archivo/`, `docs/analisis/`, `docs/informes/`, `docs/investigacion/` ni `docs/guia-desde-cero/` |
| CA-002-01 y CA-002-02 | La misma prueba: donde se da la orden del paquete se dice cómo saber si está publicado y la otra vía; ningún texto afirma que lo esté | Pasan |
| CA-003-01 | La prueba ejecuta cada orden en carpetas temporales y compara las líneas de los bloques marcados | Pasa para los cuatro ejemplos |
| CA-004-01 y CA-004-02 | La prueba comprueba los apartados del plan público y que no lleva bloques de órdenes | Pasan. Que el texto sea llano y fiel no lo mide una prueba |
| CA-005-01 a CA-005-03 | La prueba lee el formulario, la guía corta y los dos borradores | Pasan |
| CA-006-01 | La prueba lee la primera entrada de lo no publicado | Pasa |

## Comprobado a mano

- El 2026-12-05, `npm view fragua version` contra el registro público respondió `E404`: sin publicar.
- Los pasos 2 a 4 de `docs/PROBAR-EN-5-MINUTOS.md` se ejecutaron en Windows PowerShell 5.1 con la carpeta personal en un temporal y llamando a `node cli/index.js`: `init`, la página con el enlace roto (código 1) y `guardian evaluar` por tubería (código 2).

## Pruebas y comprobaciones ejecutadas

El 2026-12-05, en Windows 11, tras fusionar la rama de integración (`d727f7b`), con `--test-concurrency=1`:

- Documentos, portadas, traducción, sitio, paquete, copia pública y garantías (19 archivos): 312 pruebas, 312 pasan.
- Paquete, plugin, referencia de la orden y entorno (9 archivos): 226 pruebas, 225 pasan, 1 falla. Es `tests/entorno-fragua.test.js` (lectura directa del entorno en `scripts/verificar-en-gitlab.mjs`), un archivo de código que esta especificación no toca.
- `npm run typecheck`, `npm run estilo` y los dos generadores con `--verificar`: código 0.
- `npm run emular` entero **no termina** (código 2, `EPERM` al borrar un temporal de opencode: `scripts/emular-instalacion.mjs` cambia de carpeta con varias emulaciones a la vez). Por partes: las 24 instalaciones del resto de integraciones y las 2 de opencode, una a una, sin fallos.
- `node scripts/copia-publica.mjs --padre origin/main`: código 0.

## Límites

- **Sin probar:** la guía corta con la orden `fragua` instalada globalmente, la instalación desde npm (no hay paquete), `git clone` desde GitHub y que los enlaces a `blob/main` y al formulario respondan: apuntan a archivos que solo existirán allí cuando el dueño suba la copia.
- Nadie ha medido cuánto tarda la guía corta ni la ha seguido una persona.
- La traducción al inglés de la portada y el anuncio en inglés no los ha revisado una persona.
- El sitio de documentación (`docs-site/`) se corrigió solo en las frases localizadas; conserva páginas que él mismo declara pendientes de actualizar y no se ha revisado entero.
- La hoja de ruta solo se puso al día en el alcance de la beta; el resto es del 2026-11-26 y lo dice.
- Las frases sobre npm que dan el estado de hoy (`docs/ESTADO-ACTUAL.md`, `docs/LISTA-PREVIA-BETA.md`, los borradores de anuncio) habrá que actualizarlas tras publicar. El aviso de `fragua init` y `fragua doctor` que dice que el paquete aún no está en npm es un mensaje del código, fuera de esta especificación: quedará desfasado al publicar.
- Los textos describen el árbol al fusionar. Lo que se integre después (en particular, más protección de las aprobaciones y la configuración) no está descrito.
- No se ejecutó la suite completa ni la rápida; se ejecutaron los archivos de pruebas de documentos, paquete y publicación.
- La etiqueta `review-beta` del formulario hay que crearla en el repositorio; si no existe, GitHub no la aplica.

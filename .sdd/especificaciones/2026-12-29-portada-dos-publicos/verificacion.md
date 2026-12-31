# Verificación: una portada con dos entradas

Autoevaluación del 2026-12-30 en Windows 11. Sin revisión independiente. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | En parte, `tests/portadas.test.js` y `tests/empieza-aqui.test.js` | Que cada entrada diga las cuatro cosas se miró leyendo |
| CA-001-02 | En parte, `tests/portadas.test.js` | Leído; ninguna persona ha usado la portada |
| CA-001-03 | Sí, `tests/traduccion-paridad.test.js` | |
| CA-002-01 | Sin prueba | de 5.061 a unas 3.300 palabras (`wc -w`) |
| CA-003-01 | Sí, `tests/textos-beta-publica.test.js` | `pedido --probar` se repite con un navegador instalado y `comprobar` con `FORGE_TEST_DOCKER=1`; sin ellos se saltan |
| CA-003-02 | Sin prueba | Comparado con el código de la 5.0.0-beta.3 en el historial y con `npm view` |
| CA-003-03 | En parte, las pruebas que leen estas páginas | |

No se ejecutó: el instalador de doble clic, `npm install -g`, `fragua abrir`, `fragua volver`, retomar tras un corte real, `--comprobar-al-terminar` en una sesión, ni nada con un modelo real. Esas descripciones salen del código, de su ayuda y de sus pruebas.

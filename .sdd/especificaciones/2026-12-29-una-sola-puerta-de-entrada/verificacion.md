# Verificación: una sola puerta de entrada

Autoevaluación del 2026-12-29 en Windows 11. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/una-sola-puerta.test.js` | Ejecuta instalar (corto y con detalle), diagnóstico, estado, el programa sin argumentos y aprobar, en las dos rutas. Con Codex, instalar y estado |
| CA-001-02 | Sí | Compara README e inicio corto (español e inglés), la orden del chat, la página para no técnicos y la guía de 15 minutos. Otras páginas no se comparan |
| CA-001-03 | Sí | Una aprobación, dos etapas y un ciclo completo, con el proveedor de pruebas y el Docker falso. El terminal y el código se inyectan, como en el resto del repositorio. No se ha hecho con un modelo real |
| CA-001-04 | Sí | |
| CA-001-05 | Sí | Avisa y no impide firmar |
| CA-002-01 | Sí | Siete herramientas, carpeta vacía, repetición, proyecto existente y plantilla. Las preguntas de una terminal van aparte. Con tres avisos o más a la vez puede pasar de 15 líneas: no se quita ningún aviso para que quepa |
| CA-002-02 | Sí | Si la instalación no termina bien sale el detalle entero |
| CA-002-03 | Sí | |
| CA-002-04 | Sí | La prueba mira las palabras de cada línea con la marca, en un proyecto recién instalado con Claude Code |
| CA-002-05 | Sí | La prueba mira los documentos |

No se hizo: la suite completa, Linux ni macOS, ni una prueba con personas.

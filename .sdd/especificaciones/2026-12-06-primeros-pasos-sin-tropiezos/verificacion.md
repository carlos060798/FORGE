# Verificación: los primeros pasos no despistan

> Spec en borrador. Pruebas: `tests/primeros-pasos-sin-tropiezos.test.js` (Windows, sin terminal).

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 | Cumplido en la instalación | «se propone una sola forma de pedir la primera tarea». El diagnóstico sigue enumerando los cinco pasos (lo pide una spec anterior; fuera de alcance) |
| CA-002-01 | Cumplido | «dice cuántas preguntas hace…» |
| CA-002-02 | Cumplido | misma prueba. Antes ya había un mensaje en la salida de errores; faltaba decir dónde paró y que hace falta una respuesta por pregunta |
| CA-003-01 | Cumplido sin terminal | «fragua status», «fragua decisions list», «la demostración», «hay color solo en una terminal y sin NO_COLOR» |

No probado: con un teclado real en una terminal.

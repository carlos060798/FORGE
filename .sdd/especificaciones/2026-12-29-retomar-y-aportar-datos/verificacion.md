# Verificación: retomar, enseñar lo que las pruebas no notan y aportar un dato

Autoevaluación del 2026-12-30 en Windows 11. Sin revisión independiente y sin modelos reales (proveedor de pruebas). La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/corte-y-retomar.test.js` | Proceso matado de verdad en las cinco etapas con un Docker falso. Con Docker real, `tests/corte-real.test.js` (7 de 7). No se apagó un equipo |
| CA-001-02 | Sí, también `tests/corte-real.test.js` | Cambia una regla antigua a propósito: antes `run` abría otra sesión |
| CA-001-03 | Sí | |
| CA-001-04 | Sí | |
| CA-001-05 | Sí | La reutilización del número de proceso se simula en el candado. La lectura de la hora de inicio solo se ejecutó en Windows |
| CA-001-06 | Sí | El bucle se reconstruye con los archivos que dejaba la versión anterior |
| CA-002-01 | Sí, `tests/errores-no-notados.test.js` | El caso real de Python (9 de 40) no se repitió: no hay Python en este equipo |
| CA-002-02 | Sí | |
| CA-002-03 | Sí | |
| CA-002-04 | Sí | |
| CA-003-01 | Sí, `tests/resume-nota.test.js` | |
| CA-003-02 | Sí | |
| CA-003-03 | Sí | La confirmación con código no se tecleó en una terminal real |
| CA-003-04 | Parcial | Nombrar un criterio para cambiarlo lo rechaza el motor. Una contradicción con otras palabras depende del agente; se probó con el proveedor de pruebas, no con un modelo real |
| CA-003-05 | Sí | Reconoce formas habituales de clave; no todas |

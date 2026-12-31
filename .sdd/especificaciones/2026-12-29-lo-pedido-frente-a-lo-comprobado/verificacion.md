# Verificación: lo que pediste frente a lo que se comprobó

Autoevaluación del 2026-12-30 en Windows 11 con Node 24, Chrome 159 y Edge 159. Sin revisión independiente y sin modelos reales. La especificación está sin aprobar. Las pruebas rápidas están en `tests/pedido-lista.test.js` y las que abren un navegador real, en `tests/pedido-navegador.test.js`.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí | |
| CA-001-02 | Sí | |
| CA-001-03 | Sí | «Comprobado» exige la constancia firmada de una verificación en verde del mismo contenido |
| CA-001-04 | Sí | A propósito: un criterio de pantalla no sale comprobado solo con pruebas de código |
| CA-001-05 | Sí | Al terminar `run` se vio con el ciclo entero, el proveedor de pruebas y un Docker falso (`tests/resume-sin-proveedor.test.js`). En `resume` usa la misma función y no se ejecutó |
| CA-001-06 | Sí | El informe de entrega gana una causa de salida 1; está en el registro de cambios |
| CA-002-01 | Sí, con navegador real | También a mano con la orden real: «NO CUMPLE», con captura y salida 1; con la aplicación correcta, «COMPROBADO» |
| CA-002-02 | Sí | Abrir y cerrar se vio en Chrome y en Edge; las pruebas usan el primero que encuentran. El Chromium empaquetado como snap no se probó |
| CA-002-03 | Sí | |
| CA-002-04 | Parcial | Los pasos viven en `tests/`, donde el motor ya impide escribir a quien programa. Ningún modelo real ha escrito pasos todavía |
| CA-002-05 | Sí | |
| CA-002-06 | Sí | |
| CA-003-01 | Sí | Misma confirmación que `fragua abrir`. No se probó tecleando el código en una terminal real |
| CA-003-02 | Sí | |
| CA-003-03 | Sí, con navegador real | Ninguna petición llegó a otra dirección ni a otro puerto local, tampoco con WebSocket, trabajadores o envíos al cerrar. No hay puerto de control: se usa una tubería |
| CA-003-04 | Parcial | Tiempo, cierre y borrado del perfil, con prueba en Windows. El límite de memoria cubre el código de la página, no el navegador entero. Si se mata Fragua a la fuerza, el navegador se cierra solo en segundos y el perfil se borra en un uso posterior, pasada una hora |
| CA-003-05 | Sí | |
| CA-003-06 | Sí | |

No se ejecutó en Linux, en macOS ni con Node 20. Con Node 20 no hace falta nada distinto, porque no se usa WebSocket, pero no se comprobó.

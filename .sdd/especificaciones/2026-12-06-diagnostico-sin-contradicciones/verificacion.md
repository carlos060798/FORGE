# Verificación: el diagnóstico no se contradice

> Spec en borrador. Pruebas: `tests/doctor-sin-contradicciones.test.js` (Windows, Docker inalcanzable a propósito).

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 | Cumplido | «sin proveedor, un único aviso y ninguna marca de correcto sobre él» |
| CA-001-02 | Cumplido en el diagnóstico | «el aviso no mezcla idiomas». El error que da la ejecución del ciclo sigue en dos idiomas (fuera de alcance) |
| CA-001-03 | Cumplido | «no dice que falte el archivo de instrucciones…», «el archivo opcional se audita con su ruta cuando existe» |
| CA-001-04 | Cumplido | «sin modo declarado no lista los requisitos del siguiente, y dice cómo pedirlos» |
| CA-001-05 | Cumplido | «pidiéndola, se muestra», «con el modo declarado, se muestra sin pedirla» |

No se probó con un proveedor real.

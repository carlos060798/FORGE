# Verificación: ver lo construido y avisar antes de gastar

Autoevaluación del 2026-12-29 en Windows 11. Sin revisión independiente y sin modelos reales (proveedor de pruebas). La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/abrir.test.js` | Respuesta 200 con la orden real. Ctrl+C real en una consola de Windows: «Cerrado.» y salida 0. Que el navegador se abra de verdad no se probó: en las pruebas se sustituye |
| CA-001-02 | Sí | `..`, codificadas, barras de Windows, ocultos, claves y enlaces a carpetas. Los enlaces a archivos no se pudieron crear en este equipo: esa parte de la prueba se salta aquí |
| CA-001-03 | Sí | Python solo se detecta y se explica; no se arrancó ninguno, porque no está instalado en este equipo |
| CA-001-04 | Sí | La confirmación usa el mismo código de un solo uso que las aprobaciones. No se probó tecleándolo en una terminal real |
| CA-001-05 | Sí | |
| CA-001-06 | Sí | Ctrl+C real en Windows con `npm start` y un proceso hijo: Fragua, el servidor y el hijo quedaron cerrados |
| CA-001-07 | Sí | |
| CA-001-08 | Sí, `tests/resume-sin-proveedor.test.js` | |
| CA-002-01 | Sí, `tests/docker-lee-la-carpeta.test.js` | Con Docker real, un proyecto a 20 niveles |
| CA-002-02 | Sí | Con un Docker falso que no puede leer; el límite de niveles se midió con Docker real |
| CA-002-03 | Parcial | La función tiene prueba. En `doctor` se vio a mano el caso bueno en un proyecto profundo; el caso malo dentro de `doctor` no se ejecutó |
| CA-003-01 | Sí, `tests/resume-sin-proveedor.test.js` | |
| CA-003-02 | Sí | |

Causa medida del fallo de lectura: Docker Desktop en Windows no deja leer, a quien no es administrador del contenedor, una carpeta montada a más de 16 niveles de la raíz del disco. Con 16 niveles y 256 caracteres funciona; con 17 y 87 caracteres, no. La copia de trabajo añade cinco.

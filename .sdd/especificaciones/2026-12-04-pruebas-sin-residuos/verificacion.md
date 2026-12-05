# Verificación: ejecutar las pruebas no deja residuos

> Fecha: 2026-12-02. Equipo: Windows 11, Node 24.20. Escrita por quien implementó; **no es una revisión independiente**.
> Pruebas: `tests/pruebas-sin-residuos.test.js` y `tests/limpieza-por-archivo.test.js`.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | Prueba |
| CA-001-02 | Hecho | Prueba con pruebas que pasan y que fallan |
| CA-001-03 | Hecho | Interrupción en Windows y Linux; señal de terminación en Linux (`node:22-alpine`). Ctrl+C a mano en una consola de Windows **no verificado** |
| CA-002-01 | Hecho | Pruebas con unión de Windows y enlace en Linux, carpeta sustituida por un enlace y rutas ajenas |
| CA-002-02 | Hecho | Prueba, en Linux con un usuario sin privilegios |
| CA-002-03 | Parcial | Se informa lo que queda; no hay prueba de un borrado que de verdad falle |
| CA-003-01 | Hecho para 22 archivos | Prueba de la ayuda y medición |

## Medición (archivo a archivo, cada uno con su zona temporal)

| | Carpetas arriba | Entradas | MB |
|---|---|---|---|
| Antes, 299 archivos | 2681 | 66 715 | 490 |
| De ellos, los 22 de `tests/pesados-en-temporales.txt` | | 51 356 | 447 |
| Esos 22 después | 0 | 0 | 0 |

En esa medición todos los archivos pasaron con la zona temporal redirigida, salvo `docs-al-dia` (faltan las filas de índice de las specs nuevas, que pone la integración).

## Sin hacer o sin comprobar

- Los demás archivos siguen dejando carpetas cuando se lanzan sueltos (unas 15 000 entradas y 43 MB en total); con `npm test` se borran.
- Una terminación forzosa del proceso deja la carpeta de la ejecución. Se vio una vez: al cortar desde fuera la suite lenta mientras borraba, quedó parte (4401 entradas), que se borró a mano con la misma función en 7 segundos.
- Borrar una pasada completa lleva su tiempo (del orden de uno o dos minutos en Windows, estimado a partir de ese dato). La suite completa con el ejecutor nuevo no se ha corrido de principio a fin: lo hace la integración.
- La suite lenta, bajo carga, tuvo un fallo de archivo en `skills-guiones-seguros`; solo, con el ejecutor nuevo, pasa (32 de 32) y no deja nada.
- No se limpian restos de ejecuciones anteriores: el borrado actúa solo sobre la carpeta propia.
- Lo que se escriba fuera de la zona temporal y los contenedores o imágenes de las pruebas con Docker real no se tratan.

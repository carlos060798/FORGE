# Verificación: volver a algo que funcionaba y preparar una publicación limpia

Autoevaluación del 2026-12-29 en Windows 11. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/versiones.test.js` | Con el motor real, proveedor de guion y Docker simulado |
| CA-001-02 | Sí, `tests/versiones.test.js` | HEAD, rama, índice, referencias y reservas iguales antes y después |
| CA-001-03 | Sí | Se busca el valor de la clave en todos los bytes guardados, también en UTF-16. La detección es por nombres y patrones: una clave sin forma reconocible se guardaría, y un ejemplo con forma de clave real deja fuera su archivo |
| CA-001-04 | Sí | Con topes pequeños; los reales son 30 puntos y 500 MB |
| CA-002-01 | Sí | |
| CA-003-01 | Sí, con y sin Git | |
| CA-003-02 | Sí | Además se tecleó el código en una terminal real de Linux (`script` en un contenedor). En una consola de Windows no se tecleó: ahí la confirmación se simula |
| CA-003-03 | Sí | |
| CA-003-04 | Sí | |
| CA-004-01 | Sí | Se mata un proceso real tras cada uno de los seis cambios. Un corte de luz no se probó |
| CA-004-02 | Sí | Windows, con un archivo abierto por otro proceso. El disco lleno se simula |
| CA-004-03 | Sí | Queda una ventana mínima entre comprobar un archivo y reemplazarlo |
| CA-004-04 | Sí | |
| CA-005-01 | Sí, `tests/preparar-publicacion.test.js` | |
| CA-005-02 | Sí | En una página, las reglas de `comprobar-sitio`; en un programa, las de `verificar --revision-estatica` (P0 y P1) salvo en pruebas y archivos minificados |
| CA-005-03 | Sí | |
| CA-006-01 | Parcial | Las páginas oficiales se leyeron el 2026-12-29; no se publicó nada en ningún servicio |

No se hizo: suite completa, macOS, ni una prueba con personas que no programan.

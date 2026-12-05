# Verificación: actualizar y diagnosticar dicen qué restos retirados siguen instalados

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien implementó; **no es una revisión independiente**.
> Equipo: Windows 11, Node 24.20. Rama `trabajo/fix-entrega`, a partir de `b043b23`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 actualizar los lista | **Tiene prueba** | `tests/restos-retirados.test.js` (restos de tres herramientas y las tres plantillas, creados a mano). La lista se contrastó instalando `1d63417` con ocho herramientas y comparando archivos |
| CA-001-02 el diagnóstico los lista | **Tiene prueba** | Mismo archivo |
| CA-001-03 no se borra ni se cambia nada | **Tiene prueba** | Mismo archivo: contenido idéntico después de las dos órdenes |
| CA-001-04 solo informa | **Tiene prueba** | Mismo archivo: mismo código de salida y misma cuenta de problemas con `doctor --estricto` |
| CA-001-05 sin restos, silencio | **Tiene prueba** | Mismo archivo |
| CA-001-06 carpetas personales | **Tiene prueba** | Mismo archivo, con una carpeta personal temporal y la herramienta por defecto |

## No verificado

- Una actualización real sobre la instalación hecha con `1d63417` después de este cambio.
- La carpeta de la herramienta genérica (`--carpeta-skills`): está en el código, sin prueba.
- Linux y la suite completa.

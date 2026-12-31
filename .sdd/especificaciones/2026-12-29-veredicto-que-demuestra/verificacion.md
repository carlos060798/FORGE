# Verificación: que la integración continua y el servidor MCP digan si las pruebas demuestran el cambio

Autoevaluación del 2026-12-29 en Windows 11. Sin revisión independiente y sin modelo. La especificación está sin aprobar. **No se ha ejecutado en GitHub ni en GitLab**: exige subir una rama.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/demostrar-en-ci-y-mcp.test.js` | Docker falso. Con Docker real, la comprobación local y el guion de integración continua coincidieron en los dos cambios |
| CA-001-02 | Sí | Con la unión de prueba y con la rama sin unir |
| CA-001-03 | Sí | Clones recortados a uno y a dos commits, sin base, sin repositorio y con historias ajenas |
| CA-001-04 | Sí | Siete referencias preparadas |
| CA-001-05 | Sí | |
| CA-001-06 | Sí | Docker falso; las tres vías sobre la misma solicitud |
| CA-001-07 | Sí | 22 casos que siguen en rojo, más carpeta aparte, enlace, permiso de ejecución y cambios sin confirmar. No se detecta un programa que lea una carpeta entera sin nombrar sus archivos |
| CA-002-01 | Sí, con Docker falso y con Docker real | El 2026-12-30, sobre `541c4790`, en Windows: la terminal, la integración continua (el guion, en este equipo) y el servidor MCP dieron lo mismo en la prueba vacía (`rojo_no_demostrado`, código 1) y en el cambio correcto (demostrado, código 0). Un intento anterior con el equipo saturado no llegó a medir en 120 s |
| CA-002-02 | Sí | |
| CA-002-03 | Sí | Más estricto que `fragua comprobar`, que en ese caso ejecuta las pruebas y avisa |
| CA-003-01 | Sí | Filtros, vigilante de archivos, comparador externo y programa de transporte; con un control que demuestra que saltan con git a secas |
| CA-003-02 | Sí, como texto | Los permisos de una solicitud desde una bifurcación salen de la documentación de GitHub, no de una ejecución |

No se hizo: pasada completa de la suite, Linux ni macOS.

# Verificación: publicar con procedencia

> Autoevaluación de Claude, sin revisión independiente. 2026-12-05, Windows 11, Node 24.20.0, npm 11.19.0. La spec sigue en borrador.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/tipos-estrictos.test.js`, con el compilador de verdad sobre proyectos pequeños |
| CA-001-02 | Con prueba | |
| CA-001-03 | Con prueba | |
| CA-001-04 | Con prueba | Línea base creada el 2026-12-05: 918 errores en 92 archivos de `core/`; 27 más en archivos importados de fuera, que no se cuentan. El paso de la integración continua no se ha ejecutado en GitHub ni la línea base se ha medido en Linux |
| CA-002-01 | Con prueba sobre el texto | `tests/publicacion-flujos.test.js`. Cada identificador se contrastó trayendo la etiqueta del repositorio oficial de la acción; la prueba no lo repite (no usa red) |
| CA-002-02 | Con prueba sobre el texto | |
| CA-002-03 | Con prueba sobre el texto | CodeQL, revisión de dependencias y Dependabot sin ejecutar con estos archivos |
| CA-003-01 | Con prueba sobre el texto | Que el entorno `npm-publish` exija aprobación se configura en GitHub y no está hecho |
| CA-003-02 | Con prueba | El guion, con repositorios temporales; las pruebas previas, sobre el texto del flujo |
| CA-003-03 | Con prueba | |
| CA-003-04 | Con prueba sobre el texto | La procedencia y la publicación de confianza **no se han ejecutado**: el paquete no existe en el registro |
| CA-003-05 | Con prueba | `tests/publicacion-paquete.test.js`. Que npm falle al pedir procedencia desde un equipo se leyó en su código, no se probó publicando |
| CA-003-06 | Con prueba sobre el texto | Lo de `latest` en la primera publicación es una deducción de la documentación, no comprobada publicando |
| CA-004-01 | Con prueba | Búsqueda por formas conocidas. Quedan, a propósito, el correo del dueño en los dos manifiestos del complemento y credenciales inventadas en pruebas y en un ejemplo de la guía |
| CA-004-02 | **Parcial** | Las carpetas de informes y análisis están excluidas, pero la copia **no se genera** mientras `README.md` y `README.en.md` enlacen `docs/informes/REVERIFICACION-SEGURIDAD.md`. `tests/copia-publica.test.js` (CA-001-02) falla por ese motivo hasta que se quiten los dos enlaces |

## Comprobaciones ejecutadas

- `npm audit` sobre `package-lock.json` (2026-12-04): 0 vulnerabilidades. La instalación desde cero descrita en `docs/PROBLEMAS-CONOCIDOS.md` (PL-6) no se repitió.
- `npm sbom --sbom-format cyclonedx --omit=dev` termina bien. El nombre del componente raíz sale del nombre de la carpeta; su identificador de paquete sí es `fragua`. En el equipo incluyó además una dependencia retirada que sigue en `node_modules`; en una instalación limpia no debería estar.
- `npm pack --dry-run`: 646 archivos, 1,83 MB comprimido.
- La copia pública generada desde el estado anterior a excluir las carpetas tenía 1798 archivos y aún llevaba los 11 informes que `main` ya publica.

## Límites

- Ningún flujo nuevo se ha ejecutado en GitHub.
- El trinquete cuenta errores por archivo: cambiar uno por otro no se nota. Una actualización del compilador puede subir las cifras sin tocar código.
- La primera publicación, a mano, no lleva procedencia.

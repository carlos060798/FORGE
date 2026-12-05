# Verificación: 2026-12-04-modos-en-init-y-diagnostico

Fecha: 2026-12-04. Escrita por quien implementa (sin revisión independiente). Ejecutado en Windows 11 con Node 24; Linux no verificado.
Rojo: commit `a876474`. Código: commit `a8a6074`.
Pruebas: `tests/modos-init-doctor.test.js` (la CLI de verdad, con perfil de usuario temporal) y `tests/modos-corpus.test.js`.

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 | Cumplido | «--modo escribe el modo en el proyecto y --persona va al estado del usuario» |
| CA-001-02 | Cumplido | Seis casos «error sin escribir nada» (carpeta vacía al terminar) |
| CA-001-03 | Cumplido | «--modo no baja el modo declarado (salida 9) ni va por debajo de las señales (salida 8)». El caso del modo solo registrado en el usuario no tiene prueba propia |
| CA-001-04 | Cumplido | «--preset y --perfil siguen funcionando y dicen el nombre nuevo» |
| CA-001-05 | Cumplido para «experto» e «individual» | «la persona experto instala todas las órdenes». «guiado» y «equipo» sin prueba propia |
| CA-001-06 | Cumplido | «update no cambia el modo ni la persona» |
| CA-002-01 | Cumplido | «init dice que producto no tiene soporte completo» y la misma en el diagnóstico |
| CA-002-02 | Cumplido | «doctor lista lo pendiente…» y las dos pruebas de la graduación |
| CA-002-03 | Cumplido | «del boceto a personal aparece el boceto se queda y nada queda aprobado» |
| CA-003-01 | Cumplido | `tests/modos-corpus.test.js`: 30 casos; 17 de 24 señales detectadas, 7 se escapan, 2 falsas alarmas (`docs/DETECTORES-DE-RIESGO.md`) |

## Frente a la spec 2026-11-27-modos-de-riesgo-y-persona

| Criterio | Antes | Ahora |
|---|---|---|
| CA-004-05 | diferido | Cumplido (corpus de casos escritos a mano, no de proyectos reales; sin umbral) |
| CA-006-01 | diferido | Cumplido en `doctor` |
| CA-006-02 | diferido | Cumplido |
| CA-006-03 | parcial | Cumplido en `init` y `doctor` |
| CA-009-01 | diferido | Cumplido |
| CA-009-02 | diferido | Parcial: los alias funcionan y dicen el nombre nuevo; `--perfil` no guarda la persona; su retirada queda para el dueño |
| CA-009-03 | diferido | Cumplido: `prototipo` no se ofrece |
| CA-009-04 | diferido | Cumplido por tubería (spec `2026-12-04-asistente-guiado-en-cualquier-sistema`) |
| CA-003-04 | parcial | Sin cambio: no hay plantilla inicial de boceto porque no se ofrece |
| CA-008-01 | diferido | Sin cambio |
| CA-007-02 | parcial | Sin cambio |

## Detectado y no corregido

- Los detectores no ven datos de personas; `AUTHOR_NAME` y una librería de huellas en un script local dan falsa alarma.
- `tests/docs-al-dia.test.js` (índice de especificaciones) falla hasta que la integración añada las filas de las specs nuevas a `.sdd/INDICE.md`.

# Verificación: beta.4, tanda 1 (autoevaluación)

Especificación en borrador, sin aprobar. Pruebas: `tests/beta4-tanda-1.test.js`, en Windows.

| Criterio | Qué está probado | Qué no |
|---|---|---|
| CA-001-01 | Detección de identificadores, cobertura y contexto | Las órdenes `aprobar`, `run` y `resume` de principio a fin |
| CA-001-02 | Variables de autor frente a las de autenticación | — |
| CA-001-03 | La orden sin pruebas falla y la huella firmada no cambia | Los archivos generados (`AGENTS.md`) |
| CA-001-04 | Las líneas intactas con hueco no viajan; las escritas se conservan | Las reglas de ejemplo sin hueco de la plantilla sí viajan: no se distinguen de las que la persona aceptó |
| CA-001-05 | El motivo conserva su principio | `planDeReanudacion` y la salida de `resume` de principio a fin |
| CA-001-06 | Los documentos no dicen que la beta.3 esté sin publicar | No se consultó npm desde las pruebas |

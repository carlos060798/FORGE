# Especificación: la documentación dice lo que el producto hace

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: auditoría de cumplimiento del 2026-12-02 (hallazgo H12 y la parte documental de H18); specs `2026-12-02-guardian-correcciones-de-auditoria`, `2026-12-02-skills-y-comandos-que-no-danan`, `2026-12-02-salidas-y-textos-instalados-honestos` y `2026-12-02-mcp-desplegable`, cuyas verificaciones señalan frases que sus cambios volvieron falsas

## 1. Contexto y motivación

La auditoría del 2026-12-02 encontró documentos que afirman cosas que el producto ya no hace (o que nunca hizo): guías de otras herramientas sin Antigravity, listas de límites que exigen una orden global que ya no hace falta, y referencias que describen un modo de relleno que se convirtió en error. Cuatro correcciones posteriores volvieron falsas más frases. El principio XI de la constitución (honestidad documental) no se cumple.

## 2. Objetivo

Ningún documento vigente afirma una capacidad que el producto no tiene, ni niega una que sí tiene. Lo no probado se marca como tal. Una persona no técnica encuentra el camino para usar Fragua en cualquiera de las herramientas sin que se le prometa nada sin probar. El registro de cambios y el índice de especificaciones recogen las cinco correcciones.

## 3. Decisiones

- Se comprueba cada frase contra el producto, no contra la afirmación de otro documento.
- Los documentos históricos (archivo, análisis, informes, registros de verificación de otras especificaciones) no se reescriben.
- Las cifras de la última batería completa las pone quien la ejecute al integrar: donde van queda un marcador literal.
- La constitución no se edita: sus nombres desfasados quedan anotados para el dueño.

## 4. Requisitos y criterios de aceptación

### Requisito 001: sin afirmaciones retiradas

- **CA-001-01** Ningún documento vigente contiene las frases que la auditoría y las cuatro correcciones declararon falsas; una comprobación automática las rechaza si vuelven.
- **CA-001-02** Las tablas de instalación e invocación de la guía de otras herramientas nombran todas las herramientas con perfil; las tablas del guardián nombran todas las herramientas que tienen adaptador de hook.

### Requisito 002: registro e índice

- **CA-002-01** Toda carpeta de especificación con documento de requisitos tiene su fila en el índice, y las estadísticas coinciden con el recuento de carpetas y de filas.
- **CA-002-02** El registro de cambios recoge las cinco especificaciones y marca como superada la frase sobre el servidor por red que solo atendía una revisión.

### Requisito 003: camino para quien no es técnico

- **CA-003-01** La guía de otras herramientas tiene un apartado para quien no programa, que dice qué se necesita, qué escribir en cada herramienta, qué está probado y qué no.
- **CA-003-02** El índice de la documentación enlaza todos los documentos de primer nivel.

### Requisito 004: enlaces

- **CA-004-01** Ningún enlace relativo de los documentos de la raíz ni de la documentación está roto (se excluye el archivo histórico).
- **CA-004-02** La comprobación distingue enlaces, fragmentos de código y direcciones externas.

## 5. Fuera de alcance

Cambiar el comportamiento del producto; editar la constitución; fechar de nuevo especificaciones anteriores; comprobar anclas dentro de un documento y enlaces externos; probar cualquier herramienta con un modelo.

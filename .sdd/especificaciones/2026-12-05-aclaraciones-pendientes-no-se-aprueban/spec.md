# Especificación: una especificación con aclaraciones pendientes no se aprueba

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: plan de la beta pública, fase F6 (método).

## 1. Contexto y motivación

Quien redacta una especificación deja una marca donde falta un dato o algo se asumió sin certeza. Que esas marcas se resolvieran antes de aprobar dependía de que un asistente o la persona lo recordaran: nada lo impedía. Una especificación aprobada con preguntas abiertas da luz verde a construir sobre suposiciones.

## 2. Objetivo

Que la orden de aprobar no registre una especificación que todavía tiene aclaraciones pendientes, que lo decida el propio programa y que diga cuáles son.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Con al menos una marca de aclaración pendiente, la orden de aprobar la especificación termina con error, no registra nada y no cambia el estado del proyecto.
- **CA-001-02** El mensaje dice cuántas hay y lista cada una con su número de línea y su texto.
- **CA-001-03** Sin marcas pendientes, la aprobación sigue como antes.
- **CA-001-04** Una marca citada como ejemplo (dentro de un bloque de código o entre comillas de código en mitad de una frase) no cuenta. Una marca entre comillas de código que encabeza un punto de una lista y lleva dos puntos sí cuenta.
- **CA-001-05** Un bloque de código que no se cierra no oculta marcas.
- **CA-001-06** La marca que el proyecto declare en su configuración se suma a la marca de fábrica; no la sustituye.
- **CA-001-07** Aprobar por delegación el archivo de una especificación aplica la misma regla.
- **CA-001-08** Lo que se comprueba es el mismo contenido cuya huella se registra; si el archivo cambia entre una cosa y otra, no se aprueba.

## 4. Fuera de alcance

- Las aprobaciones ya registradas no se revisan: ejecutar o reanudar no cambia.
- No se juzga si una aclaración resuelta está bien resuelta.
- Las otras marcas (decisión pospuesta, pendiente) no bloquean.

## 5. Riesgos

- Quien quiera aprobar de todos modos puede borrar la marca o citarla como ejemplo. La comprobación evita olvidos, no mala fe: la persona aprueba el contenido que lee.
- Una especificación hecha desde la plantilla sin rellenar sus huecos marcados no se aprueba hasta resolverlos.

# ADR-64: El paquete instala una sola orden de terminal

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude.
> Fecha: 2026-12-06
> Spec relacionada: 2026-12-06-solo-la-orden-fragua
> Autor: Claude (el dueño pidió el cambio en conversación; la aceptación formal es suya)

## Contexto

El paquete declaraba `fragua`, `forge` y `sdd-es`. La orden `forge` puede chocar con la de Foundry, y «npx forge» y «npx sdd-es» resuelven a paquetes ajenos.

## Decisión (propuesta)

Declarar solo `fragua` en la versión 5.0.0. Se retiran la reescritura de mensajes según la orden invocada y el aviso de orden antigua.

## Consecuencias

- Incompatible para quien usara las órdenes antiguas. Va en la versión mayor y en la guía de migración.
- La constitución protege `forge run` y `forge resume` salvo en una versión mayor. Esta lo es. Su texto sigue nombrando la orden antigua: actualizarlo forma parte de la enmienda pendiente (ADR-61).
- No cambian la instrucción `/forge` dentro de la herramienta de código, el nombre interno del servidor de herramientas ni las variables `FORGE_*`.

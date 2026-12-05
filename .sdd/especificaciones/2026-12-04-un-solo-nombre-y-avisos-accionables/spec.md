# Especificación: un solo nombre y avisos que dicen qué hacer

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: brecha D-02 del plan maestro del 2026-12-02; spec `2026-10-13-renombrar-a-fragua`

## 1. Contexto y motivación

El diagnóstico, la instalación y los errores mezclan el nombre nuevo y el anterior: sugieren órdenes y variables con el nombre viejo junto a las nuevas. Muchos avisos dicen qué pasó, pero no qué hacer.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** Lo que la orden de terminal y el motor le dicen a la persona usa el nombre del producto, la orden y las variables nuevas.
- **CA-001-02** Los nombres antiguos de las variables y la orden antigua siguen funcionando.
- **CA-002-01** Todo aviso de la instalación, el diagnóstico y la configuración dice, además de qué pasó, qué hacer.
- **CA-002-02** En proyectos con fallos reales, cada aviso del diagnóstico y de la instalación va seguido de su qué hacer.

## 3. Fuera de alcance

Contenido que Fragua genera o publica y las marcas con las que reconoce lo ya generado; textos que solo lee un modelo; los formatos exportados; las órdenes de aprobación y del guardián (las integra otro trabajo en curso); la forma de dos líneas en los avisos de las integraciones externas; la documentación; el titular de la licencia.

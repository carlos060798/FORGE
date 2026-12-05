# Especificación: la herramienta se invoca con una sola orden

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: decisión D17 del plan de cierre. El dueño respondió en conversación el 2026-12-03: «solo la fragua».
> Relacionada con: spec `2026-10-13-renombrar-a-fragua`; ADR-64

## 1. Contexto y motivación

El paquete instalaba tres órdenes de terminal. Una de las antiguas puede chocar con la de otra herramienta conocida, y mantener tres nombres confunde a quien empieza.

## 2. Objetivo

Instalar el paquete deja una sola orden, la del nombre del producto.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** El paquete declara una única orden de terminal.
- **CA-001-02** La ayuda no dice que las órdenes antiguas sigan funcionando.
- **CA-001-03** Ningún texto vigente para usuarios pide teclear una orden antigua.
- **CA-001-04** Las instrucciones dentro de la herramienta de código (el flujo que se pide con barra) no cambian.

## 4. Fuera de alcance

Nombres internos del protocolo, variables de entorno antiguas, carpetas y marcadores que ya escriben los proyectos instalados. La historia (registro de cambios, guía de migración, informes y especificaciones) conserva los nombres con los que se escribió.

## 5. Compatibilidad

Es un cambio incompatible dentro de la versión mayor en preparación: quien tuviera guiones con las órdenes antiguas debe cambiarlas.

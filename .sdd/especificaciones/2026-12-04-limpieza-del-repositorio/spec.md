# Especificación: limpieza del repositorio

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: orden del dueño: «una limpia de todos los archivos que ya no se usen, skills, agents, planificación; dejen más light este repo»

## 1. Contexto y motivación

El repositorio acumula copias de trabajo de planes, informes superados, código que nada ejecuta, una skill declarada obsoleta, un alias repetido y restos sueltos. Ocupan sitio, confunden a quien explora y parte se instala en los proyectos de otras personas sin servir para nada.

## 2. Objetivo

El repositorio y el paquete contienen menos material sin uso, sin que deje de funcionar nada que el producto, una prueba o una especificación aprobada necesite.

## 3. Decisiones y límites

- **Se conserva ante la duda.** También los documentos que una especificación aprobada cita como origen, evidencia o criterio, y el que la constitución cita.
- No se retiran especificaciones, decisiones de arquitectura, la constitución, la documentación de seguridad, la compatibilidad temporal de la carpeta antigua de los guardianes ni las variantes generadas (que se regeneran desde su fuente).
- No se retiran agentes: ninguno se ha demostrado sin uso.
- Lo retirado no se pierde: está en la historia del repositorio, en el commit `1d63417` y anteriores.
- Retirar una skill y una orden cambia la superficie pública. La versión 5.0.0, que es mayor, no está publicada, y el cambio entra en ella.

## 4. Requisitos y criterios de aceptación

### Requisito 001: documentos

- **CA-001-01** Salen los documentos archivados, las copias de trabajo del plan maestro y los informes que ninguna prueba, ni el producto, ni una especificación aprobada, ni la constitución necesitan.
- **CA-001-02** Ningún enlace relativo de los documentos de la raíz ni de la documentación queda roto.
- **CA-001-03** Un documento vigente que remitía a uno retirado dice lo que necesitaba de él o dónde recuperarlo.

### Requisito 002: código que nada ejecuta

- **CA-002-01** Ningún módulo, orden, skill ni comando importa o manda ejecutar algo retirado.
- **CA-002-02** Las únicas pruebas que salen son las que tenían como único objeto un módulo retirado.

### Requisito 003: superficie pública

- **CA-003-01** Se retiran la skill `compresion-tokens`, declarada obsoleta, y la orden `/sdd.optimizar-memoria`, que era un alias; lo que hacía el alias se sigue pidiendo con `/sdd.comprimir aplicar`.
- **CA-003-02** Ninguna otra skill, orden ni configuración de ejemplo manda usar lo retirado.
- **CA-003-03** Las cifras publicadas de órdenes y skills y las variantes generadas coinciden con lo que hay en disco.
- **CA-003-04** La guía de migración de la versión mayor dice qué se retiró y qué usar.

### Requisito 004: restos sueltos

- **CA-004-01** Salen las plantillas que nada nombra, la copia repetida de un archivo de exclusiones, el guion de la compresión obsoleta y el servidor de diseño experimental que ni se publica ni se registra.
- **CA-004-02** La documentación vigente no ofrece nada de lo anterior.

## 5. Enmiendas a especificaciones anteriores

Los textos de esas especificaciones no se reescriben; esta, si se aprueba, deja sin efecto lo que sigue.

| Especificación | Estado | Qué cambia |
|---|---|---|
| `2026-11-10-metodologia-agnostica`, CA-004-05 | aprobada por delegación | Nombra `compresion-tokens` entre las skills atadas a una herramienta; la skill deja de existir (la exclusión ya la había enmendado la especificación siguiente) |
| `2026-12-02-skills-conformes`, CA-002-01 y CA-002-02 | borrador | De las cinco skills quedan cuatro |
| `2026-11-09-puerta-de-entrada-solo-dev`, CA-003-02 y CA-004-02 | borrador | El alias `/sdd.optimizar-memoria` se retira (`/sdd.optimizar` se conserva); los dos planes que se archivaron salen del árbol |
| `2026-12-04-documentacion-oficial-integrada`, «Los insumos no se borran» | borrador | Los insumos salen del árbol, salvo el que las evaluaciones citan como origen |

## 6. Fuera de alcance

Fundir o renombrar skills y agentes; borrar carpetas fuera del repositorio; retirar la compatibilidad temporal de los guardianes; publicar el paquete.

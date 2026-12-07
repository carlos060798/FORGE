# Especificación: configuración y diagnóstico que dicen qué hacer en una línea

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: auditoría del 2026-12-05, informe 4 (facilidad y comunidad), apartado de tropiezos menores; plan de cambios C2-10.

## 1. Contexto y motivación

La configuración acepta un proveedor de modelos que no existe y dice que es válido; solo el diagnóstico y la ejecución lo rechazan, mucho después. Sin contenedores o sin proveedor, los mensajes son largos o no dicen qué hacer. En Windows el diagnóstico no comprueba que la orden del servidor de herramientas se resuelva con su extensión de ejecutable.

## 2. Objetivo

Los errores más comunes de arranque se detectan al escribirlos y dicen en una línea qué hacer.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Cambiar el proveedor a uno que no existe se rechaza, no cambia el archivo y el mensaje lista los válidos.
- **CA-001-02** La validación de la configuración marca como no válido un proveedor desconocido.
- **CA-001-03** Sin contenedores, el mensaje de la verificación cabe en una línea de causa y una de qué hacer, sin el error crudo del sistema.
- **CA-001-04** Sin proveedor configurado, el mensaje cabe en una línea de causa y una de qué hacer, sin bloque bilingüe.
- **CA-001-05** En Windows el diagnóstico comprueba que la orden con la que se declara el servidor de herramientas se resuelve (incluida la variante con extensión de ejecutable) y, si no, lo dice con qué hacer.

## 4. Fuera de alcance

Cambiar las condiciones en que cada orden sale con error; los textos de otras órdenes.

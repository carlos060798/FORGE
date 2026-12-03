# Especificación: la copia para probar en el otro sistema es fiel

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: apartado «Abierto» de la validación de la ronda anterior: la orden que prueba el proyecto en el sistema de destino no servía en el equipo de desarrollo.

## 1. Contexto y motivación

La orden que ejecuta las pruebas en el sistema de destino, desde el equipo de desarrollo, parte de una copia de la última versión confirmada. En el equipo del autor no llegaba a servir: según desde qué terminal se lanzara, la copia estropeaba los nombres con caracteres no ingleses o no se podía desempaquetar. Además, la copia podía llevar los finales de línea del equipo de partida y no los del proyecto.

## 2. Objetivo

Las pruebas se ejecutan sobre una copia igual a la que obtendría quien descargara el proyecto en el sistema de destino, sea cual sea la terminal desde la que se lance.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Los nombres de archivo con caracteres fuera del inglés llegan a la copia sin cambios, también los de rutas largas.
- **CA-001-02** Los guiones que ejecuta el intérprete de órdenes del sistema de destino llegan con los finales de línea de ese sistema, aunque el equipo de partida esté configurado para convertirlos.
- **CA-001-03** La copia no toma del equipo de partida su preferencia de finales de línea para el resto de los textos.
- **CA-001-04** Desempaquetar la copia no depende de las herramientas de archivado del equipo de partida.
- **CA-001-05** Si la copia no se puede desempaquetar, la orden sale con el código de error propio y no con el de las pruebas ni el de un requisito ausente.
- **CA-001-06** La ejecución sigue sin montar la carpeta de trabajo: prueba lo confirmado.

## 4. Fuera de alcance

Cambiar con qué usuario se ejecutan las pruebas en el sistema de destino; la vía que usa un sistema instalado dentro del equipo, salvo en lo que comparte con la copia; probar cambios sin confirmar.

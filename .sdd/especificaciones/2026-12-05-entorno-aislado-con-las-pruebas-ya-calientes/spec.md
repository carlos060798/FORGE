# Especificación: el entorno aislado llega con lo que necesitan las pruebas ya preparado

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> **Retrospectiva: escrita después del código.** La corrección (commit `2b8bf4c`) se hizo sin especificación propia. Este texto describe lo que ya está hecho; no guió su construcción ni sustituye la aprobación.

## 1. Contexto y motivación

En uno de los lenguajes cubiertos por el entorno aislado, la preparación dejaba listo lo necesario para compilar, pero no lo que solo usan las pruebas. Cada ejecución en un entorno nuevo lo rehacía: la primera ejecución de una prueba trivial tardaba del orden de medio minuto y la siguiente, en el mismo entorno, unos segundos (cifras de quien hizo la corrección). La medición de la calidad de las pruebas por alteraciones abre un entorno nuevo por alteración y agotaba su tiempo antes de reunir las suficientes.

## 2. Objetivo

La primera ejecución de pruebas en un entorno nuevo no repite trabajo que se pudo hacer una sola vez al prepararlo.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** La preparación del entorno ejecuta una prueba de verdad, de modo que quede listo lo que usa la ejecución de pruebas y no solo la compilación.
- **CA-001-02** Esa prueba es desechable: vive fuera del proyecto, no queda en el entorno preparado y la preparación sigue sin copiar código del proyecto.
- **CA-001-03** Se hace durante la preparación, que es cuando hay red. Las pruebas del proyecto siguen sin red y sin poder escribir en la raíz del entorno.
- **CA-001-04** No se amplía ningún límite de tiempo para compensar la lentitud.
- **CA-001-05** La medición por alteraciones termina dentro de su tiempo en un proyecto pequeño de ese lenguaje.

## 4. Fuera de alcance

Los demás lenguajes cubiertos; las dependencias propias de cada proyecto más allá de su descarga; una cifra garantizada de segundos, que depende del equipo.

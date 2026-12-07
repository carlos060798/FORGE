# Especificación: lo que se prueba en el otro sistema se prueba como lo vería quien descarga el proyecto

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: plan de la beta pública, fases de publicación y de plataformas (`docs/informes/PLAN-BETA-PUBLICA-2026-12-04.md`).

## 1. Contexto y motivación

La última pasada completa en el sistema de destino es anterior a la beta: desde entonces cambiaron el cierre de procesos al probar en el equipo, el guardián, el panel y la medición del tipado estricto, y varias verificaciones los dejaron declarados sin probar allí. Además, la orden que prueba en ese sistema desde el equipo de desarrollo ejecuta las pruebas como administrador, que no es como las ejecuta la integración continua ni quien descarga el proyecto: lo que depende de permisos puede pasar sin haberse comprobado. El tercer sistema de escritorio no tiene ninguna comprobación automática.

## 2. Objetivo

Saber, con cifras medidas, qué pasa y qué no en el sistema de destino sobre la beta, corregir lo que falle y dejar preparada una primera comprobación automática del tercer sistema que no frene a nadie mientras no se haya visto en verde.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** La orden que prueba en el sistema de destino ejecuta las pruebas con un usuario sin privilegios de administrador.
- **CA-001-02** Cuando la persona pide expresamente usar el motor de aislamiento de su equipo desde esa prueba, la orden conserva el usuario que puede alcanzarlo.
- **CA-001-03** Lo que falla en el sistema de destino se corrige sin debilitar ninguna prueba; lo que allí no se puede comprobar se omite diciendo el motivo.
- **CA-001-04** Lo medido y lo que sigue sin probar queda escrito en los documentos de estado.
- **CA-002-01** La integración continua ejecuta la suite en el tercer sistema de escritorio sin bloquear la entrega, con las mismas piezas fijadas y permisos de solo lectura que el resto.
- **CA-002-02** Ningún documento presenta ese sistema como probado mientras el trabajo no se haya ejecutado.
- **CA-003-01** En el sistema de destino, lo que unas pruebas ejecutadas en el equipo dejan en marcha dentro de su mismo grupo se cierra también cuando terminan con normalidad.
- **CA-003-02** En el sistema de destino, una interrupción enviada desde otro programa cierra todo lo que lanzaron las pruebas.

## 4. Fuera de alcance

Declarar admitido un sistema distinto del actual; corregir lo que aparezca cuando el trabajo del tercer sistema se ejecute por primera vez; la vía que usa un sistema instalado dentro del equipo.

## 5. Riesgos

Una pasada dentro de un contenedor en el equipo del autor no sustituye a la integración continua: comparte núcleo y recursos con el equipo y no lleva el motor de aislamiento dentro.

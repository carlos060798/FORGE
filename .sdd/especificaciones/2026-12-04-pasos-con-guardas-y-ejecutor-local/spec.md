# Especificación: no se avanza sin evidencia, y probar en el equipo encuentra lo instalado y no deja procesos vivos

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: plan de la beta pública aprobado por el dueño el 2026-12-04 (fase F2, el ciclo).

## 1. Contexto y motivación

Las órdenes que mueven la etapa del proyecto permitían pasar a construir sin ninguna prueba que fallara y dar el trabajo por cerrado sin haber verificado nada: un proyecto cuyas pruebas fallaban podía quedar como terminado.

Al probar en el equipo, las pruebas no encontraban dependencias instaladas en subcarpetas ni en el entorno propio del proyecto, no encontraban programas con puntos en el nombre y, si el trabajo se interrumpía, podían quedar procesos en marcha.

## 2. Objetivo

Para abrir la construcción hace falta una prueba que falle, y para cerrar, una verificación en verde de lo que hay ahora. Quien quiera avanzar sin ellas puede hacerlo, dando un motivo que queda a la vista. Probar en el equipo funciona con lo que el proyecto ya tiene instalado y no deja nada en marcha.

## 3. Requisitos y criterios de aceptación

### 001. No se avanza sin evidencia

- **CA-001-01** No se pasa a construir sin una comprobación registrada en rojo para las pruebas que hay ahora y la especificación activa.
- **CA-001-02** No se cierra sin una comprobación registrada en verde sobre el contenido actual del proyecto; si el contenido cambia después, deja de valer.
- **CA-001-03** No se cierra con tareas abiertas; una lista de tareas que no se puede leer impide cerrar.
- **CA-001-04** La evidencia que cuenta la produce el verificador o el ciclo: un registro escrito o alterado a mano no vale, una comprobación hecha con una orden distinta de la del proyecto no vale, y un fallo posterior sobre el mismo contenido anula el verde.
- **CA-001-05** La decisión se toma con códigos de salida y estado registrado, nunca con el texto que imprimen las pruebas.
- **CA-001-06** Cuando la etapa solo consta porque la anotó una orden del asistente, confirmarla exige la misma evidencia.
- **CA-001-07** La salida explícita para avanzar sin evidencia exige un motivo, deja un registro firmado y el estado del proyecto la sigue mostrando.
- **CA-001-08** El rechazo dice qué falta y cómo obtenerlo.
- **CA-001-09** El ciclo verificado sigue abriendo la construcción (aplica él mismo la prueba en rojo) y lo que verifica en verde cuenta para cerrar.

### 002. Probar en el equipo encuentra lo instalado

- **CA-002-01** Las pruebas encuentran las dependencias instaladas en subcarpetas del proyecto.
- **CA-002-02** Las pruebas usan el entorno propio de dependencias que haya en la carpeta del proyecto.
- **CA-002-03** Se encuentran los programas cuyo nombre lleva puntos, también los que empiezan por punto.
- **CA-002-04** Lo anterior no amplía lo que puede escribir la salida de un modelo, y limpiar la copia de trabajo nunca borra nada del proyecto.

### 003. No quedan procesos en marcha

- **CA-003-01** Al agotar el tiempo máximo no queda vivo ningún proceso que lanzó la prueba.
- **CA-003-02** Si el trabajo se interrumpe o termina mientras la prueba corre, no queda vivo ningún proceso que lanzó.

## 4. Fuera de alcance

La verificación independiente sigue exigiendo el aislamiento: en un equipo sin él, la evidencia la aporta el ciclo verificado o se avanza por la salida explícita. No se aísla lo que corre en el equipo. No se protege frente a quien tiene los mismos permisos que la persona y puede producir sus propios registros.

## 5. Riesgos

Las dependencias enlazadas en la copia de trabajo son las del proyecto: una prueba que corre en el equipo puede modificarlas, como cualquier otro archivo del equipo. Hay procesos que el sistema no permite seguir cuando su padre ya terminó o cuando se mata de golpe el programa principal; esos casos se declaran, no se prometen.

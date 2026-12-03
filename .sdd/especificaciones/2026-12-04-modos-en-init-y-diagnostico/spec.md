# Especificación: elegir modo y persona al instalar, saber qué falta para el siguiente y medir los detectores

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: brecha C-02 del plan maestro del 2026-12-02; spec `2026-11-27-modos-de-riesgo-y-persona` (HU-004, HU-006 y HU-009) y su verificación

## 1. Contexto y motivación

El núcleo de los modos aplica las puertas, pero la persona no puede elegir el modo ni su perfil al instalar, nada le dice qué le falta para el modo siguiente, y los detectores de riesgo no tienen una tasa de acierto publicada.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** La instalación admite elegir el modo de riesgo, que queda en la configuración del proyecto, y la persona, que queda solo en el estado del usuario.
- **CA-001-02** Un valor que no existe, la falta de valor, el boceto (que aún no se ofrece) o una combinación sin sentido (con el asistente o en una instalación global) terminan con error antes de escribir nada y dicen qué hacer.
- **CA-001-03** Elegir al instalar nunca baja: por debajo del modo declarado o registrado termina con el código de bajada sin aprobar; por debajo de lo que exigen las señales del proyecto, con el de riesgo no declarado. En ambos casos no se escribe nada.
- **CA-001-04** Las opciones anteriores de plantilla de modo y de perfil de instalación siguen funcionando y dicen el nombre nuevo. El alias del perfil no escribe en el estado del usuario.
- **CA-001-05** La persona «experto» o «equipo» instala todas las órdenes si no se pide otro perfil; «guiado» e «individual», el perfil esencial.
- **CA-001-06** La actualización no cambia modo ni persona: si se piden, termina con error y dice la orden correcta.
- **CA-002-01** La instalación y el diagnóstico dicen «modo no soportado: puertas parciales» en los niveles sin soporte completo.
- **CA-002-02** El diagnóstico muestra el modo, la persona y, para el modo siguiente, cada puerta con su estado («existe» o «falta»). Es informativo.
- **CA-002-03** Al pasar de boceto a herramienta personal se muestra la lista «el boceto se queda» y nada queda marcado como aprobado.
- **CA-003-01** El repositorio tiene un conjunto versionado de casos para los detectores, y se publica cuántos aciertan, cuántos se escapan y cuántas falsas alarmas dan; una comprobación falla si la cifra publicada no es la medida.

## 3. Fuera de alcance

Ofrecer el boceto; mejorar los detectores; construir las puertas que faltan; que la degradación por gasto respete el nivel mínimo (CA-008-01); retirar las opciones anteriores.

## 4. Decisiones tomadas por delegación (pendientes de ratificar)

1. El boceto no se ofrece todavía al instalar, aunque el motor lo acepta: los detectores son mínimos y su tasa publicada tiene fallos.
2. El alias del perfil de instalación no guarda la persona: guardarla sin que se pida escribiría fuera del proyecto.

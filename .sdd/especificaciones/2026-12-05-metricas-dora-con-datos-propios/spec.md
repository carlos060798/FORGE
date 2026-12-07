# Especificación: métricas DORA calculadas solo con datos registrados

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: plan de la beta pública, fase F6 (método y observabilidad).

## 1. Contexto y motivación

Las cinco métricas DORA (frecuencia de despliegue, tiempo de entrega de un cambio, proporción de cambios fallidos, tiempo de recuperación de un despliegue fallido y retrabajo de despliegue) hablan de despliegues. Fragua no despliega ni observa despliegues: solo sabe de tareas, pruebas y gasto. Presentar sus indicadores del ciclo como DORA, o rellenar huecos con ceros, sería falso.

Definiciones usadas: <https://dora.dev/guides/dora-metrics/>, consultada el 2026-12-05.

## 2. Objetivo

Que la persona o su integración continua puedan anotar sus despliegues y que Fragua calcule las métricas con esas anotaciones y con las fechas de confirmación del repositorio, diciendo «no medido» donde no haya dato.

## 3. Requisitos y criterios de aceptación

### HU-001 Registro de despliegues

- **CA-001-01** Una orden anota un despliegue: entorno, resultado y fecha, y opcionalmente el commit desplegado y si respondía a un incidente. Marcar después que falló o que se recuperó añade una línea, sin reescribir las anteriores.
- **CA-001-02** Un dato no válido (resultado desconocido, fecha ilegible, sin zona horaria o futura, commit que no existe en el repositorio, identificador repetido o desconocido, opción desconocida) se rechaza sin escribir nada.

### HU-002 Cálculo

- **CA-002-01** Sin despliegues registrados en el periodo, las cinco métricas dicen «no medido» y por qué; ninguna muestra cero ni una estimación.
- **CA-002-02** Frecuencia de despliegue: cuántos se registraron en el periodo y su media por semana.
- **CA-002-03** Tiempo de entrega: mediana, sobre los cambios que van del despliegue anterior a cada despliegue, desde su fecha de confirmación hasta la del despliegue. Si falta el commit, el anterior no lo tiene o no es su antecesor, ese despliegue no se estima y se cuenta como sin dato.
- **CA-002-04** Proporción de cambios fallidos: despliegues fallidos sobre registrados en el periodo.
- **CA-002-05** Tiempo de recuperación: mediana de los despliegues fallidos con recuperación anotada. Sin ninguna, «no medido».
- **CA-002-06** Retrabajo de despliegue: solo si todos los despliegues del periodo dicen si respondían a un incidente.
- **CA-002-07** Una línea ilegible del registro no impide el informe y se cuenta.

### HU-003 Honestidad

- **CA-003-01** El informe dice que los datos son declarados y no comprobados, y con cuántos se calculó cada cifra.
- **CA-003-02** La salida en JSON sigue las mismas reglas: una métrica sin dato no lleva cifra.

## 4. Fuera de alcance

- Detectar despliegues por sí mismo o leerlos de GitHub, GitLab u otro servicio.
- Clasificar el rendimiento de un equipo o compararlo con otros.
- Presentar como DORA los indicadores del ciclo (siguen en la orden de estado).

## 5. Riesgos

- Quien pueda escribir el archivo puede inventar despliegues: las cifras valen lo que valga el registro.
- Un fallo que nadie anota hace que la proporción de fallos parezca mejor.
- La fecha de confirmación de un commit cambia si se reescribe la historia.

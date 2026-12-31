# Especificación: menos pausas y gasto bajo control

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-28
> Origen: dos pruebas de la beta.3 y el consenso de sus informes (mejoras M12 a M16). La decisión D3 (tiempo por suscripción) la dio el dueño.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen.

## 1. Contexto y motivación

En las pruebas, un agente recibió una sola sección del plan, sin los formatos que necesitaba, y nada lo dijo antes de gastar; no había forma de ver qué recibiría sin pagar. Con la vía por suscripción las llamadas se cortaban pronto, se repetían y lo cortado no contaba entero en el tope. Y una prueba ajena rota daba por cumplido que las pruebas nuevas fallaban sin implementación.

## 2. Criterios de aceptación

- **CA-001-01** Una tarea puede citar varias secciones del plan y todas llegan enteras; si falta una, la tarea se detiene antes de llamar a ningún modelo. Citar una sola sigue funcionando igual.
- **CA-001-02** Antes de la primera llamada se avisa de lo que una tarea toma de otra y no aparece en lo que recibirá, de las secciones citadas que no existen y de las secciones de datos o contratos del plan que ninguna tarea cita. Son avisos: no detienen.
- **CA-001-03** La persona puede ver, sin llamar a ningún modelo, sin proveedor y sin cambiar nada, el texto del proyecto que recibirán los agentes en cada tarea.
- **CA-001-04** Con la vía por suscripción, el tiempo por defecto de una llamada es de 600 segundos y el que fije la persona manda sobre él.
- **CA-001-05** Con la vía por suscripción, una llamada que agota el tiempo no se repite.
- **CA-001-06** Una llamada cortada por tiempo cuenta en el tope del día, como llamada y con una estimación de lo enviado.
- **CA-001-07** El error de tiempo agotado dice qué ajuste lo cambia.
- **CA-001-08** La comprobación de que las pruebas fallan sin implementación ejecuta solo las pruebas recién escritas; cuando no se puede acotar con seguridad, ejecuta todas. La comprobación posterior sigue ejecutando todas.
- **CA-001-09** Las instrucciones de planificación dicen que quien escribe las pruebas solo ve las secciones que la tarea cita.

## 3. Fuera de alcance

- Cambiar lo que se firma, quién decide en una pausa, el cierre del ciclo y el guardián.
- Detener una ejecución por los avisos de CA-001-02 (decisión del dueño).

## 4. Límites

- El aviso de CA-001-02 compara nombres y títulos: puede avisar de más o de menos. No sabe si el formato está de verdad descrito.
- Sin medir: cuánto tarda una llamada real por suscripción, si 600 segundos bastan y si el texto de CA-001-09 cambia lo que escribe el planificador.

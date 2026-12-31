# ADR-80: La vía por suscripción lanza el programa oficial de la herramienta

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-08
> Spec relacionada: 2026-12-08-construir-con-suscripcion
> Autor: Claude, a partir del encargo del dueño (falta su aceptación)

## Contexto

Quien paga una suscripción no quiere pagar además una clave. Un puente que imitaba a un modelo local funcionó, pero falseaba el registro y anulaba el tope.

## Decisión

Dos proveedores propios, `suscripcion-claude` y `suscripcion-codex`, que lanzan `claude -p` y `codex exec` sin herramientas. No se detectan solos. El permiso de gasto se concede en un terminal real tecleando un código y se guarda fuera del proyecto. El programa recibe una lista corta de variables de entorno. El consumo se cuenta en llamadas y tokens (`FRAGUA_BUDGET_CALLS`, `FRAGUA_BUDGET_TOKENS`) con tope por proyecto y día, y el importe queda sin medir.

## Alternativas descartadas

- Imitar a un modelo local: falsea el registro.
- Leer el token de la sesión y llamar a la API: toca credenciales.
- Que Fragua solo compruebe lo que escribe la herramienta: sigue siendo una opción futura; cambia el recorrido, y el dueño pidió el mismo.

## Consecuencias

- Sin tope en dólares en esta vía.
- La lista de variables envejece: si un equipo necesita otra, la llamada falla.
- El permiso y el tope protegen contra descuidos y proyectos ajenos, no contra un proceso que ya ejecuta órdenes en el equipo.
- Depende de las opciones de dos programas ajenos, que pueden cambiar.
- No admite el implementador por turnos.
- Las condiciones de los proveedores no resuelven con claridad el uso desde un producto distribuido. Revisarlas antes de publicar.

## Adenda E1-16 (plan Fragua 2.0, 2026-12-08)

- Lista de variables ampliada con `ProgramW6432`, `CommonProgramFiles`, `CommonProgramFiles(x86)`, `PROCESSOR_ARCHITECTURE`, `USERDOMAIN` y `DBUS_SESSION_BUS_ADDRESS` (121 R6). Riesgo aceptado y escrito: pasan los intermediarios de red y `NODE_EXTRA_CA_CERTS`; quien fije el entorno puede desviar la sesión.
- Tiempo máximo propio por llamada (15 min) aunque quien llama no pase señal; en Windows se mata el árbol del programa con `taskkill /T` (121 R7). No comprobado en Windows que mueran todos los nietos de un programa real.
- Los topes del día los sube solo la persona (ADR-81); la variable solo baja.
- La cuenta del día, los topes y el permiso se apuntan con candado: dos ejecuciones a la vez no pierden llamadas ni pasan del tope. La señal de quien llama también mata el árbol del programa y se contesta cuando ha salido (en Windows, borrar antes la carpeta de la llamada daba EPERM y tapaba el corte).
- El permiso no va firmado (121 R5): se concede por proyecto y proveedor con los topes por defecto, y subirlos pide otro código. Riesgo aceptado y escrito.
- Pendiente: prueba real por programa (la lanza el dueño). Sigue experimental, de uso propio y sin publicar.

# Especificación: medir las pruebas sin abrir un entorno aislado por cada error

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con otras herramientas (brecha B4 del inventario).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No debilita ninguna autorización ni firma.

## 1. Contexto y motivación

Para saber si las pruebas sirven, Fragua pone errores a propósito y mira si alguna los nota. En los dos proyectos registrados eso ocupó el 46 % y el 63 % del tiempo total. La mayor parte no se iba en las pruebas, sino en abrir un entorno aislado nuevo por cada error.

## 2. Criterios de aceptación

### HU-001 Medir en menos tiempo

- **CA-001-01** La línea base, la cobertura y todos los errores de una medición usan el mismo entorno aislado, también en la comprobación de un cambio y en la medición pedida a mano.
- **CA-001-02** Con la misma carga, medir tarda como mucho la mitad.
- **CA-001-03** Lo que no puede cambiar durante una medición no se vuelve a preguntar en cada error.

### HU-002 Sin perder rigor

- **CA-002-01** Los mismos casos dan los mismos errores detectados y no detectados que con un entorno por error, también con pruebas hechas para estropear el error siguiente.
- **CA-002-02** Cada error se mide sobre el código original restaurado, y se comprueba desde dentro del entorno antes de ejecutar nada.
- **CA-002-03** Ningún archivo, temporal, caché, proceso, puerto ni memoria compartida de una ejecución llega a la siguiente. Si algo queda, el entorno se descarta.
- **CA-002-04** Quien comprueba la limpieza está fuera del alcance del código probado.
- **CA-002-05** Red, memoria, procesos, privilegios, tamaño de archivo y tiempo máximo por ejecución son los de antes.
- **CA-002-06** Si las pruebas se cuelgan o agotan la memoria, se descarta el entorno y se sigue con otro.
- **CA-002-07** Si no se puede garantizar la limpieza, se usa un entorno nuevo por ejecución. Un fallo del mecanismo nunca cuenta como resultado de las pruebas.

### HU-003 Sin restos

- **CA-003-01** Al terminar, con éxito o con error, no queda ningún entorno abierto ni copia de trabajo.
- **CA-003-02** Si Fragua muere de golpe, el entorno desaparece solo.
- **CA-003-03** Nunca se toca un contenedor que no sea de Fragua.

## 3. Fuera de alcance

- Ejecutar solo las pruebas relacionadas con cada error.
- Varios errores a la vez.
- Las ejecuciones del ciclo que no son una medición (las pruebas de cada iteración, las puertas).
- El aislamiento propio del sistema operativo y las pruebas en el equipo: no abren contenedores.

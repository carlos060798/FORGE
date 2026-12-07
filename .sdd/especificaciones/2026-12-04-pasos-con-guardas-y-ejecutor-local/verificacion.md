# Verificación: no se avanza sin evidencia, y probar en el equipo encuentra lo instalado y no deja procesos vivos

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador.

## Fallos reproducidos antes de corregir (Windows 11, proyectos temporales)

- Con unas pruebas que fallaban, `step code` y `step done` dejaban el proyecto como terminado, sin ninguna comprobación.
- Probando en el equipo: no se encontraban las dependencias de una subcarpeta, ni las de `.venv`, ni programas como `correr.todo`, `./pasar.pruebas` o `./.probar.todo`; si el programa terminaba mientras corría `npm test`, el proceso de la prueba seguía vivo.

## Criterios

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/pasos-con-guardas.test.js`, con el Docker falso de `verificar` |
| CA-001-02 | Con prueba | Archivo cambiado, archivo nuevo, y un cambio solo en `.sdd/` que no cuenta |
| CA-001-03 | Con prueba | Lista global, lista de la especificación activa y cierre anotado por el motor. Descartar lo que el motor anotó antes de la última aprobación no tiene prueba |
| CA-001-04 | Con prueba | Registro inventado, registro auténtico retocado, otra orden y fallo posterior |
| CA-001-05 | Con prueba | Salida que dice que todo pasa con código 1 |
| CA-001-06 | Con prueba | `fase_actual: implementacion_completa` |
| CA-001-07 | Con prueba | Motivo, evento firmado, `avances_forzados` y `status` |
| CA-001-08 | Con prueba, en parte | Se comprueba el mensaje del paso a construir; los demás motivos están en el código |
| CA-001-09 | Con prueba | `fragua run` real en el equipo, con el proveedor de pruebas, y después `step done`. Con Docker real, sin probar |
| CA-002-01 | Con prueba | `tests/ejecutor-local-equipo.test.js` |
| CA-002-02 | Con prueba | Con un entorno simulado (carpeta con `pyvenv.cfg` y un programa). Con un entorno real de Python, comprobado a mano una vez |
| CA-002-03 | Con prueba | |
| CA-002-04 | Con prueba | La prueba del borrado con enlaces y la de escritura ya pasaban antes: vigilan que no se rompa |
| CA-003-01 | Con prueba | Ya pasaba antes en Windows: vigila que no se rompa |
| CA-003-02 | Con prueba en Windows | La interrupción se simula emitiendo la señal dentro del proceso: Windows no deja mandarla desde otro. En Linux la misma prueba manda la señal de verdad, pero aquí no se ejecutó |

## Pruebas ejecutadas

Un archivo cada vez (`--test-concurrency=1`), en Windows 11, sin Docker, por lotes:

| Lote | Archivos | Resultado |
|---|---|---|
| Nuevas, ciclo | `pasos-con-guardas`, `ejecutor-local-equipo`, `pruebas-en-tu-equipo`, `ciclo-hallazgos`, `ciclo-mutacion`, `ciclo-tercera-pasada` | 208: 207 pasan, 0 fallan, 1 omitida |
| Motor del ciclo | `ciclo-datos`, `ciclo-fundamentos`, `ciclo-motor`, `ciclo-motores`, `ciclo-sin-progreso`, `puertas-ciclo-completo`, `verificar-mutacion` | 142: 141 pasan, 0 fallan, 1 omitida |
| Verificador y evidencia | `verificar`, `verificar-rojo-verde`, `verificar-cero-pruebas`, `verificar-sin-lenguaje`, `puertas-verificar`, `contrato-publico`, `criterios-matriz`, `evidencia-cadena` | 158 pasan |
| Evidencia, puertas, entorno aislado | `pruebas-en-tu-equipo`, `mcp-verificar`, `verificar-en-ci`, `evidencia-comando`, `evidencia-concurrencia`, `garantia-evidencia`, `e2e/ciclo-flow`, `comandos-estado-json`, `puertas-en-el-ciclo`, `puertas-nodo-qa`, `puertas-sandbox-grafo`, `sandbox-politica`, `sandbox-copia-ilegible`, `sandbox-lenguajes`, `runner-falla-cerrado` | 182: 180 pasan, 0 fallan, 2 omitidas |
| Estado y aprobaciones | `state-machine-*` (3), `saneamiento`, `aprobacion-verificable`, `aprobaciones-identidad`, `e2e/pipeline-flow`, `pipeline-spec-activa`, `pipeline-behavior`, `estado-spec-activa-alias` | 189: 187 pasan; las 2 que fallaron daban por libres `tasks → code` y `code → done` y se actualizaron; repetidos sus archivos, 72 pasan |
| Documentación y órdenes | `garantias-documentadas`, `docs-al-dia`, `docs-enlaces-relativos`, `docs-sin-afirmaciones-retiradas`, `consistencia-cifras`, `consistency`, `copia-publica`, `documentacion-integrada`, `entradas-registradas`, `cli-ayuda`, `un-solo-nombre`, `limpieza-por-archivo`, `skills-conformes`, `skills-estandar`, `skills-solo-claude`, `anfitriones-claude`, `camino-ligero-comandos`, `comandos-estado-json`, `integration` | 286 pasan |

Las omitidas piden Docker real o un privilegio que este equipo no tiene. `npm run typecheck`, `npm run estilo`, las dos comprobaciones de generados sin errores y `npm run emular` (26 instalaciones, 0 con fallo). La suite completa no se ejecutó aquí.

## Límites

- La evidencia va sellada con la clave del usuario: quien actúe con sus permisos y la lea puede fabricarla. Tampoco juzga si las pruebas prueban algo: una orden de pruebas que siempre pase da un verde válido.
- La guarda está en `fragua step` y `validate`. Quien escriba `.sdd/estado.json` a mano (o una orden del asistente que escriba `pipeline_step`) no pasa por ella.
- Sin Docker, la única fuente de evidencia es el ciclo: tras cambiar un archivo a mano después de él, solo queda la salida explícita. Registrar una verificación hecha en el equipo es una decisión pendiente del dueño.
- La huella cuenta los archivos que viajan a la copia de pruebas; no cuenta `.env` ni los demás archivos vetados. Con más de 50 000 archivos o 512 MB no hay huella y no se puede avanzar sin la salida explícita.
- Las tareas que constan como cerradas en la lista o en el registro del motor se creen: ni una ni otro van sellados. La prueba del trabajo es el verde.
- Dependencias enlazadas: la prueba puede cambiarlas; un paquete en modo editable o un enlace de espacio de trabajo apunta al código original.
- En Windows no se localizan los procesos que quedaron sueltos porque su padre ya había terminado, tampoco tras un final normal. Nada se cierra si el programa se mata de golpe. Linux y macOS: sin probar.

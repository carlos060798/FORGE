# Especificación: exportación de trazas en OpenTelemetry, apagada de serie

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: plan de la beta pública, fase F6 (método y observabilidad).

## 1. Contexto y motivación

Lo que hace una ejecución queda en archivos del proyecto. Quien ya observa sus sistemas con OpenTelemetry no puede verlo junto al resto.

Referencias consultadas el 2026-12-05:

- OTLP 1.12.0: <https://opentelemetry.io/docs/specs/otlp/> (trazas estables).
- Exportador OTLP y sus variables: <https://opentelemetry.io/docs/specs/otel/protocol/exporter/>.
- Convenciones GenAI, en estado **Development** (pueden cambiar): <https://github.com/open-telemetry/semantic-conventions-genai>, `docs/gen-ai/client-inference.md` y `docs/registry/attributes/gen-ai.md`.

## 2. Objetivo

Que quien lo active en su entorno reciba en su colector una traza de cada ejecución del ciclo, con tiempos, resultados y consumo, sin que salga nada del contenido del trabajo.

## 3. Requisitos y criterios de aceptación

### HU-001 Activación

- **CA-001-01** Apagada de serie. Solo la activa una variable del entorno de la persona; las variables estándar del colector por sí solas, o cualquier archivo del proyecto, no la activan.
- **CA-001-02** El destino, las cabeceras y el tiempo máximo se leen de las variables estándar del exportador. Una configuración que Fragua no puede cumplir (otro protocolo, destino no válido, cabeceras que viajarían sin cifrar a otro equipo) no envía nada y lo dice.

### HU-002 Formato y envío

- **CA-002-01** El envío es OTLP/HTTP con codificación JSON, con los identificadores en hexadecimal, los enumerados como enteros y los enteros de 64 bits como texto.
- **CA-002-02** Solo se reintentan los códigos que la especificación permite, dentro del tiempo máximo. Un rechazo parcial se informa y no se reintenta.
- **CA-002-03** Un fallo al exportar no cambia el resultado ni el código de salida de la ejecución.

### HU-003 Contenido

- **CA-003-01** Hay un tramo por la ejecución, uno por tarea, uno por paso del ciclo, uno por ejecución de pruebas y uno por llamada a un modelo, con proveedor, modelo y consumo.
- **CA-003-02** No salen prompts, respuestas, código, rutas de archivos, descripciones de tareas, mensajes de error, hallazgos ni salidas de pruebas; solo identificadores, nombres de paso, códigos y cifras. Las cabeceras no aparecen en la traza ni en la consola.
- **CA-003-03** Un consumo que el proveedor no informa se omite; no se envía como cero.
- **CA-003-04** En las pruebas que el ciclo corre en el equipo, las variables de cabeceras del colector no están en su entorno, porque suelen llevar la credencial.

## 4. Fuera de alcance

- Métricas y registros de OpenTelemetry; gRPC y protobuf binario.
- Propagar contexto de traza hacia el proveedor o desde un proceso padre.
- El motor clásico más allá de la ejecución y sus tareas; `verificar`, la API y el servidor MCP.

## 5. Riesgos

- Los identificadores de tarea, de agente y de modelo los escribe la persona: si pone contenido ahí, sale (acotado y filtrado).
- Los atributos GenAI pueden cambiar de nombre: están en desarrollo.
- Un colector lento retrasa el final de la orden hasta el tiempo máximo.

# Verificación: exportación de trazas en OpenTelemetry

> Autoevaluación de Claude, sin revisión independiente. Fecha: 2026-12-05.

## Qué se ejecutó

- `tests/telemetria-otlp.test.js`: en rojo antes de la implementación (6 de 7: no existían los módulos; la que pasaba comprueba que sin activar no se envía nada) y en verde después. El criterio CA-003-04 se añadió durante la implementación, también primero en rojo.
- El colector es un servidor HTTP local de la propia prueba. Las pruebas de ciclo completo usan la línea de órdenes real, el proveedor de pruebas y `pruebas_en: equipo`, sin Docker.
- Formato y atributos contrastados el 2026-12-05 con las páginas citadas en la especificación.

## Criterios

| Criterio | Cómo se comprobó |
|---|---|
| CA-001-01 | configuración por unidad y ciclo completo con las variables estándar puestas y sin activar: el colector no recibe nada |
| CA-001-02 | tabla de destinos, cabeceras y protocolos no admitidos |
| CA-002-01 | forma del documento construido con sucesos fabricados |
| CA-002-02 | respuestas 503, 400, 401, 500, rechazo parcial y colector mudo |
| CA-002-03 | colector que rechaza, puerto cerrado y protocolo no admitido: el código de salida no cambia |
| CA-003-01 a CA-003-03 | sucesos y llamadas con una marca en todos los campos de texto, y ciclo completo buscando nombres de funciones y rutas del proyecto |
| CA-003-04 | filtro de entorno de las pruebas en el equipo |

## Límites

- **No se ha probado contra un colector real** (OpenTelemetry Collector ni un servicio): nadie ajeno a esta prueba ha aceptado el documento.
- No se ha validado contra los archivos `.proto` con una herramienta oficial.
- Los atributos `gen_ai.*` están en desarrollo y pueden cambiar. `error.type` solo distingue llamada cortada del resto.
- `fragua resume` comparte el mismo camino que `run` pero no tiene prueba propia de extremo a extremo; tampoco el destino https.
- En el modo clásico solo salen la ejecución y las tareas.
- La lista cerrada evita copiar campos de texto; un identificador de tarea, agente o modelo que la persona escriba con contenido y forma de identificador sí sale.
- El filtro de CA-003-04 solo cubre las pruebas que el ciclo corre en el equipo. El modo clásico hereda tu entorno.

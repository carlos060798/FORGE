# Verificación: los bloques de las órdenes no chocan con el guardián

Reglas del guardián sin cambios (ningún archivo de `core/evidencia/` ni de `guardian/` tocado).

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001 | Cumplido | `tests/guardian-bloques-de-comandos.test.js` (fuente y variante del plugin). Antes del cambio fallaba (commit de prueba en rojo). También comprobado pasando cada bloque por el guardián real. |
| CA-002 | Cumplido | mismo archivo, CA-002 |
| CA-003 | Cumplido | mismo archivo, CA-003: cd con variable o sustitución seguido de escritura relativa; programa de una línea y redirección que escriben `spec_aprobado`/`pipeline_step`; ruta con rodeo `./.sdd/../.sdd/estado.json` (con la normalización de rutas que aplica el guardián). |
| CA-004 | Cumplido | `tests/skills-exportar-bundle.test.js`, CA-004-01, con la variable que la orden pide añadir |

## Cómo se arregló

- Comprobación de la app: ya no cambia de carpeta; las órdenes de paquetes reciben la carpeta como prefijo y los archivos de despliegue se buscan dentro de ella.
- Exportación: la etapa la lee el paso de detección (no escribe); el programa que crea el paquete recibe la decisión en una variable de entorno y no nombra los campos de aprobación.

## Límites

- La decisión de incluir las piezas de construcción la toma ahora el agente a partir de la salida del paso de detección. Si no añade la variable, el paquete sale sin esas piezas (falla hacia menos contenido, no hacia más permisos).
- No verificado dentro de una herramienta en una sesión real.

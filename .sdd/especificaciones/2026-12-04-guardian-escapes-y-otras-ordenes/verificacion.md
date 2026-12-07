# Verificación: el guardián juzga lo que la terminal va a ejecutar y cubre otras órdenes que pasaban

> **Autoevaluación de Claude, sin revisión independiente.** Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/f1-guardian`
> Prueba: `tests/guardian-escapes-y-otras-ordenes.test.js` (28). En rojo antes del código: 19 fallaban y 9 pasaban (los controles legítimos), commit anterior al primer cambio. Un caso añadido después (el estado del flujo desde una herramienta externa) también se vio en rojo antes de su corrección.
> Las órdenes de las pruebas se entregan al guardián como texto: ninguna se ejecuta.

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 los escapes se juzgan como la forma limpia | Hecho para las formas probadas | «R001»: terminal de tipo Unix, PowerShell y `cmd`, por la función y por el guardián, también con un agente de solo lectura. No es la gramática completa de ninguna terminal |
| CA-001-02 las rutas de Windows siguen siendo rutas | Hecho | «CA-001-02» y `tests/guardian-comillas-barra.test.js` en verde |
| CA-001-03 la orden entregada a otra terminal se lee con sus reglas | Hecho | «CA-001-03» |
| CA-001-04 los escapes legítimos siguen pasando | Hecho para la lista | «CA-001-04»: órdenes cotidianas |
| CA-002-01 borrado en bloque con variables y rutas de entornos Unix en Windows | Hecho | «CA-002-01»: tres pruebas; la de las formas `/c/…` solo corre en Windows |
| CA-002-02 copia en espejo y llamadas de la biblioteca del sistema | Hecho cuando el destino está escrito | «CA-002-02». Con la ruta en una variable no se ve |
| CA-002-03 borrar carpetas de trabajo sigue permitido | Hecho | «CA-002-03» |
| CA-003-01 órdenes envueltas | Hecho para los envoltorios de la lista | «CA-003-01»: dos pruebas |
| CA-003-02 orden codificada | Hecho para PowerShell | «CA-003-02». Código decodificado por otras vías: límite |
| CA-004-01 cambios permanentes | Hecho para las formas reconocidas | «CA-004-01»: dos pruebas. Planificador de tareas e importación de registro: límite |
| CA-004-02 archivos que arrancan la sesión | Hecho | «CA-004-02»: tres pruebas, con una carpeta personal temporal. **No probado sobre un perfil real** |
| CA-004-03 configuración global de git | Hecho | «CA-004-03» |
| CA-005-01 herramientas externas con orden o rutas | Hecho por nombre de campo | «CA-005-01»: eventos construidos. **No probado con ningún servidor real** |
| CA-005-02 herramientas desconocidas | Hecho | «CA-005-02» |
| CA-005-03 declaración de servidores | Hecho solo al escribir el archivo entero | «CA-005-03» |
| CA-005-04 límites escritos | Hecho | «CA-005-04»; `docs/PROBLEMAS-CONOCIDOS.md` GU-1 a GU-4 |
| CA-006-01 nada se debilita y la metodología sigue pasando | Comprobado con lo que hay | Pruebas del guardián y evals (cifras abajo) y medición de falsos positivos |

## Cifras

Ejecutadas el 2026-12-05 en Windows 11, sobre el código final, archivo a archivo (`--test-concurrency=1`), sin Docker y sin la suite completa:

- guardián (los 27 `tests/guardian-*.test.js`, `tests/pre-tool-guard.test.js` y `tests/evals/guardian.test.js`): 922 pruebas, 915 pasan, 0 fallan, 1 omitida, 6 pendientes (límites declarados como `test.todo`);
- otras pruebas que usan el guardián, la instalación o los documentos tocados:
  37 archivos (documentos y cifras, hooks y anfitriones, MCP del guardián, instalación y plugin, agentes, diagnóstico, configuración, aprobaciones, simulaciones y copia pública): 603 pruebas, 603 pasan;
- `npm run typecheck`, `npm run estilo`, `generar-skills --verificar` y `generar-anfitriones --verificar`: sin errores;
- `npm run emular`: 26 instalaciones emuladas, 0 comprobaciones con fallo. No sustituye la prueba dentro de cada herramienta.

`tests/evals/casos-guardian.json` pasa de 69 a 96 casos; los nuevos que bloquean llevan al lado un control legítimo parecido.

## Falsos positivos medidos

Bloques de terminal de `commands/`, `agents/`, `skills/` y `anfitriones/` (144 archivos Markdown, 420 bloques, 2607 unidades entre bloques enteros y líneas), evaluados con las reglas de la base (`95ea0e7`) y con las nuevas, sin saber la terminal y con la del bloque: **ninguna unidad detenida ni antes ni después**. La medición es de las reglas de terminal y de esos textos; no dice nada de lo que escriba un agente en una sesión real.

Detenciones nuevas que son deliberadas o aceptadas:

- cambiar la configuración global o del sistema de git, incluida la lista de carpetas de confianza;
- sin saber la terminal, una ruta de Windows que leída con la barra como escape nombra un archivo protegido (`.\env`);
- una herramienta externa que nombra en un repositorio remoto una ruta protegida;
- un campo de una herramienta externa llamado como una orden se lee como orden aunque no vaya a una terminal.

## Qué queda abierto

- Lo que el texto no deja ver: variables y sustituciones en nombres sobre los que se escribe, una variable como ruta o verbo, textos que la terminal une, llamadas de .NET con la ruta en una variable, carpetas de arranque pedidas al sistema, el planificador de tareas, la importación de un archivo de registro, código decodificado al ejecutarse, alias y funciones de la propia orden.
- Herramientas externas: lo que no llegue en un campo de nombre reconocido; las direcciones de red; la lista de órdenes permitidas de los agentes de solo lectura no se les aplica.
- La declaración de servidores se puede editar por partes o desde la terminal sin que se juzgue. **Decisión del dueño**: mantenerla editable (como hoy) o protegerla.
- La protección de la carpeta de estado de la persona y de las claves de aislamiento y de modo del proyecto no se ha tocado (fuera de alcance).
- Un proyecto ya instalado no recibe nada de esto hasta `fragua update`; con el hook nuevo y las reglas viejas, el guardián falla cerrado y lo pide.
- No verificado dentro de ninguna herramienta en una sesión real, ni en Linux ni en macOS.

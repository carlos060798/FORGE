# ADR-69: La extensión de opencode exporta las dos interfaces y falla cerrado

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-herramientas-al-dia (REQ-001)
> Autor: Claude (falta la aceptación del dueño)

## Contexto

El guardián de opencode no es una orden registrada en un archivo de datos: es un programa que la herramienta carga. La versión mayor vigente (2) cambió la interfaz de esos programas. La que generaba Fragua exporta la forma anterior, que la 2 no carga, y una extensión que no carga no detiene la sesión: las herramientas se ejecutan sin guardián.

En los equipos conviven las dos versiones mayores. Según el código publicado (v2.4.5 y v1.19.6, leídos el 2026-12-05), la 2 lee de la exportación por defecto `id` y `setup`; la 1, desde la 1.18.29, lee `id` y `server`.

## Decisión

1. Un solo archivo con una exportación por defecto `{ id, setup, server }`. No importa el paquete de la herramienta: la definición oficial devuelve el objeto tal cual.
2. El archivo se queda en `.opencode/plugins/`. La carpeta `.opencode/plugin/`, que la herramienta también lee, se protege igual.
3. Falla cerrado dentro del hook: argumentos que no se pueden evaluar, guardián ausente, `node` ausente, salida distinta de 0 y tiempo agotado lanzan una excepción, que en las dos versiones impide la llamada.
4. `node` se busca solo en las entradas absolutas del PATH, nunca en la carpeta del proyecto. El guardián se lanza sin intérprete de órdenes (salvo la plantilla con orden legada).
5. `fragua doctor` avisa mientras el archivo instalado siga la forma anterior; `fragua update` lo sustituye.

## Alternativas consideradas

- **Generar solo la forma 2.** Deja sin guardián a quien siga en la 1.
- **Dos archivos, uno por versión.** Cada versión intentaría cargar el de la otra y habría que mantener dos copias de la misma barrera.
- **Preguntar la versión instalada al instalar.** El proyecto lo comparten equipos distintos y la herramienta se actualiza sola.
- **Usar solo los permisos declarativos de la herramienta.** No ejecutan las reglas del guardián.

## Consecuencias

- Las versiones 1 anteriores a la 1.18.29 no cargan la forma doble: quedan sin guardián. Es un límite declarado en `docs/COMPATIBILIDAD.md`.
- Lo que Fragua no controla sigue abierto: si la herramienta no puede cargar el archivo o su configuración lo desactiva, la sesión continúa. `opencode.json`, que es donde se desactiva, sigue editable por el agente.
- Nada se probó con la herramienta instalada: las pruebas ejecutan el archivo generado contra un doble escrito a partir de la interfaz documentada.

## Cuándo revisitar

Cuando la herramienta retire la forma `server`, cambie la firma del hook o permita exigir que una extensión cargue.

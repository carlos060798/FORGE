# Spike T9: hooks por agente y directorio de trabajo (Copilot y Kiro)

> **Estado: solo documentación, ninguna herramienta real.** Consultado el 2026-11-30 con dos búsquedas web genéricas (sin nombres del proyecto ni datos personales). Etiquetas: `[DOC]` lo dice la documentación pública consultada (resumen del buscador, no leí las páginas completas); `[NV]` no verificado: requiere la herramienta real o la página entera. Nada de lo de aquí autoriza a escribir un adaptador: sirve para decidir **qué probar a mano** (spec guardian-autonomo §9, T15) y qué no prometer.

## Qué se quería saber

1. ¿Puede un agente nombrado en la herramienta llevar su propio hook, para fijar `--agente <nombre>` (mecanismo de identidad de la spec §4.4)?
2. ¿Desde qué directorio se lanza el hook? (de eso depende el anclaje `relativo` de `node ".fragua/guardian/entrada.js"`.)

## GitHub Copilot

| Pregunta | Lo que dice la documentación | Etiqueta |
|---|---|---|
| ¿Hook por agente? | La cabecera (frontmatter) de un agente personalizado puede declarar un mapa de eventos `hooks`; esos hooks (de orden o HTTP) corren solo mientras ese agente está seleccionado y **se suman** a los de sesión, usuario, repositorio, complementos y política. Se documenta para la **CLI de Copilot**; la documentación de VS Code lista `hooks` en `.agent.md` como ámbito «solo para ese agente» en el arnés local | `[DOC]` |
| ¿Sustituye o suma al hook global? | Suma (según el resumen). Qué pasa si los dos devuelven decisiones distintas: no encontrado | `[DOC]` suma / `[NV]` precedencia |
| ¿El evento trae el nombre del agente? | No encontrado. Un hook por agente haría innecesario que lo traiga: el nombre iría en la orden (`--agente`) | `[NV]` |
| Nombres de evento | `preToolUse` / `PreToolUse` se aceptan en camelCase y PascalCase | `[DOC]` |
| Directorio de trabajo | En el formato de hooks del repositorio existe un campo opcional `cwd` («directorio de trabajo del script, relativo a la raíz del repositorio»). **No encontré** confirmación de que los hooks declarados en la cabecera de un agente lo resuelvan igual, ni cuál es el directorio si falta | `[DOC]` campo `cwd` en el formato del repositorio / `[NV]` en agentes y cuando falta |
| ¿Doble evaluación? | La spec ya la señala: Copilot lee también la configuración de hooks de Claude; un mismo evento podría pasar por dos guardianes | `[NV]` |

**Conclusión (Copilot):** el mecanismo existe en el papel para fijar `--agente` por agente, pero el formato exacto de la cabecera, la precedencia frente al hook global y el directorio de trabajo **no están confirmados**. El campo `cwd` del formato del repositorio es la palanca para el anclaje: si Copilot lo respeta, la orden `relativo` con `cwd` en la raíz resuelve el problema sin el modo `absoluto`. **No se escribe el adaptador** (`agentes-nativos.js` sigue sin hooks por agente) hasta la prueba manual.

## Kiro

| Pregunta | Lo que dice la documentación | Etiqueta |
|---|---|---|
| ¿Hook por agente? | En la CLI 2.x los hooks iban dentro del archivo de configuración del agente; en la actual hay archivos independientes `.kiro/hooks/*.json`, y **los perfiles de agente conservan hooks propios del perfil en una lista plana `hooks`** (la guía de migración enseña un `preToolUse` con `matcher`) | `[DOC]` |
| ¿Puede bloquear? | Sí: en `preToolUse`, el código de salida 2 bloquea la herramienta y devuelve STDERR al agente (CLI 2.x). Las versiones nuevas (IDE ≥ 1.4.236, CLI ≥ 3.4.0) añaden reescribir las entradas de la herramienta | `[DOC]` |
| ¿El evento trae el nombre del agente? | El JSON por STDIN lleva `hook_event_name`, `cwd`, `session_id`, `tool_name` y `tool_input`; **ningún nombre de agente** | `[DOC]` |
| Directorio de trabajo | `cwd` es un **campo del evento**, no una opción de configuración: indica desde dónde corre la sesión y **puede variar**. No encontré una clave `cwd` en la configuración del agente (la tabla de campos de la referencia de configuración no cargó entera) | `[DOC]` campo del evento / `[NV]` clave de configuración |
| Fallo abierto o cerrado | No encontrado | `[NV]` |

**Conclusión (Kiro):** un hook en el perfil del agente serviría para fijar `--agente`, y el evento trae `cwd` para anclar por dato en lugar de por suposición. Pero Fragua **no tiene adaptador de hook para Kiro** (`SIN_ADAPTADOR_POR_AHORA`) y el formato actual cambió entre versiones (hooks incrustados → archivos `.kiro/hooks`): escribir uno hoy es apostar por un formato que se ha movido. Primero la prueba manual.

## Qué cambia en el diseño

- **Nada en el código** por este spike. El mecanismo `--agente` y la regla restrictiva (T10) ya existen y no dependen de ninguna de las dos herramientas.
- **El anclaje `relativo` sigue siendo una suposición** (`[NV]`) para las dos. Para Kiro hay un dato mejor (el `cwd` del evento) que un futuro adaptador podría usar; para Copilot, el campo `cwd` del hook.
- **A probar a mano (T15, del dueño, herramienta real):** (1) Copilot: ¿el hook de la cabecera del agente corre, con qué directorio, y suma o sustituye al global?; (2) Copilot: ¿evalúa dos veces un evento si hay hooks de Claude y de Copilot?; (3) Kiro: ¿el hook del perfil corre con `cwd` en la raíz del proyecto?; (4) Kiro: ¿un código distinto de 2 deja pasar?
- **No prometer** en `docs/ANFITRIONES.md` identidad automática para ninguna de las dos.

## Fuentes consultadas (resumen del buscador; páginas sin leer enteras)

- Copilot: documentación de hooks de GitHub Docs (`docs.github.com/en/copilot/reference/hooks-reference`, `.../concepts/agents/hooks`) y de VS Code (`code.visualstudio.com/docs/agent-customization/hooks`).
- Kiro: `kiro.dev/docs/cli/hooks/`, `kiro.dev/docs/cli/v3/hooks-migration/`, `kiro.dev/docs/hooks/` y `kiro.dev/docs/custom-agents/configuration-reference/`.

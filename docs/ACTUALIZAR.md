# Actualizar Fragua

> **Fragua es experimental.** Es una beta pública experimental. Haz commit de tu proyecto antes de actualizar: `fragua update` sobrescribe archivos sin preguntar.

> Tipo: Guía
> Última revisión: 2026-12-06. `fragua update` se ejecutó ese día en Windows 11 con Node 24.20, en carpetas temporales nuevas, con Claude Code y con Codex CLI como herramienta instalada (sin abrir ninguna de las dos). **No verificado:** una actualización desde una versión anterior real, `fragua update --global`, Linux y macOS.

Actualizar son **dos pasos distintos**, y el código los separa:

| Paso | Qué cambia | Orden |
|---|---|---|
| 1. Actualizar el paquete | La orden `fragua` de tu equipo | `npm` o `git`, según cómo instalaste |
| 2. Refrescar lo instalado en el proyecto | Los archivos que `fragua init` copió a tu proyecto | `fragua update` |

`fragua update` **no descarga nada**: copia al proyecto lo que trae el paquete que ya tienes instalado (`cmdUpdate`, en `cli/comandos/instalar.js`). Si no haces antes el paso 1, vuelve a copiar la misma versión.

## Requisitos

- Fragua ya instalada en el proyecto con `fragua init` ([INSTALAR.md](INSTALAR.md)).
- El proyecto con el control de versiones limpio (`git status` sin cambios), para poder ver y deshacer lo que cambie.

> **En Windows:** si PowerShell dice que la ejecución de scripts está deshabilitada, escribe `npm.cmd` y `fragua.cmd`, o usa el Símbolo del sistema.

## 1. Actualizar el paquete

**Dónde:** TERMINAL.

| Cómo instalaste | Orden | Estado |
|---|---|---|
| Desde npm | `npm install -g fragua@beta` | No verificado: solo vale si el paquete está publicado (`npm view fragua version` responde con un número) |
| Desde el repositorio clonado (`npm install -g .`) | En la carpeta `FORGE`: `git pull`, después `npm install` | No verificado en esta revisión |
| Desde un `.tgz` | Instala el `.tgz` nuevo con `npm install -g ./fragua-<versión>.tgz` | No verificado |

Comprueba con `fragua --version` qué versión quedó.

## 2. Refrescar lo instalado en el proyecto

**Dónde:** TERMINAL, en la raíz del proyecto.

```bash
fragua update
```

**Qué deberías ver:** el recuadro con el nombre, una línea «Actualizando núcleo en: <carpeta>», la línea «(.sdd/ no se toca; en <archivo de hooks> solo se pasa a la forma actual lo que escribió una versión anterior, guardando antes una copia)», las mismas líneas con `✓` que al instalar (hooks, skills, comandos, agentes, servidor MCP «ya declarado») y, al final, «Núcleo actualizado. Tu .sdd/ y settings.json se conservan.» (en Codex nombra su archivo de hooks). Tu salida variará.

Después, `fragua doctor`, y reinicia la sesión de tu herramienta. Codex pide volver a aprobar el hook cuando cambia.

## Qué recuerda

`fragua update` decide qué instalar, por este orden (`resolverInstalacion`):

1. Lo que escribas en la orden: `--integracion`, `--perfil`, `--con-hooks`, `--sin-hooks`, `--con-mcp`, `--carpeta-skills`.
2. Lo guardado en la sección `instalacion` de `.sdd/sdd.config.yaml`: herramienta o herramientas, perfil, carpeta de skills y si pediste hooks o MCP.
3. Si no hay nada guardado, las carpetas de herramienta que encuentre en el proyecto.
4. Si no hay perfil guardado y ya hay comandos fuera del perfil esencial, lo trata como perfil completo y lo dice: «Esta instalación ya tiene comandos fuera del perfil esencial: se actualizan todos (perfil completo).»

Si pasas alguna de esas opciones, `update` guarda la elección en `.sdd/sdd.config.yaml` (sección `instalacion`). Observado: `fragua update --ruta tecnico` sobre una instalación esencial de Claude Code dejó 38 comandos, 18 agentes y 42 skills, y escribió `perfil: "completo"`.

No cambia el modo de riesgo (eso es de `fragua init --modo`). La ruta sí se puede cambiar: `fragua update --ruta guiado|tecnico`.

## Qué se actualiza

| Qué | Dónde |
|---|---|
| Copia del guardián y hooks | `.claude/hooks/` (Claude Code) o `.fragua/guardian/` (Codex) |
| Skills, comandos y agentes de Fragua | Las carpetas de cada herramienta instalada (`.claude/`, `.agents/skills/`, `.codex/agents/`) |
| Declaración del servidor MCP | `.mcp.json` o `.codex/config.toml`, si no estaba |
| Registro de hooks | Claude Code: **no añade** hooks a `settings.json`; solo pasa a la forma actual lo que escribió una versión anterior, y antes guarda una copia `settings.json.copia-previa`. Codex: vuelve a registrar la orden en `.codex/hooks.json`, fusionando sin quitar lo tuyo |
| Líneas de `.gitattributes` para la copia del guardián | Solo en un repositorio de Git |

## Qué queda a salvo

Comprobado el 2026-12-06 añadiendo una línea a cada archivo y ejecutando `fragua update` (Claude Code, Windows):

- `.sdd/` (especificaciones, memoria, decisiones, aprobaciones, registros). Única excepción, leída en el código: la sección `instalacion` de `.sdd/sdd.config.yaml`, y solo si pasas opciones en la orden.
- `AGENTS.md` y `CLAUDE.md`: no se reescribieron.
- `.claude/settings.json`: quedó byte a byte igual.
- Un archivo tuyo con otro nombre dentro de una carpeta de la herramienta (por ejemplo `.claude/commands/mio.md`): se quedó.

## Advertencias antes de actualizar

- **Sobrescribe sin avisar lo que Fragua instaló y tú cambiaste.** Observado: una línea añadida a `.claude/commands/sdd.estado.md` desapareció tras `fragua update`, sin ningún aviso. Si editaste un comando, un agente o una skill de Fragua, guarda tu versión con otro nombre o haz commit antes.
- **No borra lo que sobra.** Si una versión nueva deja de instalar un archivo, `update` no lo quita: lo lista como «Restos de una versión anterior que Fragua ya no instala (no se borra nada)».
- **Todo el equipo con la misma versión.** `fragua desinstalar` y la comprobación del guardián comparan con el paquete instalado en cada equipo.
- **Sale con 0 aunque avise.** Lee los `⚠`. Solo sale con 1 si no pudo escribir alguna ruta o si la orden es inválida.

## Escenarios

| Quiero | Orden |
|---|---|
| Poner al día lo instalado tras actualizar el paquete | `fragua update` |
| Pasar del perfil esencial al completo | `fragua update --ruta tecnico` |
| Volver a la ruta guiada | `fragua update --ruta guiado` (no borra los comandos que sobran; observado: los 38 siguieron en la carpeta. Quítalos tú) |
| Dejar de registrar el guardián en actualizaciones futuras | `fragua update --sin-hooks` (no borra el archivo ya escrito) |
| Añadir otra herramienta | `fragua init --integracion <clave>` (es `init`, no `update`) |
| Reparar una copia del guardián que `doctor` da por modificada o ausente | `fragua update` |

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| «✗ No existe <carpeta>. Ejecuta 'fragua init' primero.» | El proyecto no tiene instalación, o no estás en su raíz | Ve a la raíz del proyecto, o ejecuta `fragua init` |
| «✗ update no cambia el modo ni la persona. Qué hacer: en la carpeta del proyecto, fragua init --modo <modo>» | Pasaste `--modo` o `--persona` a `update` | Usa `fragua init` con esa opción |
| «✗ --con-hooks y --sin-hooks se excluyen: elige una.» | Las dos opciones a la vez | Deja una |
| «✗ Perfil desconocido: "<x>". Los válidos son: esencial, completo.» | Valor de `--perfil` mal escrito | `esencial` o `completo` |
| «⚠ No se cambia <archivo>: no se pudo guardar una copia previa junto a él (<archivo>.copia-previa).» | No pudo crear la copia antes de cambiar el registro de hooks, así que no lo cambió | Libera ese nombre o borra copias antiguas, y repite |
| «⚠ <archivo> es un enlace: no se revisa ni se cambia.» | El archivo de hooks es un enlace simbólico | `fragua doctor`; si dice que el registro es el anterior, cámbialo a mano |
| «⚠ fragua update NO terminó bien: N ruta(s) sin escribir» (código 1) | Alguna ruta es un enlace, una unión o un archivo que Fragua no escribe a través de él | Resuelve cada ruta de la lista y repite |
| «⚠ Restos de una versión anterior que Fragua ya no instala (no se borra nada):» | Quedan archivos que esta versión ya no instala | Quítalos a mano si no los usas; si alguno es tuyo, déjalo |
| Tras actualizar, la herramienta sigue igual | La sesión no recargó la configuración, o no hiciste el paso 1 | Reinicia la sesión; comprueba `fragua --version` |

## Próximos pasos

1. `fragua doctor` para comprobar lo que quedó: [INSTALAR.md](INSTALAR.md#4-diagnosticar).
2. Cambios entre versiones: [MIGRACION-5.0.md](MIGRACION-5.0.md).
3. Quitarlo: [DESINSTALAR.md](DESINSTALAR.md).
4. Límites: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).

# Desinstalar Fragua

> **Fragua es experimental.** Es una beta pública experimental. Haz commit de tu proyecto antes de quitar nada.

> Tipo: Guía
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4. `fragua desinstalar` se ejecutó el 2026-12-06 y, sin `--confirmar`, el 2026-12-30, en Windows 11, en carpetas temporales nuevas con los archivos de Claude Code y de Codex CLI instalados. **Verificado solo en Windows.** No verificado: Linux, macOS, una instalación hecha por una versión anterior, y el efecto dentro de una herramienta real (lo comprobado es el efecto sobre los archivos). `npm uninstall -g fragua` no se ejecutó para esta página.

Quitar Fragua son tres cosas separadas: lo instalado **en el proyecto**, la **orden** de tu equipo y **los datos** que quedan. Ninguna orden hace las tres.

## Requisitos

- La orden `fragua` todavía instalada: desinstala primero del proyecto y después quita la orden. Al revés, ya no tienes con qué quitar lo del proyecto.
- La misma versión de Fragua que instaló el proyecto: solo reconoce como suyo lo que escribe la versión instalada.

- Si construiste con `fragua run --copia` (beta.4), cierra antes esa copia con `fragua copia traer` o `fragua copia descartar`. `fragua copia limpiar` borra las que ya no usa ningún proyecto. Después de quitar la orden solo podrás hacerlo a mano.

> **En Windows:** si PowerShell dice que la ejecución de scripts está deshabilitada, escribe `fragua.cmd` y `npm.cmd`, o usa el Símbolo del sistema.

## 1. Ver qué quitaría

**Dónde:** TERMINAL, en la raíz del proyecto.

```bash
fragua desinstalar
```

No borra nada. **Qué deberías ver:** una cabecera «Fragua — quitar del proyecto (herramientas: …)» y hasta tres listas: «Borraría (N archivos que escribió Fragua)», «Editaría (se quita solo lo de Fragua; lo tuyo se queda)» y «Dejaría (no es de Fragua o no se puede asegurar)», cada entrada de esta última con su motivo. Termina con «No se ha cambiado nada. Para quitarlo: fragua desinstalar --confirmar». Tu salida variará.

Observado el 2026-12-06 sobre instalaciones recién hechas en un repositorio de Git: 50 archivos con Claude Code (perfil esencial) y 55 con Codex CLI (perfil esencial). El 2026-12-30, con la ruta guiada de la beta.4, que añade el diseño: 83 con Claude Code y 89 con Codex CLI.

## 2. Quitarlo del proyecto

**Dónde:** TERMINAL, en la raíz del proyecto.

```bash
fragua desinstalar --confirmar
```

**Lo confirmas tú:** antes de borrar, la orden muestra un código de un solo uso y espera a que lo teclees. Sin un terminal real (un asistente, una tubería o integración continua), o con el código mal tecleado, sale con 1 y no borra nada.

**Qué deberías ver:** las mismas listas con «Se borra», «Se edita» y «Se deja», y una línea final «Hecho: N archivos borrados, N editados, N carpetas vacías quitadas. .sdd/ se conserva.». Tu salida variará.

Repetir la orden después no hace daño: dice «Nada que borrar. No se ha cambiado nada.» o «No queda nada de Fragua que quitar en este proyecto.».

## 3. Quitar la orden de tu equipo

**Dónde:** TERMINAL, en cualquier carpeta. Solo si la instalaste de forma global.

```bash
npm uninstall -g fragua
```

Si la instalaste con doble clic, haz doble clic en **Desinstalar Fragua**, en la misma carpeta `instalador`: pregunta por cada carpeta que preparó, quita la orden y borra sus accesos del escritorio. Node.js y tus carpetas se quedan.

Si instalaste desde el repositorio clonado, borra después la carpeta `FORGE` si no la quieres. No verificado: esta orden no se ejecutó para esta página.

## Qué quita

Solo lo que reconoce como suyo: igual, byte a byte, a lo que escribe la versión instalada (`core/instalacion/desinstalar.js`).

| Qué | Dónde |
|---|---|
| Comandos, agentes y skills | Las carpetas de cada herramienta instalada (`.claude/`, `.agents/skills/`, `.codex/`…) |
| Guardián | Los hooks de cada herramienta y la copia `.fragua/guardian/`, si su sello cuadra |
| Servidor MCP | Solo la entrada de Fragua en la configuración de cada herramienta |
| Instrucciones | `AGENTS.md` y `CLAUDE.md` si son lo que Fragua generaría hoy; si no, solo su sección de `CLAUDE.md` |
| `.claudeignore` y las líneas de `.gitignore` y `.gitattributes` que añadió `init` | En la raíz del proyecto |
| La comprobación al terminar, si la activaste (beta.4) | Su gancho en `.claude/settings.local.json` o `.codex/hooks.json` |
| Carpetas que quedan vacías | Las que vació la propia orden |

## Qué no borra

- **`.sdd/` entero:** especificaciones, memoria, decisiones, configuración, los puntos de `fragua versiones` y los registros con tus datos. Qué hay y cómo se borra: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).
- **Un archivo que cambiaste**, o que escribió otra versión: se deja y se lista con el motivo «distinto de lo que escribe esta versión de Fragua: lo cambiaste o es de otra versión». Observado: tras añadir una línea a un agente, ese archivo se dejó, y `AGENTS.md` también, con el motivo «no es igual a lo que Fragua generaría hoy: es tuyo o lo cambiaste».
- **Un archivo de configuración que no se puede leer como JSON estricto** (por ejemplo, con comentarios): se deja, con el motivo «quita a mano lo de Fragua».
- **Enlaces y uniones:** no se siguen ni se borran.
- **Tus hooks, tus servidores MCP y tus permisos** en esos mismos archivos.
- **Nada de tu carpeta personal:** una instalación hecha con `fragua init --global`, la persona guardada y la clave local de aprobaciones (en Windows, bajo `%LOCALAPPDATA%\fragua\`) siguen ahí. Se quitan a mano.
- **El plugin de Claude Code**, si lo instalaste como plugin: se quita desde Claude Code.
- **La orden `fragua`:** es el paso 3.
- **La clave de API de tu entorno.**
- **Lo que ya esté en el historial de Git.**

## Límites de lo verificado

Según el registro de verificación de la especificación `2026-12-06-quitar-fragua-del-proyecto` (sin aprobar; lo escribió quien aplicó el cambio, no es una revisión independiente):

- 14 pruebas automáticas sobre la orden, todas en verde, en Windows 11 con Node 24.20.
- Que la orden trabaja solo en el proyecto actual (criterio CA-002-09) **no tiene una prueba propia**: se dedujo leyendo el código.
- Que el proyecto queda igual que antes de instalar se comprobó en un proyecto limpio de prueba, no en proyectos reales.
- Linux y macOS: no verificado.

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| «✗ fragua desinstalar no conoce «<opción>». No se ha cambiado nada.» (código 1) | Una opción distinta de `--confirmar` | La única opción es `--confirmar` |
| «✗ No se puede reconocer lo de Fragua, así que no se ha borrado nada: …» (código 1) | No pudo preparar la instalación de referencia con la que compara | Repite la orden; si sigue igual, quita a mano lo que lista `fragua doctor` |
| Un archivo aparece en «Dejaría» y lo quieres fuera | Lo cambiaste, o lo instaló otra versión | Si no lo cambiaste, ejecuta antes `fragua update` y repite. Si es tuyo, bórralo a mano |
| «la copia del guardián no coincide con su sello (…): no se borra» | `.fragua/guardian/` está modificada o es de otra versión | `fragua update` y repite, o bórrala a mano |
| «No se pudo con:» seguido de rutas (código 1) | Un archivo dejó de ser un archivo normal o no se pudo borrar | Ciérralo en otros programas y repite, o bórralo a mano |
| `fragua` no se reconoce | Quitaste la orden antes que lo del proyecto | `node <ruta de FORGE>/cli/index.js desinstalar`, o reinstala y repite |

## Próximos pasos

1. Borrar los datos que quedan en `.sdd/` y fuera del proyecto: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).
2. Volver a instalar: [INSTALAR.md](INSTALAR.md).
3. Contar por qué lo quitaste: [SUPPORT.md](../SUPPORT.md).

Límites: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).

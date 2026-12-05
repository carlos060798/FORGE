# Verificación: Windows primero

> Estado: verificación sin aprobar. La spec y ADR-43 siguen en borrador/propuesta: la aprobación es del dueño.
> Fecha: 2026-11-30. Equipo: Windows 11, Node 24, Docker Desktop (contenedores Linux), PowerShell y Git Bash.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 `config set` con CRLF cambia el valor | **Tiene prueba** | `tests/windows-primero.test.js`, en una carpeta con espacio y ñ; estaba en rojo antes del arreglo |
| CA-001-02 conserva CRLF en todas las líneas y solo cambia esa | **Tiene prueba** | misma suite; exige que el valor haya cambiado (si no, pasaría con el archivo intacto) |
| CA-001-03 con LF sigue siendo LF | **Tiene prueba** | misma suite |
| CA-001-04 `config show <sección>` sin CR sobrantes | **Tiene prueba** | misma suite |
| CA-001-05 ruta con espacios y no ASCII | **Tiene prueba** | todas las pruebas de `config` usan `prueba ñandú <aleatorio>` |
| CA-002-01 función de consejo por plataforma | **Tiene prueba** | `comandoParaDefinirVariable` en `cli/comandos/comun.js` |
| CA-002-02 `doctor` la usa | **Tiene prueba** | `doctor` real tras un `init` real, sin claves en el entorno |

## Lo comprobado ejecutando en este Windows 11 (no es una promesa para otras ediciones de Windows)

| Qué | Resultado |
|---|---|
| `init`, `status`, `config get/show`, `doctor`, `comprobar-sitio`, `guardian evaluar` (cursor, gemini) y el hook de Claude, en una carpeta temporal con espacio y ñ | Funcionan |
| Aislamiento con Docker real: `FORGE_TEST_DOCKER=1 node --test tests/sandbox-real.test.js` | 12 de 12 pasan (380 s con la máquina cargada) |
| `config set` de una clave de dos niveles con CRLF | Fallaba; corregido (W-01) |
| Consejo de `doctor` para definir la clave | Decía `export`; corregido (W-02) |

## Reportado, no corregido (archivos de otros bloques de trabajo)

- `claude-hooks/context-manager.js:180` y `:193`: los mensajes de tope de gasto aconsejan `export FORGE_BUDGET_BLOCK_USD=…` y `export FRAGUA_BUDGET_BLOCK_USD=…`, que no valen en PowerShell.
- `init` imprime «Claude Code CLI no detectado en PATH» aunque Claude Code se use desde un editor (ya conocido).

## No verificado

- Rutas de más de 260 caracteres: el intérprete de comandos del equipo ni siquiera pudo entrar en la carpeta de prueba.
- Docker Desktop apagado de verdad (estaba encendido; «apagado» solo se simuló en otras pruebas).
- Otras ediciones de Windows (10, Server) y otros usuarios con nombres con tilde en `C:\Users\<nombre>`: solo se probó una carpeta temporal con ñ, no el perfil de usuario.
- Git Bash como shell de los comandos `/sdd.*` y de los hooks: no se probó aquí con Claude Code real.
- `instalar.ps1` e `instalar.sh`: sin probar.

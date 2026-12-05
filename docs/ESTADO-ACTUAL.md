# Estado actual de Fragua (5.0.0-beta.1, experimental)

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> **Fecha:** 2026-12-04. Este documento es el estado de referencia: si una cifra de otro documento no coincide, manda esta página.

## Qué es, en una frase

Fragua es un método de desarrollo guiado por especificaciones con una orden de terminal, `fragua`: una persona aprueba la especificación, las pruebas se escriben antes que el código y decide su código de salida. Las pruebas corren en tu equipo (sin aislamiento) o en un contenedor Docker sin red, según elijas.

## Cifras (última suite completa)

| Medida | Valor | Cómo se midió |
|---|---|---|
| Suite completa con Docker real | 6826 pruebas: 6786 pasan, 1 se cortó porque el equipo se suspendió (ese archivo, repetido solo, pasa: 12 de 12), 33 saltadas, 6 por hacer. Medida sobre `ed1a3ba`, antes de los cambios de documentación | `npm test` con `FORGE_TEST_DOCKER=1` el 2026-12-03, Windows 11, Node 24 |
| Suite final sin Docker real | 6790 pruebas: 6744 pasan, 2 fallaron por un enlace en las dos páginas de entrada, corregido (sus archivos, repetidos, pasan: 88 de 88), 38 saltadas, 6 por hacer | `npm test` el 2026-12-04, Windows 11, sin Docker real |
| Instalaciones emuladas | 26, con 0 fallos | `npm run emular`. Emula la instalación; no prueba ninguna herramienta |
| Componentes | 14 agentes, 38 comandos y 30 skills | Conteo de archivos |
| Especificaciones | Ver `.sdd/INDICE.md`: la mayoría en borrador; **ninguna completada** | Las aprueba el dueño |

**Las pruebas saltadas** son sobre todo las que dependen de enlaces simbólicos, de una cuenta real o de otra plataforma. **Linux es experimental** y no se validó sobre esta versión; la última integración continua comprobada estaba en rojo. **macOS está sin probar.**

Probar en el equipo (`pruebas_en: equipo`) se probó con el proveedor de pruebas, **nunca con un modelo real**. Las ejecuciones con modelo real son anteriores: sueltas, en tareas pequeñas, con Anthropic y dos con Gemini por la vía compatible con OpenAI.

## Lo que funciona y está probado

Probado con pruebas automáticas, y en parte con modelo real en la validación anterior:

- **Ciclo verificado** de planificación, pruebas, implementación y mutación, con las pruebas en el equipo o aisladas en Docker (Docker real probado solo en Windows 11 con Docker Desktop).
- **Puertas de calidad en el ciclo**: tras las pruebas, cada puerta declarada en `sdd.config.yaml` se ejecuta; si una no pasa, la tarea vuelve al implementador con la salida. Solo una herramienta ausente (código 127) pide revisión humana. Probado con Docker falso y un modelo guionizado, no con un modelo real.
- **`fragua verificar`**: veredicto aislado sobre un proyecto sin llamar a ningún modelo. Incluye mutación, `--desde` con git neutralizado, `--registrar` con cadena de evidencia firmada y `--comprobar-evidencia`.
- **Perfiles de agente por rol** (planificador, QA, implementador): el proyecto solo puede apretar; lo que intente ampliar se ignora y se anota. Pruebas por capas, con mutaciones que las pruebas detectan. Faltan las tareas F6 y F7 de su especificación.
- **Estado del ciclo sellado**: los puntos de guardado y la sesión llevan un sello con una clave del usuario, fuera del proyecto. Un repositorio no puede fabricar un estado que el ciclo acepte.
- **Proveedores**: Anthropic, OpenAI y Ollama pasan la batería de conformidad común con herramientas contra servidores falsos; **con llamadas reales, en esta línea solo consta Anthropic**; los registros del 2026-10-25 de [PRUEBAS-INDEPENDIENTES.md](PRUEBAS-INDEPENDIENTES.md) recogen además dos ejecuciones con Gemini por el proveedor `openai` apuntando a su endpoint compatible (una se detuvo por cuota), transcritas a mano y **no repetidas (no verificado aquí)**; OpenAI propiamente dicho y Ollama, solo con servidores falsos; niveles neutrales `alto`, `medio` y `economico`. Un nombre de proveedor desconocido **detiene** la ejecución con `ErrorProveedorDesconocido`, en vez de caer en otro. **Gemini** (alias `google`) por HTTP, sin SDK: ADR-27 en **propuesta**, HU-007 de la spec de proveedores en borrador; probado solo con un servidor falso, **sin probar con la API real**.
- **Instalación agnóstica** (11 herramientas y 2 carpetas comunes): `fragua init --integracion <clave[,clave]>` para Claude Code, Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose, la carpeta común y una genérica. Desde una fuente neutral instala skills, comandos (como skills; en Gemini CLI también `.toml`), roles, agentes nativos donde el formato está confirmado y `AGENTS.md`. Comprobado en parte, sin modelo, en Codex CLI 0.172.0 y Gemini CLI 0.71.1; **ninguna herramienta está probada de extremo a extremo con un modelo** (la prueba manual F5 está pendiente). Detalle en [ANFITRIONES.md](ANFITRIONES.md); el plan, en [PLAN-AGNOSTICO.md](PLAN-AGNOSTICO.md).
  - **Guardián fuera de Claude Code** (`--con-hooks`): Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf y opencode, con una orden que localiza la copia de `.fragua/guardian/` desde cualquier subcarpeta. **Protege lo que decide qué se ejecuta** en cada herramienta (registro e interruptores de hooks, declaraciones MCP de Antigravity y Kiro, carpetas de agentes, comandos, skills y hooks); solo el dueño lo edita, con `FRAGUA_EDITAR_GUARDIAN=1`. El guardián es una red de seguridad, no un límite; Codex, Gemini CLI, Antigravity y Windsurf fallan abiertos. Kiro, Zed y Goose no tienen adaptador. Sin ver bloquear dentro de una sesión.
  - **Plugin de Claude Code** con hooks propios (`hooks/hooks.json`), validado con `claude plugin validate` (2.1.334, pasa con avisos); sin probar en una sesión ni instalado desde un marketplace.
  - **`doctor` e instalador neutros:** no suponen Anthropic ni Claude Code; el ping usa el proveedor configurado.
  - **Skills sin `model:`** fuera de Claude Code (los niveles se traducen a `alto/medio/economico`) y **validación estricta del estándar de skills** (`validarSkill` estricto sobre lo instalado en cada herramienta).
  - **`AGENTS.md` por herramienta:** usa la sintaxis de invocación de esa herramienta y trae el bloque «Flujo Fragua en esta herramienta».
  - **Ninguna skill se excluye por el anfitrión** (spec `2026-12-02-skills-conformes`, borrador): `SKILLS_SOLO_CLAUDE` está vacía; las skills que invocaban scripts usan `fragua indice …` y `fragua memoria consultar …`; `effort-router` declara `compatibility` de Claude Code. Las dos skills que publican (`github-connect`, `vercel-deploy`) muestran primero y publican tras confirmar, sin pisar `.sdd/`; probadas con dobles, no contra los servicios. Sin probar en una herramienta real.
- **Servidor MCP con perfil `verificacion`**: expone solo `verificar`, sin gasto, con límites del entorno del usuario. Por stdio y por HTTP (con saludo, sin sesión, y la revisión sin estado 2026-07-28; solo detrás de un proxy TLS, sin OAuth: [DESPLIEGUE.md](DESPLIEGUE.md)). Comprobado sin modelo con Gemini CLI 0.71.1 y Codex 0.172.0.
- **Contrato público**: esquemas versionados en `docs/contrato/` y una prueba que falla si el código se aparta de ellos.

## Seguridad: lo que ya no puede hacer un repositorio ajeno

La mayor parte de la revisión consistió en un patrón: **un archivo del proyecto, que puede venir de un repositorio ajeno, decidía algo que protege al usuario**. Todo lo siguiente está cerrado con prueba que fallaba antes:

| Lo que el repositorio ya no puede |
|---|
| Enviar la clave del modelo a otro servidor (`base_url`, `api_key`) |
| Escribir en tu carpeta personal con el instalador |
| Subir el tope de gasto, ni con un `tope.json` o un `sesion.json` fabricados |
| Bajar los precios para que el gasto no cuente |
| Pedir más recursos del contenedor (CPU, memoria, tiempo) |
| Presentar una tarea como verificada con un estado fabricado (sello) |
| Llevar al modelo un archivo ajeno con una ruta `../` o un enlace |
| Autorizar destinos de red con un URL plantado en el propio código |
| Forzar la bifurcación de la cadena de evidencia con dos registros a la vez |
| Ampliar sus herramientas, rutas o topes desde su propio perfil de agente |
| Escribir la configuración de las herramientas de calidad (`tsconfig`, `biome`, etc.) desde el implementador |

## Límites conocidos (sin cerrar)

- **Sin verificar, en una sola lista:** la prueba manual F5 en una herramienta real; el ciclo con Docker real en Linux; el proveedor nativo `gemini` con la API real (lo registrado se ejecutó por el endpoint compatible); y la CI de Linux, que nunca ha estado verde.

- **Docker real solo está medido en Windows 11** (Docker Desktop, ver «Cifras»). **En Linux y macOS no**: el aislamiento, los tiempos y el consumo en contenedor allí no se han medido.
- **La integración continua en Linux no ha estado verde.** El último run documentado de `main` (2026-11-09, commit `8cc2e58`) falló en `Tests (Node 22)`, `Aislamiento con Docker real` y `Pruebas con Docker real`; clasificar por qué exige leer los logs, que requiere `gh auth login` del dueño (tarea T8 de `2026-11-09-ci-verde-y-cuarentena`). **Hoy no se ha comprobado.**
- **El modelo real no se ha usado con las funciones nuevas.** El delimitador de datos ajenos, las puertas en el ciclo y los perfiles de agente no se han probado con un modelo de verdad.
- **Gasto calculado frente a factura:** no comparado. Las tarifas son una lista interna.
- **Integraciones GitHub, GitLab y Jira:** probadas solo contra servidores falsos.
- **Estado del ciclo sellado:** un estado guardado en otro equipo, o tras perder la clave, no se puede reanudar. Es el precio de que el repositorio no pueda fabricarlo.
- **Un adversario deliberado** puede imitar la señal de aserción de la medición de mutación. Está documentado en `GARANTIAS-Y-LIMITES.md`.
- **Secretos partidos, en base64 o en hexadecimal** no los detecta el control de salida. Documentado como límite.
- **Servidor MCP de edición** (`editar` en `core/mcp/herramientas.js`): escribe con las reglas de coder y qa, sin pasar por el perfil de agente. Está fuera del ciclo; pendiente de decidir si entra en esta entrega.
- **Política del usuario para los perfiles de agente**: hoy solo viene de variables de entorno, no de un archivo de estado. Decisión pendiente.
- **Pruebas sensibles a la carga**: con la máquina muy ocupada pueden agotar su tiempo; aisladas pasan.

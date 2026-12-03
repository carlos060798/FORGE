> English: [README.en.md](README.en.md) (traducción de este documento; si difieren, manda el español).

<div align="center">

# Fragua (antes FORGE)

**Desarrollo Guiado por Especificaciones (SDD), independiente de la herramienta de código, con un ciclo de verificación aislado. Una sola metodología neutral que se adapta a Claude Code, Codex, Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed y Goose**

[![CI](https://github.com/carlos060798/FORGE/actions/workflows/ci.yml/badge.svg)](https://github.com/carlos060798/FORGE/actions/workflows/ci.yml)
[![Versión](https://img.shields.io/badge/versión-5.0.0--beta.1-blue)](CHANGELOG.md)
[![Licencia](https://img.shields.io/badge/licencia-MIT-green)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D20.0.0-brightgreen)](package.json)

</div>

## Dos puertas

| Si… | Entra por |
|---|---|
| no programas y quieres una página web sencilla | [Quiero crear algo](docs/QUIERO-CREAR-ALGO.md) |
| programas y quieres probarlo en tu repositorio o con tu equipo | [Quiero integrarlo en mi equipo](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md) |

## Qué es

Fragua lleva una idea escrita en lenguaje natural hasta código probado, pasando por una especificación que **una persona aprueba** antes de que los agentes escriban nada. Orquesta 14 agentes, 38 comandos y 30 skills desde una fuente neutral; un enrutador de anfitriones genera lo que cada herramienta entiende (skills, comandos, agentes, guardián, servidor MCP y archivo de instrucciones). Qué está probado en cada una y qué no, en [docs/ANFITRIONES.md](docs/ANFITRIONES.md). Guarda todo el estado en `.sdd/` para retomar entre sesiones.

Lo que lo distingue es una decisión de diseño: **el veredicto sobre el código lo da el código de salida de las pruebas, ejecutadas en un contenedor sin red, y no la opinión de un modelo.**

---

## Estado (léelo primero)

Fragua está en **pre-beta**. La fuente de referencia, con cifras, fechas y commits, es **[docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md)**; esta tabla es un resumen.

| Qué | Estado |
|---|---|
| Paquete en npm | **No publicado.** `5.0.0-beta.1` se instalará con la etiqueta `beta`. Hoy se instala clonando el repositorio |
| Plataforma de esta versión | **Windows 10 y 11 con Node ≥ 20 es la única plataforma admitida.** Linux: **experimental** (se intenta no romperlo, sin promesa). macOS: **sin probar**. Idioma: solo español. Decisión en propuesta: [ADR-43](.sdd/arquitectura/ADR-43-alcance-de-esta-version-windows-y-espanol.md) |
| Suite de pruebas en Windows | El resultado de la última pasada completa, con su fecha, está en [docs/ESTADO-ACTUAL.md](docs/ESTADO-ACTUAL.md). El criterio para publicar la beta (tres pasadas seguidas sin fallos) no consta cumplido: [docs/LISTA-PREVIA-BETA.md](docs/LISTA-PREVIA-BETA.md) |
| Integración continua en Linux | Linux es experimental: **sin verde todavía** y no se promete que lo esté. El estado actual lo muestra la insignia de arriba |
| Aislamiento con Docker real | Probado en **Windows** (Docker Desktop). **Sin probar** en Linux ni macOS |
| Modelo real | Probado con Anthropic, tareas pequeñas en JavaScript, Python y Go. **Sin probar** con OpenAI, Ollama ni Gemini |
| Integraciones GitHub, GitLab y Jira | Probadas solo contra servidores simulados |
| Mantenimiento | Una persona. Sin plazos garantizados, salvo el acuse de recibo de un aviso de seguridad: 14 días naturales ([GOVERNANCE.md](GOVERNANCE.md), [SUPPORT.md](SUPPORT.md), [SECURITY.md](SECURITY.md)) |

## Para quién sí y para quién no

- **Sí:** quien programa o supervisa código y quiere un proceso con especificación, pruebas y trazabilidad.
- **No (todavía):** quien espera «no-code». Necesitas Docker, una clave de API y leer los veredictos del ciclo.
- **Sin conocimientos técnicos, para una página web sencilla:** hay un camino más corto, sin Docker ni clave, que revisa el sitio sin ejecutarlo: [docs/CAMINO-LIGERO.md](docs/CAMINO-LIGERO.md). Es parcial y no sustituye la revisión de una persona. Qué escribir en cada herramienta: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md#si-no-programas-el-camino-para-cualquier-herramienta).

## Cómo funciona

```
idea → discovery → ir → design → spec → [aprobación humana] → plan → tasks → code → done
```

Cada etapa deja un artefacto en `.sdd/` y se puede reanudar (`/sdd.implementar continuar`).

**Aprobación humana.** No se puede pasar de `spec` a `plan` sin `fragua aprobar spec`, que exige una terminal real y teclear un código; la transición comprueba además un registro firmado con el hash vigente de la spec. Esa comprobación se aplica en `fragua step` (`cli/runner.js`) y la máquina de estados se niega a pasar de `spec` a `plan` si quien la llama no aporta el verificador; no se ha verificado que ningún otro camino (por ejemplo, editar `.sdd/estado.json` a mano) quede cubierto por otro medio. Matiz honesto: eso prueba que alguien ejecutó la aprobación, **no** que la revisó, y un agente con el mismo usuario del sistema podría falsificarla. Existe `step --force --motivo` para saltarla y deja un evento firmado. Ver [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md).

**Ciclo verificado (por defecto en 5.0.0)** para tareas de código:

1. Un agente escribe pruebas que deben fallar antes de que exista el código.
2. Otro implementa y no puede tocar las pruebas.
3. Las pruebas corren en Docker sin red.
4. Decide el código de salida de las pruebas, no un modelo.
5. Tope de gasto por sesión (2 USD por defecto) y pausa para que decidas cuando no puede terminar solo.

Guía: [ciclo-verificado.md](docs/ciclo-verificado.md). Qué falla y cómo recuperarse: [QUE-PASA-SI-FALLA.md](docs/QUE-PASA-SI-FALLA.md).

## Qué es agnóstico y qué no

Tres niveles, de más a menos independiente de la herramienta. **Ninguna herramienta está probada de extremo a extremo con un modelo en esta versión.** Con Codex CLI 0.172.0 y Gemini CLI 0.71.1 instalados se comprobó, sin modelo, que descubren las skills, arrancan o conectan el servidor MCP y registran los hooks; Antigravity, Cursor y las demás no se probaron ([docs/ANFITRIONES.md](docs/ANFITRIONES.md)).

| Nivel | Qué es | Estado fuera de Claude Code |
|---|---|---|
| **Motor** | `fragua run`, `resume`, `verificar`, el servidor MCP y la API HTTP. El ciclo verificado y el aislamiento con Docker | Agnóstico: no depende de ninguna herramienta. Solo Anthropic está probado con llamadas reales; OpenAI y Ollama, contra servidores falsos |
| **Metodología** | Comandos, agentes y skills | Una fuente neutral y una variante por herramienta: Claude Code recibe comandos y subagentes; Gemini CLI, comandos `.toml`, skills y agentes; Codex, Antigravity y las demás, skills, roles `rol-*` y agentes nativos donde su formato está confirmado. Sin subagentes, un rol se ejecuta en la misma conversación |
| **Guardián** | Reglas que bloquean comandos destructivos, secretos y escrituras de agentes de solo lectura | En Claude Code, por hooks. En Codex, Gemini CLI, Antigravity, Copilot, Cursor, Windsurf y opencode, con `--con-hooks`: Codex, Gemini CLI, Antigravity y Windsurf **fallan abiertos**; Kiro, Zed y Goose no tienen guardián. Es una red de seguridad, no un límite |

Límites y problemática vigente fuera de Claude Code: [docs/limitations.md](docs/limitations.md). Cómo se usa en otra herramienta: [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md).

## Requisitos

| Requisito | Por qué |
|---|---|
| Node ≥ 20 | Los hooks y la CLI. El guardián de Claude Code es un proceso de Node: **sin Node no se ejecuta**, y no hay modo de reserva en Bash. Con el registro anclado a `$CLAUDE_PROJECT_DIR` que escribe `fragua init`, un `node` ausente o un archivo movido **bloquean** (salida 2). Un proyecto instalado antes conserva el registro relativo, que dejaba pasar, hasta `fragua update` o hasta cambiarlo a mano (`fragua doctor` lo señala); el registro anclado depende de que el anfitrión defina `CLAUDE_PROJECT_DIR` y no está probado en cada uno. «Falla cerrado» vale solo ante un evento ilegible, módulos que no cargan, copias antiguas de `shared/guardian-reglas.js` y un evento sin `tool_name`; el resto de límites está en [docs/hooks.md](docs/hooks.md) y [SECURITY.md](SECURITY.md). Ver [REVERIFICACION-SEGURIDAD](docs/informes/REVERIFICACION-SEGURIDAD.md). Ver [docs/runtime.md](docs/runtime.md) |
| Docker en marcha | `fragua run` ejecuta el código generado en un contenedor sin red. Sin Docker: `--motor clasico` (modo 4.x, sin aislamiento) |
| `ANTHROPIC_API_KEY` (u otra) en tu entorno | Las claves nunca se leen del archivo del proyecto |
| Proyecto en JS/TS, Python o Go | Lenguajes cubiertos por el ciclo verificado |
| Una herramienta de código | `fragua init --integracion <clave[,clave]>`. Claude Code (el valor por compatibilidad si no se indica nada) recibe comandos, subagentes y hooks. Las demás reciben su variante; el guardián con `--con-hooks` y el servidor MCP con `--con-mcp`. Matriz y verificación por herramienta: [docs/ANFITRIONES.md](docs/ANFITRIONES.md) |

## Instalación

Hasta que el paquete se publique:

```bash
git clone https://github.com/carlos060798/FORGE && cd FORGE
npm install && npm install -g .
cd <tu-proyecto>
fragua init          # perfil esencial y preset lean; detecta la herramienta por sus carpetas
# o elige: fragua init --integracion codex,gemini --con-hooks --con-mcp
fragua doctor        # comprueba Node, Docker, clave, hooks y proveedor
```

Cuando se publique: `npm install -g fragua`. No uses `npx forge`: descargaría otro paquete llamado `forge`.

`fragua init` sin opciones instala el perfil **esencial** (solo el camino principal en el menú `/`, con las skills que usa y una configuración corta) y el preset **lean** (los seis agentes esenciales, en nivel medio). Todo lo demás es opcional: `--perfil completo`, `--preset startup|enterprise`.

**Nombres:** el producto es *Fragua*; las órdenes `fragua`, `forge` y `sdd-es` son equivalentes; el estado vive en `.sdd/`. Variables `FRAGUA_*` (las `FORGE_*` antiguas se siguen leyendo). Detalle en [MIGRACION-5.0.md](docs/MIGRACION-5.0.md).

## Primera tarea

Dentro de Claude Code, en tu proyecto, en este orden (en otra herramienta la invocación cambia: ver [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)):

```
/sdd.especificar "una idea en una frase"   →  fragua aprobar spec  (en una terminal)
/sdd.planificar
/sdd.tareas
/sdd.implementar                            →  ciclo verificado en un contenedor
/sdd.estado
```

Guía de una página, con qué hacer en cada pausa: **[docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md)**.

## Qué incluye

| Pieza | Cantidad | Dónde |
|---|---|---|
| Agentes | 14 (el preset `lean` activa 6; el ciclo usa 3) | [docs/agents.md](docs/agents.md) |
| Comandos `/sdd.*` | 38 | [commands/](commands/) |
| Skills | 30 | [skills/](skills/), [docs/tools.md](docs/tools.md) |
| Hooks | Guardián, memoria, contexto y convenciones (`guardian/`) | [docs/hooks.md](docs/hooks.md), [docs/runtime.md](docs/runtime.md) |
| Proveedores LLM | Anthropic, OpenAI y compatibles, Ollama, Gemini, Stub (CI) | [docs/configuration.md](docs/configuration.md) |

**Opcional (apagado por defecto):** servidor MCP (`fragua mcp`; para ponerlo en un servidor, [DESPLIEGUE.md](docs/DESPLIEGUE.md)), API HTTP local (`fragua api`), dashboard (`fragua ui`, `localhost:3001`) e **integraciones externas** con GitHub, GitLab y Jira Cloud (`fragua integraciones`). Ver [integraciones-externas.md](docs/integraciones-externas.md). Todos los subcomandos: [referencia-cli.md](docs/referencia-cli.md).

## Documentación

Organizada por lo que necesitas hacer. Índice completo: [docs/0-INDICE.md](docs/0-INDICE.md).

| Necesito… | Tipo | Lee |
|---|---|---|
| Empezar | Tutorial | [PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md), [getting-started.md](docs/getting-started.md), [EJEMPLO-API-REST.md](docs/EJEMPLO-API-REST.md) |
| Resolver una tarea concreta | Guía | [configuration.md](docs/configuration.md), [extending-forge.md](docs/extending-forge.md), [guia-anadir-proveedor.md](docs/guia-anadir-proveedor.md), [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md), [MIGRACION-5.0.md](docs/MIGRACION-5.0.md) |
| Consultar un dato exacto | Referencia | [referencia-cli.md](docs/referencia-cli.md), [api-reference.md](docs/api-reference.md), [api-http.md](docs/api-http.md), [servidor-mcp.md](docs/servidor-mcp.md), [GLOSARIO.md](docs/GLOSARIO.md) |
| Entender por qué es así | Explicación | [core-concepts.md](docs/core-concepts.md), [architecture.md](docs/architecture.md), [mapa-de-modulos.md](docs/mapa-de-modulos.md), [ciclo-verificado.md](docs/ciclo-verificado.md), decisiones en [.sdd/arquitectura/](.sdd/arquitectura/) |

## Garantías y límites

- Cada garantía publicada enlaza a una prueba automática: [GARANTIAS-Y-LIMITES.md](docs/GARANTIAS-Y-LIMITES.md).
- Límites conocidos y a quién afectan: [PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md), [limitations.md](docs/limitations.md).
- Seguridad explicada sin jerga: [SEGURIDAD-PARA-NOTECNICOS.md](docs/SEGURIDAD-PARA-NOTECNICOS.md). Para reportar una vulnerabilidad: [SECURITY.md](SECURITY.md).

## Comunidad

| | |
|---|---|
| Contribuir | [CONTRIBUTING.md](CONTRIBUTING.md) |
| Código de conducta | [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) |
| Dónde pedir ayuda | [SUPPORT.md](SUPPORT.md) |
| Cómo se decide | [GOVERNANCE.md](GOVERNANCE.md) |
| Hacia dónde va | [docs/roadmap.md](docs/roadmap.md) |
| Versionado y cambios | [VERSIONING.md](VERSIONING.md), [CHANGELOG.md](CHANGELOG.md) |

## Licencia

MIT. Ver [LICENSE](LICENSE).

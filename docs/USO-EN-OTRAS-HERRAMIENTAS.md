# Usar Fragua sin Claude Code

> Tipo: Guía · Para quien trabaja con Codex, Gemini CLI, Antigravity, Cursor, Copilot, Windsurf, opencode, Kiro, Zed o Goose · Última revisión: 2026-12-02 · Qué recibe cada una, en detalle: [ANFITRIONES.md](ANFITRIONES.md) · Estado real del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## Lo primero: qué está probado y qué no

Ninguna herramienta se ha probado de extremo a extremo con un modelo. Con Codex CLI 0.172.0 y Gemini CLI 0.71.1 se comprobó, sin modelo, que descubren las skills, conectan el servidor MCP y ven los hooks; las demás (incluidas Antigravity y Cursor) solo tienen pruebas simuladas y documentación. Detalle en [ANFITRIONES.md](ANFITRIONES.md). Si lo pruebas, tu resultado es útil: anota la versión de la herramienta y qué funcionó.

Lo que sí es independiente de la herramienta es el **motor**: `fragua run`, `fragua resume` y `fragua verificar` corren desde la terminal y no dependen de ningún anfitrión.

## Si no programas: el camino para cualquier herramienta

Esto es lo que se ha pensado para ti. **No se ha probado con una persona ni con un modelo en ninguna herramienta**, así que ve con calma y pide ayuda si algo no responde como aquí se dice.

**Qué necesitas**

- Un equipo con Windows 10 u 11 y Node 20 o superior.
- Tu asistente de código (cualquiera de la tabla de abajo), con su cuenta.
- Fragua instalada. Todavía no se instala con una sola orden desde internet: hay que copiar el repositorio e instalarlo ([PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md), pasos 0 y 1). Pide a alguien que te ayude esta primera vez.

**Pasos**

1. Abre una terminal en la carpeta de tu proyecto y escribe, cambiando `<clave>` por la de tu herramienta: `fragua init --integracion <clave> --con-hooks`. La opción `--con-hooks` pone el guardián, una red que intenta frenar órdenes peligrosas; en Kiro, Zed y Goose no existe.
2. Abre tu herramienta en esa carpeta. Si te pregunta si confías en la carpeta o en sus «hooks», léelo y decide tú (Codex y Gemini CLI lo preguntan).
3. Escribe lo que dice la tabla para empezar y cuenta tu idea con tus palabras.

| Herramienta | `<clave>` | Escribe para empezar |
|---|---|---|
| Claude Code | `claude` (el guardián ya viene) | `/forge` |
| Codex CLI | `codex` | `$forge` |
| Gemini CLI | `gemini` | `/forge` |
| Antigravity | `antigravity` | `/forge` |
| Cursor | `cursor` | `/forge` |
| GitHub Copilot | `copilot` | `/forge` |
| Windsurf | `windsurf` | `@forge` (si no responde, `/forge`) |
| opencode | `opencode` | «usa la skill forge» |
| Kiro | `kiro` | `/forge` |
| Zed | `zed` | `/forge` |
| Goose | `goose` | «usa la skill forge» |

Si no pasa nada, pide «usa la skill forge» y, si tampoco, ejecuta `fragua doctor` en la terminal y enseña la salida a quien te ayude.

4. **Si quieres una página web sencilla**, dilo así («una página sencilla para mis alumnos»). En ese camino no se ejecuta ningún programa de tu página, no hacen falta Docker ni clave de modelo y la carpeta se revisa con `fragua comprobar-sitio`. Está explicado en [CAMINO-LIGERO.md](CAMINO-LIGERO.md).
5. **Si quieres una aplicación**, el asistente escribirá primero una descripción de lo que va a hacer. La apruebas tú, no él, escribiendo en la terminal `fragua aprobar spec`. Para que el código se dé por bueno hacen falta Docker abierto y una clave de un proveedor de modelos, y puede costar dinero (tope por defecto: 2 USD por sesión).

Lo que no te garantiza: que el asistente siga el camino, que lo que construya sea correcto, ni que el guardián frene todo. Que la herramienta diga «listo» no es una comprobación.

## 1. Qué necesitas

| Requisito | Para qué |
|---|---|
| Node ≥ 20 | La CLI `fragua` y el guardián |
| La orden `fragua` en el `PATH` | Algunas skills la llaman (índice, memoria, rutas del paquete) y la declaración MCP la usa. El hook del guardián no la necesita |
| Docker abierto | El ciclo verificado ejecuta el código en un contenedor sin red |
| Un proveedor de modelos (`ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `GEMINI_API_KEY` u `OLLAMA_BASE_URL` en tu entorno, o `llm.provider` en la configuración) | Solo para `fragua run`; la clave nunca va en archivos del proyecto. Fragua no elige un proveedor por ti: sin ninguno, `run` sale con 12 |
| Tu herramienta de código | Quien lee las skills y conduce el flujo |

La instalación del paquete es la de [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md), pasos 0 y 1, sin Claude Code.

## 2. Instalar para tu herramienta

Dentro de tu proyecto:

```bash
fragua init --integracion <clave[,clave]> [--con-hooks] [--con-mcp]
fragua doctor
```

| Herramienta | Clave | Carpeta donde quedan las skills | Agentes en formato nativo |
|---|---|---|---|
| Codex CLI | `codex` | `.agents/skills` | `.codex/agents` |
| Antigravity | `antigravity` | `.agents/skills` | `.agents/agents` |
| Cursor | `cursor` | `.cursor/skills` | `.cursor/agents` |
| GitHub Copilot | `copilot` | `.github/skills` | `.github/agents` |
| Gemini CLI | `gemini` | `.gemini/skills` | `.gemini/agents` |
| Windsurf | `windsurf` | `.devin/skills` | no (formato sin confirmar) |
| opencode | `opencode` | `.opencode/skills` | `.opencode/agents` |
| Kiro | `kiro` | `.kiro/skills` | `.kiro/agents` |
| Zed | `zed` | `.agents/skills` | no |
| Goose | `goose` | `.agents/skills` | no |
| Varias a la vez que leen `.agents/skills` | `agents` | `.agents/skills` | no |
| Otra herramienta | `generica` | la que pases con `--carpeta-skills <ruta>` (dentro del proyecto o de tu carpeta personal) | no |

Notas:

- Se pueden pedir varias separadas por comas, y acumulan. Gemini CLI también lee `.agents/skills`: si ya se instala para otra, no recibe una segunda copia.
- Sin `--perfil`, se instala el perfil **esencial** (seis comandos). `--perfil completo` instala los 38. Cuando un comando esencial nombra una orden que no está, dice qué hacer sin ella.
- `fragua update` recuerda las claves, el perfil y si instalaste con `--con-hooks` o `--con-mcp`; `--sin-hooks` lo desactiva (no borra el archivo ya escrito).
- `--global` instala en tu carpeta personal solo para `claude`, `codex`, `gemini` y `antigravity`.
- `fragua init` no pisa un archivo ajeno que ya exista en la carpeta de destino: avisa y lo deja. Con los archivos de hooks hace otra cosa (apartado 6).

## 3. Qué recibes y qué no

**Recibes**

- Las 30 skills propias de Fragua, generadas para tu herramienta desde una fuente neutral. Cada una lleva una nota al inicio con la forma de invocar de tu herramienta, qué agentes nativos hay y qué guardián quedó registrado. Alguna sigue hablando de Claude Code donde su asunto lo exige (`effort-router`, `cache-audit`).
- Los comandos del perfil como skills llamadas `sdd-*` (y `forge`). En Gemini CLI, además, como comandos `/forge` y `/sdd:<nombre>` en `.gemini/commands/`.
- **14 roles**, uno por agente, como skills `rol-arquitecto`, `rol-tester`, `rol-revisor`, `rol-seguridad`, etc.
- Los 14 agentes en formato nativo, donde está confirmado (tabla del apartado 2). Según la documentación de cada herramienta; delegar en ellos no está probado con un modelo.
- `AGENTS.md` en la raíz, con las reglas del proyecto (en Gemini CLI se configura para que lo lea).

**Solo si lo pides**

- El guardián y los hooks de memoria, contexto y convenciones: `--con-hooks` (apartado 6).
- El servidor MCP de Fragua: `--con-mcp` lo declara en `claude`, `codex`, `gemini`, `antigravity` y `kiro`; para las demás imprime un fragmento «sin confirmar» y no escribe nada. La aprobación en la herramienta la haces tú. Para ponerlo en un servidor por red: [DESPLIEGUE.md](DESPLIEGUE.md).

**No recibes**

- `.claude/`, `settings.json` ni `CLAUDE.md`: son de Claude Code.
- Guardias por agente: ninguna otra herramienta dice qué agente actúa, así que un rol «de solo lectura» lo es por su instrucción.

## 4. Cómo se invoca el flujo

La forma de invocar una skill depende de tu herramienta. Empieza siempre por `forge` y sigue por el camino de cinco pasos del perfil esencial: especificar, planificar, tareas, implementar y estado.

| Herramienta | Cómo se invoca | Ejemplo |
|---|---|---|
| Codex CLI | `$<nombre>`; también `/skills`; implícita por descripción | `$forge`, `$sdd-especificar` |
| Antigravity | `/<nombre>`; también automática (según su documentación) | `/forge`, `/sdd-especificar` |
| Cursor | `/<nombre>` en el chat del agente; también automática | `/forge`, `/sdd-especificar` |
| GitHub Copilot | `/<nombre>` en el chat; también automática por descripción | `/forge`, `/sdd-especificar` |
| Gemini CLI | Los comandos de Fragua como `/forge` y `/sdd:<nombre>`; las skills, con `activate_skill` por descripción | `/forge`, `/sdd:especificar` |
| Windsurf | `@<nombre>` en Cascade (sin confirmar: su documentación vigente muestra `/<nombre>`) | `@forge` |
| opencode | La herramienta `skill({name})`; `/<nombre>` solo con `opencode/slash` | `skill({ name: "forge" })` |
| Kiro | `/<nombre>`; también automática | `/forge` |
| Zed | `/<nombre>` o `@skill` en el editor del mensaje | `/forge` |
| Goose | Por descripción o pidiéndolo; `/skills <nombre>` en su CLI | «usa la skill forge» |
| Carpeta común y genérica | Según tu herramienta: la skill por nombre | «usa la skill forge» |

Esta tabla repite lo que dice la tabla de perfiles ([perfiles.js](../core/enrutador/perfiles.js)), donde cada fila lleva su fuente y fecha de consulta. Si tu herramienta cambia su forma de invocar, manda su documentación.

Dos reglas que valen en todas:

- **La spec la apruebas tú, en una terminal real.** Ningún agente la aprueba por ti: ejecuta `fragua aprobar spec` fuera del chat. Sin esa aprobación no se pasa al plan.
- **El código lo verifica el motor, no el chat.** Para que el código generado se dé por bueno, corre `fragua run` (o `fragua verificar`) en tu terminal con Docker abierto. Que la herramienta diga «listo» no es el veredicto.

### Ejemplo con Codex

```text
$forge
> una API para llevar el inventario de una tienda de barrio

$sdd-especificar "API de inventario con altas, bajas y consulta de stock"
  (revisa .sdd/especificaciones/<fecha-id>/spec.md)

# En una terminal aparte:
fragua aprobar spec

$sdd-planificar
  (revisa el plan; si no te gusta, dilo y se rehace)
```

### Ejemplo con Cursor

```text
/forge
> una API para llevar el inventario de una tienda de barrio

/sdd-especificar API de inventario con altas, bajas y consulta de stock
  (revisa .sdd/especificaciones/<fecha-id>/spec.md)

# En una terminal aparte:
fragua aprobar spec

/sdd-planificar
  (revisa el plan; si no te gusta, dilo y se rehace)
```

Cómo se pasa el texto después del nombre de la skill (en la misma línea o en el mensaje siguiente) depende de tu herramienta. Si no lo toma como argumento, pega la idea en el mensaje siguiente.

## 5. Delegar en agentes, o trabajar sin ellos

La fuente de la metodología escribe la delegación como `delegar_a_rol("agente", …)`. La nota al inicio de cada skill dice cómo se aplica en tu herramienta:

- Si tu herramienta delega en subagentes y el agente está instalado en su formato nativo, se le delega y se recoge solo su informe.
- Si no, **se carga la skill `rol-X` y ese trabajo se hace en la misma conversación**, devolviendo solo el informe. Lo que el texto pida **en paralelo se hace en secuencia**.
- En ese segundo caso no hay aislamiento de contexto entre roles: todo cabe en la misma conversación. En trabajos largos, abre una conversación nueva por fase y deja que `.sdd/` lleve el estado.
- Los roles de solo lectura (`rol-arquitecto`, `rol-critico`, `rol-seguridad`, `rol-investigador`, `rol-revisor`, `rol-asesor-datos`, `rol-disenador-api`) no deberían escribir archivos. Nada lo impide por su identidad: tú lo vigilas.

## 6. El guardián con `--con-hooks`

El guardián de Fragua bloquea acciones peligrosas antes de que se ejecuten: borrados recursivos de la raíz, `git push --force`, `git reset --hard`, escribir o leer archivos de secretos (`.env`), contenido con aspecto de clave y la reescritura de los archivos que deciden qué se ejecuta en cada herramienta. En Claude Code se registra sin pedirlo. En otras herramientas es **opcional**:

```bash
fragua init --integracion cursor --con-hooks
```

Copia el guardián a `.fragua/guardian/` y lo registra en el archivo de hooks de tu herramienta. La orden registrada solo necesita `node` en el `PATH` de la herramienta (no `fragua`) y localiza la copia subiendo desde la carpeta desde la que ella lance el hook; la de opencode se ancla por la ubicación de su plugin. Si ya tienes un archivo de hooks, **se fusiona sin quitar nada**; si no se puede interpretar, se deja intacto y se te dice qué orden añadir (el plugin de opencode no se fusiona: uno que no sea de Fragua no se toca). Una instalación anterior se pone al día con `fragua update` (Codex y Gemini CLI piden volver a aprobar el hook).

| Herramienta | Archivo | Si el hook falla | Después de cada herramienta |
|---|---|---|---|
| Codex CLI | `.codex/hooks.json` | **Deja pasar** la acción | memoria, contexto, convenciones |
| Gemini CLI | `.gemini/settings.json` | **Deja pasar** la acción | memoria, contexto, convenciones |
| Antigravity | `.agents/hooks.json` | **Deja pasar** la acción (para bloquear imprime `deny`) | memoria, convenciones |
| Cursor | `.cursor/hooks.json` | **Bloquea** (usa `failClosed`) | memoria, convenciones |
| GitHub Copilot | `.github/hooks/fragua-guardian.json` | **Bloquea** ante un error del hook; ante un tiempo agotado deja pasar y avisa | memoria, contexto, convenciones |
| Windsurf | `.devin/hooks.v1.json` | **Deja pasar** la acción | memoria, contexto, convenciones |
| opencode | `.opencode/plugins/fragua-guardian.js` | **Bloquea** (el plugin lanza si el guardián no se encuentra o bloquea) | nada |

Lo que significa en la práctica:

- En **Codex, Gemini CLI, Antigravity y Windsurf**, si `node` no arranca o el hook agota su tiempo, la acción continúa. Trátalo como una ayuda, no como una garantía.
- En Codex, los hooks del proyecto solo se cargan si la carpeta `.codex/` es de confianza, y hay que revisarlos y aprobarlos dentro de Codex. En Windows, Codex lanza el hook con PowerShell, que pierde el código de bloqueo: por eso su orden bloquea imprimiendo la denegación. Se dedujo de su código publicado; no se observó en una sesión.
- Una herramienta cuyo nombre el guardián no conoce **se clasifica por su entrada**: si trae una orden se evalúa como terminal; si trae ruta y contenido, como escritura; si trae solo ruta, como lectura. Solo pasa sin evaluar la que no trae ni orden ni ruta (búsquedas, web, MCP). Si tu herramienta usa otra clave para la orden o la ruta, esa acción pasa: repórtalo con el evento.
- Los nombres de herramienta y de campos de Gemini CLI y GitHub Copilot están **sin confirmar** en la documentación leída. En Windsurf solo la terminal tiene claves de entrada documentadas; en las herramientas de archivo la ruta se busca por heurística (probado con eventos construidos). En opencode, la forma del evento y que un plugin pueda lanzar un proceso **no están confirmadas**: si fallan, el plugin bloquea toda herramienta.
- Kiro, Zed, Goose, `agents` y `generica` no tienen adaptador de hook: `--con-hooks` avisa y no escribe nada.
- `fragua doctor` comprueba la copia del guardián y ejecuta la orden registrada desde la raíz y desde una subcarpeta.
- **Ningún hook se ha visto bloquear dentro de una sesión** de su herramienta.

El guardián es una red de seguridad, no un límite. La defensa que sí vale en cualquier herramienta es el aislamiento del ciclo verificado (`fragua run` y `fragua verificar`, en un contenedor sin red) y los permisos de tu propia herramienta. Detalle en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y en el contrato [contrato/evento-herramienta.md](contrato/evento-herramienta.md).

## 7. Si algo no funciona

| Síntoma | Qué mirar |
|---|---|
| Tu herramienta no encuentra la skill | `fragua doctor` informa de la integración y el perfil instalados. Comprueba que la carpeta de la tabla del apartado 2 existe y que reiniciaste la herramienta |
| La skill menciona una orden que no está instalada | El perfil esencial trae seis; el resto, con `fragua update --perfil completo` |
| El hook no bloquea nada | Mira el apartado 6: puede que tu herramienta falle abierto, que `node` no esté en su `PATH`, que el hook esté sin aprobar o que el proyecto no sea de confianza |
| Un archivo de la carpeta no se instaló | `fragua init` no pisa archivos ajenos; el aviso dice cuál. Muévelo y repite |

Para reportar un fallo en una herramienta concreta, usa la plantilla de [fallo.md](https://github.com/carlos060798/FORGE/blob/main/.github/ISSUE_TEMPLATE/fallo.md) e indica la herramienta y su versión.

## Lo que falta

- La prueba manual por herramienta con un modelo, que hará el dueño del proyecto ([PRUEBA-MANUAL-F5.md](PRUEBA-MANUAL-F5.md)).
- Publicar el paquete, para que instalar no exija copiar el repositorio.

# Actualizar Fragua

> **Fragua es experimental.** Es una beta pública experimental. Haz commit de tu proyecto antes de actualizar: `fragua update` sobrescribe archivos sin preguntar.

> Tipo: Guía
> Última revisión: 2026-12-30 (el apartado de la beta.4 y qué recuerda `update`, contra el código). `fragua update` se ejecutó el 2026-12-06 en Windows 11 con Node 24.20, en carpetas temporales nuevas, con Claude Code y con Codex CLI como herramienta instalada (sin abrir ninguna de las dos). **No verificado:** una actualización desde una versión anterior real, `fragua update --global`, Linux y macOS.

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

1. Lo que escribas en la orden: `--integracion`, `--ruta` (o `--perfil`, su nombre anterior), `--con-hooks`, `--sin-hooks`, `--con-mcp`, `--carpeta-skills`.
2. Lo guardado en la sección `instalacion` de `.sdd/sdd.config.yaml`: herramienta o herramientas, perfil, carpeta de skills y si pediste hooks o MCP.
3. Si no hay nada guardado, las carpetas de herramienta que encuentre en el proyecto.
4. Si no hay perfil guardado y ya hay comandos fuera del perfil esencial, lo trata como perfil completo y lo dice: «Esta instalación ya tiene comandos fuera del camino principal: se actualizan todos.»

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

## Qué trae la beta.4

Resumen de la 5.0.0-beta.4. ¿Está ya en npm? `npm view fragua@5.0.0-beta.4 version` responde con ese número si está publicada; si no responde nada, todavía no. La lista completa: [CHANGELOG](../CHANGELOG.md).

### Si tienes la 5.0.0-beta.1, cámbiala ya

La 5.0.0-beta.1 podía ejecutar en tu equipo programas que vinieran dentro de una carpeta ajena (un proyecto descargado, por ejemplo). Mira tu versión con `fragua --version`. Si es esa, no la uses y actualiza: la 5.0.0-beta.3 y la 5.0.0-beta.4 lo corrigen. Qué límite queda en Windows: [SECURITY.md](../SECURITY.md#carpetas-ajenas).

### Si no programas

- **Ver tu página:** `fragua abrir` la enseña en el navegador, solo en tu equipo.
- **Responder de una vez lo que solo puede mirar una persona:** `fragua comprobar-sitio --responder`. «No» y «no lo sé» también valen.
- **Volver a algo que funcionaba:** `fragua versiones guardar "Con fotos"` guarda un punto y `fragua volver 1` lo recupera.
- **Prepararla para internet:** `fragua preparar-publicacion` deja una carpeta limpia y te dice los pasos. No publica nada.
- **Entender lo que firmas en un programa:** un resumen en lenguaje claro de qué se construye, qué no, qué toca en tu equipo, cuánto puede gastar y qué queda sin comprobar.
- **Saber si hace lo que pediste:** `fragua pedido` dice, cosa por cosa, si está comprobada, no cumple, la tienes que mirar tú o nadie la ha comprobado.
- **Entender por qué se paró:** qué pasó, por qué y qué hacer, sin códigos internos.

### Si programas

- **Acordar el resultado antes del cambio:** con `fragua ejemplos` firmas que `descuento(100)` tiene que dar 90. Si el código no lo da, se rechaza aunque sus pruebas pasen. JavaScript, TypeScript y Python.
- **Arreglar un fallo sin plan ni tareas:** `fragua defecto`. Se cierra con una prueba que falla antes y pasa después, y con tu firma.
- **Saber qué rige hoy:** `fragua vigente` reúne los requisitos de lo cerrado y firmado, y enseña los que chocan.
- **Comprobar sin Docker:** `fragua comprobar --sin-aislar`. Corre con tus permisos y con red: lo decides tú cada vez.
- **Construir sin tocar tu carpeta:** `fragua run --copia`, y `fragua copia` para ver, traer o descartar.
- **Saber el gasto antes:** una estimación de llamadas antes de firmar y de construir. La llamada que no cabe en el tope no se hace.
- **Seguir tras un corte y aportar un dato:** `fragua resume` y `fragua resume --nota "<dato>"`.
- **Ver qué no notan tus pruebas:** cuántos errores puestos a propósito pasaron inadvertidos, con archivo y línea.
- **Más proyectos:** respeta el archivo de bloqueo de npm, pnpm, Yarn, Bun, uv y Poetry, y admite repositorios con varios paquetes de Node.
- **Comprobar cuando el asistente termina:** `fragua update --comprobar-al-terminar`, apagado por defecto. Si el cambio no está demostrado, se lo devuelve a Claude Code o Codex, tres veces como mucho. Sin ver todavía en una sesión real.
- **Ver lo que recibirá cada agente:** `fragua run --ver-contexto`, sin gastar.
- **Integración continua:** el flujo de GitHub y la plantilla de GitLab exigen que las pruebas demuestren el cambio, no solo que pasen ([cómo se usa](verificar-en-ci.md)).
- **Menos espera:** medir 10 errores en un proyecto Node mínimo pasó de unos 77 a unos 28 segundos en nuestro equipo con Windows.

### Lo que cambia si ya la usabas

- `fragua run` no abre otra sesión sobre una cortada: sale con 3. Un guion que repita `run` debe usar `fragua resume`.
- `fragua resume --presupuesto-extra` pide una terminal y un código. En automático, fija antes `FRAGUA_BUDGET_USD`.
- En la ruta guiada cambian los textos de `run`, `resume`, `step`, `reset` y `status`. Con `--detalle` sale el texto de antes.
- Un agente ya no puede usar `comprobar-sitio --marcar`, tampoco con un terminal.
- `fragua aprobar` se niega si la lanza un agente o la integración continua, aunque haya terminal: firma tú, en tu propia terminal.
- El guardián detiene, o te pregunta, las órdenes de tu asistente que borran datos (`docker compose down -v`, por ejemplo) y dice qué se perdería.
- Una llamada al modelo que no cabe entera en el tope ya no se hace: con un tope muy ajustado se detiene un poco antes.
- `fragua comprobar` no da el cambio por demostrado si no pudo instalar las versiones de tu archivo de bloqueo. En Python, `uv.lock` o `poetry.lock` mandan sobre `requirements.txt`.
- Si el proyecto tiene ejemplos acordados, `comprobar`, `verificar` y `run` los ejecutan, y rechazan lo que no los cumpla.
- El flujo reutilizable de integración continua pone en rojo una solicitud cuyas pruebas pasan sin demostrar el cambio. `demostrar: false` conserva lo anterior.
- `fragua init` enseña una pantalla corta en la ruta guiada; con `--detalle` sale todo.
- `fragua verificar --informe-entrega` sale con 1 si algo de lo que pediste no se cumple al probarlo en el navegador.
- `fragua comprobar` no sale con 0 si se borraron o saltaron pruebas, si ninguna ejecuta parte de lo cambiado o si notan menos de la mitad de los errores. Si es correcto, lo aceptas tú con `--aceptar-avisos "<por qué>"`.

### Límites conocidos

- **No se ha probado con personas ajenas al proyecto**, tampoco con quien no programa.
- **Nada de lo nuevo se ha medido con un modelo real:** se probó sin modelo o con respuestas fijas. No hay tasa de éxito, ni tiempos, ni gasto contrastado con una factura.
- **Solo Windows.** Linux es experimental y macOS está sin probar.
- Que las pruebas pasen no demuestra que el código sea correcto ni seguro.
- El guardián, que frena órdenes peligrosas de tu asistente, es una red de seguridad: se puede esquivar.
- No hay revisión humana independiente. La mayor parte del código y de los textos se escribió con asistentes de IA.

El resto: [problemas conocidos](PROBLEMAS-CONOCIDOS.md) y [estado actual](ESTADO-ACTUAL.md).

Tres tareas cortas para quien no programa y tres para quien programa: [tareas de 20 minutos](PROBAR-EN-5-MINUTOS.md#tareas-de-20-minutos).

## De la beta.3 a la beta.4: los criterios llevan dos números

La forma reconocida de un criterio de aceptación es `CA-001-01` (tres cifras, guion, dos cifras). Con otra forma nadie lo lee, y ahora `aprobar`, `run` y `resume` se detienen y lo dicen. Si tu especificación usa `CA-001` o `CA-01`, renumera la especificación y la lista de tareas y vuelve a `fragua aprobar spec`:

```text
Antes:    - **CA-001**: Dado un hueco libre, cuando reservo, entonces queda anotado.
Después:  - **CA-001-01**: Dado un hueco libre, cuando reservo, entonces queda anotado.
```

Además, tras `fragua update` llega el guardián nuevo: bloquea menos órdenes legítimas y sigue deteniendo las peligrosas.

## Próximos pasos

1. `fragua doctor` para comprobar lo que quedó: [INSTALAR.md](INSTALAR.md#4-diagnosticar).
2. Cambios entre versiones: [MIGRACION-5.0.md](MIGRACION-5.0.md).
3. Quitarlo: [DESINSTALAR.md](DESINSTALAR.md).
4. Límites: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).

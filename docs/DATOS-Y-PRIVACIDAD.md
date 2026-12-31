# Datos y privacidad

> **Fragua es experimental.** Es una beta pública experimental. Lo que sigue se comprobó **leyendo el código** de la versión 5.0.0-beta.4 (la primera lectura, el 2026-12-06, fue de la beta.1); no lo ha revisado nadie independiente y no es asesoría legal.

> Tipo: Explicación
> Última revisión: 2026-12-30: qué escribe y qué envía lo nuevo hasta la 5.0.0-beta.4, leído en el código. Método de la revisión del 2026-12-06: lectura de `cli/` y `core/` y búsqueda de todas las llamadas de red del paquete; además se ejecutó `fragua init` en carpetas temporales de Windows 11 para ver qué archivos escribe. No se ejecutó ninguna orden que llame a un modelo, así que **no se observó el tráfico real** de ninguna llamada.

Fragua es un programa que se ejecuta en tu equipo, no un servicio: no hay una cuenta de Fragua ni un servidor de Fragua que reciba tus datos. Eso no quiere decir que nada salga de tu equipo: lee el apartado 2.

## 1. Telemetría

**Fragua no envía telemetría por su cuenta.** Buscando en `cli/`, `core/`, `guardian/`, `hooks/` y `utils/` no hay ninguna llamada a un servicio de analítica ni una comprobación automática de versiones nuevas.

Lo que sí existe es una **exportación de trazas que activas tú** (`core/telemetria/`):

- Solo se activa con la variable `FRAGUA_OTEL` en **tu entorno** con valor `1`, `si` o `true`. Ningún archivo del proyecto puede activarla ni elegir el destino.
- Solo actúa en `fragua run` y `fragua resume`.
- Envía a la dirección que digan las variables estándar de OpenTelemetry; si no dices ninguna, a `http://localhost:4318/v1/traces`, en tu propio equipo.
- Según el código, lleva cifras e identificadores de cada llamada al modelo (tarea, agente, proveedor, modelo, tokens, coste estimado, tiempos), **no** el texto de las instrucciones ni de las respuestas. No se ha comprobado mirando el tráfico.
- Con un valor que no reconoce, queda apagada y lo avisa.

## 2. Qué sale de tu equipo y a quién

| Qué | A quién | Cuándo |
|---|---|---|
| Instrucciones y fragmentos de tu código incluidos en cada llamada al modelo | Al proveedor que tú configures (Anthropic, OpenAI o uno compatible, Gemini, u Ollama en la dirección que le indiques), con tu clave. Con la suscripción, al programa oficial de Claude Code o Codex de tu equipo, que lo envía a su fabricante con tu cuenta; Fragua lo lanza en una carpeta temporal vacía y sin claves de API | `fragua run`, `fragua resume`, `fragua probar-modelo` |
| Una llamada mínima («Responde exactamente con el JSON…») | Al mismo proveedor | `fragua doctor`, **solo si hay una clave en tu entorno** |
| Lo que tu herramienta de código (Claude Code, Codex CLI u otra) decida enviar | A su fabricante | Siempre que la uses. Fragua no lo controla |
| Descarga de la imagen base y de las dependencias que declara tu proyecto | Al registro de Docker y a los registros de paquetes de tu lenguaje (npm, PyPI, módulos de Go), también con pnpm, yarn, bun, uv y poetry | Al preparar el contenedor, si las pruebas corren en Docker. La ejecución posterior de las pruebas va sin red |
| Lo que tus propias pruebas envíen | A donde ellas digan: corren en tu equipo, con red | `pruebas_en: equipo` y `fragua comprobar --sin-aislar` |
| Peticiones a GitHub, GitLab o Jira | A esas plataformas, con tu token | Solo si activas `fragua integraciones` |
| Trazas | A tu colector | Solo con `FRAGUA_OTEL` (apartado 1) |
| Instalar o actualizar el paquete | Al registro de npm o a GitHub | `npm install`, `git clone`: son de npm y Git, no de Fragua |

Qué hace cada proveedor con lo que recibe lo dicen sus condiciones, no Fragua.

**No sale nada** con estas órdenes, según el código: `fragua init`, `fragua update`, `fragua desinstalar`, `fragua status`, `fragua aprobar`, `fragua comprobar-sitio`, `fragua guardian`, `fragua config`, `fragua versiones`, `fragua volver`, `fragua copia`, `fragua ejemplos`, `fragua defecto`, `fragua vigente`, `fragua preparar-publicacion` y `fragua doctor` sin clave en el entorno. Con `fragua pedido --probar`, el navegador no sale de tu equipo; el programa propio que indique el proyecto sí podría. `fragua abrir`, `fragua ui`, `fragua api` y `fragua mcp --transporte http` abren un servidor **en tu equipo** (`127.0.0.1`); exponerlos fuera es una decisión tuya ([DESPLIEGUE.md](DESPLIEGUE.md)).

## 3. Qué escribe en el proyecto

`fragua init` escribe los archivos de la herramienta (`.claude/`, `.codex/`, `.agents/`, `.fragua/guardian/`, `AGENTS.md`, `CLAUDE.md`, `.mcp.json`…) y la carpeta `.sdd/`. Los de la herramienta no llevan datos tuyos. Los de `.sdd/` que sí pueden llevarlos:

| Qué | Dato de la persona que contiene | ¿`fragua init` lo excluye de Git? | Cómo se borra |
|---|---|---|---|
| `.sdd/aprobaciones.jsonl` | Correo y nombre de tu configuración de Git (`user.email`, `user.name`), tu usuario del sistema y la fecha de cada aprobación | Sí | Borra el archivo entero y vuelve a aprobar. No quites líneas sueltas: van encadenadas y firmadas con tu clave local |
| `.sdd/verificaciones/` | Cada registro lleva un bloque `aprobador` con el **correo, el nombre y el usuario del sistema** de quien aprobó la especificación, y la fecha | **No.** Si versionas `.sdd/`, viaja al repositorio | Añade `.sdd/verificaciones/` a tu `.gitignore` antes de confirmar. Borrar la carpeta quita los registros de evidencia. Lo que ya esté en el historial de Git sigue ahí |
| `.sdd/historial/` y `.sdd/VIGENTE.md` | Lo que escribiste en tus especificaciones y defectos ya cerrados. Sin correo ni nombre de nadie | No | Borra la carpeta y el archivo: Fragua deja de saber qué se cerró |
| `.sdd/ejemplos/` | Los datos que escribes en `fragua ejemplos`: usa valores inventados, no datos reales de personas | No | Borra la carpeta |
| `.sdd/events.jsonl` | Tu usuario del sistema en cada evento que anota una persona | Sí | Borra el archivo |
| `.sdd/motor/` | Estado de cada sesión del ciclo y su libro de gasto (`gasto.jsonl`), que anota tu usuario del sistema; las llamadas reservadas (`reservas.json`) y el texto que escribas con `fragua resume --nota` | Sí | Borra la carpeta (pierdes las sesiones a medias) |
| `.sdd/memoria/indice.jsonl` y `.sdd/memoria/memoria.db*` | Qué archivo tocó qué tarea y resúmenes de cambios. Sin campo de identidad; el texto puede llevar lo que haya en tus tareas | Sí | Borra los archivos |
| `.sdd/memoria/agente-*.md` | Notas por agente: fecha, archivo y resumen del cambio | No | Borra los archivos |
| `.sdd/observabilidad/` | Registros de consumo y de archivos modificados: fecha, agente, herramienta y archivo | Sí | Borra la carpeta |
| `.sdd/indice/` | Índice semántico de tu código: posiciones y vectores, sin campo de identidad | Sí | Borra la carpeta |
| `.sdd/sitio/` | Solo si usas `fragua comprobar-sitio` con `--registrar`, `--responder`, `--marcar`, `--declarar` o `--copia`: informes, copias del sitio y tus respuestas a las casillas, con el nombre y lo que escribas al responder | No | Borra la carpeta |
| `.sdd/versiones/` | Copias de los archivos de tu proyecto, para `fragua volver`. Sin archivos con nombre o contenido de clave; una clave sin forma reconocible podría quedar | Sí (la carpeta se excluye sola) | Borra la carpeta (pierdes los puntos a los que volver) |
| `<datos de Fragua>/copias/` | Solo con `fragua run --copia`: una copia de los archivos de tu proyecto que están en Git, sin claves. Fuera del proyecto, solo en tu equipo | No está en el proyecto | `fragua copia descartar`; las que ya no usa ningún proyecto, `fragua copia limpiar` |
| `.sdd/publicacion/` | Dónde dejó `fragua preparar-publicacion` la última carpeta y la huella de sus archivos | Sí (se excluye sola) | Borra la carpeta |
| `.sdd/especificaciones/`, `.sdd/arquitectura/`, `.sdd/sdd.config.yaml` | Lo que tú y tu herramienta escribáis en ellos | No: están pensados para versionarse | A mano |

La exclusión de Git solo se escribe si el proyecto **ya es un repositorio de Git** cuando ejecutas `fragua init` (observado: sin `git init` previo no se crea `.gitignore`). Son siete líneas; compruébalas en tu `.gitignore`.

La clave de API **no se escribe en ningún archivo del proyecto**: Fragua la lee de tu entorno.

## 4. Qué escribe fuera del proyecto

| Qué | Dónde | Dato que contiene | Cómo se borra |
|---|---|---|---|
| Clave local de aprobaciones y estado de las integraciones | Windows: `%LOCALAPPDATA%\fragua\integraciones\<código del proyecto>\`. Resto: `~/.fragua/integraciones/`. Se puede mover con `FRAGUA_HOME` | Una clave aleatoria por proyecto (no lleva datos tuyos) y, si usas integraciones, sus pendientes y contadores | A mano. Sin la clave dejan de poder comprobarse las aprobaciones ya registradas de ese proyecto |
| Firma de los ejemplos (`ejemplos-firma.json`) | La carpeta anterior | Quién firmó, el commit, las huellas y el texto de los ejemplos | A mano. Los ejemplos dejan de constar como firmados |
| Última prueba de `fragua pedido --probar` (`pedido-<código>.json`) y sus capturas | La misma carpeta | Imágenes de tu aplicación: pueden enseñar los datos que hubiera en pantalla. Solo se guarda la última prueba de cada especificación | A mano |
| Permiso de la suscripción (`suscripcion.json`) | La misma carpeta | Tu permiso, los topes y el consumo anotado | A mano. Hay que volver a dar el permiso |
| Aviso al terminar (`al-terminar.json`, `al-terminar-estado.json`) | La misma carpeta | Quién lo activó y huellas de archivos | A mano |
| Carpetas de trabajo temporales (`fragua-*`, `forge-*`) | La carpeta temporal del sistema | Copias de tu proyecto mientras corre una comprobación y el perfil vacío del navegador | Se borran al acabar. Si la orden se corta puede quedar alguna: bórrala a mano |
| Persona elegida con `fragua init --persona` | `persona.json`, junto a la carpeta anterior | El nombre de la persona de uso (guiado, individual, experto o equipo) | A mano |
| Memoria global de Claude Code: `memory/agente-<agente>.md` | La carpeta que Claude Code guarda para tu proyecto en `.claude/projects/` de tu carpeta personal | Fecha, nombre de archivo y hasta 120 caracteres del resumen de cada cambio. Solo con Claude Code, solo si pides `memoria.backend: markdown` y solo si esa carpeta ya existe: Fragua no la crea | A mano |
| Instalación global | `fragua init --global` escribe en la carpeta personal de la herramienta (por ejemplo `~/.claude/`) | Los mismos archivos de la herramienta, sin datos tuyos | A mano: `fragua desinstalar` no toca tu carpeta personal |

## 5. Cómo se borra todo

**No existe una orden que purgue estos datos.** El orden que funciona:

1. `fragua desinstalar --confirmar` quita del proyecto los archivos de la herramienta. **No toca `.sdd/`** ni tu carpeta personal: [DESINSTALAR.md](DESINSTALAR.md).
2. Borra a mano `.sdd/` entera, o solo las rutas de la tabla del apartado 3.
3. Borra a mano lo del apartado 4.
4. `npm uninstall -g fragua` quita la orden.
5. Lo que ya confirmaste en Git sigue en el historial, y lo que ya enviaste a un proveedor de modelos está sujeto a sus condiciones: Fragua no puede retirarlo.

## Lo que no se ha verificado

- El tráfico real de red de ninguna orden (lo anterior sale de leer el código).
- Qué conserva cada proveedor de modelos y cada herramienta de código.
- Linux y macOS: las rutas de fuera del proyecto se leyeron en el código, no se observaron.

## Próximos pasos

1. Quitar Fragua: [DESINSTALAR.md](DESINSTALAR.md).
2. Qué frena el guardián y qué no: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).
3. Avisar de un problema de seguridad: [SECURITY.md](../SECURITY.md).

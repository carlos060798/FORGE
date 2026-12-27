# Ejemplos de uso

> Tipo: Guía
> Última revisión: 2026-12-06. Estado: vigente en lo que dice de las órdenes; ninguna se ejecutó en esta revisión (ver abajo).

Cada ejemplo indica **dónde se ejecuta** (`TERMINAL` o `CHAT de la herramienta`), qué se ejecuta y qué produce. Los comandos de la CLI están descritos en [referencia-cli.md](referencia-cli.md); los comandos `/sdd.*` son instrucciones para la herramienta de código (archivos de `commands/`), no órdenes de shell. Estado del proyecto (beta pública experimental, no apta para producción): [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md). Lo que Fragua no cubre: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Requisitos

- Node >= 20 y la orden `fragua` instalada (`5.0.0-beta.1` está en npm desde el 2026-12-07; la beta.3 no está publicada; cómo instalar, en [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md)).
- Una herramienta objetivo de esta beta: **Claude Code o Codex CLI**. Las demás (Antigravity, Gemini CLI, opencode, Cursor, Windsurf, Kiro, Zed, Goose, genérica) son experimentales o no se han probado en una sesión real. Los ejemplos `/sdd.*` están escritos con la forma de Claude Code; en Codex CLI se invocan de otra manera y eso no se verificó en una sesión real.
- Una clave de API de un proveedor de modelos, **aparte** de tu suscripción a la herramienta: lo que gasta el ciclo se paga con tu clave.
- Windows 10/11 es la referencia. Linux es experimental y macOS está sin probar.
- Docker es opcional: sin él, las pruebas del ciclo solo corren en tu equipo si la especificación lo dice (sección 3).

## Cómo leer esta página

**Ningún ejemplo de esta página se ejecutó en esta revisión.** Se comprobó que los comandos y subcomandos existen y que los mensajes citados están en el código. Las salidas que dependen de un modelo (preguntas, specs, planes) varían entre ejecuciones y aquí no se reproducen: **tu salida variará**. Los textos que se describen como «qué deberías ver» son una descripción, no una captura.

Para un recorrido largo con ilustraciones de lo que podría producir cada agente, ver [EJEMPLO-API-REST.md](EJEMPLO-API-REST.md).

---

## 1. Instalar y comprobar el entorno

Dónde: `TERMINAL`, en la carpeta de tu proyecto. Qué ejecuta: instalación en el proyecto actual y diagnóstico.

```bash
fragua init --preset lean
fragua doctor
```

- `init` copia el núcleo, comandos, agentes y hooks al proyecto y crea `.sdd/` (ver [referencia-cli.md](referencia-cli.md#init)). `--guided` pregunta antes de escribir nada: seis preguntas sobre qué está en juego (y una opcional sobre si programas), recomienda un modo de riesgo y pide confirmación (`cli/comandos/asistente.js`); `--ui` instala también el dashboard.
- `doctor` comprueba Node (>= 20), Docker, hooks, configuración y la clave del proveedor. Si Docker falla, indica si no está instalado, no está arrancado o falta permiso (`core/sandbox/diagnostico.js`).

Qué deberías ver: un informe de líneas informativas y avisos; tu salida variará según tu equipo. `doctor` sale con 0 aunque detecte problemas (con `--estricto` sale con 1). `doctor` comprueba que lo instalado está y responde; no prueba que la herramienta de código vaya a usarlo en una sesión real. No ejecutado en esta revisión.

## 2. Idea a código verificado con un comando

Dónde: `CHAT de la herramienta`. Qué ejecuta: el comando `/forge` (`commands/forge.md`), que recibe la idea en lenguaje natural y conduce el flujo (descubrimiento, spec, plan, tareas). No es un comando de shell.

```
/forge una API REST para gestionar tareas de equipos, con autenticación
```

La spec generada queda en `.sdd/especificaciones/`. **Para pasar de spec a plan hace falta una aprobación humana** que no puede dar el modelo: en una `TERMINAL` real, `fragua aprobar spec` muestra lo que se aprueba y pide teclear un código de un solo uso (`cli/comandos/aprobar.js`, `core/aprobaciones-identidad.js`). Queda registrada en `.sdd/aprobaciones.jsonl` con el hash del archivo; si la spec cambia después, hay que aprobarla de nuevo.

Límite: la calidad de la spec y del plan depende del modelo. No ejecutado en esta revisión.

## 3. Ejecutar las tareas con el ciclo verificado

Dónde: `TERMINAL`. Qué ejecuta: el motor `ciclo`, por defecto desde 5.0.0 (referencia: [`run`](referencia-cli.md#run)).

```bash
fragua run --tasks tareas.json
```

Cada tarea de código se corrige hasta que sus pruebas pasan o hasta que se agota un tope, y el código de salida de las pruebas decide, no el modelo. Con `pruebas_en: docker` (o sin el campo) corren en un contenedor Docker sin red y hace falta Docker; con `pruebas_en: equipo` en la especificación que apruebas, corren en tu equipo, **sin aislamiento**. Que el ciclo termine con 0 significa que las pruebas pasaron donde la especificación dijo; no prueba que el código sea correcto (unas pruebas pobres dan un verde sin valor). Con modelo real solo consta Anthropic y en tareas pequeñas; esta página no lo ha repetido. Salidas posibles (lista completa en [referencia-cli.md](referencia-cli.md)):

| Código | Qué ha pasado |
|---|---|
| 0 | completado |
| 1 | fallo |
| 3 | una tarea espera tu decisión |
| 4 | Docker no disponible (con `pruebas_en: docker`) |
| 6 | falta la clave del proveedor elegido; no se llamó a ningún modelo |
| 12 | ningún proveedor de modelos configurado ni credenciales en el entorno |
| 15 | falta el paquete opcional del proveedor elegido |

Puede gastar dinero: el tope por sesión es de 2,00 USD por defecto. `presupuesto.tope_usd` en `.sdd/sdd.config.yaml` solo puede bajarlo; para subirlo, define `FRAGUA_BUDGET_USD` en tu entorno o amplía al reanudar con `--presupuesto-extra`. Si el ciclo se pausa, no gasta nada hasta que decidas:

```bash
fragua resume --decision continuar --presupuesto-extra 1
```

`--decision` admite `continuar`, `aceptar` (dar la tarea por buena) y `abortar` (restaurar los archivos). El tope de gasto es una estimación propia de Fragua con tarifas de una lista interna; no se ha comparado con una factura. Causas de pausa y qué hacer: [TROUBLESHOOTING.md](TROUBLESHOOTING.md#el-ciclo-se-pausa-código-de-salida-3). No ejecutado en esta revisión (requiere modelo y, según `pruebas_en`, Docker; ver [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md) sobre qué se ha probado con Docker real).

## 4. Cambiar de modo para prototipar

Dónde: `CHAT de la herramienta`. Qué ejecuta:

```
/sdd.modo prototipo
/sdd.modo normal
```

`/sdd.modo` lee y escribe `sesion.modo` en `.sdd/sdd.config.yaml`. Según `commands/sdd.modo.md`: `normal` es el flujo completo, `rapido` omite el crítico y `prototipo` omite crítico, seguridad y ADR. Sin argumento muestra el modo actual. Alternativa desde la CLI: `fragua config set sesion.modo rapido`. No ejecutado en esta revisión.

## 5. Consultar el estado y reanudar

En el `CHAT de la herramienta`:

```
/sdd.estado
```

Muestra la fase, la spec activa y el progreso (`commands/sdd.estado.md`). Desde la `TERMINAL`, sin modelo:

```bash
fragua status     # paso del pipeline y transiciones disponibles
fragua resume     # si hay tareas esperando decisión, las lista sin gastar
```

El formato exacto de la salida de `/sdd.estado` lo decide el modelo; no se reproduce aquí. No ejecutado en esta revisión.

## 6. Auditar consistencia antes de implementar

En el `CHAT de la herramienta` (`/sdd.checklist` y `/sdd.analizar` no vienen con el perfil esencial: hace falta `fragua init --ruta tecnico`):

```
/sdd.checklist
/sdd.analizar
```

`/sdd.checklist` aplica una lista de calidad a la spec activa; `/sdd.analizar` verifica la consistencia entre constitución, spec, plan y tareas y detecta huecos o contradicciones (descripciones en `commands/`). El informe lo redacta el modelo. No ejecutado en esta revisión.

## 7. Proyecto existente

`TERMINAL`:

```bash
fragua init
```

Después, en el `CHAT de la herramienta` (`/sdd.mapear` y `/sdd.constitucion` tampoco están en el perfil esencial):

```
/sdd.mapear
/sdd.constitucion
/sdd.especificar la siguiente funcionalidad
```

`/sdd.mapear` indexa estructura, símbolos y dependencias en `.sdd/mapa/`. Límite documentado: el mapa que reciben los agentes es parcial (C-9 en [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md)). No ejecutado en esta revisión.

## 8. Historial de memoria de un agente

Los agentes que escriben dejan memoria en `.sdd/memoria/indice.jsonl`. Se consulta por agente:

```bash
fragua memoria consultar --agente desarrollador-backend
```

El contenido depende de lo que haya hecho el agente. No ejecutado en esta revisión.

## 9. Exportar a archivos para otro agente

`TERMINAL`:

```bash
fragua export --format=speckit --out=export
```

Escribe `spec.md`, `plan.md`, `tasks.md`, `README.md` y, si hay ADR, `decisions.md` (ver [`export`](referencia-cli.md#export)). Es un formato propio de Fragua, no conforme con Spec Kit. No ejecutado en esta revisión.

---

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| `fragua` no se reconoce como orden | La carpeta global de npm no está en el `PATH` (en Windows el ejecutable es `fragua.cmd`) | Abre una terminal nueva; comprueba `npm prefix -g`; o ejecuta `node <ruta del repositorio>/cli/index.js <orden>` |
| `fragua run` sale con 4 | Docker no está disponible y la especificación pide `pruebas_en: docker` (o no dice nada) | Arranca Docker, o decide tú `pruebas_en: equipo` sabiendo que no hay aislamiento |
| `fragua run` sale con 6 o 12 | Falta la clave del proveedor elegido (6) o no hay ningún proveedor configurado (12) | Define la clave en tu entorno o fija `FRAGUA_LLM_PROVIDER`; ver [referencia-cli.md](referencia-cli.md) |
| `fragua run` sale con 3 | Una tarea espera tu decisión | `fragua resume --decision continuar`, `aceptar` o `abortar` |
| `fragua aprobar spec` rechaza la orden | No hay un terminal interactivo real (agente, script o integración continua) o no hay spec activa | Ejecútalo tú en tu propia terminal después de escribir la spec |
| Un comando `/sdd.*` no existe en tu herramienta | Instalaste el perfil esencial | `fragua update --ruta tecnico` |

Más casos: [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Próximos pasos

- [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md): el recorrido de instalación (el tiempo que da su título es un objetivo, no una medición).
- [referencia-cli.md](referencia-cli.md): todas las órdenes y códigos de salida.
- [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md): qué se comprueba y qué no.
- [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md): qué está probado, con fecha y commit.

---

## Historial: qué se quitó respecto a la versión de junio

- Salidas inventadas (`ir.json` con `confidence: 0.89`, «11/11 criterios», «43 tests», cobertura 84 %, tiempos de «3 minutos»): dependen del modelo y no las produce el código de forma fija.
- `npx forge-sdd ...` (el paquete se llama `fragua`; `5.0.0-beta.1` está en npm desde el 2026-12-07 y la beta.3 no está publicada) y el panel de `fragua ui` en `localhost:3001` (puerto no verificado).
- `/sdd.configurar set calidad.cobertura_tests_minima`: esa clave no está comprobada en la configuración.
- Un agente `accessibility-tester` con edición manual de `sdd.config.yaml`: el flujo de `/sdd.crear-agente` existe (`commands/sdd.crear-agente.md`) pero la sección `agentes:` del ejemplo no está verificada.

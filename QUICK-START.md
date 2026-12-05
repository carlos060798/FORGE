# Fragua (antes FORGE): inicio corto

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

> English: [QUICK-START.en.md](QUICK-START.en.md) (traducción de este documento; si difieren, manda el español).

> Tipo: Tutorial
> Última revisión: 2026-12-02 (herramientas de código y proveedores); el resto, 2026-11-10 contra el commit 55a9dd9

Fragua es un marco de desarrollo por especificaciones para Claude Code, Codex, Gemini CLI, Antigravity, Cursor, GitHub Copilot y otras herramientas de código: una sola metodología que se adapta a cada una. Ninguna está probada de extremo a extremo con un modelo en esta versión; qué se comprobó en cada una, en [docs/ANFITRIONES.md](docs/ANFITRIONES.md) y [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md). Tiene un ciclo que da una tarea por buena solo si sus pruebas pasan: en tu equipo, **sin aislamiento** (lo normal), o en un contenedor Docker sin red si lo eliges en la especificación (`pruebas_en: docker`). Qué hace y qué no: [docs/introduction.md](docs/introduction.md). Versión 5.0.0-beta.1, experimental; en npm con la etiqueta `beta` (si `npm view fragua version` no responde, sin publicar todavía).

## Requisitos

Node ≥ 20, una herramienta de código (los ejemplos usan Claude Code; para otras, [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)), Git, Docker solo si eliges aislar las pruebas (`pruebas_en: docker` en la especificación) o usas `fragua verificar` y la clave del proveedor de modelos en el entorno: `ANTHROPIC_API_KEY` (el único probado con un modelo real), o la de otro proveedor (`OPENAI_API_KEY`, `GEMINI_API_KEY`; Ollama, local, no la necesita; ver «Proveedor de modelo»). Fragua no elige un proveedor por ti.

## Instalar (desde el repositorio)

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version
cd /ruta/a/mi-proyecto
fragua init        # perfil esencial (6 comandos) y preset lean
fragua doctor      # diagnóstico; acaba con «Siguiente paso»
```

La orden de terminal es `fragua`. Opciones de `init` (`--perfil completo`, `--preset`, `--template`, `--integracion`): [docs/getting-started.md](docs/getting-started.md).

## Primer uso

¿Quieres ver antes el recorrido, sin clave ni gasto? En la carpeta que clonaste: `npm run demostracion` (sin modelo real; el ciclo necesita Docker). [Qué enseña](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

Sigue [docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md): `/sdd.especificar`, `fragua aprobar spec` (en una terminal real), `/sdd.planificar`, `/sdd.tareas`, `/sdd.implementar`, `/sdd.estado`.

## Órdenes de terminal usadas con más frecuencia

```bash
fragua status                   # etapa del pipeline
fragua aprobar spec             # aprobación humana de la spec
fragua run                      # ciclo de tareas; pruebas en tu equipo o en Docker según la spec (puede gastar dinero)
fragua resume                   # retomar o decidir una pausa
fragua verificar                # veredicto de pruebas sin modelo
fragua logs --last 20           # consumo de tokens
fragua ui                       # dashboard en localhost:3001
fragua decisions list           # registro de decisiones de arquitectura
```

Lista completa: `fragua help` y [docs/referencia-cli.md](docs/referencia-cli.md).

## Proveedor de modelo

Si no fijas ninguno, el motor lo deduce de la credencial que haya en tu entorno; sin ninguna, se detiene. Para fijarlo, en `.sdd/sdd.config.yaml`:

```yaml
llm:
  provider: ollama   # anthropic | openai | ollama | stub
```

o la variable `FORGE_LLM_PROVIDER`. Solo Anthropic se ha probado con llamadas reales; OpenAI, Ollama y Gemini, contra servidores falsos, sin probar con el modelo real ([docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md)). El modo por turnos (`motor.implementador: turnos`) funciona con cualquiera de los cuatro que declare herramientas; si el elegido no las admite, `fragua run` se detiene con el código de salida 11 en vez de pasar a otro modo u otro proveedor.

## Más

[Estado actual](docs/ESTADO-ACTUAL.md) · [Límites](docs/limitations.md) · [Solución de problemas](docs/TROUBLESHOOTING.md) · [Configuración](docs/configuration.md)

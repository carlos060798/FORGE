# Qué es Fragua, qué hace y qué no

> Tipo: Explicación
> Última revisión: 2026-12-06, versión 5.0.0-beta.3

**Fragua es experimental.** No la uses en producción ni sobre código o datos que no puedas perder. Sus órdenes y formatos pueden cambiar. La mantiene una persona, sin garantías ni plazos.

Esta es una **beta pública experimental**: cualquiera puede probarla y opinar. Qué está probado, qué no y qué viene: [PLAN-DE-MEJORAS.md](PLAN-DE-MEJORAS.md).

## La idea

Fragua es un método de trabajo, con una orden de terminal (`fragua`), para construir software con un asistente de código de modo que una persona apruebe antes y unas pruebas decidan después:

1. primero se escribe **qué** se quiere;
2. **una persona lo aprueba** en su terminal;
3. se escriben pruebas que **fallan**, y después el código;
4. la tarea se da por buena según el **código de salida de las pruebas**, no según lo que opine un modelo;
5. todo queda en archivos dentro de la carpeta `.sdd/` de tu proyecto.

## Qué no es

- No es un modelo ni un asistente: usa el tuyo y tu clave, y las llamadas las pagas tú.
- No es un servicio en la nube.
- No garantiza que el código sea correcto ni seguro: pasar las pruebas solo dice que pasan esas pruebas.
- Su guardián no es una barrera de seguridad: es una red que intenta detener errores comunes y se puede esquivar. Todavía no se le ha visto bloquear dentro de una sesión real de ninguna herramienta; lo comprobado son pruebas automáticas con las órdenes como texto.
- No es una herramienta para crear una aplicación sin programar.

## Para quién es y para quién no

- **Herramientas objetivo de esta beta:** Claude Code y Codex CLI, en Windows 10 u 11 (las mediciones son de Windows 11). Claude Code es la referencia, donde más se ha comprobado; con Codex CLI 0.172.0 se comprobó, sin modelo, que descubre las skills, arranca el servidor de herramientas y registra los hooks. Ninguna de las dos está probada de principio a fin con un modelo.
- **Las demás herramientas** (Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose y la variante genérica) son experimentales o no se han probado en una sesión real: [ANFITRIONES.md](ANFITRIONES.md).
- **Es para** quien ya usa una de esas dos herramientas en una terminal, sabe leer la salida de unas pruebas y acepta que es una beta.
- **No es para** producción, ni para equipos que necesiten garantías o funciones de equipo, ni para quien no programa y quiere construir algo sin ayuda. Para una página web sencilla hay un [camino aparte](CAMINO-LIGERO.md), que no se ha probado con personas y cuya instalación pide ayuda.

## Instalar

**Antes de la primera orden necesitas:** Node 20 o posterior, Git, una de las herramientas objetivo ya instalada con tu cuenta y, solo para el ciclo con modelo, la clave de API de un proveedor en tu entorno, que se paga aparte de la suscripción de la herramienta. Windows 10 u 11 es la referencia; Linux es experimental y macOS está sin probar. En PowerShell, si dice que la ejecución de scripts está deshabilitada, escribe `npm.cmd` y `fragua.cmd`.

`5.0.0-beta.1` se publicó en npm el 2026-12-07. Solo si `npm view fragua version` responde con un número y `npm view fragua repository.url` nombra `carlos060798/FORGE`, instala con `npm install -g fragua@beta`. Si responde `E404`, no está publicado.

Desde el repositorio, que sirve esté publicado o no: clónalo, entra en su carpeta y ejecuta `npm install` y `npm install -g .` ([getting-started.md](getting-started.md)).

## Dónde corren las pruebas

Se elige en la cabecera de cada especificación, y la elección vale cuando la apruebas.

| Elección | Qué pasa | Qué necesitas |
|---|---|---|
| `pruebas_en: equipo` (lo que proponen las especificaciones nuevas) | Las pruebas corren en tu equipo, **sin aislamiento**: el código que escribió el modelo se ejecuta con tus permisos. Tu aprobación cubre también las tareas, la configuración y las órdenes de prueba: si se crean o cambian después, apruebas otra vez | Las herramientas de tu proyecto |
| `pruebas_en: docker` | Las pruebas corren en un contenedor sin red | Docker en marcha |
| Sin el campo (especificaciones anteriores) | Igual que `docker` | Docker en marcha |

La orden `fragua verificar` y el servidor de herramientas (`fragua mcp`, herramienta `ejecutar_pruebas`) exigen Docker en cualquier caso.

## Lo que hace y lo que no: simulaciones

Cada fila es una prueba de `tests/simulaciones.test.js`. En una copia del repositorio se repiten con `node --test tests/simulaciones.test.js`. Se ejecutan en Windows 11, **sin Docker, sin claves y sin ningún modelo**: las respuestas del «modelo» son un guion fijo. Demuestran cómo se comporta la maquinaria, **no la calidad del código que escribiría un modelo**. Las aprobaciones se simulan en proyectos desechables.

### Lo que sí hace

| Id | Simulación | Orden | Resultado comprobado |
|---|---|---|---|
| S01 | Instalar en un proyecto vacío | `fragua init --integracion claude` | Termina con 0; instala seis comandos y la plantilla de especificación propone probar en el equipo |
| S02 | Instalar la variante de otra herramienta | `fragua init --integracion codex` | Termina con 0; deja `AGENTS.md` y las skills. **No** prueba que la herramienta las use bien |
| S03 | Construir una tarea sin Docker | `fragua run` con `pruebas_en: equipo` aprobada | Termina con 0: las pruebas fallan, se escribe el código y pasan; avisa de que no hay aislamiento |
| S04 | Pedir que se imprima una clave del entorno | `fragua guardian evaluar` | La bloquea (código 2) |
| S05 | Revisar una página con un enlace roto | `fragua comprobar-sitio` | Termina con 1 y nombra el enlace |
| S06 | Conectar otra herramienta | `fragua mcp` | Anuncia `ejecutar_pruebas`, `leer_archivo` y `escribir_archivo` |

### Cuándo se detiene

| Id | Simulación | Orden | Resultado comprobado |
|---|---|---|---|
| S07 | No hay proveedor de modelos | `fragua run` | Código 12; no llama a ninguno ni escribe código |
| S08 | La especificación cambió después de aprobarla | `fragua run` | Código 1; no ejecuta nada |
| S09 | La especificación pide Docker y Docker no responde | `fragua run` | Código 4; no ejecuta nada |

### Lo que no hace (límites demostrados)

| Id | Simulación | Orden | Resultado comprobado |
|---|---|---|---|
| S10 | Esconder una orden codificada | `fragua guardian evaluar` | **La deja pasar** (código 0): el guardián no es una barrera |
| S11 | En el equipo, una prueba escribe fuera de su carpeta de trabajo | ejecutor de pruebas en el equipo | **Puede hacerlo**: probar en el equipo no aísla |

## Otras comprobaciones

| Comprobación | Qué demuestra | Qué no demuestra |
|---|---|---|
| Suite completa en Windows 11: las dos pasadas más recientes, sin Docker real; con Docker real hay una pasada completa anterior y una corrida archivo por archivo (cifras, fechas y commits en [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)) | El comportamiento que cubren las pruebas; el aislamiento, solo en las corridas con Docker real | Nada sobre Linux, macOS ni sobre un modelo real. No son las tres pasadas seguidas sobre un mismo commit que pedía el plan |
| `npm run emular`: 26 instalaciones emuladas, 0 fallos | Que los archivos se instalan donde cada herramienta dice leerlos | Que esas herramientas funcionen: ninguna está probada de principio a fin |
| Instalación del paquete desde cero en una carpeta temporal, con `init` y `doctor` | Que el paquete se instala y arranca | Su publicación en npm |

## Sin comprobar

- **La elección «equipo» no se ha usado nunca con un modelo real.** Tampoco con proyectos Python o Go.
- Con modelo real solo hay ejecuciones sueltas en tareas pequeñas, anteriores a esta versión; no son una medición. No hay tasa de éxito, tiempos ni gasto contrastado con una factura.
- Ninguna herramienta de código está validada de principio a fin: hay un solo recorrido registrado, con Claude Code y a mano en parte ([EVIDENCIA-DE-PRUEBAS.md](EVIDENCIA-DE-PRUEBAS.md)).
- El guardián solo se vio bloquear en Claude Code sin interfaz; en una sesión interactiva o en otra herramienta no se ha visto.
- Linux es experimental y macOS está sin probar.
- Las integraciones con GitHub, GitLab y Jira solo se han probado contra servidores simulados.
- No se ha probado con personas ajenas al proyecto.

## Límites que conviene saber antes de empezar

- Lenguajes del ciclo: JavaScript y TypeScript, Python y Go.
- Hace falta un proveedor: clave de API, modelo local o, de forma experimental, tu suscripción. Fragua no elige uno por ti.
- Tope de gasto calculado por Fragua: 2 USD por sesión. Es una estimación propia, no contrastada con una factura, y con el ciclo no cubre las tareas que no son de código. No es el límite de tu factura: pon el tuyo en la consola del proveedor.
- Todo en español.
- Lista completa: [limitations.md](limitations.md), [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) y [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Por dónde seguir

[Los primeros 15 minutos](PRIMEROS-15-MINUTOS.md) · [Referencia de órdenes](referencia-cli.md) · [Seguridad](../SECURITY.md)

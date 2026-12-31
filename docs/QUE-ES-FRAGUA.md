# Qué es Fragua, qué hace y qué no

> Tipo: Explicación
> Última revisión: 2026-12-30, versión 5.0.0-beta.4 (preparada, sin publicar; en npm está la 5.0.0-beta.3). Las simulaciones son del 2026-12-06.

**Fragua es experimental.** No la uses en producción ni sobre código o datos que no puedas perder. Sus órdenes y formatos pueden cambiar. La mantiene una persona, sin garantías ni plazos.

Esta es una **beta pública experimental**: cualquiera puede probarla y opinar. Qué está probado, qué no y qué viene: [PLAN-DE-MEJORAS.md](PLAN-DE-MEJORAS.md).

## Qué problema ataca

Un asistente de código escribe rápido, pero se examina a sí mismo. Fragua separa tres papeles que hoy suelen estar juntos: **el asistente propone y escribe, las pruebas dicen si pasan y la persona acuerda y decide.**

| Lo que pasa con un asistente de código | Qué hace Fragua | Qué queda sin resolver |
|---|---|---|
| Escribe el código, escribe las pruebas y dice «listo» | Quien implementa no puede tocar las pruebas, y estas tienen que fallar antes. Decide el código de salida | Unas pruebas mal pensadas siguen siendo malas: se mide con errores puestos a propósito, y por defecto solo avisa |
| Construye algo distinto de lo que pediste | Una persona firma la especificación antes de construir. Si lo firmado cambia, la firma deja de valer | Que lo escrito sea lo que imaginabas |
| Ejecuta en tu equipo código que nadie ha leído | Las pruebas pueden correr en un contenedor sin red | Si eliges `pruebas_en: equipo`, no hay aislamiento |
| Corrige y reintenta sin que nadie mire el gasto | Un tope por sesión y un máximo de intentos. Al llegar, se para y te pregunta | El importe es una estimación propia, y lo que gastas en el chat no se cuenta |
| Nadie sabe después qué se comprobó | Todo queda en `.sdd/`, y `fragua pedido` lo compara con lo que pediste | Lo que ninguna prueba mira sale como «sin comprobar» |

## La idea

Fragua es un método de trabajo, con una orden de terminal (`fragua`), para construir software con un asistente de código de modo que una persona apruebe antes y unas pruebas decidan después:

1. primero se escribe **qué** se quiere;
2. **una persona lo aprueba** en su terminal;
3. se escriben pruebas que **fallan**, y después el código;
4. la tarea se da por buena según el **código de salida de las pruebas**, no según lo que opine un modelo;
5. todo queda en archivos dentro de la carpeta `.sdd/` de tu proyecto.

El mismo recorrido, con quién decide en cada punto:

```mermaid
flowchart TB
    A["Persona: cuenta la idea"] --> B["Asistente: escribe especificación, plan y tareas"]
    B --> C{"Persona: ¿la firma?"}
    C -->|"no: se corrige"| B
    C -->|"sí, en su terminal"| D["Rol de pruebas: escribe pruebas que fallan"]
    D --> E["Rol que implementa: escribe el código"]
    E --> F{"Código de salida de las pruebas"}
    F -->|"fallan"| E
    F -->|"pasan"| G["Errores a propósito: ¿los notan las pruebas?"]
    F -->|"sin progreso o tope alcanzado"| H["Pausa: decide la persona"]
    G --> I["Tarea completada, con su registro en .sdd/"]
```

Los rombos son las dos decisiones que no toma un modelo. Cómo está hecho por dentro: [architecture.md](architecture.md#la-arquitectura-en-cuatro-diagramas).

## Qué puedes hacer hoy

Todo esto lo recorren las pruebas del proyecto en Windows 11, sin modelo o con respuestas fijas. Lo nuevo no se ha probado con un modelo real, y nada de ello con personas ajenas al proyecto. Lo marcado con (β4) no está en la versión publicada en npm.

| Quieres… | Orden | Qué obtienes |
|---|---|---|
| Revisar una página sencilla | `fragua comprobar-sitio` | Sus errores y lo que tienes que mirar tú. Con `--responder` (β4) contestas esas preguntas de una vez |
| Ver lo construido (β4) | `fragua abrir` | La página o el programa en tu navegador |
| Entender lo que firmas (β4) | `fragua aprobar spec` | Un resumen en lenguaje claro, calculado de tus archivos y no por una inteligencia artificial |
| Saber el gasto antes (β4) | `fragua aprobar spec` y `fragua run` | Una estimación de llamadas y el tope. Sin datos, no inventa un importe |
| Seguir tras un corte, o dar un dato que falta | `fragua resume`; `fragua resume --nota "<dato>"` (β4) | Continúa sin repetir lo hecho |
| Saber si hace lo que pediste (β4) | `fragua pedido`, con `--probar` para usarla en tu navegador | Cada cosa pedida: comprobada, no cumple, míralo tú o sin comprobar |
| Saber si tus pruebas demuestran un cambio | `fragua comprobar`; sin Docker, `--sin-aislar` (β4) | DEMOSTRADO o qué falta |
| Fijar un resultado antes del cambio (β4) | `fragua ejemplos` | Lo firmas. Si el código no lo da, se rechaza aunque sus pruebas pasen |
| Arreglar un fallo suelto (β4) | `fragua defecto` | Un documento, una prueba que lo reproduce y tu firma, sin plan ni tareas |
| Saber qué rige hoy (β4) | `fragua vigente` | Los requisitos cerrados y firmados, con los que chocan |
| Construir sin tocar tu carpeta (β4) | `fragua run --copia` y `fragua copia` | Los cambios aparte, para traerlos o descartarlos |
| Volver atrás (β4) | `fragua versiones` y `fragua volver <número>` | Tus archivos como estaban |
| Preparar la publicación (β4) | `fragua preparar-publicacion` | Una carpeta limpia y los pasos. No publica |

Así empieza el resumen que ves antes de firmar (salida real de un proyecto de ensayo, recortada con «…»):

```text
Lee esto antes de firmar. Si algo no es lo que querías, pulsa Intro sin escribir nada: no se firma.

QUÉ SE VA A CONSTRUIR
  - Cuentas de la tienda
  - Tiene que cumplir: Al sumar dos precios sale el total.
  - Tiene que cumplir: Dice si un número es par.
  …
CUÁNTO PUEDE GASTAR
  - Como mucho 2.00 USD cada vez que se construye. Al llegar se para y te pregunta.
  - Estimación, no es un precio: 1 tarea, entre 3 y 4 llamadas al modelo. Desglose: fragua aprobar spec --detalle
  - No hay datos para calcular cuánto dinero será.
  …
QUÉ QUEDA SIN COMPROBAR
  - Que el resultado sea lo que imaginabas: eso solo lo sabes probándolo tú.
  …
```

## Qué no es

- No es un modelo ni un asistente: usa el tuyo, y las llamadas las pagas tú (con tu clave o con el cupo de tu suscripción).
- No es un servicio en la nube.
- No garantiza que el código sea correcto ni seguro: pasar las pruebas solo dice que pasan esas pruebas.
- Su guardián no es una barrera de seguridad: es una red que intenta detener errores comunes y se puede esquivar. Se le vio bloquear en Claude Code sin interfaz, no en una sesión interactiva ni en otra herramienta.
- No es una forma de llevar una aplicación a producción sin saber programar. Alguien que programe tiene que revisar lo hecho.

## Para quién es y para quién no

- **Herramientas objetivo de esta beta:** Claude Code y Codex CLI, en Windows 10 u 11 (las mediciones son de Windows 11). Claude Code es la referencia, donde más se ha comprobado; con Codex CLI 0.172.0 se comprobó, sin modelo, que descubre las skills, arranca el servidor de herramientas y registra los hooks. Ninguna de las dos está probada de principio a fin con un modelo.
- **Las demás herramientas** (Gemini CLI, Antigravity, GitHub Copilot, Cursor, Windsurf, opencode, Kiro, Zed, Goose y la variante genérica) son experimentales o no se han probado en una sesión real: [ANFITRIONES.md](ANFITRIONES.md).
- **Si programas:** es para ti si ya usas una de esas dos herramientas en una terminal, sabes leer la salida de unas pruebas y aceptas que es una beta. Entrada: [Quiero integrarlo en mi equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md).
- **Si no programas:** hoy sirve para una página web sencilla, con ayuda para instalar, y para entender qué se construye y qué se comprobó en un programa que haces con alguien que programa. No se ha probado con personas. Entrada: [Quiero crear algo](QUIERO-CREAR-ALGO.md).
- **No es para** producción, ni para equipos que necesiten garantías o funciones de equipo, ni para construir una aplicación sin ayuda y sin saber programar.

## Instalar

**Antes de la primera orden necesitas:** Node 20 o posterior, una de las herramientas objetivo ya instalada con tu cuenta, Git (para clonar, para `fragua comprobar` y para `--copia`) y, solo para construir con modelo, un proveedor: una clave de API en tu entorno, que se paga aparte de la suscripción de la herramienta, un modelo local o, de forma experimental, tu suscripción. Windows 10 u 11 es la referencia; Linux es experimental y macOS está sin probar. En PowerShell, si dice que la ejecución de scripts está deshabilitada, escribe `npm.cmd` y `fragua.cmd`.

En npm está la `5.0.0-beta.3`, del 2026-12-28. Solo si `npm view fragua version` responde con un número y `npm view fragua repository.url` nombra `carlos060798/FORGE`, instala con `npm install -g fragua@beta`. Si responde `E404`, no está publicado. Esa versión no trae lo marcado con (β4) en la tabla de arriba.

Desde el repositorio, que sirve esté publicado o no: clónalo, entra en su carpeta y ejecuta `npm install` y `npm install -g .` ([getting-started.md](getting-started.md)). Instala la versión de esa rama: mírala con `fragua --version`. Si dice `5.0.0-beta.1`, no la uses: tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas).

## Dónde corren las pruebas

Se elige en la cabecera de cada especificación, y la elección vale cuando la apruebas.

| Elección | Qué pasa | Qué necesitas |
|---|---|---|
| `pruebas_en: equipo` (lo que proponen las especificaciones nuevas) | Las pruebas corren en tu equipo, **sin aislamiento**: el código que escribió el modelo se ejecuta con tus permisos. Tu aprobación cubre también las tareas, la configuración y las órdenes de prueba: si se crean o cambian después, apruebas otra vez | Las herramientas de tu proyecto |
| `pruebas_en: docker` | Las pruebas corren en un contenedor sin red | Docker en marcha |
| Sin el campo (especificaciones anteriores) | Igual que `docker` | Docker en marcha |

La orden `fragua verificar` y el servidor de herramientas (`fragua mcp`, herramienta `ejecutar_pruebas`) exigen Docker en cualquier caso. `fragua comprobar` también, salvo que una persona añada `--sin-aislar`: entonces corre en tu equipo, con tus permisos y con red.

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
- Tope de gasto calculado por Fragua: 2 USD por sesión. Vale para todas las llamadas del ciclo, y es una estimación propia, no contrastada con una factura. Con tu suscripción el tope es de 60 llamadas y 600.000 tokens por proyecto y día. Lo que gastas hablando con tu asistente no lo cuenta. No es el límite de tu factura: pon el tuyo en la consola del proveedor.
- Todo en español.
- Lista completa: [limitations.md](limitations.md), [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md) y [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

## Por dónde seguir

[Los primeros 15 minutos](PRIMEROS-15-MINUTOS.md) · [Referencia de órdenes](referencia-cli.md) · [Seguridad](../SECURITY.md)

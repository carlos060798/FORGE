# Quiero integrarlo en mi equipo

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder.

> Tipo: Tutorial
> Última revisión: 2026-12-03

Esta puerta es para quien programa. La beta es **cerrada, por invitación**. Fragua está en **pre-beta**: en npm solo como beta experimental (si `npm view fragua version` no responde, sin publicar), con Windows como única plataforma admitida, y **ninguna herramienta de código está probada de extremo a extremo con un modelo** en esta versión. Hoy **no hay funciones de equipo**: se usa en un repositorio, persona por persona (apartado 4).

## Tu ruta

1. [Esta página](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md): ver el camino completo y probarlo en un repositorio.
2. [Primeros pasos](PRIMEROS-15-MINUTOS.md): la primera tarea con un modelo real y qué hacer en cada pausa.
3. [Uso en otras herramientas](USO-EN-OTRAS-HERRAMIENTAS.md): qué recibe cada herramienta y cómo se invoca.

## 1. Requisitos

Node 20 o superior, Git y Docker en marcha. Para el apartado 2 no hace falta clave de ningún modelo.

## 2. El camino completo en una orden, sin clave y sin gasto

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
node scripts/demostracion.mjs
```

Sobre un proyecto desechable en una carpeta temporal: instala, diagnostica, enseña una especificación, comprueba que sin aprobación no se avanza, **te pide a ti la aprobación** (tecleas un código) y ejecuta el ciclo verificado: unas pruebas que deben fallar, el código, y el veredicto de las pruebas dentro de un contenedor sin red. Termina comprobando el resultado con `fragua verificar` y su registro de evidencia.

- No hay modelo: las respuestas son fijas y la salida lo dice. **No demuestra que un modelo sepa resolver tu tarea.**
- Sin Docker se detiene con código 4, sin ejecutar nada fuera del contenedor.
- La primera vez Docker puede tener que descargar la imagen base (necesita red).
- Puede tardar varios minutos: en la única medición, con Docker Desktop en un equipo cargado, casi siete, la mayor parte midiendo las pruebas por mutación.
- Sin terminal interactivo (o con `--sin-preguntas`) no aprueba nada: fuerza el avance a la vista y queda registrado.

<!-- primer-resultado -->

## 3. En un repositorio tuyo, todavía sin modelo

Desde la carpeta `FORGE`, instala la orden y úsala en tu proyecto:

```bash
npm install -g .
cd <tu-proyecto>
fragua init --integracion <clave>
fragua doctor
fragua verificar
```

`<clave>` es la de tu herramienta (`claude`, `codex`, `gemini`, `cursor`, `copilot`…); admite varias separadas por comas. `fragua verificar` ejecuta las pruebas de tu proyecto en un contenedor sin red, sin llamar a ningún modelo; el ciclo aislado cubre JavaScript o TypeScript, Python y Go. Ejecuta `fragua init` con el control de versiones limpio: así ves qué archivos añade.

## 4. Antes de repartirlo al equipo

| Asunto | Cómo está hoy |
|---|---|
| Especificaciones, decisiones y configuración | Son archivos de `.sdd/`: se comparten por el repositorio como cualquier otro |
| Aprobaciones | Se firman con una clave local de cada persona. Una aprobación hecha en un equipo **no se puede comprobar** en otro, y si `.sdd/aprobaciones.jsonl` viaja en el repositorio, la otra persona tampoco puede añadir la suya encima. Mantén ese archivo fuera del control de versiones: cada quien aprueba en su equipo |
| Ciclo a medias | El estado guardado va sellado con la misma clave: no se reanuda en otro equipo |
| Gasto | El tope es por sesión y por persona. No hay tope de equipo: ponlo en la cuenta del proveedor |
| Integración continua | No hay una acción publicada. Ejecutar `fragua verificar` en tu servidor exige Docker allí y **no se ha probado**; Linux es experimental |
| Herramientas distintas | `fragua init --integracion a,b` instala para varias a la vez. El guardián fuera de Claude Code es una red de seguridad que en varias herramientas deja pasar si falla |
| GitHub, GitLab y Jira | Probados solo contra servidores simulados |

Si tu equipo necesita aprobadores múltiples, historias enlazadas a tickets o políticas centrales, eso **no existe todavía**.

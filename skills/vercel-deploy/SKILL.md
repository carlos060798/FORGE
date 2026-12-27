---
name: vercel-deploy
description: "Despliega y revierte un proyecto con confirmación explícita, según el contrato de despliegue del plan; trae un guion para Vercel. Úsala cuando la persona pida desplegar, publicar o volver atrás."
compatibility: "Con cualquier destino: su herramienta, ya instalada y con la sesión de la persona, y red. Con Vercel: bash, git, su CLI y VERCEL_TOKEN en el entorno. Un sitio estático usa fragua comprobar-sitio en lugar de npm test."
allowed-tools: Read
disable-model-invocation: true
metadata:
  forge-tools: "[\"Read\"]"
  forge-aliases: "[\"/forge.desplegar vercel\", \"/forge deploy\", \"/sdd.desplegar vercel\"]"
---

# Skill: despliegue y reversión

> **Una sola guía de despliegue, opcional.** No viene en la instalación por defecto. Sirve con cualquier destino; Vercel es el único con guion propio (por eso conserva este nombre). Son instrucciones a un asistente: ningún código de Fragua impide publicar si no se siguen.

## Contrato de despliegue

Antes de tocar nada, lee la sección «Contrato de despliegue» del plan (`.sdd/especificaciones/<id>/plan.md`). Debe decir:

- **Entornos** y cuál es producción.
- **Criterio de éxito** que se pueda comprobar (una dirección que responde, una orden que sale con 0).
- **Vuelta atrás**: la orden o los pasos exactos.
- **Secretos**: sus nombres y dónde viven; nunca su valor.
- **Quién confirma** cada acción sobre producción.

Si falta, pregunta a la persona y escríbelo antes de seguir. No inventes ni el destino ni la vuelta atrás: sin vuelta atrás conocida, dilo con esas palabras y que la persona decida si publica.

## Con cualquier destino

1. Lee el contrato y di qué se va a publicar, dónde y cómo se vuelve atrás.
2. Comprueba: pruebas en verde y ningún secreto en lo que se envía (un sitio estático, abajo).
3. Pide confirmación (apartado siguiente). **Toda acción sobre producción la confirma una persona**, también la reversión.
4. Publica con la orden de ese destino. Si no está en el contrato ni la conoces con seguridad, no la adivines: pídela.
5. Comprueba el criterio de éxito. Si no se cumple, no digas que se publicó bien: ve a «Reversión».
6. Anota qué se publicó, dónde, cuándo y con qué resultado.

## Reversión

- Usa la vuelta atrás del contrato, después de confirmarla con la persona, y vuelve a comprobar el criterio de éxito.
- Si lo publicado cambió datos (una migración), revertir el código no revierte los datos: dilo antes de publicar, no después.
- Si la reversión falla, para, enseña el error y no repitas órdenes sobre producción por tu cuenta.
- Con Vercel, el guion revierte solo cuando falla la comprobación de salud de la publicación que la persona acaba de confirmar.

## Antes de publicar o borrar: confirmación explícita

Publicar envía tu sitio a un tercero y es difícil de deshacer; borrar lo es todavía más. Por eso, en esta guía y con cualquier destino:

1. **Pide confirmación explícita a la persona**, diciéndole qué se va a publicar y dónde (*«Voy a publicar este sitio en Vercel. ¿Confirmas?»*). Un «sigue» genérico no basta; nunca publiques ni borres por tu cuenta.
2. **Bloquea si hay un error automático:** para un sitio estático, `fragua comprobar-sitio` debe salir con 0. Si sale con 1, no se publica.
3. **Bloquea si hay una casilla pendiente:** `fragua comprobar-sitio --exigir-revision` sale con 1 si queda una casilla de revisión sin responder o caducada. Solo se publica con casillas pendientes si la persona lo acepta de forma **expresa**, con esas palabras, y queda dicho en el resumen. Si todas están solo **declaradas en el chat** (sin comprobar), `--exigir-revision` también sale con 1: se admite con `--aceptar-declaradas` únicamente si la persona lo acepta de forma expresa, diciéndole que nada de eso se comprobó.
4. **Copia de seguridad antes de cambiar:** `fragua comprobar-sitio --copia` (sin credenciales).
5. **Ningún secreto** en los archivos ni en lo que se envía; el `VERCEL_TOKEN` va en el entorno, nunca en el sitio.

## Sitio estático (una carpeta con `index.html`, sin `package.json`)

No se exige `npm test` ni compilación (`npm run build`) a un sitio estático: no tiene ni pruebas ni build, y nada se ejecuta. Se usa en su lugar `fragua comprobar-sitio` (comprobación básica, informe «sin aprobación verificable»); las casillas de revisión las responde la persona. Los pasos que dependen de `package.json` se saltan solos cuando no existe. Cómo trata Vercel una carpeta sin `vercel.json` no está verificado aquí: confírmalo en su documentación antes de publicar.

## Destino con guion: Vercel

### Propósito

Cerrar el ciclo idea→producción sin salir del flujo, con verificación independiente antes de desplegar y no después. La ejecución es **sincrónica y bloqueante**: la persona ve al instante si funcionó o no.

### Entrada requerida

- **`VERCEL_TOKEN`** (variable de entorno): token de autenticación.
- **`VERCEL_PROJECT_ID`** (variable de entorno, opcional): si el proyecto ya existe en Vercel.
- **Framework**: el guion reconoce nextjs, react, vue y astro por `package.json`; con otro, publica sin crear `vercel.json`.

### Flujo de 6 pasos

Los pasos están explicados en [`references/pasos-del-flujo.md`](references/pasos-del-flujo.md). Los ejecuta el guion que está en la carpeta de esta skill, [`scripts/deploy.sh`](scripts/deploy.sh) ([`scripts/vercel-deploy.sh`](scripts/vercel-deploy.sh) es su nombre antiguo y delega en él). Con el directorio de trabajo en la raíz del proyecto:

```bash
bash "<carpeta-de-esta-skill>/scripts/deploy.sh"              # comprueba y enseña qué se publicaría (código 3)
bash "<carpeta-de-esta-skill>/scripts/deploy.sh" --confirmar  # publica; solo tras la confirmación expresa de la persona
```

Códigos de salida: 0 completado, 1 fallo, 2 uso incorrecto, 3 pendiente de confirmación, 4 falta una precondición. El guion no puede saber quién puso `--confirmar`: no lo pongas sin la confirmación de la persona.

1. **Pre-checks** (bloquea si alguno falla): `VERCEL_TOKEN` presente, sin cambios sin confirmar, sin secretos evidentes en `src/` y pruebas en verde (un sitio estático, con `fragua comprobar-sitio`).
2. **`vercel.json`**: se genera si no existe, según el framework detectado en `package.json`.
3. **Build y despliegue** (bloqueante): build local (un sitio estático no se compila) y despliegue a Vercel.
4. **Health check** con reintentos y espera creciente.
5. **Rollback automático** si la comprobación de salud falla.
6. **Registrar el resultado**: una línea más en `.sdd/despliegues.jsonl` (ejemplo: [`assets/despliegues.jsonl.example`](assets/despliegues.jsonl.example)). No se escribe en el estado ni en la configuración del proyecto.

### Resultado para la persona

Al terminar bien, di: que el despliegue se completó, la URL, el código HTTP de la comprobación de salud, la hora y el tiempo total; y sugiere compartir la URL con quien va a probar, vigilar anomalías los siguientes 15 minutos y ejecutar `/sdd.snapshot`. Para revertir a mano, mira el apartado 5 de [`references/pasos-del-flujo.md`](references/pasos-del-flujo.md) (`vercel rollback`), con confirmación de la persona.

### Manejo de errores

| Error | Causa probable | Acción |
|-------|----------------|--------|
| `VERCEL_TOKEN` ausente | No configurado en el entorno | Mostrar instrucciones de generación (PASO 1) |
| Pruebas fallando | El código tiene problemas | Volver a `/sdd.implementar` |
| Health check 502/503 | Arranque en frío, variable de entorno faltante o tiempo agotado | Reintentar 3 veces; si persiste, rollback automático |
| Build local falla | Dependencias rotas o código inválido | Revisar los errores y corregir |
| Cambios sin confirmar en git | Se modificó código | Enseña `git status` a la persona; confirma ella (o tú, con su permiso, nombrando cada archivo). Nunca añadas todo de una vez |
| Rollback falla | Problemas con la API de Vercel | Revisar el panel de Vercel; escalar a quien administre el despliegue |

## Cuándo se invoca

Cuando la persona la invoca para publicar o volver atrás. Si lo pide de otra forma, dile qué escribir (`/sdd.desplegar vercel`) en vez de empezar tú. Las órdenes de terminal no vienen autorizadas: tu herramienta puede pedir permiso para cada una. Nunca se publica automáticamente al terminar de implementar, y el guion de Vercel solo publica en producción.

## Notas

- **Atomicidad:** o todo se despliega y pasa la comprobación de salud, o se revierte.
- **Idempotencia:** ejecutar dos veces seguidas da el mismo resultado si no hay cambios de código.
- **Observabilidad:** cada publicación deja una línea en `.sdd/despliegues.jsonl`.
- **Seguridad:** el `VERCEL_TOKEN` no se escribe en el registro y se oculta en lo que se muestra. La búsqueda de secretos mira nombres típicos en `src/`: no es una revisión completa.

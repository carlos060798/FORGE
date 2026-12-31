# ¿Qué pasa si algo sale mal? Guía de recuperación

> Tipo: Guía
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4 (volver atrás, copias, cortes y guardián). El 2026-12-06 se ejecutaron `fragua doctor` y `fragua status` en Windows 11 (Node 24.20) y se comprobaron en el código los mensajes citados. Los escenarios 1 a 7 **no se ejecutaron**: describen lo que hace el código o lo que haces tú con Git.

> **Fragua es experimental**: una beta pública experimental. No la uses sobre código que no puedas perder.

Qué puedes recuperar, qué no, y a quién preguntar. Herramientas objetivo: Claude Code y Codex CLI en Windows.

**Dónde se ejecuta cada cosa:** las órdenes `fragua …` y `git …` van en la **TERMINAL**; las órdenes `/sdd.*` (en Codex CLI, `$sdd-*`) van en el **CHAT de la herramienta**.

## Requisitos

- Git instalado y tu proyecto dentro de un repositorio. Sin Git puedes volver a los puntos que guarda la beta.4 (ver la premisa); con la 5.0.0-beta.3 de npm, casi nada de esta página se puede deshacer.
- La orden `fragua` en la terminal ([INSTALAR.md](INSTALAR.md)).

Lo que solo describe el comportamiento esperado de un comando, sin que se haya ejecutado de extremo a extremo, se marca como **no verificado**. Para un síntoma concreto (un mensaje, un código de salida), ve a [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

---

## Premisa: qué protege y qué no

Lo que mejor te permite volver atrás es **Git**, y solo si lo usas:

- Si haces commit con frecuencia, puedes volver a cualquier commit (`git log`, `git checkout`).
- Si además haces push a un remoto (GitHub u otro), hay una copia fuera de tu equipo.
- Si no haces commit, un cambio mal hecho puede no tener vuelta atrás. **Haz commit antes de lanzar `/sdd.implementar`.**
- **Desde la beta.4, Fragua guarda puntos a los que volver**, con y sin Git: `fragua run` guarda uno antes de construir y otro al terminar cada tarea, y tú añades los tuyos con `fragua versiones guardar`. No es una copia de seguridad: está en tu mismo equipo (`.sdd/versiones/`) y no guarda claves, dependencias, bases de datos ni archivos de más de 25 MB. Lo que escriba tu asistente fuera de `fragua run` no guarda ningún punto.
- Fragua deja además un registro en `.sdd/` (spec, plan, tareas, aprobaciones en `.sdd/aprobaciones.jsonl`, gasto y eventos del ciclo en `.sdd/motor/`). Son archivos de tu proyecto: léelos, nadie más los custodia.

Sin Docker, una especificación que pide aislamiento (o que no declara `pruebas_en`) no ejecuta nada y se detiene con el código 4. Con `pruebas_en: equipo` y la especificación aprobada, las pruebas se ejecutan **en tu equipo, sin aislamiento** (ver [TROUBLESHOOTING.md](TROUBLESHOOTING.md)).

---

## Escenario 1: «El ciclo se detuvo a mitad»

El ciclo verificado se **pausa** cuando no puede seguir solo (dependencia nueva, configuración protegida, sin progreso, tope de gasto, Docker apagado). Mientras no decidas, no gasta nada.

**Dónde:** TERMINAL, en la raíz del proyecto.

1. `fragua status` dice en qué paso está y si hay una tarea esperando.
2. `fragua resume` lista lo pendiente sin gastar; `fragua resume --decision continuar|aceptar|abortar` lo decide (`abortar` restaura los archivos al estado previo). (`aceptar` solo puede hacerlo la persona, en su terminal y tecleando un código).

**Qué deberías ver:** «N tarea(s) esperan tu decisión:», qué pasó con cada tarea, por qué y qué hacer (en la ruta técnica, una línea con su motivo), las tres opciones y «Mientras no decidas, no se gasta nada.». La orden sale con código 3. Tu salida variará.

3. Qué significa cada pausa y qué hacer: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) y [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

### Se apagó el equipo o cerraste la terminal

No empieces de nuevo: `fragua resume` sigue donde se quedó. Si prefieres deshacer esa tarea, `fragua resume --decision abortar` deja los archivos como estaban antes de empezarla. `fragua status` te dice cuál de las dos situaciones tienes.

### Se paró porque falta un dato

Dáselo tú, en tu terminal: `fragua resume --nota "la API devuelve la fecha en UTC"`. Sigue sin repetir lo hecho. No escribas claves ni contraseñas en la nota.

## Escenario 2: «Cambié de idea a mitad del proceso»

- Las especificaciones y planes anteriores siguen en `.sdd/especificaciones/`; una spec nueva no borra la anterior.
- El código que ya se escribió está en tu árbol de trabajo. Si lo habías confirmado con Git, vuelve a ese commit; si no, mira `fragua versiones` (beta.4): puede haber un punto anterior.
- Para cambiar los principios del proyecto, `/sdd.constitucion` (perfil completo). Ratificar la constitución es decisión tuya: Fragua no la ratifica por ti.
- Si usas Git, `fragua run --copia` (beta.4) construye aparte y no toca tu carpeta. Si no te convence, `fragua copia descartar` lo tira.

## Escenario 3: «Quiero deshacer un cambio»

**Dónde:** TERMINAL. Con Git: `git revert <commit>` crea un commit que lo deshace; `git checkout <commit> -- <archivo>` recupera un archivo. Solo funciona para lo que estaba en un commit.

Con Fragua, con o sin Git: `fragua versiones` enseña los puntos que hay y `fragua volver <n>` dice qué cambiará, guarda lo que tienes ahora, te pide un código y devuelve tu carpeta a ese punto. Llegó en la 5.0.0-beta.4: la 5.0.0-beta.3 de npm no lo tiene.

## Escenario 4: «El despliegue falló»

`/sdd.desplegar` pide confirmación explícita antes de publicar (hay que responder `desplegar`). Cómo se comporta con una plataforma real (Vercel, Netlify, Railway, etc.) **no se ha verificado de extremo a extremo** ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Si falla:

- Lee el mensaje de la plataforma: lo habitual es una variable de entorno que falta o un error de compilación, y eso se arregla en el proyecto, no en Fragua.
- Tu código sigue en tu equipo y, si hiciste push, en tu remoto. Un despliegue fallido no borra nada de eso.
- Para volver a una versión anterior, usa Git y vuelve a desplegar. Las condiciones de cobro, límites y plazos de cada plataforma las fija esa plataforma: consúltalas allí, no aquí.

## Escenario 5: «Un cliente dice que algo no funciona»

Describe el problema con exactitud (qué hizo, qué esperaba, qué vio) y pásalo a una tarea nueva con su prueba. Para un fallo suelto hay una ruta corta: `fragua defecto` (beta.4), con un documento, una prueba que falla antes y pasa después, y tu firma. Si el fallo se puede reproducir con una prueba que falla, el ciclo verificado puede arreglarlo con esa prueba como criterio. Sin una forma de reproducirlo, no hay nada que verificar. No se ha medido con qué frecuencia el ciclo logra arreglarlo solo.

## Escenario 6: «¿Y si alguien hackea mi sitio?»

Fragua reduce riesgos, no los elimina:

- El ciclo rechaza lo que escribe el modelo si reconoce en ello un secreto (G13 en [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md)); reconoce unas formas y otras no.
- El guardián es una red de seguridad, no un límite, y solo se le ha visto bloquear en Claude Code sin interfaz, no en una sesión interactiva ni en otra herramienta.
- El agente de seguridad revisa el código, pero es un modelo y puede dejarse cosas.
- Nada de esto sustituye una auditoría de seguridad independiente.
- Si pasara algo, Git te dice quién cambió qué (si hiciste commit) y puedes volver a una versión anterior.

## Escenario 7: «Mi cliente necesita cumplir una norma (GDPR, HIPAA…)»

`/sdd.compliance` existe como comando de la metodología. Que su resultado **cumpla** la norma no está verificado y no es asesoría legal: consulta a una persona cualificada.

## Escenario 8: «Pasó algo raro, no sé qué está mal»

**Dónde:** TERMINAL (no existe `/sdd.doctor` en el chat de la herramienta):

```bash
fragua doctor
fragua status
```

**Qué deberías ver:** `doctor` lista por apartados, con `✓` y `⚠`, Node, lo instalado en el proyecto, los hooks, la orden `fragua`, Docker y el proveedor, y acaba con «Diagnóstico OK — sin problemas críticos» o «N problema(s) detectado(s). Revisa arriba.» y una sección «Siguiente paso». Cada `⚠` trae debajo una línea «Qué hacer:». `status` dice en qué paso vas («Paso 1 de 5 — Idea») y «Siguiente paso:». Tu salida variará.

Tres líneas de una ejecución real del 2026-12-06, en un proyecto recién instalado, sin clave y con Docker cerrado («…» marca lo recortado):

```text
✓ Node 24.20.0 (>=20 requerido) ✓
✓ Docker no responde y hoy no hace falta: ni el proyecto ni una especificación activa piden pruebas aisladas. …
⚠  Ningún proveedor configurado todavía: hará falta para ejecutar tareas, porque fragua run se detiene hasta que elijas uno (no se supone Anthropic ni ningún otro). …
```

`doctor` sale con código 0 aunque encuentre problemas, y si hay una clave en tu entorno hace una llamada mínima real al modelo.

---

## Si falla: resumen

| Síntoma | Causa | Arreglo (y su condición) |
|----------|------------------------|-----------|
| «N tarea(s) esperan tu decisión:» (código 3) | El ciclo se pausó porque no puede seguir solo | `fragua resume --decision continuar\|aceptar\|abortar`. Decides tú; no gasta mientras esperas |
| «se cortó a medias» (código 3) | El equipo se apagó o la orden se cerró a mitad | `fragua resume` para seguir, o `fragua resume --decision abortar` para deshacer esa tarea |
| «El ciclo verificado no ejecuta código generado fuera del entorno aislado.» (código 4) | La especificación pide Docker y Docker no responde | Abre Docker Desktop, o `pruebas_en: equipo` en la especificación y apruébala de nuevo (sin aislamiento) |
| «La spec debe aprobarse antes de planificar — ejecuta: fragua aprobar spec» | Falta tu aprobación, o la especificación cambió después | `fragua aprobar spec` en una terminal real |
| Cambié de idea a mitad | — | Git (una rama o un commit anterior), si hiciste commit antes; o `fragua volver <n>` (beta.4), si hay un punto guardado |
| Un cambio mal hecho | El modelo o tú escribisteis algo que no querías | `git revert` o `git checkout`, si ese cambio está en un commit; o `fragua volver <n>` (beta.4), si hay un punto anterior |
| Tras `fragua update` falta un cambio tuyo en un archivo de Fragua | `update` sobrescribe sin avisar lo que Fragua instaló | Recupéralo de Git. Condición: haber hecho commit antes |
| Despliegue fallido | Casi siempre, una variable de entorno o un error de compilación | Corregir y repetir `/sdd.desplegar`. Condición: que el error se pueda corregir en el proyecto |

## Si necesitas ayuda

Describe el problema a tu herramienta de código con el contenido de `.sdd/` (spec, plan, tareas) y la salida de `fragua doctor` y `fragua status`. Eso le da contexto, pero no garantiza que pueda arreglarlo. Antes de pegarlo en un sitio público, quita claves y datos personales: `.sdd/` puede llevar tu nombre y tu correo ([DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md)).

## Próximos pasos

1. Un mensaje o un código de salida concretos: [TROUBLESHOOTING.md](TROUBLESHOOTING.md).
2. Defectos abiertos: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
3. Pedir ayuda: [SUPPORT.md](../SUPPORT.md).

Límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).

# ADR-43: Alcance de esta versión: Windows y español

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-30
> Relacionada con: ADR-39 (guardián autónomo), ADR-40 (fuente neutral), `docs/COMPATIBILIDAD.md`, `docs/PRUEBAS-EN-LINUX.md`
> Autor: Claude, por indicación del dueño («que esta versión sea solo español y para Windows; Linux como experimental»)
> Evidencia: el único equipo del dueño es Windows 11; el trabajo de esta versión solo se ha probado ahí; la CI de Linux ha estado en rojo en el historial reciente y nunca se ha visto en verde con este estado.

## Contexto

El marco se ha escrito, probado y ejecutado en un único equipo con Windows. La CI de GitHub ya corre tres cosas: la suite en Linux (Node 20 y 22), la suite en Windows y las pruebas con Docker real. Hay documentación que habla de Linux y de otros sistemas como si estuvieran al mismo nivel. Una garantía escrita sin haberla comprobado en la plataforma viola «ningún documento afirma una capacidad que el código no tiene».

## Decisión

1. **Plataforma admitida en esta versión: Windows (10 y 11), con Node ≥ 20.** Es la única donde se promete que funciona. Las pruebas que lo respaldan son las del equipo del dueño y el job de Windows de la CI, que es el bloqueante.
2. **Linux queda como experimental.** El código intenta no romperlo y la CI sigue ejecutándolo, y ninguna documentación promete que funcione. macOS no se prueba en absoluto: «sin probar». **Propuesta pendiente del dueño, no aplicada:** que el job de Linux de la CI no bloquee (`continue-on-error: true` en `.github/workflows/ci.yml`). Cambiar qué comprobaciones bloquean es una decisión del dueño; hasta que la tome, el job sigue bloqueando como hoy.
3. **Idioma: solo español** en esta versión (mensajes, comandos, documentación). No se hace internacionalización.
4. **Docker no cambia:** el ciclo verificado ejecuta contenedores Linux; en Windows eso se hace con Docker Desktop. Que el contenedor sea Linux no hace admitido al Linux como sistema anfitrión.
5. **No se añade `os` a `package.json`** ni se bloquea la instalación en Linux o macOS: quien quiera probarlo puede, bajo su cuenta y con el aviso de «experimental».
6. **La documentación** (README, `COMPATIBILIDAD.md`, `PRUEBAS-EN-LINUX.md`, `PRIMEROS-15-MINUTOS.md`, `ANFITRIONES.md`, `GARANTIAS-Y-LIMITES.md` y la guía) declara este alcance y deja de afirmar compatibilidad con Linux o macOS sin verificar.

## Consecuencias

- La CI de Linux sigue siendo útil como señal. Si el dueño acepta la propuesta del punto 2, dejará de impedir fusionar; si algún día se promociona Linux, bastará con quitar el `continue-on-error` y editar este ADR.
- Los defectos que solo ocurran en Linux o macOS se registran como «experimental», no como bloqueantes.
- Las pruebas del guardián que dependen de enlaces simbólicos de archivo (que Windows sin modo desarrollador no puede crear) siguen contadas como «no verificadas»; en Windows se prueban las uniones, que sí se pueden.
- Se acepta que el marco no sirve «de fábrica» a quien trabaje en Linux o macOS: es una limitación declarada, no un fallo.

## Alternativas descartadas

- **Admitir Linux ya:** sin una CI de Linux en verde y sin un equipo para reproducir, la promesa no se podría sostener.
- **Bloquear la instalación fuera de Windows (`os` en `package.json`):** rompe a quien quiera experimentar y no aporta seguridad.
- **Internacionalizar ahora:** fuera del alcance de esta versión.

## Qué debe decidir el dueño

Aceptar o rechazar este ADR; si se acepta, decidir si el job de Linux de la CI pasa a no bloqueante (o editarlo tú mismo en `.github/workflows/ci.yml`) y confirmar que macOS figura como «sin probar».

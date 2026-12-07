# ADR-68: Publicación lanzada a mano, con procedencia y sin credencial guardada

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-04-publicacion-con-procedencia
> Relacionada con: ADR-60 (paquete con sumas y firma); ADR-63 (flujos con acciones fijadas)
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

El paquete `fragua` no está en el registro de npm. Publicar desde el equipo del dueño no dice de dónde sale el paquete. La publicación de confianza de npm (identidad OIDC del flujo, sin token) exige npm 11.5.1 o posterior y Node 22.14.0 o posterior, ejecutor alojado por GitHub, y genera la procedencia sola en repositorios públicos (https://docs.npmjs.com/trusted-publishers, consultado el 2026-12-04). Se configura sobre un paquete que ya existe (https://docs.npmjs.com/cli/v11/commands/npm-trust/, consultado el 2026-12-04).

## Decisión

1. **`.github/workflows/publicar.yml`**, solo `workflow_dispatch`, sobre una etiqueta `v<versión>`.
2. **Dos trabajos.** `comprobar` (solo lectura) instala, comprueba y empaqueta: etiqueta igual a la versión de los manifiestos, árbol limpio, tipos, estilo, generados al día, `npm audit`, suite completa sin Docker; deja el paquete, sus sumas, el manifiesto y la lista de componentes CycloneDX (`npm sbom`). `publicar` tiene `id-token: write`, espera al entorno `npm-publish`, no copia el repositorio ni instala nada: verifica las sumas y publica ese archivo con `--provenance`.
3. **Sin secretos.** El flujo no admite token. La primera publicación la hace el dueño desde su equipo, con su segundo factor y **sin procedencia**; después configura la publicación de confianza.
4. **Etiqueta de npm explícita.** Preliminar solo como `beta`; estable solo como `latest`. `publishConfig` fija `access: public` y `tag: beta`; **no** fija `provenance`, porque npm falla al pedir procedencia fuera de una integración continua admitida (comprobado en el código de npm 11.19.0, `libnpmpublish/lib/publish.js`).
5. **Análisis:** CodeQL, revisión de dependencias en solicitudes de cambio y Dependabot.

## Alternativas consideradas

- **Token de npm en los secretos.** Permitiría procedencia ya en la primera versión, a cambio de una credencial capaz de publicar guardada en el repositorio. npm anuncia además que retira la publicación directa con tokens granulares en enero de 2027 (https://docs.npmjs.com/about-access-tokens, consultado el 2026-12-04).
- **Publicar en dos pasos con `npm stage publish`.** Añade una aprobación con segundo factor en npm. No se adopta: no se ha probado y el entorno protegido ya pide aprobación. Si el dueño lo prefiere, es cambiar la última orden y los permisos de la publicación de confianza.
- **Publicar siempre a mano.** Sin procedencia.

## Consecuencias

- La primera versión no tendrá procedencia; se dice.
- Hay que configurar en GitHub el entorno `npm-publish` con revisor obligatorio: el archivo solo lo nombra.
- Al configurar la publicación de confianza hay que permitir expresamente `npm publish`; por defecto npm solo permite `npm stage publish`.
- Con `publishConfig.tag: beta`, publicar la estable a mano exige `--tag latest`.
- La suite se ejecuta dos veces (integración continua y publicación).
- Nada del flujo se ha ejecutado.

## Cuándo revisitar

Tras la primera publicación; si npm cambia los permisos por defecto o las condiciones de la publicación de confianza.

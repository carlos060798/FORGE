# ADR-72: El veredicto en GitLab es una plantilla incluible, y Jira admite tokens limitados por permisos

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-integraciones-gitlab-jira-historias
> Autor: Claude (pendiente de aceptación por el dueño)
> Amplía: ADR-63 (veredicto) y ADR-22 (integraciones)

## Contexto

El veredicto en solicitudes de cambio solo existía para GitHub Actions (ADR-63). Y la integración con Jira solo admitía tokens sin ámbitos, aunque Atlassian recomienda los limitados por permisos.

## Decisión (propuesta)

### Veredicto en GitLab

1. Una plantilla (`templates/veredicto-fragua.yml`) con `spec:inputs`, que otro proyecto incluye por URL fijada a un cambio (`include:remote`). Fragua se copia en el cambio completo que diga `fragua-ref`.
2. Reutiliza el guion de ADR-63: `scripts/verificar-en-gitlab.mjs` prepara la copia, el usuario sin privilegios y un entorno con lista de variables permitidas, y llama a `scripts/verificar-en-ci.mjs`. El criterio de éxito es el mismo.
3. El aislamiento usa Docker dentro de Docker: el trabajo necesita un ejecutor con privilegios. Las copias van bajo la carpeta del proyecto, que es lo que el servicio de Docker comparte.
4. No se pasan al verificador las variables del trabajo.

### Tokens de Jira con ámbitos

5. La persona lo declara con `integraciones.jira_token_tipo: con_ambitos`. Sin la clave nada cambia.
6. El identificador del sitio se pide sin credenciales a `https://<sitio>/_edge/tenant_info` (solo el sitio autorizado) y las credenciales viajan solo a `api.atlassian.com/ex/jira/{cloudId}`. Autorizar el sitio autoriza esa entrada.

## Alternativas consideradas

- **Componente del catálogo de GitLab**: exige que el repositorio esté en GitLab; no lo está.
- **GitLab sin Docker dentro de Docker** (montar el socket del ejecutor): da al trabajo el control de la máquina que ejecuta; peor.
- **Pedir a la persona el `cloudId`**: un dato más que equivocar. Se pide al sitio ya autorizado y se valida su forma.
- **Detectar el tipo de token probando las dos entradas**: enviaría la credencial a una entrada que la persona no pidió.

## Consecuencias

- La plantilla no se ha ejecutado en GitLab: la sintaxis se contrastó con la documentación oficial el 2026-12-05 y el guion se prueba en local.
- El ejecutor con privilegios es una exigencia real que algunos equipos no concederán.
- Los tokens con ámbitos no se han probado contra una cuenta real. Si Atlassian cambia la entrada o la forma de `tenant_info`, la integración se detiene antes de enviar credenciales.
- Los ámbitos de un token siguen sin poder consultarse: el diagnóstico dice cuáles hacen falta, no cuáles tiene.

## Cumplimiento de la constitución

Principios V (el código ajeno solo corre aislado), VI (decide el código de salida) y XI (lo no ejecutado queda declarado). Sin dependencias nuevas.

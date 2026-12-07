# Verificación: integraciones de la beta 3 (GitLab, Jira e historias como incidencias)

> Autoevaluación de Claude, sin revisión independiente. 2026-12-05. La spec sigue en borrador.
> Nada se ha probado contra cuentas reales de GitHub, GitLab o Jira, ni se ha ejecutado en GitLab: todo son dobles locales.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba, en los casos grabados | `tests/integraciones-gitlab-caracterizacion.test.js` (grabada antes del cambio) y las pruebas del adaptador |
| CA-001-02 | Con prueba | `tests/integraciones-gitlab-partes.test.js` |
| CA-002-01 | Con prueba sobre el texto de la plantilla | `tests/verificar-en-gitlab.test.js`. Que GitLab la acepte e incluya no se ha comprobado |
| CA-002-02 | Con prueba en local | El guion con un lanzador de prueba; los datos para pasos posteriores y el artefacto no se han visto en GitLab |
| CA-002-03 | Con prueba en local | Lista de variables y saneado del registro |
| CA-002-04 | Con prueba en parte | El cambio de usuario se prueba como decisión: no se ha ejecutado en Linux como administrador. Que el servicio de Docker del trabajo vea las copias sale de la documentación |
| CA-002-05 | Con prueba | La página dice que no se ha ejecutado en GitLab |
| CA-003-01 | Con prueba | `tests/integraciones-jira-ambitos.test.js` y las pruebas anteriores del adaptador |
| CA-003-02 a CA-003-04 | Con prueba, contra un servidor simulado | La forma de `tenant_info` y los rechazos por permisos salen de la documentación |
| CA-003-05 | Con prueba | Diagnóstico y comprobación de alcance |
| CA-003-06 | Con prueba | |
| CA-004-01, CA-004-02 | Con prueba | `tests/integraciones-historias.test.js`, la orden de principio a fin contra un servidor simulado |
| CA-004-03 | Con prueba, en un solo equipo | Dos aprobaciones simultáneas desde equipos distintos pueden duplicar |
| CA-004-04, CA-004-05 | Con prueba | El servidor simulado anota cualquier otra petición |
| CA-004-06 | Con prueba, en los casos probados | El saneado no detecta cualquier secreto y puede ocultar texto que no lo era. Cómo dibuja GitHub el texto saneado no se ha visto |
| CA-004-07 | Con prueba | Modo, permiso del entorno, destino y auditoría; `tests/integraciones-aislamiento.test.js` comprueba que nada fuera de las integraciones las importa |

## Fuentes contrastadas (2026-12-05)

- GitLab: `https://docs.gitlab.com/ci/components/`, `https://docs.gitlab.com/ci/inputs/`, `https://docs.gitlab.com/ci/yaml/`, `https://docs.gitlab.com/ci/docker/docker_in_docker/`, `https://docs.gitlab.com/ci/pipelines/merge_request_pipelines/`, `https://docs.gitlab.com/ci/variables/predefined_variables/`.
- Atlassian: `https://support.atlassian.com/atlassian-account/docs/manage-api-tokens-for-your-atlassian-account/`, `https://support.atlassian.com/jira/kb/retrieve-my-atlassian-sites-cloud-id/`, `https://developer.atlassian.com/cloud/jira/platform/scopes-for-oauth-2-3LO-and-forge-apps/`, `https://developer.atlassian.com/cloud/jira/platform/swagger-v3.v3.json`.
- GitHub: `https://docs.github.com/en/rest/issues/issues` (listar y crear incidencias).

## Sin comprobar

- La plantilla en un GitLab real, con su ejecutor con privilegios y Docker dentro de Docker.
- Un token de Jira con ámbitos y uno sin ellos contra Atlassian.
- La creación de incidencias contra GitHub: forma real de las respuestas, límites de ritmo al crear varias seguidas y cómo informa `author_association` de pertenencias privadas.
- La aprobación por huella no distingue quién teclea la orden.

## Decisiones que esperan al dueño

- Aceptar o cambiar ADR-72 y ADR-73.
- Que crear incidencias use el modo `proponer` o tenga uno propio.
- Que las incidencias creadas se actualicen cuando cambie la especificación (hoy solo se avisa).

## Pruebas ejecutadas

2026-12-05, Windows 11, en un solo proceso cada vez (`node --test --test-concurrency=1`): todos los `tests/integraciones-*.test.js`, `fuentes-integraciones`, `instalacion-integraciones`, `verificar-en-gitlab`, `verificar-en-ci`, `solo-la-orden-fragua`, `garantias-documentadas`, `docs-al-dia`, `docs-enlaces-relativos`, `docs-sin-afirmaciones-retiradas`, `documentacion-integrada`, `consistencia-cifras`, `consistency`, `copia-publica`, `cli-ayuda`, `un-solo-nombre`, `higiene-ejecutable`, `entradas-registradas` y `guarda-adr-arquitectura`: 847 pasan, ninguna falla. Quedaron saltadas las tres tandas opcionales (contra GitHub real, contra GitLab real y con Docker real). `npm run typecheck`, `npm run estilo` (sin hallazgos) y las comprobaciones de skills y anfitriones generados, sin errores. La suite completa no se ejecutó aquí.

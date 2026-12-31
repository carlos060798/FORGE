# El veredicto de Fragua en las solicitudes de cambio

> Tipo: Guía
> Última revisión: 2026-12-30 (lenguajes); el resto, 2026-12-29. Specs `.sdd/especificaciones/2026-12-04-veredicto-en-solicitudes-de-cambio/` (borrador; decisión: ADR-63), `.sdd/especificaciones/2026-12-29-veredicto-que-demuestra/` (borrador) y, para GitLab, `.sdd/especificaciones/2026-12-05-integraciones-gitlab-jira-historias/` (borrador; decisión: ADR-72).

> **Estado: el flujo no se ha ejecutado nunca en GitHub Actions y la plantilla no se ha ejecutado en GitLab.** Está comprobado en local el guion que da el veredicto (con un Docker falso y, para el de GitHub, con Docker real en Windows) y la forma de los dos archivos de integración continua. Hasta que se llamen desde un repositorio real, trátalos como no verificados.

## Qué es

Un flujo reutilizable de GitHub Actions, `.github/workflows/verificar-reutilizable.yml`, y una plantilla de GitLab CI, `templates/veredicto-fragua.yml`, que ejecutan `fragua comprobar` sobre el código de una solicitud de cambio o de fusión. No basta con que las pruebas pasen: tienen que **demostrar el cambio**, es decir, fallar sin él, pasar con él y notar un error puesto a propósito. Dan el mismo veredicto y el mismo código que `fragua comprobar --json`. Las pruebas corren en un contenedor sin red, sin privilegios y con límites. No llaman a ningún modelo ni usan claves. Da igual quién escribió el cambio: cualquier agente de código o una persona.

## Con qué se compara

Con la base de la solicitud, para que solo cuente lo que ella cambia:

- Si la plataforma copia la unión de prueba (lo normal en `pull_request` de GitHub y en los resultados fusionados de GitLab), con el primer padre de esa unión: la rama de destino tal como estaba. Lo que otras personas hayan unido no cuenta como parte de la solicitud.
- Si copia la rama de la solicitud, con el punto en que se separó de la de destino.

Si no hay base (por ejemplo, en un `push`) o el historial está recortado, **no aprueba ni ejecuta nada**: termina con 1 y dice qué falta. El JSON trae `motivoCodigo` `sin_base` o `historial_incompleto`. El flujo y la plantilla ya copian el historial completo.

**Una solicitud que solo toca documentación** sale con `no_aplicable` y código 0 si las pruebas pasan: «no hay código cambiado que demostrar». No es una demostración, y así se dice. Solo ocurre aquí: `fragua comprobar` y el servidor MCP siguen respondiendo `falla` (1). La lista es cerrada:

- `README`, `CHANGELOG`, `CONTRIBUTING`, `SECURITY` y otros nombres habituales, en `.md`, `.rst` o `.adoc`; `LICENSE`, `NOTICE` y `AUTHORS`, también sin extensión o en `.txt`;
- esos tres formatos dentro de la carpeta `docs` (o `doc`, `documentation`, `documentacion`) del proyecto.

Todo lo demás sigue en rojo: configuración, dependencias, flujos, `.sdd` y demás carpetas ocultas, pruebas, imágenes, `.mdx`, instrucciones de asistentes (`AGENTS.md`, `CLAUDE.md`) y cualquier extensión que no esté en la lista. Cuentan los archivos borrados, los dos nombres de un renombrado y lo que cambie fuera de `directorio`. Tampoco vale un documento con ejemplos `>>>` ni uno que el código nombre o incluya; por eso, si tu `setup.py` lee el `README`, cambiarlo queda en rojo. No se detecta un programa que lea una carpeta entera sin nombrar sus archivos.

Si necesitas otra regla, puedes usar dos trabajos, uno con `demostrar: false`, y decidir cuál es obligatorio.

## Cómo se usa en GitHub

En el repositorio que quiere el veredicto, crea `.github/workflows/veredicto.yml`. Sustituye `<COMMIT>` en **los dos sitios** por el mismo commit completo de Fragua (40 caracteres), uno que ya contenga este flujo:

```yaml
name: Veredicto de Fragua

on:
  pull_request:

permissions:
  contents: read

jobs:
  veredicto:
    uses: carlos060798/FORGE/.github/workflows/verificar-reutilizable.yml@<COMMIT>
    with:
      fragua-ref: <COMMIT>
      # directorio: .
      # comando: npm test
      # demostrar: true
      # mutacion-minima: "0.6"
```

| Entrada | Obligatoria | Qué hace |
|---|---|---|
| `demostrar` | no | `true` por defecto. Con `false` solo se ejecutan las pruebas (`fragua verificar`, lo que hacía hasta la beta.3) y el resumen dice que no se comprobó si demuestran el cambio |
| `fragua-ref` | sí | Commit completo de Fragua que juzga. Una rama o una etiqueta se rechazan |
| `fragua-repositorio` | no | Repositorio de Fragua (por defecto `carlos060798/FORGE`). Debe poder leerse con el permiso del propio trabajo |
| `directorio` | no | Carpeta a verificar, relativa a la raíz. Fuera del proyecto, también por un enlace, se rechaza |
| `comando` | no | Orden de pruebas, si no vale la detectada. Sin intérprete de órdenes: no admite `&&`, `\|`, `;` ni redirecciones |
| `mutacion-minima` | no | Entre 0 y 1. Exige que las pruebas detecten esa proporción de cambios deliberados en lo que la solicitud añade o modifica. Solo en `pull_request`; fuera de ella se rechaza. Una medición no concluyente (por ejemplo, un cambio solo de configuración) cuenta como fallo |
| `minutos` | no | Tiempo máximo del trabajo (por defecto 20) |

Salidas: `veredicto` y `codigo`, los de `fragua comprobar --json`: `pasa` (0), `falla` (1), `sin_pruebas` (1), `infraestructura` (4), `no_verificable` (5) u `ocupado` (16). Además, `no_aplicable` (0), que solo da la integración continua. El trabajo solo termina en verde con `pasa` o `no_aplicable`. El resumen de la ejecución muestra el motivo y la salida de las pruebas (acotada y redactada), y el artefacto `veredicto-fragua` guarda el resultado en JSON, con la forma de `fragua comprobar --json`.

Para que el veredicto impida fusionar, márcalo como comprobación obligatoria en la protección de la rama.

## En GitLab

> **No se ha ejecutado en GitLab.** Las pruebas leen la plantilla como texto y ejecutan en local los dos guiones que la sostienen, con un Docker falso. La sintaxis y el comportamiento de GitLab se han contrastado con su documentación (abajo), no con una instancia.

En `.gitlab-ci.yml` del proyecto que quiere el veredicto, con el mismo commit completo de Fragua en **los dos sitios**:

```yaml
include:
  - remote: https://raw.githubusercontent.com/carlos060798/FORGE/<COMMIT>/templates/veredicto-fragua.yml
    inputs:
      fragua-ref: <COMMIT>
      # directorio: .
      # comando: npm test
      # mutacion-minima: "0.6"
```

La plantilla añade el trabajo `fragua-veredicto`, que solo corre en canalizaciones de solicitudes de fusión (`merge_request_event`). Fragua no está en GitLab, así que se incluye por su dirección (`include: remote`) y no como componente del catálogo.

| Entrada | Obligatoria | Qué hace |
|---|---|---|
| `fragua-ref` | sí | Commit completo de Fragua que juzga. El trabajo copia ese commit y comprueba que es el que copió |
| `fragua-repositorio` | no | Repositorio de Fragua, por HTTPS (por defecto el público en GitHub) |
| `directorio`, `comando`, `demostrar`, `mutacion-minima`, `minutos` | no | Igual que en GitHub. La base es `CI_MERGE_REQUEST_DIFF_BASE_SHA`; en los resultados fusionados, la rama de destino, que se reconoce con `CI_MERGE_REQUEST_SOURCE_BRANCH_SHA` |
| `etapa` | no | Etapa del trabajo (por defecto `test`; debe existir en tu canalización) |
| `imagen` | no | Imagen del trabajo: Alpine con Node.js 20 o posterior (por defecto `node:22-alpine`) |
| `imagen-docker` | no | Imagen del servicio de Docker dentro de Docker (por defecto `docker:27-dind`) |

**Qué exige del ejecutor.** La verificación crea contenedores, así que el trabajo levanta un servicio Docker dentro de Docker. Según la documentación de GitLab, con el ejecutor de Docker eso pide `privileged = true` y el volumen `/certs/client` en la configuración del ejecutor. Un ejecutor con privilegios da mucho poder a lo que corre en él: usa uno dedicado, sin secretos ni acceso a otros sistemas. Con otros ejecutores (Kubernetes, un Docker ya disponible) hay que redefinir las variables del trabajo.

**Resultado.** El trabajo solo termina bien con `pasa` o `no_aplicable`. Deja el artefacto `fragua-veredicto/` (`informe.json`, `resumen.md`) y las variables `FRAGUA_VEREDICTO` y `FRAGUA_CODIGO` como informe `dotenv` para trabajos posteriores. Para que impida fusionar, activa en el proyecto la exigencia de que la canalización termine bien.

**Cómo funciona.** `scripts/verificar-en-gitlab.mjs` copia el proyecto fuera de su carpeta, deja los temporales en `$CI_PROJECT_DIR/.fragua-ci` (lo que el servicio de Docker puede ver) y, si el trabajo corre como root, lanza el verificador como `1000:1000` con copias de los certificados. Si el proyecto ya trae `.fragua-ci` o `fragua-veredicto`, no verifica. Al proceso que verifica solo le pasan las variables del veredicto, `PATH`, el idioma y las de conexión con Docker: ni `CI_JOB_TOKEN` ni las variables que definas en el proyecto o el grupo. El registro se imprime sin caracteres de control.

**Seguridad en GitLab.**

- La solicitud de fusión puede cambiar `.gitlab-ci.yml`, y con él este trabajo. Protege ese archivo, la configuración de pruebas y `.sdd/sdd.config.yaml` con revisión obligatoria de sus responsables.
- Las variables del proyecto y del grupo sí están en el trabajo (en los pasos anteriores a la verificación). No les des secretos a las canalizaciones de solicitudes de fusión ni al ejecutor privilegiado.
- Una solicitud desde una bifurcación: GitLab advierte de que ejecutar su canalización en el proyecto de destino le da acceso a los recursos de este. Revisa el cambio antes de lanzarla allí.
- Las imágenes se piden por etiqueta, no por huella, y `git` y el cliente de Docker se instalan en cada ejecución. Si necesitas fijarlos, usa `imagen` e `imagen-docker` con referencias propias.

**Sin comprobar:** la inclusión de la plantilla, el ejecutor con privilegios, que el usuario `1000` pueda recorrer la carpeta del proyecto, el montaje de las copias en el servicio de Docker, el cambio de usuario (solo ocurre como root en Linux y ninguna prueba lo ejecuta) y las canalizaciones desde bifurcaciones.

Documentación de GitLab consultada el 2026-12-05: [entradas](https://docs.gitlab.com/ci/inputs/), [componentes](https://docs.gitlab.com/ci/components/), [`include`](https://docs.gitlab.com/ci/yaml/), [Docker dentro de Docker](https://docs.gitlab.com/ci/docker/docker_in_docker/), [canalizaciones de solicitudes de fusión](https://docs.gitlab.com/ci/pipelines/merge_request_pipelines/) y [variables predefinidas](https://docs.gitlab.com/ci/variables/predefined_variables/).

## Comprobar que lo que rige hoy está al día

Si guardas en el repositorio `.sdd/VIGENTE.md` y `.sdd/historial/`, un paso más avisa cuando alguien cierra una especificación y olvida subir la descripción:

```yaml
      - run: fragua vigente --comprobar --exigir-sin-conflictos
```

Necesita Fragua instalado en ese trabajo. Solo lee: ni Docker ni modelo. Quita `--exigir-sin-conflictos` si no quieres que un conflicto detenga la fusión. No demuestra que las firmas sean auténticas: el registro de firmas no viaja con el proyecto, y la orden lo dice.

## Qué demuestra y qué no

Demuestra que **las pruebas que trae la solicitud** fallan sin el cambio, terminan bien con él en el contenedor aislado y notan algún error puesto a propósito (con `demostrar: false`, solo que terminan bien), y que pasan las [puertas de calidad](puertas-de-calidad.md) que el proyecto declare.

No demuestra:

- **Que las pruebas comprueben lo que pediste.** Una solicitud puede debilitar sus propias pruebas, cambiar la orden de pruebas, quitar una puerta o cambiar el flujo que la llama. Protege `.github/`, la configuración de pruebas y `.sdd/sdd.config.yaml` con propietarios de código y revisión obligatoria. `mutacion-minima` sube la exigencia sobre lo cambiado, pero no la garantiza.
- **Que el cambio haga lo pedido**, ni que sea seguro. No revisa el código. Los ejemplos acordados que vengan en el repositorio ([`fragua ejemplos`](referencia-cli.md#ejemplos)) sí se ejecutan, y si uno no se cumple la verificación falla.
- **Quién acordó un ejemplo.** La firma está en el equipo de quien firmó y aquí no se puede comprobar. Solo se comprueba que el ejemplo ya estaba, igual, en la rama de destino: por eso dice «sin firma comprobable». Si la solicitud edita o borra ejemplos que estaban, sale como aviso grave (1). Para que «ya estaba» signifique «lo aprobó alguien», protege `.sdd/ejemplos/` con propietarios de código.
- **Nada contra un código escrito para engañar** al ejecutor de pruebas desde dentro: el código de la solicitud y sus pruebas comparten proceso. Lo que el aislamiento protege es la máquina que ejecuta, no la verdad del veredicto.

## Seguridad en GitHub

- Usa el disparador `pull_request`. No lo llames desde `pull_request_target` ni le pases secretos: ese disparador da al código ajeno el contexto del repositorio de destino.
- En el ejecutor solo se instala Fragua (`npm ci --omit=dev --ignore-scripts`). Las dependencias del proyecto se instalan dentro de la imagen aislada, con las reglas de [ciclo-verificado.md](ciclo-verificado.md); esa preparación usa red.
- Una solicitud desde una bifurcación recibe, según la documentación de GitHub, un testigo de solo lectura y ningún secreto. El flujo no necesita más: declara solo `contents: read`, no usa secretos, no guarda el testigo en la copia y no comenta en la solicitud.
- Para saber qué cambió se lee el repositorio de la solicitud, que puede venir preparado. Se lee sin ejecutar nada de lo que traiga su configuración (filtros, vigilantes de archivos, programas de transporte), con la misma protección que `fragua comprobar`. La base y la cabeza solo se aceptan como commits completos: una rama, una opción o una orden no llegan a `git`.
- Las entradas llegan al guion por variables de entorno, nunca pegadas dentro de una orden.
- La salida de las pruebas se imprime con las órdenes del ejecutor desactivadas y en el resumen va dentro de un bloque literal.

## Límites conocidos

- GitHub Actions (en `ubuntu-latest`) y GitLab CI (con Docker dentro de Docker); ninguna otra integración continua.
- Lenguajes: los que `fragua verificar` reconoce (JavaScript y TypeScript, Python y Go). Con otro, como Rust, no se verifica nada y no aprueba.
- El flujo no instala Fragua desde npm: copia su repositorio en el commit pedido. El commit se escribe dos veces porque el flujo no deduce por sí mismo con qué commit se le llamó.
- La imagen base se descarga y la imagen de dependencias se construye en cada ejecución: no hay caché entre ejecuciones.
- Sin comprobar: la ejecución real del flujo en GitHub, la llamada desde otro repositorio, una solicitud desde una bifurcación y el tiempo que tarda. Demostrar el cambio ejecuta las pruebas varias veces: si tardan, sube `minutos`.

## Probarlo en local

El mismo guion que lanza el flujo:

```
VEREDICTO_PROYECTO=/ruta/al/proyecto VEREDICTO_BASE=$(git -C /ruta/al/proyecto rev-parse main) node scripts/verificar-en-ci.mjs
```

En PowerShell: `$env:VEREDICTO_PROYECTO="C:\ruta"; $env:VEREDICTO_BASE=(git -C C:\ruta rev-parse main); node scripts/verificar-en-ci.mjs`. Juzga lo que hay en la carpeta. Pruebas: `node --test tests/demostrar-en-ci-y-mcp.test.js`, `node --test tests/verificar-en-ci.test.js` (con `FORGE_TEST_DOCKER=1` incluye la de Docker real) y `node --test tests/verificar-en-gitlab.test.js`.

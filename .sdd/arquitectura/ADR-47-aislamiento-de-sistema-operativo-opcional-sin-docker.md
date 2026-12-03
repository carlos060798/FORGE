# ADR-47: Aislamiento de sistema operativo opcional, sin Docker, como nivel propio y declarado

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-02
> Spec relacionada: 2026-12-02-aislamiento-sin-docker; amplía la spec 2026-11-06-aislamiento-opcional y toca los principios IV y V de la constitución
> Autor: Claude (fase D del plan de la auditoría del 2026-12-01; pendiente de aceptación por el dueño)
> Evidencia: `.sdd/especificaciones/2026-12-02-aislamiento-sin-docker/spikes/srt.md` (medido el 2026-12-02 en Windows 11; ejecución real sin medir)
> Nota de numeración: se reserva el 47 por si otra rama toma el 46; se renumera al fusionar si hace falta.

## Contexto

Sin Docker, `fragua run` y `fragua verificar` salen con código 4 y la única alternativa es el motor clásico, sin aislamiento. La spec `2026-11-06-aislamiento-opcional` propone un nivel `local` pero deja la decisión al dueño. El spike de esta fase evaluó el paquete `@anthropic-ai/sandbox-runtime` (Apache-2.0, versión 0.0.83, «research preview» en beta; alfa en Windows) y su backend alternativo de Windows basado en `@microsoft/mxc-sdk` (MIT, experimental).

Lo medido: sin instalación o sin las condiciones, el paquete **se niega a ejecutar** con un mensaje accionable, que es la propiedad que Fragua exige. Lo que no se midió: la ejecución real. Lo que dice su documentación: restringe lectura, escritura y red por política del sistema operativo, **no es un kernel aparte**, lee todo el equipo salvo lo denegado y no ofrece límites de recursos.

## Decisión (propuesta)

1. Se incorpora **como mecanismo opcional**, nunca por defecto, un aislamiento de sistema operativo detrás de la interfaz actual del runner de pruebas.
2. Su nivel se llama **`aislado-so`**, está por debajo de `aislado` (contenedor) y **nunca produce G2** (con las reglas actuales de la spec de nivel de garantía es G1 con marca). Llamarlo «aislado» sin matiz contradice el principio V.
3. Se elige con `sandbox.runtime` **y** requiere estar en `FRAGUA_RUNTIMES_PERMITIDOS` del lado del usuario, como todo mecanismo distinto de `runc` (revisión H-05).
4. Solo se usa si el usuario lo pidió y Docker no está disponible. Con Docker presente se usa Docker. Sin lo uno ni lo otro, salida 4 como hoy.
5. **Dependencia opcional y de carga perezosa** (principio IV): no entra en `dependencies`; se importa con `import()` al usarse; se comprueba la versión de Node que exige antes de importarla (22.12 el paquete; 24.21 el backend de Microsoft en Windows) y el mínimo de Fragua (Node 20) no cambia.
6. Fragua **no instala** nada en el sistema operativo ni pide elevación: `fragua doctor` explica y el usuario ejecuta.
7. Fragua **no se fía de la comprobación de dependencias del paquete**: antes de cada ejecución corre tres sondas propias (red directa falla, escritura fuera falla, escritura dentro funciona); si una falla o no se puede ejecutar, no se ejecutan las pruebas.

## Alternativas consideradas

- **A. Seguir con Docker obligatorio y el motor clásico declarado (hoy)**: la más conservadora; deja sin camino a quien no puede instalar Docker. Es la que se queda si el dueño no acepta D1.
- **B. Presentarlo como G2 «aislado»**: rechazada. El principio V pide «sin red y con límites de recursos»; este mecanismo aísla por política, lee el equipo y no limita recursos. Sería presentar como aislamiento algo que no lo es.
- **C. Podman u otro runtime de contenedores**: sigue siendo un contenedor (podría ser G2), pero no elimina el obstáculo de instalar un motor de contenedores; la spec `2026-11-06` ya lo deja como alternativa abierta. No excluyente con esta.
- **D. Nivel `local` de la spec `2026-11-06` (sin aislamiento, con confirmación)**: sigue disponible y es independiente; este ADR añade un escalón intermedio, no lo reemplaza.
- **E. Escribir un aislamiento propio**: rechazada. No hay garantías que Fragua pueda sostener y el principio IV pide no reinventar.

## Consecuencias

### Positivas

- Un camino sin Docker en Windows, Linux y macOS, declarado y firmado en la evidencia, para quien lo necesite.
- La propiedad central, «no degradar en silencio», se conserva: cada condición que falta detiene la ejecución.
- El nivel intermedio con nombre propio evita que un veredicto de este mecanismo se confunda con uno de contenedor.

### Negativas

- Una dependencia más que vigilar, en beta, con API que pueden cambiar; la versión probada hay que fijarla.
- En Windows (alfa) la instalación cambia el equipo, requiere elevación y, por defecto, concede lectura de la carpeta de usuario a un usuario aislado.
- El código de pruebas puede **leer** todo el equipo salvo lo denegado, algo que con Docker no ocurre. Hay que decirlo en cada informe.
- El código de pruebas sigue sin límites de CPU, memoria ni número de procesos.

### Neutrales

- Los requisitos de Node del paquete (22.12 y 24.21) obligan a una comprobación explícita; el mínimo de Fragua no cambia.

## Cuándo revisitar

- Cuando el dueño decida (preguntas abiertas de la spec §8).
- Cuando el paquete salga de beta o de alfa en Windows, o cambie su configuración.
- Cuando se mida la ejecución real (batería preparada en el spike) y el resultado contradiga lo que dice su documentación.
- Si el principio V se enmienda.

## Referencias

- `.sdd/especificaciones/2026-12-02-aislamiento-sin-docker/spec.md` y `spikes/srt.md`.
- Constitución, principios IV y V; `.sdd/especificaciones/2026-11-06-aislamiento-opcional/spec.md`; `.sdd/especificaciones/2026-11-27-nivel-de-garantia-en-evidencia/spec.md`.
- `README.md` de `@anthropic-ai/sandbox-runtime` 0.0.83 y de `@microsoft/mxc-sdk` 1.1.0, leídos el 2026-12-02.

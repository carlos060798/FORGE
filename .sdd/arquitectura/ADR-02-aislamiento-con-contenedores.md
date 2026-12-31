# ADR-02: Aislamiento con contenedores mediante la CLI de Docker

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-10-03 (aceptada el 2026-10-05, por delegación del dueño)
> Spec relacionada: 2026-10-03-ciclo-verificado
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

El plan "FORGE v2" daba por existente un sandbox Docker. No existe: el motor ejecuta el código generado en el equipo anfitrión con `execSync` (`core/runners/runner.js:31-51`), y lo que el repo llama "sandbox" es un nivel de un interruptor de circuito (`core/execution-context.js:30-36`). El Principio V exige aislamiento real.

## Decisión

El código generado se ejecuta en contenedores Docker lanzados con la CLI `docker` mediante `spawn` y argumentos en array, sin shell. La política es declarativa (`core/sandbox/politica.js`) y produce el argv:

- `--network none`
- `--user 1000:1000`, `--cap-drop ALL`, `--security-opt no-new-privileges`
- `--cpus 1`, `--memory 512m --memory-swap 512m`, `--pids-limit 256` (configurables)
- `--read-only` con `--tmpfs /tmp:rw,noexec,nosuid,size=64m`
- `--rm`, nombre `forge-sbx-<runId>-<n>`, etiqueta `forge.sandbox=1`
- Tiempo máximo de 120 s con temporizador en el anfitrión: `docker kill` y `docker rm -f`

Se monta una copia desechable del proyecto, nunca el proyecto real. Si Docker no está disponible, el ciclo termina con error; nunca cae al anfitrión.

**Comprobado en el spike T002 y en la suite con Docker real (2026-10-03).** El montaje de la copia funciona en Docker Desktop para Windows con el usuario 1000. Se añadió `--entrypoint` explícito: con el `ENTRYPOINT` de la imagen, un comando inexistente devolvía 1 en lugar de 127 y se habría contado como un fallo de las pruebas. La copia se monta en `/deps/work` para que las dependencias de la imagen preparada (`/deps`) se resuelvan sin tocar la copia.

**Endurecimiento tras las revisiones independientes (2026-10-03).** Se añadió `--pull never`, `--ulimit nofile=1024:1024` y `fsize=100 MB`, y se sustituyó `-v` por `--mount type=bind` (una ruta con `:` rompía el formato de `-v`; con `--mount` se rechaza la coma). Cada ejecución usa su propia carpeta de copia y un fallo al borrarla (enlaces creados por las pruebas, que Windows no borra) no rompe la sesión. La copia excluye lo mismo que está vetado para escribir. Etiqueta por proyecto en cada contenedor, y el barrido de huérfanos se limita a ella. **Sigue sin haber cuota de disco** para la copia.

## Alternativas consideradas

- **A. `dockerode`**: rechazada porque arrastra `@grpc/grpc-js`, `protobufjs` y `tar-fs` a un repo con dos dependencias (Principio IV).
- **B. Seguir en el anfitrión con el interruptor de circuito**: rechazada porque no es aislamiento (Principio V).
- **C. Otros aislamientos (máquinas virtuales ligeras, WebAssembly)**: rechazadas por alcance; no cubren los runners de varios lenguajes ya existentes.
- **D. CLI de Docker con `spawn`**: aceptada porque no añade dependencias y el argv es comprobable en tests sin Docker.

## Consecuencias

### Positivas
- Cero dependencias nuevas para el aislamiento.
- La política se prueba comparando el argv, sin necesitar Docker en CI.
- `SandboxRunner` implementa el contrato `Runner` existente (`core/runners/runner.js:9-23`) y entra por inyección.

### Negativas
- Requiere Docker instalado en el equipo del operador.
- Depende del formato de salida y de los códigos de la CLI.
- Los montajes y el mapeo de usuario en Docker Desktop para Windows están sin verificar.

### Neutrales
- La afirmación comercial "ningún código malicioso puede afectar el sistema host" debe matizarse: un contenedor reduce el riesgo, no lo elimina.

## Adenda 2026-10-09: mecanismo de aislamiento elegible

Spec `2026-10-09-puesta-al-dia` (HU-004). `sandbox.runtime` añade `--runtime <valor>` a la orden, sin quitar ninguna otra restricción. El valor se valida (`validarRuntime` en `core/sandbox/politica.js`) y antes de ejecutar se pregunta a Docker si lo conoce (`docker info --format '{{json .Runtimes}}'`); si no, es un fallo de infraestructura y no se usa el de por defecto. No se construye ni se instala ningún mecanismo. Sin probar con uno distinto del de por defecto.

**Actualización (revisión independiente de la fase 9, H-05).** El valor lo escribe `.sdd/sdd.config.yaml`, que puede venir de un repositorio ajeno, y un mecanismo registrado en el daemon es código de confianza que recibe el contenedor. La política pasa a ser: `runc` y no indicar nada se aceptan siempre; cualquier otro valor exige estar en `FORGE_RUNTIMES_PERMITIDOS` (variable de entorno del usuario, lista separada por comas, comparación exacta). Sin autorización el ciclo no empieza (código 4), igual que con un mecanismo que Docker no conoce. Se descartó un archivo `~/.forge/config.yaml` porque FORGE no tiene hoy ninguna configuración de usuario y crear una para un solo valor ampliaba la superficie; la variable se puede mover a un archivo el día que exista esa configuración.

## Adenda 2026-12-30: un contenedor por medición (propuesta, sin aprobar)

Spec `2026-12-29-un-contenedor-por-medicion`. Medir las pruebas las ejecuta decenas de veces, y abrir un contenedor cada vez costaba más que las pruebas. Una medición abre uno con los mismos argumentos (`argvRun`) y cada ejecución entra con `docker exec` (`core/sandbox/contenedor-medicion.js`). El resto del ciclo sigue con un contenedor por ejecución.

**Qué lo hace seguro.**

- El proceso principal es un vigilante con otro usuario (65533). Las pruebas no pueden matarlo, depurarlo ni escribir por él, y no hizo falta dar privilegios a nadie.
- Antes de cada ejecución, la carpeta montada vuelve a ser el código original (`core/sandbox/copia-viva.js`): se borra lo añadido y se reescribe lo que cambió. Un cambio se reconoce por la fecha interna del archivo (`ctime`), que un programa no puede fijar.
- Dentro, antes de arrancar código ajeno, se comprueba que se ve así todo lo que haya cambiado alguna vez (Docker Desktop podría servir contenido antiguo) y que siguen los límites, las capacidades y el filtro de llamadas al sistema.
- Después se matan los procesos y se vacía `/tmp`. El vigilante compara el número de tareas del grupo de control con el inicial (cuenta hilos y procesos sin recoger, así que nada se esconde de él) y mira `/tmp`, colas, memoria compartida, sockets, permisos de la carpeta y muertes por memoria.
- Con un resto, tiempo agotado o memoria agotada, el contenedor se descarta. Tras dos seguidos sin aprovechar, el resto de la medición usa uno por ejecución. Si el mecanismo falla, esa ejecución se repite en un contenedor propio.
- El vigilante lee de la entrada que mantiene abierta Fragua: si Fragua muere, termina y `--rm` borra el contenedor. Lleva las mismas etiquetas que los demás para el barrido.

**Alternativas descartadas.** Reiniciar el contenedor entre errores (2,8 s medidos una vez, además de la ejecución). Rehacer y comprobar la copia entera cada vez (con 600 archivos, 27 a 52 s por error: más lento que antes). Limpiar con `docker exec --privileged` (da privilegios que hoy no existen). Quitar la espera de los puertos con un ajuste del núcleo (cambia cómo se cierran las conexiones y, con ello, lo que ven las pruebas).

**Límites conocidos.**

- Las pruebas que dejan conexiones cerradas recientes no se benefician: el sistema recuerda el puerto un minuto.
- El proceso de las pruebas ya no es el número 1 de su contenedor. Una prueba que dependa de eso se comportaría distinto en la medición.
- Un código hostil puede notar que el contenedor no es nuevo (los números de proceso crecen). No gana nada: ya podía falsear su propio resultado (docs/PROBLEMAS-CONOCIDOS.md).

## Cuándo revisitar

- Si el spike T002 muestra que los montajes no son fiables en Windows: usar `docker create` + `docker cp` + `docker start -a`.
- Si se necesita ejecutar ciclos en paralelo o en remoto.

## Referencias

- `core/runners/runner.js:9-23,31-51,58-63`, `core/execution-context.js:30-36`
- `../doc/estructura_de_implementaci_n_para_el_agente_cursor_claude.md` §5 (`network_mode="none"`)

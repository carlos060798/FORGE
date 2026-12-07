# Verificación: una exigencia escrita en la configuración no se ignora por su formato

> Estado: verificación sin aprobar. La spec sigue en borrador. **Autoevaluación de Claude, sin revisión independiente.**
> Equipo: Windows 11, Node 24.20.0. Rama `trabajo/f1-config`. No se ha usado Docker ni ningún modelo real.

## Criterios

| Criterio | Estado | Evidencia (`tests/config-proyecto.test.js` salvo que se diga otra cosa) |
|---|---|---|
| CA-001-01 la exigencia de aislamiento se cumple en formas equivalentes | **Tiene prueba** | «CA-001-01: se cumple con …»: cada forma deja las pruebas aisladas |
| CA-001-02 el resto de secciones se leen igual | **Tiene prueba** | «CA-001-02: igual con …», incluidas secciones y claves del modelo entre comillas |
| CA-002-01 lo que escondería una sección detiene | **Tiene prueba**, con el límite de abajo | «CA-002-01: detiene ante …» (aislamiento), «modo …», «comprobaciones …», «modelo con …»; el mensaje con archivo y línea, en su propia prueba |
| CA-002-02 claves desconocidas, repetidas o sin valor | **Tiene prueba** | «CA-002-02: perfiles con …», «CA-002-02 y CA-002-06: …»; `tests/config-sangria.test.js` |
| CA-002-03 solo `true` o `false` | **Tiene prueba** | «CA-002-01: detiene ante valor True», `TRUE`, `yes`, `on`, `1`, `sí`, con etiqueta, ancla, referencia o lista |
| CA-002-04 archivo ilegible o con nombre parecido | **Tiene prueba**, parcial | Una carpeta o un enlace roto en el lugar del archivo, `sdd.config.yml` y `sdd.config.yaml.txt`. No se ha probado un archivo con el permiso de lectura denegado |
| CA-002-05 rutas protegidas enteras o nada | **Tiene prueba** | Grupo «CA-002-05: …», con publicación y verificación para otras herramientas |
| CA-002-06 un número que no se entiende detiene | **Tiene prueba**, con excepción declarada | «CA-002-02 y CA-002-06: …». Los límites del contenedor en cero o negativos y un tamaño de memoria no válido siguen avisando y usando el valor por defecto (`tests/sandbox-techos-no-confiables.test.js`) |
| CA-002-07 validar no da por bueno lo que detendría | **Tiene prueba**, un caso | «config validate no da por bueno un archivo que detendría la ejecución». La orden sigue saliendo con 0 |
| CA-003-01 lo distribuido sigue valiendo | **Tiene prueba** | Cada archivo de `configuracion-ejemplo/`, `presets/` y `presets/templates/`, y sus combinaciones, leído en todas las formas |
| CA-004-01 la cadena de conexión no llega | **Tiene prueba** | «CA-004-01 y CA-004-02: …», con una prueba real ejecutada en el equipo y valores falsos |
| CA-004-02 queda escrito lo que sigue llegando | **Hecho** | Sección siguiente |

La prueba se confirmó en rojo antes del arreglo (170 casos, 146 fallaban por el motivo esperado). Las formas de una línea con valor metida en mitad de una sección se añadieron después, cada tanda en rojo antes de su arreglo.

## Variables con apariencia de dato sensible que siguen llegando a las pruebas en tu equipo

El filtro (`core/sandbox/runner-local.js`, `entornoSinCredenciales`) no se ha cambiado. Quita, entre otras, `DATABASE_URL` y sus variantes, `REDIS_URL`, `PGPASSWORD`, `MYSQL_PWD`, los nombres con `KEY`, `TOKEN`, `SECRET` o `PASSWORD` y los valores que son una dirección con usuario y contraseña.

Comprobado llamando al filtro con valores falsos, **estas siguen llegando**:

- contraseñas con nombre abreviado: `DB_PASS`, `SMTP_PASS`, `PASSPHRASE`, `SSH_PASSPHRASE`;
- conexiones sin la contraseña en la forma `usuario:contraseña@`: `DATABASE_URI`, `SQLALCHEMY_DATABASE_URI`, `MONGO_URL`, `JDBC_URL`, `ConnectionStrings__Default`, `SENTRY_URL`;
- rutas o selectores de archivos con credenciales: `KUBECONFIG`, `NETRC`, `PGPASSFILE`, `PGSERVICEFILE`, `DOCKER_CONFIG`, `NPM_CONFIG_USERCONFIG`, `GIT_ASKPASS`, `AWS_PROFILE`, `AWS_CONFIG_FILE`;
- datos de contexto: `PGHOST`, `PGUSER`, `AZURE_CLIENT_ID`, `HOME`, `USERPROFILE`, `APPDATA`.

Además, una prueba que corre en tu equipo puede leer tus archivos. Quien necesite que no ocurra: `sandbox.requerido: true`.

## Lectores de la configuración que no cambian

Leen `.sdd/sdd.config.yaml` por su cuenta y no se han tocado. Ninguno decide el aislamiento, el modo de riesgo ni las rutas protegidas del ciclo.

- `guardian/shared/config.js` y `guardian/post-write-conventions.js` (ajustes de los avisos del guardián).
- `core/adapters/anfitrion-adapter.js`, `core/instalacion/modelos-config.js`, `core/instalacion/perfiles.js` y `cli/comandos/instalar.js` (datos de instalación).
- `cli/integraciones-activas.js` (si hay que cargar el diagnóstico de integraciones).
- `cli/comandos/config.js` (`show`, `get`, `set`) y las lecturas de diagnóstico de `cli/comandos/doctor.js`.
- `configuracion-ejemplo/hooks-ejemplo/guardia-seguridad.sh` (ejemplo opcional).

## Regresión

Archivos de prueba relacionados con la configuración, el ciclo, los modos, las comprobaciones, las integraciones, la instalación, las skills y la documentación, ejecutados de uno en uno con `--test-concurrency=1`: todos terminan sin fallos. Dos fallaron una vez con el equipo cargado y pasaron repetidos aislados: `tests/proyecto-hostil.test.js` (el caso de 5000 archivos superó el tiempo; 61 pasan y 1 se omite) y `tests/verificar-mutacion.test.js` (el caso de dos verificaciones simultáneas recibió una salida vacía; 15 de 15 después, y el caso solo cinco veces seguidas; no se determinó la causa). Las comprobaciones de tipos, estilo y variantes generadas pasan, y la emulación de instalación termina con 26 instalaciones y 0 fallos. La suite completa no se ha ejecutado en esta rama.

## No verificado y límites

- No es un analizador de YAML: se comprueba lo que puede esconder una sección o una clave. Puede haber formas no previstas.
- Un nombre de sección mal escrito de otra forma que no sea mayúsculas o caracteres invisibles (`sandox:`), o con letras de otro alfabeto, no se detecta.
- `fragua run --motor clasico` no consulta `sandbox.requerido`.
- `fragua init --preset` sustituye el archivo por el del preset y solo copia del anterior algunos bloques; `sandbox`, `motor`, `presupuesto` y `llm` no se conservan.
- `fragua config validate` no revisa los valores de `integraciones`.
- No probado en Linux ni en macOS.

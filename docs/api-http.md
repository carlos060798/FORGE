# API HTTP local — `fragua api`

> Tipo: Referencia
> Última revisión: 2026-11-10 contra el commit 55a9dd9

Una API para que un programa de tu equipo lance el ciclo verificado, consulte su estado y decida las revisiones, sin abrir una terminal. Spec `2026-10-03-api-http`, decisión en `ADR-13`.

## Arrancar

```bash
fragua api [--port 3002] [--cwd <proyecto>]
```

`fragua` es el binario del paquete. La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 aún no está publicada (`npm view fragua version` dice qué versión hay). Para lo de la beta.3, instálalo desde el repositorio (`npm install -g .`) o ejecuta `node <ruta-al-clon>/cli/index.js api`.

Escribe **una línea JSON** por la salida estándar con la dirección y el secreto, y el resto por la de errores:

```json
{"url":"http://127.0.0.1:3002","token":"…64 caracteres…"}
```

El secreto es aleatorio, se genera en cada arranque y no se guarda en disco. Para fijarlo tú: `FORGE_API_TOKEN=…`. Quien lo conozca (cualquier proceso de tu usuario que lo lea) puede lanzar ejecuciones en tu proyecto: trátalo como una contraseña.

## Protecciones

- Escucha solo en `127.0.0.1`.
- Toda petición, también a rutas que no existen, exige `Authorization: Bearer <secreto>`. No se acepta en la URL.
- Se rechaza (403) toda petición con cabecera `Origin` —la que envía un navegador— aunque lleve el secreto, y toda cuyo `Host` no sea `127.0.0.1:<puerto>` o `localhost:<puerto>` (contra el rebinding de nombres).
- No emite cabeceras CORS y no atiende `OPTIONS`: ninguna página web puede llamarla.
- Los cuerpos están limitados a 64 KB y deben ser JSON de tipo `application/json`; se rechaza todo campo desconocido. Se rechazan (400) una cabecera `Host` repetida y una URL absoluta.
- Una ejecución que tarda más de 2 horas se mata, y al cerrar la API también se mata la que esté en curso. El proceso hijo no recibe el secreto. Se guardan las últimas 50 ejecuciones terminadas.
- Si fijas el secreto con `FORGE_API_TOKEN`, debe tener al menos 16 caracteres y ningún espacio.
- **Siempre ejecuta el ciclo verificado**: el modo no se puede elegir. Dónde corren las pruebas lo dice la especificación aprobada: en el contenedor (sin Docker, la ejecución termina con el código 4) o, con `pruebas_en: equipo`, en tu equipo y sin aislamiento.
- **No lanza trabajo que nadie leyó en tu equipo** (ADR-66, en propuesta): si las pruebas correrían en el equipo, o no se puede saber dónde correrían (por ejemplo, la especificación cambió después de aprobarse), `POST /v1/ejecuciones` con `tareas` responde 403 sin escribir ni arrancar nada. Sin `tareas` se usan las del proyecto, que solo corren si coinciden con las que aprobaste.
- Una ejecución a la vez.

## Rutas

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `GET /v1/estado` | — | `{etapa, sesion, tareas[], gasto, ejecucion}`. Cada tarea lleva su situación y, si espera una decisión, `motivoRevision` y detalle |
| `POST /v1/ejecuciones` | `{"tareas":[{id, agente, prompt, dependencias?, archivos?, no_cambiar?, cubre_cas?}]}` (opcional: sin él se usan las tareas del proyecto) | `202 {id, …}` |
| `GET /v1/ejecuciones/<id>` | — | `{estado: "en_curso"\|"terminada", codigoSalida, salida}`; la salida es el final de lo que escribió la terminal, sin secretos |
| `POST /v1/decisiones` | `{"decision":"continuar"\|"aceptar"\|"abortar", "tarea"?, "iteracionesExtra"?, "presupuestoExtra"?}` | `202 {id, …}` |

**Validación de tareas** (`validarTareas`, `core/api/servidor.js:90-117`): 1 a 200 tareas; `id` de letras, números, punto y guion (1-64) sin repetir; `agente` `[\w-]` (1-64); `prompt` de 1 a 20000 caracteres; `dependencias` y `archivos` hasta 100 textos de 512 caracteres, y `archivos` sin rutas absolutas ni `..`; `no_cambiar` de 1 a 20 rutas relativas; `cubre_cas` hasta 100 ids `CA-xxx-yy`. Cualquier otro campo (`criterioCmd`, `parte_de_codigo_existente`, `modelo`…) se rechaza con 400: una petición HTTP no los fija. Esquema de tarea: [`contrato/tarea-entrada.schema.json`](contrato/tarea-entrada.schema.json). `POST /v1/ejecuciones` solo admite el campo `tareas`.

En `POST /v1/decisiones`, `tarea` es un identificador válido; `iteracionesExtra` es un entero y `presupuestoExtra` un número, ambos entre 0 y 1000 (antes de aplicar los techos siguientes).

**Techo del presupuesto extra.** `presupuestoExtra` amplía el gasto de una tarea (queda firmado en el libro de gasto). Para que quien tenga el secreto no pueda gastar sin límite, la API aplica dos techos que fija el USUARIO en el entorno con el que arranca la API (no la petición ni el proyecto): `FRAGUA_API_PRESUPUESTO_EXTRA_MAX` por llamada (por defecto 5 USD) y `FRAGUA_API_PRESUPUESTO_EXTRA_TOTAL` acumulado en la sesión de la API (por defecto 20 USD; se reinicia al reiniciar la API). Superarlos devuelve 400 con el nombre de la variable; un valor vacío, no numérico o negativo vuelve al defecto. Solo cuentan las decisiones que llegaron a lanzarse.

Errores: 400 validación, 401 sin secreto o incorrecto, 403 origen, host o tareas en la petición con las pruebas en tu equipo, 404, 405, 409 ya hay una ejecución (el mensaje dice cuál), 413 cuerpo grande, 415 tipo de contenido.

El código de salida de una ejecución es el de la terminal: 0 completadas (o abortada por decisión), 1 fallo, 3 hay tareas esperando decisión, 4 sin Docker. Ver `docs/ciclo-verificado.md`.

## Ejemplo

```bash
T=<el secreto>
curl -s -H "Authorization: Bearer $T" http://127.0.0.1:3002/v1/estado
curl -s -H "Authorization: Bearer $T" -H "Content-Type: application/json" \
     -d '{"tareas":[{"id":"T1","agente":"desarrollador-backend","prompt":"Implementa suma"}]}' \
     http://127.0.0.1:3002/v1/ejecuciones
curl -s -H "Authorization: Bearer $T" http://127.0.0.1:3002/v1/ejecuciones/<id>
```

## Límites

- **Solo local y de un usuario.** Sin TLS, sin usuarios ni roles, sin caducidad del secreto, sin límite de intentos fallidos.
- **Sondeo, no streaming**: la salida se consulta con `GET /v1/ejecuciones/<id>`.
- **El panel de solo lectura (`ui/server.js`) es otro servidor**: solo admite `GET`, no abre CORS y rechaza un `Host` o un `Origin` ajenos, pero no pide secreto: lo puede leer cualquier proceso del equipo que llegue a `127.0.0.1`. No sirve para operar.
- Probado con Node y con el ciclo real en Docker (Windows). No probado con clientes externos ni en Linux.
- Hereda todos los límites del ciclo (ver `docs/ciclo-verificado.md`).
- **El modo y el modelo no se eligen por la API**: siempre `run --motor ciclo` o `resume --motor ciclo`.
- **No hay ruta para cancelar una ejecución**: solo termina por sí sola, a las 2 horas o al cerrar la API.

## Relación con el servidor MCP por HTTP

`fragua mcp --transporte http` (spec `2026-12-02-mcp-http`) es otro servidor, en otro puerto (`3003` por defecto), que habla el protocolo MCP y no esta API; por defecto comparte el mismo contrato de acceso (secreto `Bearer` impreso al arrancar, `127.0.0.1`, rechazo de `Origin` y de `Host` ajeno) y los mismos límites (sin TLS ni OAuth propios). A diferencia de esta API, puede exponerse de forma explícita (`--host`, `--host-permitido`, secreto de 32 caracteres; ver [DESPLIEGUE.md](DESPLIEGUE.md)). Detalle en [servidor-mcp.md](servidor-mcp.md#transporte-http-desplegable).

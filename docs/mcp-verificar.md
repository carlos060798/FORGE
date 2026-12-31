# Usar Fragua como pieza de otra herramienta: `verificar` por MCP

> Tipo: Guía
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: veredictos, códigos de rechazo, argumentos y límites

> Fase 1 de `.sdd/especificaciones/2026-10-14-ciclo-por-mcp/`. Solo verificación: sin modelo, sin gasto.

## Qué es

`fragua mcp --perfil verificacion` arranca un servidor MCP que expone **una sola herramienta**, `verificar`:
corre las pruebas del proyecto en un contenedor aislado (sin red, sin privilegios, con límites) y devuelve el
mismo resultado que `fragua verificar --json` (`formato: 1`). Con `demostrar_cambio: true`, comprueba además si las
pruebas demuestran el cambio, con el mismo veredicto y código que `fragua comprobar --json`.

La herramienta anuncia ese contrato como `outputSchema`
([`resultado-verificar`](contrato/resultado-verificar.schema.json)) y, además del texto de siempre, devuelve el
objeto en `structuredContent`. El texto va acotado; si se recorta, el objeto lo dice en `avisos` y anula lo que ya
no esté entero. Un rechazo (apagado, cupo…) llega como error sin contenido estructurado. Los clientes que solo leen
el texto no notan el cambio.

| `veredicto` | Significa | ¿Éxito? |
|---|---|---|
| `pasa` | las pruebas se ejecutaron y pasaron | sí |
| `falla` | alguna prueba falló o se agotó el tiempo | no |
| `sin_pruebas` | cero pruebas ejecutadas | **no** |
| `infraestructura` | no hay Docker, no hay imagen preparada, etc. (llega con `isError: true`) | no |
| `no_verificable` | el proyecto no está en un lenguaje que se pueda verificar aislado: no se ejecutó nada | no |
| `ocupado` | otra verificación del mismo proyecto está en curso (llega con `isError: true`); repítela al terminar aquella | no |

Si la llamada ni siquiera se ejecuta (apagado, cupo, ocupado, tiempo, ruta no válida…), el cuerpo trae
`"veredicto": "no_ejecutada"` y un `codigo`: `apagado`, `cupo`, `contador_invalido`, `ocupado`, `tiempo`,
`cancelada`, `ruta_no_valida`, `configuracion_no_valida` (se pidió medir archivos y la lista de rutas protegidas
del proyecto no se puede leer entera), `sin_base` (se pidió demostrar el cambio y no hay un «antes» con el que
comparar), `fallo_interno` (la verificación falló por dentro). Nunca se confunde con «las pruebas fallan».

## Registrarlo en un cliente MCP

En el `.mcp.json` del cliente (Claude Code, Cursor, etc.). El proyecto sobre el que actúa es el de `--cwd`,
fijado al arrancar; la herramienta no recibe ninguna ruta de proyecto.

```json
{
  "mcpServers": {
    "fragua-verificar": {
      "command": "fragua",
      "args": ["mcp", "--perfil", "verificacion", "--cwd", "/ruta/absoluta/al/proyecto"],
      "env": {
        "FRAGUA_MCP_TIMEOUT_S": "300",
        "FRAGUA_MCP_POR_HORA": "20",
        "FRAGUA_MCP_POR_DIA": "200"
      }
    }
  }
}
```

**Prepara la imagen antes**: ejecuta `fragua verificar` una vez en tu terminal. El servidor no descarga ni
construye imágenes por orden de un cliente (sería una salida a internet disparada por un agente); sin la
imagen ya preparada responde `infraestructura`.

## Qué NO hace

- No llama a ningún modelo, no lee claves y no gasta (por construcción: el módulo no importa proveedores).
- No escribe en el proyecto, ni fuera de él, ni publica, ni despliega, ni aprueba nada. No existen herramientas
  `escribir_archivo`, `leer_archivo` ni `ejecutar_pruebas` en este perfil: si el cliente las llama, recibe
  «herramienta desconocida».
- No acepta `comando`, `cwd`, rutas absolutas ni referencias de git (`desde`).
- No ejecuta nada fuera del contenedor. Sin Docker, no se ejecuta nada.
- No abre ningún puerto de red, salvo que lo arranques con `--transporte http` ([servidor-mcp.md](servidor-mcp.md#transporte-http-desplegable)).

## Los dos argumentos (opcionales)

### `demostrar_cambio`: ¿las pruebas demuestran el cambio?

Con `true`, las pruebas tienen que fallar sin el cambio, pasar con él y notar un error puesto a propósito. Sin él, la
herramienta solo dice si pasan. Es un sí o no: el cliente no elige con qué se compara, así que ningún texto suyo llega a
`git`. Fragua usa la misma base que `fragua comprobar` sin `--desde`: el último commit si hay cambios sin confirmar; si no,
el punto en que la rama se separó de la principal, o el commit anterior. Va en `rojoVerde.referencia`.

- Si no hay con qué comparar, responde `sin_base` y no ejecuta nada. Aquí es más estricto que `fragua comprobar`, que en
  ese caso ejecuta las pruebas y avisa.
- Lee el repositorio sin ejecutar nada de lo que traiga su configuración. El código de antes, como el de ahora, solo corre
  en el contenedor.
- Son varias ejecuciones de tus pruebas en una llamada, dentro del mismo tiempo máximo: si se agota, sube
  `FRAGUA_MCP_TIMEOUT_S`. Gasta una sola unidad del cupo.

### `mutacion_archivos`

Lista de 1 a 5 archivos **existentes del proyecto** cuya cobertura se mide por mutación (cambios deliberados
que las pruebas deberían detectar). Cada ruta pasa las reglas del ciclo (`validarRuta`): sin `..`, absolutas,
UNC, unidades, enlaces, `.git`, `.sdd`, secretos ni `node_modules`. `--desde` no se ofrece: obligaría a ejecutar
`git` con un texto del llamante como referencia; con `archivos` el llamante solo puede nombrar archivos que ya
están ahí. La medición alarga la llamada (hasta `mutacion_timeout_s`), que el
servidor sigue acotando con su propio tiempo máximo.

## Límites (los fija el usuario, en su entorno)

Ningún archivo del proyecto (`sdd.config.yaml`, etc.) los lee ni los puede aflojar.

| Variable | Por defecto | Techo | Efecto |
|---|---|---|---|
| `FRAGUA_MCP_TIMEOUT_S` | 300 | 1800 | tiempo máximo por llamada; al agotarse se detiene el contenedor |
| `FRAGUA_MCP_SALIDA_MAX_BYTES` | 16384 | 65536 | tamaño máximo de la respuesta (siempre JSON válido; recorta `salida`) |
| `FRAGUA_MCP_POR_HORA` / `_POR_DIA` | 20 / 200 | 1000 / 10000 | verificaciones permitidas; el contador está firmado en el estado del usuario |
| `FRAGUA_MCP_CICLO` | (activo) | | `apagado`, o un valor que no se reconoce, apaga la herramienta |
| `FRAGUA_MCP_PERFIL` | `completo` | | perfil si no se pasa `--perfil` (un nombre desconocido no arranca) |

Una verificación a la vez por proyecto (candado `proyecto.lock`, el mismo del servidor clásico y de los ciclos):
la segunda llamada recibe `ocupado`, no se encola. Los recursos del contenedor (CPU, memoria, procesos) siguen
sus techos de `sandbox.*` (un archivo del proyecto no puede pedir más que `TECHOS_SANDBOX`). Cada llamada deja
una línea en `mcp/auditoria.jsonl` del estado del usuario.

## Qué se puede garantizar sobre quién llama (honestamente)

Por stdio **el protocolo no trae autenticación ni identidad**: el «cliente» es el proceso que
lanzó el servidor, y la confianza es la de quien lo escribió en su `.mcp.json`. (Por HTTP hay además un secreto
compartido, que tampoco identifica a nadie: [servidor-mcp.md](servidor-mcp.md#transporte-http-desplegable).) El servidor no puede distinguir
al usuario de un texto hostil que haya convencido al modelo del cliente. Por eso la defensa es **qué existe**,
no quién llama: una sola herramienta, sin escritura, sin gasto, con argumentos que no llegan a una orden y con
topes del usuario. Lo que no cubre: un cliente o extensión maliciosos con acceso al proceso padre controlan
ya al usuario; y el modelo del cliente puede agotar los cupos (denegación de servicio local, acotada).

## Cancelación

Si el cliente cancela una llamada (por stdio con `notifications/cancelled`, con saludo `initialize` o sin él;
por HTTP en la revisión 2026-07-28 cerrando la conexión) o se agota el tiempo, el servidor detiene el contenedor
por nombre (`docker kill` + `rm -f`) y no lanza más. El cupo ya gastado no se devuelve. Por HTTP, la cancelación por
desconexión se probó con una verificación falsa, no con un contenedor real; por HTTP con saludo no hay sesión y la
cancelación no detiene nada (la llamada termina por su tiempo máximo). Sin contenedor (`aislado-so`) no hay nada
que detener: la respuesta lo dice y las pruebas pueden seguir hasta terminar.

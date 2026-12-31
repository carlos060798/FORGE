# Desplegar el servidor MCP en un servidor

> Tipo: Guía
> Última revisión: 2026-12-30 (qué hace `verificar` y versiones publicadas, contra la 5.0.0-beta.4); 2026-12-06 (límites y revisión 2026-07-28); la guía de despliegue se probó el 2026-12-02, solo en Windows 11 y con las partes que se listan al final
> Estado: **experimental, no apto para producción** (beta pública experimental). Esta guía describe un servidor Linux que **no se probó**; lo probado está en «Qué se probó y qué no se probó».
> Especificación: `.sdd/especificaciones/2026-12-02-mcp-desplegable/` (borrador). Decisión: `.sdd/arquitectura/ADR-50` (propuesta). Referencia del servidor: [servidor-mcp.md](servidor-mcp.md#transporte-http-desplegable).

## Qué se despliega

`fragua mcp --transporte http`: **una sola herramienta**, `verificar` ([mcp-verificar.md](mcp-verificar.md)), que ejecuta las pruebas de **un proyecto** (el de `--cwd`) en un contenedor sin red y devuelve un veredicto. Con `demostrar_cambio: true` comprueba además si las pruebas demuestran el cambio, y tarda más. No escribe en el proyecto, no llama a modelos y no gasta. Los clientes MCP la usan por HTTP en `POST /mcp`, tanto los que abren con `initialize` como los de la revisión sin estado 2026-07-28; no hay sesiones.

Lo que **no** trae, y tienes que poner tú:

- **Cifrado (TLS).** El servidor habla HTTP sin cifrar. Fuera de la propia máquina va siempre detrás de un **proxy TLS**.
- **OAuth.** Hay un único secreto compartido, sin usuarios, sin caducidad y sin límite de intentos fallidos. Para dar acceso a terceros haría falta un servidor de recursos OAuth 2.1 (RFC 9728), que no está implementado.

## Requisitos

Todos los pasos de esta guía se ejecutan en una `TERMINAL` del servidor (los de la sección 4, en el equipo de cada cliente).

- Node ≥20 y Fragua desde el clon del repositorio (así se ha escrito esta guía). La 5.0.0-beta.1 está en npm desde el 2026-12-07 y la 5.0.0-beta.3 desde el 2026-12-28 (la 5.0.0-beta.4 está preparada, sin publicar). En el clon: `npm ci --omit=dev`.
- **`verificar` necesita Docker en el servidor**, accesible para el usuario que ejecuta el servicio. Sin Docker el servidor arranca y lista la herramienta, pero cada verificación devuelve un error de infraestructura: no ejecuta nada fuera del aislamiento.
- La imagen de pruebas del proyecto, preparada **una vez** en **el mismo Docker** que usará el servicio (con Docker sin root, como el mismo usuario): `fragua verificar --cwd /srv/fragua/proyecto`. Hay que repetirlo si cambian las dependencias del proyecto. El servidor nunca descarga ni construye imágenes porque lo pida un cliente.
- Una copia del proyecto en el servidor. Cómo se actualiza (por ejemplo, con un trabajo de tu integración continua) queda fuera de Fragua.
- No hace falta clave de API ni modelo: `verificar` no los usa. Lo que sí hace falta es que tengas claro quién puede alcanzar el servidor, porque el secreto compartido es el único control de acceso (ver arriba).
- Las herramientas objetivo de esta beta son Claude Code y Codex CLI; los clientes de la sección 4 son los únicos de los que consta una conexión, y solo en local (Gemini CLI y Codex). Claude Code como cliente de este servidor no se probó.

## Reglas de exposición

| Cómo arrancas | Qué acepta | Secreto |
|---|---|---|
| Sin opciones | Solo `127.0.0.1`; `Host` `127.0.0.1:<puerto>`, `localhost:<puerto>` o `[::1]:<puerto>` | `FRAGUA_MCP_TOKEN` (16 o más) o uno aleatorio que se imprime al arrancar |
| `--host-permitido <nombre>` (proxy en la misma máquina) | Además, ese `Host` exacto | `FRAGUA_MCP_TOKEN` obligatorio, **al menos 32 caracteres**; no se imprime |
| `--host <ip>` (otra interfaz) | Exige además `--host-permitido` (o `FRAGUA_MCP_HOSTS`) | Igual que la fila anterior |

- `--host-permitido` se puede repetir; `FRAGUA_MCP_HOSTS` admite varios separados por comas (si hay opciones, mandan). Se compara el `Host` **exacto** que llega, con su puerto si lo lleva: sin comodines.
- `--host` no tiene variable de entorno: abrir otra interfaz se escribe en la orden de arranque.
- Las peticiones con cabecera `Origin` (las de un navegador) se rechazan salvo `--origen-permitido <esquema://nombre[:puerto]>` o `FRAGUA_MCP_ORIGENES`. No se emiten cabeceras CORS: una página web no puede usar el servidor.
- Rigen los topes del perfil: `FRAGUA_MCP_TIMEOUT_S`, `FRAGUA_MCP_POR_HORA`, `FRAGUA_MCP_POR_DIA`, `FRAGUA_MCP_SALIDA_MAX_BYTES` y el interruptor `FRAGUA_MCP_CICLO=apagado`. Cada llamada deja una línea en `mcp/auditoria.jsonl` del estado de Fragua.

## 1. Como servicio del sistema (recomendado si quieres `verificar`)

Ejemplo de unidad de systemd (rutas del clon de Fragua): `configuracion-ejemplo/despliegue/fragua-mcp.service`, y sus variables, `configuracion-ejemplo/despliegue/fragua-mcp.env.ejemplo`.

```bash
sudo useradd --system --home-dir /var/lib/fragua --shell /usr/sbin/nologin fragua
sudo git clone <tu clon de Fragua> /opt/fragua && (cd /opt/fragua && sudo npm ci --omit=dev)
sudo mkdir -p /srv/fragua/proyecto /etc/fragua /var/lib/fragua   # copia el proyecto en /srv/fragua/proyecto
sudo chown fragua:fragua /var/lib/fragua && sudo chmod 700 /var/lib/fragua
sudo chown -R fragua:fragua /srv/fragua/proyecto
sudo cp /opt/fragua/configuracion-ejemplo/despliegue/fragua-mcp.env.ejemplo /etc/fragua/mcp.env
sudo chmod 600 /etc/fragua/mcp.env                         # y escribe en él FRAGUA_MCP_TOKEN (openssl rand -hex 32)
sudo cp /opt/fragua/configuracion-ejemplo/despliegue/fragua-mcp.service /etc/systemd/system/   # ajusta rutas y --host-permitido
# Prepara la imagen de pruebas una vez (con Docker en marcha)
sudo -u fragua -g docker env FRAGUA_HOME=/var/lib/fragua node /opt/fragua/cli/index.js verificar --cwd /srv/fragua/proyecto
sudo systemctl daemon-reload && sudo systemctl enable --now fragua-mcp
```

Docker y el usuario del servicio: pertenecer al grupo `docker` equivale a ser administrador del servidor. Prefiere Docker sin root para ese usuario.

## 2. Proxy TLS delante

Con el servicio escuchando en `127.0.0.1:3003` y `--host-permitido fragua.ejemplo.com`. El proxy tiene que **conservar el nombre público en `Host`** y dejar pasar `Authorization`. Ejemplo con nginx:

```nginx
# En el bloque http: frena a quien pruebe secretos o acapare el servidor (Fragua no limita los intentos)
limit_req_zone $binary_remote_addr zone=fragua:1m rate=5r/s;

server {
    listen 443 ssl;
    server_name fragua.ejemplo.com;
    ssl_certificate     /etc/letsencrypt/live/fragua.ejemplo.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/fragua.ejemplo.com/privkey.pem;

    location = /mcp {
        limit_req zone=fragua burst=20 nodelay;
        proxy_pass http://127.0.0.1:3003;
        proxy_set_header Host $host;
        proxy_http_version 1.1;
        proxy_read_timeout 360s;      # mayor que FRAGUA_MCP_TIMEOUT_S: una verificación puede tardar minutos
        client_max_body_size 1m;
    }
}
```

`$host` no lleva puerto. Si publicas en un puerto distinto del 443, usa `proxy_set_header Host $http_host;` y declara `--host-permitido fragua.ejemplo.com:8443`.

Con Caddy (que conserva `Host` y gestiona el certificado):

```
fragua.ejemplo.com {
    reverse_proxy 127.0.0.1:3003
}
```

No hagas que el proxy reescriba `Host` a `127.0.0.1:3003`: funcionaría, pero el servidor no sabría que está expuesto y no exigiría el secreto largo.

## 3. En un contenedor

Ejemplo (en el clon de Fragua): `configuracion-ejemplo/despliegue/Dockerfile`, una imagen con usuario sin privilegios; su contexto lo limita `Dockerfile.dockerignore`, que requiere BuildKit.

```bash
docker build -f configuracion-ejemplo/despliegue/Dockerfile -t fragua-mcp .     # desde la raíz del clon
export FRAGUA_MCP_TOKEN="$(openssl rand -hex 32)"
docker run --rm -p 127.0.0.1:3003:3003 \
  -e FRAGUA_MCP_TOKEN -e FRAGUA_MCP_HOSTS=fragua.ejemplo.com \
  -v /srv/fragua/proyecto:/proyecto -v fragua-estado:/home/node/estado \
  fragua-mcp
```

Sin `FRAGUA_MCP_HOSTS` o sin un secreto de 32 caracteres, el contenedor no arranca y dice por qué. Se publica solo en `127.0.0.1` del servidor; el proxy TLS va delante. Si publicas en **otro puerto** (`-p 127.0.0.1:8080:3003`), las peticiones directas llevan `Host: 127.0.0.1:8080`, que hay que declarar.

**Dentro de este contenedor `verificar` no funciona**: no tiene Docker. Montar el socket de Docker del servidor no es una solución: entrega a quien comprometa el contenedor el control del servidor, y además la verificación monta una copia temporal del proyecto cuya ruta existe dentro del contenedor y no en el servidor. Usa el contenedor para publicar y comprobar la conexión; para verificar de verdad usa el servicio de la sección 1.

## 4. Configurar los clientes

La URL es la pública (`https://fragua.ejemplo.com/mcp`) y el secreto va en la variable `FRAGUA_MCP_TOKEN` del equipo del cliente, nunca escrito en el archivo. Dos ejemplos:

```json
{ "mcpServers": { "fragua": { "httpUrl": "https://fragua.ejemplo.com/mcp", "headers": { "Authorization": "Bearer ${FRAGUA_MCP_TOKEN}" } } } }
```

(Gemini CLI, `.gemini/settings.json`).

```toml
[mcp_servers.fragua]
url = "https://fragua.ejemplo.com/mcp"
bearer_token_env_var = "FRAGUA_MCP_TOKEN"
```

(Codex, `.codex/config.toml` o el de usuario). Las dos herramientas piden que la carpeta sea de confianza para leer la configuración del proyecto. Una verificación larga puede superar el tiempo de espera propio del cliente: no se probó.

## 5. Comprobar

Qué deberías ver: la primera orden devuelve una respuesta JSON con la versión de protocolo y el nombre del servidor; la segunda, una lista con la herramienta `verificar`. Tu salida variará. Esto comprueba que el servidor responde y que el proxy conserva `Host` y `Authorization`; no prueba que una verificación completa llegue a su fin a través del proxy (no se probó).

```bash
curl -s https://fragua.ejemplo.com/mcp \
  -H "Authorization: Bearer $FRAGUA_MCP_TOKEN" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{"protocolVersion":"2025-06-18","capabilities":{},"clientInfo":{"name":"curl","version":"1"}}}'
curl -s https://fragua.ejemplo.com/mcp \
  -H "Authorization: Bearer $FRAGUA_MCP_TOKEN" -H "Content-Type: application/json" -H "MCP-Protocol-Version: 2025-06-18" \
  -d '{"jsonrpc":"2.0","id":2,"method":"tools/list"}'
```

| Respuesta | Causa habitual |
|---|---|
| `403` «Host no permitido» | El `Host` que llega no está declarado (revisa el proxy y el puerto) |
| `403` por `Origin` | La petición viene de un navegador o de un cliente que envía `Origin`: decláralo si es tuyo |
| `401` | Falta el secreto o no coincide |
| `405` en `GET` | Normal: no hay punto de consulta; las suscripciones se abren con `POST` |
| `400` con `-32020` | Cliente de la revisión 2026-07-28 sin `MCP-Protocol-Version`, `Mcp-Method` o `Mcp-Name`, o un intermediario que las cambia o las quita |
| `no_ejecutada` con `apagado`, `cupo`, `ocupado` o `tiempo` | Los topes del servidor: no insistas en bucle |
| `infraestructura` | No hay Docker o no está preparada la imagen (`fragua verificar` una vez) |

## Si falla

La tabla de la sección 5 cubre las respuestas HTTP. Si el servicio no arranca: `journalctl -u fragua-mcp` (la unidad de ejemplo escribe ahí) y comprueba, por este orden, el secreto (32 caracteres como mínimo si hay `--host-permitido`), el `Host` declarado y que Docker responda al usuario del servicio (`docker info`). El contenedor de la sección 3 se niega a arrancar sin `FRAGUA_MCP_HOSTS` o con un secreto corto y dice por qué.

## Límites

- Un servidor, un proyecto y un secreto. Una verificación a la vez.
- Sin sesión, la cancelación enviada por un cliente con saludo no detiene una verificación en curso, y cerrar la conexión tampoco: la acota `FRAGUA_MCP_TIMEOUT_S`. En la revisión 2026-07-28, cerrar la conexión sí la cancela: si el proxy corta por su tiempo de espera (`proxy_read_timeout`), la verificación se detiene y el cupo ya está gastado.
- Las suscripciones (`subscriptions/listen`) son conexiones largas con una señal cada 15 s; hay como mucho 64 a la vez. No se probaron a través de un proxy.
- No se admiten mensajes agrupados (lotes), que la revisión 2025-03-26 pide aceptar; ni el transporte HTTP+SSE antiguo.
- La salida de las pruebas es texto escrito por el proyecto: el cliente la recibe marcada como dato no confiable.
- Para cambiar el secreto hay que reiniciar el servicio.

## Próximos pasos

- [servidor-mcp.md](servidor-mcp.md): referencia del servidor y de la revisión 2026-07-28.
- [mcp-verificar.md](mcp-verificar.md): qué comprueba `verificar` y qué no.
- [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md): qué cubre el control de acceso y qué no.

## Qué se probó y qué no se probó

Probado el 2026-12-02 en Windows 11 con Docker Desktop 29.7.2 (contenedores Linux), sin llamar a ningún modelo (detalle en `.sdd/especificaciones/2026-12-02-mcp-desplegable/verificacion.md`):

- La imagen del ejemplo se construye, corre como usuario sin privilegios, se niega a arrancar sin lista de nombres o con un secreto corto, no escribe el secreto en su registro y se detiene limpiamente.
- El bloque de nginx de la sección 2, tal cual, delante de ese contenedor y con un certificado autofirmado (`nginx -t` correcto; saludo, `tools/list`, `GET` 405, `Origin` 403, secreto erróneo 401).
- Gemini CLI 0.71.1 (`gemini mcp list`) marca el servidor como **Connected**, directo por `http://127.0.0.1` y por `https` a través de ese nginx (certificado de prueba declarado con `NODE_EXTRA_CA_CERTS`).
- Codex 0.172.0 (`app-server`), directo por `http://127.0.0.1`: arranca el servidor como listo, lista `verificar` y la llama.
- `verificar` por HTTP con saludo, servidor en el equipo (no en contenedor), proyecto JavaScript mínimo: `pasa`. Dentro del contenedor: `infraestructura` («Docker no está disponible»).
- La unidad de systemd solo pasa `systemd-analyze verify` (systemd 252, dentro de un contenedor).

**No se probó:** el servicio arrancado en un servidor Linux con systemd (ni su endurecimiento junto a Docker), los pasos de instalación de la sección 1, Docker sin root, Caddy, un certificado y un nombre públicos, el límite de peticiones de nginx bajo carga, una verificación larga a través del proxy o frente al tiempo de espera de un cliente, una llamada a la herramienta desde una sesión con modelo, Claude Code, Antigravity, Cursor, Kiro y demás clientes por HTTP, y el cliente oficial del SDK de MCP a través de nginx o de un contenedor (en la misma máquina y sin proxy se probó el 2026-12-05: [servidor-mcp.md](servidor-mcp.md#conformidad-con-la-revisión-2026-07-28)).

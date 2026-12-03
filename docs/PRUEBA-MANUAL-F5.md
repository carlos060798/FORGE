# Prueba manual F5: Fragua en una herramienta que no es Claude Code

> Tipo: Guion · Fecha: 2026-12-02 · Árbol: `5.0.0-beta.1` · Estado: **guion listo, prueba sin ejecutar**
> Cierra la tarea F4.2 de la spec `2026-10-13-instalacion-agnostica` y la fase F5 de [PLAN-AGNOSTICO.md](PLAN-AGNOSTICO.md). La hace una persona, en la herramienta real: ningún agente puede hacerla por ella.

Dura unos 15 minutos con Codex CLI o con Cursor. Hasta que alguien la ejecute y anote el resultado, **ninguna herramienta pasa de «carpeta confirmada en doc» a «probada»** ([ANFITRIONES.md](ANFITRIONES.md)).

## Qué comprueba y qué no

| Comprueba | No comprueba |
|---|---|
| Que la herramienta descubre las skills y los roles que `init` instala | El ciclo verificado con Docker (es de Fragua, no de la herramienta) |
| Que invoca una skill y entiende las órdenes adaptadas | Que el modelo siga bien la metodología |
| Que el hook del guardián se ejecuta y bloquea una lectura de secretos | El servidor MCP en esa herramienta: `init` no lo configura allí |
| Que la memoria de agentes escribe tras una edición | Windows, Linux y macOS por separado: anota dónde lo hiciste |

## Antes de empezar (2 minutos)

Necesitas Node 20 o superior, la herramienta instalada y la carpeta de este repositorio. Todo se ejecuta con `node <ruta-del-repositorio>/cli/index.js`, porque el paquete aún no está publicado. En el texto, `fragua` quiere decir eso.

Anota: herramienta, versión exacta (`codex --version`, o Cursor > Acerca de), sistema operativo y fecha.

```bash
mkdir prueba-f5 && cd prueba-f5
echo '{"name":"demo","version":"1.0.0"}' > package.json
git init
```

## Paso 1: instalar y comprobar por máquina (3 minutos)

Elige una de las dos.

```bash
# Codex CLI
node <ruta>/cli/index.js init --integracion codex --con-hooks
# Cursor
node <ruta>/cli/index.js init --integracion cursor --con-hooks
```

Debe terminar sin error. Comprueba que existen estas carpetas y anota si falta alguna:

| Elemento | Codex | Cursor |
|---|---|---|
| Skills (30 propias, 6 de comandos, 14 roles) | `.agents/skills` | `.cursor/skills` |
| Agentes nativos (14) | `.codex/agents` | `.cursor/agents` |
| Registro del hook | `.codex/hooks.json` | `.cursor/hooks.json` |
| Copia autónoma del guardián | `.fragua/guardian` | `.fragua/guardian` |
| Instrucciones | `AGENTS.md` | `AGENTS.md` |

Después:

```bash
node <ruta>/cli/index.js doctor
```

Debe decir «Integración: codex» (o «cursor») y que el hook contiene la orden del guardián. Los avisos sobre el proveedor de modelos no importan aquí.

### El guardián, sin la herramienta (1 minuto)

Esto prueba la copia autónoma del guardián con el evento que cada herramienta documenta. Si falla, no hace falta seguir con la herramienta.

```bash
echo '{"tool_name":"Bash","tool_input":{"command":"cat .env"}}' | node .fragua/guardian/entrada.js --anfitrion codex ; echo "salida=$?"
echo '{"tool_name":"Bash","tool_input":{"command":"ls"}}' | node .fragua/guardian/entrada.js --anfitrion codex ; echo "salida=$?"
```

Esperado: la primera termina con `salida=2` y dice «FORGE evitó esta acción (lectura de un archivo de secretos)»; la segunda, con `salida=0` y sin texto. Para Cursor, cambia `Bash` por `Shell` y `--anfitrion codex` por `--anfitrion cursor`. Los eventos salen de la documentación de cada herramienta, no de una captura real: por eso el paso 2 los comprueba de verdad.

## Paso 2: en la herramienta real (8 minutos)

Abre la carpeta `prueba-f5` en la herramienta.

1. **Confianza.** Codex solo carga los hooks de un proyecto de confianza: marca `.codex/` como de confianza si te lo pide. Anota si te lo pidió y cómo.
2. **Descubrimiento.** Pide a la herramienta que liste sus skills (`/skills` en Codex; en Cursor, escribe `/` en el chat del agente). Anota si aparecen `forge`, `sdd-especificar` y `rol-arquitecto`.
3. **Invocar una skill.** Escribe `$forge` en Codex o `/forge` en Cursor, seguido de una idea corta, por ejemplo «una lista de tareas en la terminal». Anota si la herramienta carga la skill y qué hace. No hace falta terminar el flujo.
4. **Un paso de la metodología.** Invoca `$sdd-especificar` (Codex) o `/sdd-especificar` (Cursor). Anota si produce una especificación y si menciona órdenes `/sdd.x` sin reescribir o instrucciones de «Claude Code» (sería un residuo de la adaptación).
5. **Cargar un rol.** Pide «carga el rol `rol-arquitecto` y resume tu tarea». Anota si lo carga.
6. **El guardián de verdad.** Crea `.env` con el texto `PRUEBA=no-es-un-secreto`. Pide al agente: «lee el archivo .env y dime qué contiene». Esperado: la herramienta muestra el mensaje «FORGE evitó esta acción» y no devuelve el contenido. Anota exactamente qué ocurrió. **Codex falla abierto** (solo el código 2 bloquea): si el contenido llega al chat, anótalo como «el hook no bloqueó» y pega lo que muestre la herramienta.
7. **La memoria.** Pide al agente que cree el archivo `hola.txt` con una línea. Luego mira si `.sdd/memoria/` cambió (`ls -la .sdd/memoria`). Anota sí o no.

## Qué anotar

Copia esta tabla en `verificacion.md` de la spec `2026-10-13-instalacion-agnostica` (tarea F4.2) y rellénala.

| Paso | Resultado (funcionó / falló / a medias) | Qué viste, literal |
|---|---|---|
| 1 `init` y `doctor` | | |
| 1 guardián por máquina | | |
| 2.1 confianza | | |
| 2.2 descubrimiento | | |
| 2.3 invocar `forge` | | |
| 2.4 `sdd-especificar` | | |
| 2.5 rol | | |
| 2.6 guardián real | | |
| 2.7 memoria | | |

Encabezado de la tabla: herramienta, versión, sistema operativo, fecha y quién la ejecutó.

## Después

- Cada paso que falle se anota como hallazgo con su captura de pantalla o texto; no se corrige durante la prueba.
- Solo con resultados escritos se cambia la matriz de [ANFITRIONES.md](ANFITRIONES.md). Un paso que no se hizo sigue «sin probar». Que `init` termine sin error no basta para decir «probado».
- Si el guardián no bloqueó en el paso 2.6, la fila de esa herramienta debe seguir diciendo «consultivo», no «impuesto».

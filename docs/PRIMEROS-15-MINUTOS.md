# Primeros pasos con Fragua

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> El archivo se llama `PRIMEROS-15-MINUTOS.md` por su objetivo, **no por una medición**: nadie ha medido cuánto tarda este recorrido.

> Para una persona sola, en Windows 10 u 11 (la única plataforma admitida en esta versión; Linux es **experimental** y macOS está **sin probar**: ver [PRUEBAS-EN-LINUX.md](PRUEBAS-EN-LINUX.md); idioma: solo español), con Claude Code (con otra herramienta de código, ver [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md); ninguna probada de extremo a extremo con un modelo). Una página; el resto de la documentación es opcional hasta que la necesites. Estado real del proyecto: [ESTADO-ACTUAL.md](ESTADO-ACTUAL.md).

## 0. Qué necesitas

| Requisito | Cómo comprobarlo | Si falta |
|---|---|---|
| Node ≥ 20 | `node --version` | https://nodejs.org (LTS) |
| Docker Desktop (**opcional**) | `docker version` | https://www.docker.com/products/docker-desktop/ . Hace falta solo si al escribir la especificación eliges aislar las pruebas. Si no, corren en tu equipo, sin aislamiento |
| Clave de Anthropic en el entorno | `echo $env:ANTHROPIC_API_KEY` (PowerShell) | Solo para esa ventana: `$env:ANTHROPIC_API_KEY = "..."`. Persistente en Windows: `setx ANTHROPIC_API_KEY "..."` y abre una terminal nueva (la actual no la ve). Nunca va en archivos del proyecto. Sin clave, `fragua run` y `fragua resume` salen con el código 6 sin llamar a ningún modelo |
| Tope de gasto en la consola del proveedor | Panel de límites de tu cuenta de Anthropic | Ponlo **tú**: el tope de Fragua (2 USD por sesión) es una estimación propia que se detiene sola, no el límite real de tu factura |
| Claude Code | `claude --version` | https://claude.com/claude-code |
| Un proyecto en JavaScript/TypeScript, Python o Go | `package.json`, `pyproject.toml` o `go.mod` | Son los lenguajes que el ciclo verificado sabe probar |

## 1. Instalar

Hasta que `fragua` esté en npm, se instala desde el repositorio:

Desde npm (experimental): `npm install -g fragua@beta`. Desde el repositorio:

```bash
git clone https://github.com/carlos060798/FORGE && cd FORGE && npm install && npm install -g .
cd <tu-proyecto>
fragua init
```

**En Windows:** los comandos de esta página están escritos para PowerShell. Si tu carpeta tiene espacios o letras como la ñ (por ejemplo `C:\Users\Ana María\mis proyectos`), pon la ruta entre comillas: `cd "C:\Users\Ana María\mis proyectos"`; se comprobó que `init`, `doctor`, `status`, `config` y `comprobar-sitio` funcionan en una carpeta temporal con espacio y ñ en el nombre. Lo normal es que las pruebas corran en tu propio equipo, **sin aislamiento**. Si eliges `pruebas_en: docker`, Docker Desktop debe estar en modo de contenedores **Linux** (el modo por defecto). Si prefieres Git Bash, los mismos comandos valen, con `export` en lugar de `$env:` para las variables. Rutas de más de 260 caracteres: no verificado.

¿Quieres ver antes el recorrido, sin clave ni gasto? En la carpeta que clonaste: `npm run demostracion` (sin modelo real; el ciclo necesita Docker). [Qué enseña](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

Si no eres técnico y lo que quieres es una página web sencilla, existe un camino más corto que no necesita Docker ni clave: [CAMINO-LIGERO.md](CAMINO-LIGERO.md).

`fragua init` sin opciones instala el **perfil esencial**: seis comandos, los seis agentes activos de su configuración y las nueve skills que esos comandos usan, con una configuración corta (unas 170 líneas); los agentes son los del preset *lean*, todos en nivel medio. Para todo (38 comandos, 14 agentes, 30 skills y la configuración completa): `fragua init --perfil completo`. Para otro preset: `--preset startup` o `--preset enterprise`.

## 2. Comprobar el entorno

```bash
fragua doctor
```

Lee la salida de arriba abajo. Lo que importa: Node, la clave, Docker y la sección final «Siguiente paso». Si Docker está instalado pero cerrado, el diagnóstico te lo dice y te pide abrir Docker Desktop.

## 3. El camino de cinco comandos

Abre Claude Code dentro del proyecto (en otra herramienta, la invocación cambia: [USO-EN-OTRAS-HERRAMIENTAS.md](USO-EN-OTRAS-HERRAMIENTAS.md)) y escribe, en este orden:

| Paso | Comando | Qué pasa | Qué haces tú |
|---|---|---|---|
| 1 | `/sdd.especificar "una idea en una frase"` | Escribe una especificación en `.sdd/especificaciones/<fecha-id>/spec.md`: qué y por qué, sin tecnología. Si no hay constitución (el perfil esencial no trae `/sdd.constitucion`), crea una **provisional** en `.sdd/memoria/constitucion.md`, marcada «BORRADOR — sin ratificar»: no es una ratificación | **La lees y la apruebas** desde una terminal real: `fragua aprobar spec`. Te pide teclear un código que ves en pantalla. Sin esto no se puede planificar. Ratificar la constitución es cosa tuya, más adelante (`/sdd.constitucion`, perfil completo) |
| 2 | `/sdd.planificar` | Plan técnico a partir de la spec aprobada | Lo revisas. Si no te gusta, lo dices y se rehace |
| 3 | `/sdd.tareas` | Lista de tareas pequeñas, cada una con sus criterios | Nada, salvo quitar lo que no quieras |
| 4 | `/sdd.implementar` | **El ciclo:** un agente escribe pruebas que fallan y otro escribe el código sin poder tocar las pruebas. Corren donde elegiste en la especificación: en tu equipo (sin aislamiento) o en un contenedor Docker sin red. Decide el código de salida de las pruebas, no el modelo | Esperas. El ciclo se **pausa** y te pregunta cuando no puede seguir solo: dependencia nueva, cambio de configuración, demasiadas iteraciones, tope de gasto |
| 5 | `/sdd.estado` | Dónde va el proyecto, qué tarea está en revisión y por qué | Decides: `fragua resume` para continuar o corregir a mano |

Para retomar en otra sesión: `/sdd.implementar continuar`. Para ver el estado desde la terminal: `fragua status`.

## 4. Las pausas: qué significan

| El ciclo dice | Significa | Qué hacer |
|---|---|---|
| «requiere revisión humana: dependencia» | El modelo quiso añadir un paquete. No se aplica solo | Añádelo tú si lo quieres y `fragua resume` |
| «requiere revisión humana: configuración protegida» | Quiso tocar `tsconfig`, `biome`, CI o similares | Igual: lo cambias tú o no |
| «sin progreso» o «iteraciones agotadas» | Las pruebas siguen en rojo tras varios intentos | Mira la salida en `.sdd/motor/`; a veces la spec era ambigua: corrígela y vuelve |
| «tope de gasto alcanzado» | Se gastó el límite de la sesión (2 USD por defecto) | `fragua resume --decision continuar --presupuesto-extra <USD>`, o define `FRAGUA_BUDGET_USD` en tu entorno para las sesiones nuevas. `presupuesto.tope_usd` en `.sdd/sdd.config.yaml` solo sirve para **bajar** el tope: por encima de 2 USD el motor lo ignora y avisa |
| «código 4: sin aislamiento» | La especificación pide Docker (o no dice nada) y Docker no responde | Abre Docker Desktop. O pon `pruebas_en: equipo` en la cabecera de la especificación y apruébala de nuevo (`fragua aprobar spec`): las pruebas correrán en tu equipo, sin aislamiento |

## 5. Coste

**No hay un coste por tarea que anunciar:** lo ejecutado con un modelo real fueron pruebas sueltas, con el gasto calculado por Fragua y nunca contrastado con una factura. Lo que sí hay es un tope por sesión de 2 USD, calculado sobre una estimación propia; el ciclo se para solo al llegar (subirlo: `FRAGUA_BUDGET_USD` o `--presupuesto-extra`; ver la tabla de pausas). El gasto que Fragua calcula queda en `.sdd/motor/<sesión>/gasto.jsonl`. **Advertencia honesta:** la cifra calculada no se ha contrastado con una factura real todavía ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

## 6. Qué viene después, cuando lo necesites

- Todos los comandos: `fragua init --perfil completo` y `/forge ayuda`.
- Qué garantiza el ciclo y qué no: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md).
- Si algo falla: [QUE-PASA-SI-FALLA.md](QUE-PASA-SI-FALLA.md) y [TROUBLESHOOTING.md](TROUBLESHOOTING.md).
- Configuración completa: [configuration.md](configuration.md).

> **Tiempo medido:** pendiente. El dueño mide este recorrido en una carpeta limpia de Windows y anota aquí el tiempo de reloj (tarea T10 de la spec `2026-11-09-puerta-de-entrada-solo-dev`).

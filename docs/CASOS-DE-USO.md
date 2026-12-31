# Casos de uso y proyectos a los que aplica

> Tipo: Explicación
> Última revisión: 2026-12-30 (5.0.0-beta.4, preparada y sin publicar)
> Para quien decide si probarlo. Fragua es una beta experimental: las herramientas objetivo son Claude Code y Codex CLI en Windows 10 u 11, las demás son experimentales o no se han probado en una sesión real, y estos casos están pensados para quien ya usa una de ellas en una terminal. Ningún caso de esta página está medido con un modelo real. A qué personas va dirigido y con qué evidencia: `PUBLICO-OBJETIVO.md` (documento interno, no publicado). Lo que no remite a una ejecución registrada es encaje por diseño, no experiencia.

## Índice

1. [Instalar desde el archivo .tgz](#1-instalar-desde-el-archivo-tgz)
2. [De la idea al cierre](#2-de-la-idea-al-cierre)
3. [Comprobar un cambio hecho por otro asistente](#3-comprobar-un-cambio-hecho-por-otro-asistente)
4. [Proyecto Python con pantallas: un taller de reservas](#4-proyecto-python-con-pantallas-un-taller-de-reservas)
5. [API con roles hecha en Codex: un gestor de incidencias](#5-api-con-roles-hecha-en-codex-un-gestor-de-incidencias)
6. [Qué hacer con Java](#6-qué-hacer-con-java)
7. [Suscripción o clave de API](#7-suscripción-o-clave-de-api)
8. [Qué hacer cuando se detiene](#8-qué-hacer-cuando-se-detiene)

Después: [a qué proyectos aplica](#a-qué-proyectos-aplica-hoy) y sus límites.

## Antes de empezar

Hay dos sitios donde se escribe, y confundirlos es el error más común:

- **TERMINAL** (la ventana de órdenes: PowerShell o `cmd`): todo lo que empieza por `fragua`. Firmar y dar permisos solo se puede aquí, y solo tú.
- **CHAT** (tu asistente de código): las órdenes que empiezan por `/` en Claude Code (`/forge`, `/sdd.especificar`) o por `$` en Codex (`$forge`, `$sdd-especificar`).

Cuando dudes, escribe `fragua status`: dice en qué paso de cinco vas y **un** siguiente paso. En Windows, si PowerShell se niega a ejecutar `npm` o `fragua`, escribe `npm.cmd` y `fragua.cmd`, o usa el Símbolo del sistema.

## 1. Instalar desde el archivo .tgz

Para probar la versión de este repositorio, que todavía no está en npm (en npm la última es la 5.0.0-beta.3). Necesitas Node 20 o superior y git.

Si te han entregado el archivo `fragua-5.0.0-beta.4.tgz`, sáltate este primer paso. Desde el repositorio clonado, para crearlo:

```bash
npm pack
```

Deja el archivo `fragua-5.0.0-beta.4.tgz`. En una carpeta aparte (**nunca dentro del proyecto que vas a comprobar**), con la ruta de tu archivo:

```bash
npm install ../FORGE/fragua-5.0.0-beta.4.tgz
npx --no-install fragua --version
npx --no-install fragua init
npx --no-install fragua doctor
```

`npx --no-install fragua --version` tiene que decir `5.0.0-beta.4`. Instalada así, la orden se escribe `npx --no-install fragua`, desde esa carpeta (`--no-install` impide que se descargue otro paquete si no la encuentra). Si además tienes una Fragua global, son dos programas distintos: las herramientas que llaman a `fragua` a secas (el servidor MCP) usan la del PATH. Para una sola, instala global: `npm install -g ./fragua-5.0.0-beta.4.tgz`. Más detalle: [INSTALAR.md](INSTALAR.md).

## 2. De la idea al cierre

Los cinco pasos que enseña `fragua status`: Idea, Acordar, Preparar, Construir, Cerrar.

En la TERMINAL, en la carpeta del proyecto:

```bash
fragua init
fragua doctor
```

En el CHAT, cuenta la idea con tus palabras:

```text
/forge "quiero anotar las reservas de mi taller y ver las de hoy"
```

El asistente escribe la especificación, el plan y las tareas. **Léelos**: es lo que vas a firmar. Cada criterio de aceptación lleva un número como `CA-001-01`; con otra forma, la aprobación se detiene y lo dice.

En la TERMINAL, tú:

```bash
fragua aprobar spec
```

Enseña un resumen de lo que firmas (qué se construye, dónde correrán las pruebas, cuánto puede gastar; con `--detalle`, el texto exacto) y pide que teclees un código. Un asistente no puede hacerlo por ti: desde un chat o un script responde que exige un terminal interactivo.

Construir se hace de una de dos formas:

- En el CHAT, `/sdd.implementar`: construye tu asistente, con su propia cuenta.
- En la TERMINAL, `fragua run`: construye el motor de Fragua. Necesita un proveedor (apartado 7) y **puede gastar dinero o cupo**. Antes, `fragua run --ver-contexto` enseña sin gastar lo que recibirá cada agente.

Cerrar:

```bash
fragua verificar --registrar
fragua status
```

`verificar --registrar` ejecuta las pruebas en Docker y deja constancia; sin una comprobación en verde no se pasa a la etapa final. `status` te dice la orden exacta para anotarlo (`fragua step done`).

## 3. Comprobar un cambio hecho por otro asistente

No hace falta especificación, `fragua init` ni clave. Sí: git, Docker en marcha y pruebas. En la carpeta del proyecto, con el cambio todavía sin confirmar:

```bash
fragua comprobar
```

Para comparar con otro punto: `fragua comprobar --desde main`. La respuesta empieza por `DEMOSTRADO` (tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito) o dice qué falta. Con `--detalle` sale cada garantía con SÍ o NO.

Con la beta.4, si responde `NO CONCLUYENTE` por un aviso grave (una prueba borrada o saltada, código que ninguna prueba ejecuta, menos de la mitad de los errores notados), termina con 1. Cuando sea correcto, por ejemplo porque retiraste una función y su prueba, acéptalo tú en tu terminal: `fragua comprobar --aceptar-avisos "Se retiró el descuento antiguo"`. Un asistente no puede.

Ejemplo mínimo en Python para probarlo: un `pyproject.toml` sin dependencias, una función que devuelve mal una suma y una carpeta `tests/` (con un `__init__.py`) con una prueba de `unittest` que todavía pase, todo confirmado en git; después corriges la función y añades una prueba que sume dos números. `fragua comprobar` debe responder `DEMOSTRADO`, con el aviso de que modificaste un archivo de pruebas que ya existía.

Salida real de ese ejemplo, ejecutado el 2026-12-29 en Windows 11 con Docker:

```text
DEMOSTRADO: tus pruebas fallan sin el cambio, pasan con él y notan un error puesto a propósito.
Código cambiado: calculo.py
Pruebas que lo demuestran: tests.test_calculo: T.test_dos
Errores puestos a propósito: detectan 1 de 1
Aviso: Pruebas que ya existían y este cambio modificó: tests/test_calculo.py...
```

El mismo cambio sin prueba nueva sale con código 1:

```text
NO DEMOSTRADO: las pruebas pasan, pero no demuestran el cambio (cuenta como fallo).
Motivo: las pruebas también pasan con el código de antes (HEAD)...
```

Con JavaScript basta un `package.json` con `"test": "node --test"`, un módulo y su prueba: `comprobar` da `DEMOSTRADO` y `fragua verificar` responde `PASA`.

Dos cosas que sorprenden: `comprobar` puede tardar varios minutos, y `--desde main` falla si tu rama principal se llama `master` (usa el nombre que tenga).

Lo que no dice: que el código haga lo que querías. Eso lo miras tú.

**Sin Docker** (beta.4): `fragua comprobar --sin-aislar` hace el mismo examen en tu equipo, con tus permisos y con red. Lo confirmas tú con un código, y el resultado dice «SIN AISLAR».

**Para acordar antes qué tiene que salir** (beta.4), en JavaScript, TypeScript o Python:

```bash
fragua ejemplos anadir --que "El descuento es del 10 %" --archivo src/descuento.js --funcion descuento --entrada 100 --salida 90
```

Lo firmas con un código. Si después el código da 99 y su propia prueba espera 99, `comprobar` termina con 1. Salida real del 2026-12-30 en Windows 11, sin Docker:

```text
SIN AISLAR · NO CUMPLE LO ACORDADO: las pruebas pasan, pero el código no da el resultado de un ejemplo.
Motivo: No se cumple un ejemplo de 1: descuento(100) tiene que dar 90 y dio 99 (El descuento es del 10 %).
```

**Para un fallo suelto** (beta.4): `fragua defecto nuevo "<qué pasa>"`, una prueba que falle por él, el arreglo y `fragua defecto cerrar`. Sin una prueba que falle antes y pase después, no cierra. `fragua vigente` enseña los requisitos que rigen tras cerrarlo. Paso a paso: [Prueba Fragua y cuéntame](PROBAR-EN-5-MINUTOS.md#si-programas).

## 4. Proyecto Python con pantallas: un taller de reservas

Una aplicación pequeña en Python para anotar reservas, con páginas web.

**Archivos que la comprobación necesita.** Sin dependencias basta un `pyproject.toml` que no declare ninguna. Con dependencias, o si pruebas con pytest, escribe un `requirements.txt` (una por línea, `pytest` incluido) o usa tu `uv.lock` o `poetry.lock`, que manda si están los dos: la imagen de Docker solo instala lo que diga ese archivo, con paquetes ya construidos.

**Diseño antes de construir.** En el CHAT, `/sdd.diseñar` deja el brief, los flujos, tres direcciones y los bocetos en `.sdd/diseno/`. En la TERMINAL, sin gastar:

```bash
fragua diseno comprobar todo
fragua diseno pagina
```

La primera dice cuántas comprobaciones pasan y cuáles quedan para revisión humana (por ejemplo, que la pantalla no se desborde en un móvil: míralo tú). La segunda monta `.sdd/diseno/index.html` para enseñar el diseño. Los criterios que se ven en pantalla se marcan `[pantalla]` y citan su boceto.

**Prueba de humo.** Si una tarea une el servidor con la pantalla, declara en `.sdd/sdd.config.yaml` una orden que arranque el servidor y use la pantalla:

```yaml
humo:
  orden: python pruebas/humo.py
```

**Antes de firmar y de gastar:**

```bash
fragua status
fragua run --ver-contexto
```

`status` avisa de criterios sin tarea, de líneas de la constitución sin rellenar y del permiso de la suscripción que falte. Después, `fragua aprobar spec` y se construye como en el apartado 2. Cuando veas la pantalla funcionando, puedes anotarlo con `fragua verificar --pantalla-vista` (lo marcas tú).

## 5. API con roles hecha en Codex: un gestor de incidencias

Incidencias por organización, con roles, plazos y estados, escrita en una sesión de Codex y comprobada por Fragua.

```bash
git init
fragua init --integracion codex --modo mvp --ruta guiado --template api-rest
```

La plantilla deja una especificación en borrador en `.sdd/especificaciones/template-api-rest/spec.md`: adáptala a tus incidencias. El modo `mvp` avisa de que nace con requisitos sin cumplir: pruebas en Docker y una comprobación de seguridad declarada en `.sdd/sdd.config.yaml`, por ejemplo:

```yaml
puertas:
  seguridad: node comprobaciones/seguridad.mjs
```

(`comprobaciones/seguridad.mjs` es un programa tuyo, no viene con la plantilla: termina en 0 si la comprobación pasa. Tiene que poder correr dentro del contenedor, sin red.) Los hooks de Codex hay que aprobarlos dentro de Codex.

Firma tú (`fragua aprobar spec`), pide en el CHAT `$sdd-planificar`, `$sdd-tareas` y `$sdd-implementar`, y comprueba:

```bash
fragua verificar
fragua verificar --criterios
```

`--criterios` dice qué criterios tienen una prueba que los cita. Es un enlace entre identificadores, **no** demuestra que la prueba compruebe de verdad el permiso de cada rol: esas pruebas (un usuario de otra organización que recibe un rechazo, por ejemplo) revísalas tú.

Si prefieres que construya el motor con tu suscripción de Codex, hace falta tu permiso en este equipo (apartado 7). Construir en el chat y comprobar con `verificar` no marca el ciclo automático como hecho: `status` seguirá en su etapa.

Probado el 2026-12-29 con una aplicación Flask con pytest (`requirements.txt` con `flask==3.0.3` y `pytest==8.3.3`): `verificar` respondió `PASA`, con `Comando: python -m pytest` y `2 passed`. En modo `mvp` sin la puerta, el mensaje es «el modo «mvp» exige la puerta «seguridad» y no está declarada»; el bloque `puertas:` no viene en el archivo, se añade al final.

## 6. Qué hacer con Java

Fragua **no** puede verificar ni construir un proyecto Java, ni Ruby, PHP, Rust o C#: solo JavaScript/TypeScript, Python y Go. `init` (al final de su resumen), `doctor` y `status` lo dicen antes de que llegues a construir. `fragua verificar`, también con `--comando`, responde `NO VERIFICABLE` (código 5) y no ejecuta nada.

Lo que sí puedes usar: escribir la especificación y firmarla, y el guardián de tu herramienta. Las pruebas las ejecutas tú con las herramientas de Java (`mvn test`, `./gradlew test` o las tuyas) y guardas tú el resultado: Fragua no lo da por bueno ni te deja pasar a las etapas que exigen esa comprobación.

## 7. Suscripción o clave de API

| | Tu suscripción (experimental) | Clave de API |
|---|---|---|
| Qué es | El motor usa tu Claude Code o Codex ya iniciado | El motor llama al proveedor con tu clave |
| Qué gasta | El cupo de tu plan; tope de llamadas y tokens al día | Dinero, aparte de tu suscripción; tope por sesión en dólares, estimado |
| Cómo se elige | `fragua config set llm.provider suscripcion-claude` (o `suscripcion-codex`), y teclear el código | `fragua config set llm.provider anthropic` (u `openai`, `gemini`) y la clave en tu entorno |

El permiso de la suscripción se da **por proyecto y por equipo**, en tu terminal. Que el archivo del proyecto ya diga `suscripcion-claude` no basta. Si falta, `fragua status`, `fragua doctor` y `fragua aprobar spec` lo dicen con la orden exacta.

Con clave, `fragua doctor` hace una llamada mínima de prueba que puede cobrarse; `fragua doctor --sin-ping` no la hace. Las claves no se escriben en los archivos del proyecto. Para `fragua comprobar` y `fragua verificar` no hace falta nada de esto.

## 8. Qué hacer cuando se detiene

Detenerse es lo previsto cuando falta algo. El mensaje dice qué hacer; estos son los casos frecuentes:

| Qué ves | Qué pasa | Qué hacer |
|---|---|---|
| «Aprobar exige un terminal interactivo real» | Lo intentó un asistente o un script | Ejecútalo tú en tu terminal |
| Código 12 | No hay proveedor, o falta tu permiso de suscripción | `fragua config set llm.provider <nombre>` (apartado 7) |
| Código 6 | Falta la clave del proveedor | Define la variable que nombra el mensaje |
| Código 4 | Docker no está o no responde | Arranca Docker y repite |
| Código 3, una tarea espera tu decisión | El motor no la da por buena solo | `fragua resume` (la muestra sin gastar) y después `--decision continuar`, `aceptar` (solo tú) o `abortar` |
| Código 3, algo se cortó a medias | El equipo se apagó o se cerró la terminal | `fragua resume` para seguir, o `--decision abortar` para deshacer esa tarea |
| La tarea se para porque falta un dato | El agente no puede inventarlo | `fragua resume --nota "<dato>"` (solo tú) |
| Código 17 | Cambió algo de lo que firmaste | Revisa lo que lista y vuelve a `fragua aprobar spec` |
| Código 5 | Lenguaje sin verificación | Apartado 6 |
| Código 16 | Hay otra verificación en marcha | Espera y repite |
| `NO DEMOSTRADO` | Las pruebas pasan pero no prueban el cambio | Añade una prueba que falle sin él |
| El guardián bloquea una acción | La regla de seguridad la impide | Lee el motivo: dice cómo reescribir la orden |

No tomes `--force` como salida: se salta las comprobaciones y queda anotado. Más: [TROUBLESHOOTING.md](TROUBLESHOOTING.md) y la [tabla completa de códigos](referencia-cli.md#códigos-de-salida).

## Otras órdenes frecuentes

| Para | Dónde | Orden |
|---|---|---|
| Ver en qué punto vas, sin gastar | TERMINAL | `fragua status` y `fragua resume` |
| Lo mismo desde el asistente | CHAT | `/sdd.estado` |
| Trabajar con menos pasos en un prototipo | CHAT | `/sdd.modo prototipo` |
| Proyecto que ya existe (`fragua init --ruta tecnico`) | CHAT | `/sdd.mapear`, `/sdd.constitucion` |
| Revisar la coherencia antes de construir (perfil técnico) | CHAT | `/sdd.checklist`, `/sdd.analizar` |
| Construir sin tocar tu carpeta (beta.4) | TERMINAL | `fragua run --copia`, y después `fragua copia` |
| Volver a un punto anterior (beta.4) | TERMINAL | `fragua versiones` y `fragua volver <número>` |
| Lo que pediste frente a lo comprobado (beta.4) | TERMINAL | `fragua pedido` |
| Responder las comprobaciones de una página (beta.4) | TERMINAL | `fragua comprobar-sitio --responder` |
| Historial de un agente | TERMINAL | `fragua memoria consultar --agente desarrollador-backend` |
| Llevar la especificación a otro agente | TERMINAL | `fragua export --format=speckit --out=export` |

Lo que `fragua run` necesita para probar sin contenedor es `pruebas_en: equipo` en la especificación que firmas (**sin aislamiento**); con `pruebas_en: docker`, o sin el campo, necesita Docker. El detalle de cada orden está en [referencia-cli.md](referencia-cli.md).

## A qué proyectos aplica hoy

| Tipo de proyecto | Encaje (por diseño) | Por qué |
|---|---|---|
| Servicio o API en JavaScript o TypeScript con pruebas | Alto | Lenguaje del ciclo; con modelo real solo hay ejecuciones sueltas en tareas pequeñas, anteriores a esta versión, que no son una medición |
| Biblioteca o utilidad en Python | Alto | Cubierto. La imagen aislada instala las versiones de `uv.lock`, de `poetry.lock` o de `requirements.txt` (uno es obligatorio si hay dependencias o se usa pytest): lo que `requirements.txt` incluya con `-r` o `-c` no se resuelve |
| Servicio en Go con `go test` | Alto | Cubierto por el ciclo; con modelo real, lo mismo que la primera fila |
| Proyecto pequeño o mediano | Alto | El plan recibe un mapa de hasta 200 archivos y el índice de recuperación admite hasta 3 000: más allá, lo que ve el modelo es parcial |
| Interfaz web con pruebas unitarias | Medio | El código se prueba; con `fragua pedido --probar` se recorren en tu navegador los pasos que escribió el agente de pruebas; no se ha visto con un modelo real |
| Página web estática | Camino aparte | No se ejecuta nada: se lee y se comprueba ([CAMINO-LIGERO.md](CAMINO-LIGERO.md)) |
| Repositorio con varios paquetes | Medio con Node, no con los demás | `fragua comprobar` prueba cada paquete cambiado con sus dependencias (npm, pnpm, Yarn o Bun), sin compilarlos antes; `fragua run` trabaja con las pruebas de la carpeta donde se lanza |
| Rust | No | El ciclo aislado no tiene imagen y el motor clásico se retiró: la orden se detiene |
| Java, C#, Ruby, PHP y otros | No | El ciclo no empieza: la orden se detiene |
| Proyecto con secretos en archivos de nombre poco corriente | Riesgo | Se vetan por nombre y formato; un nombre inesperado llega al modelo |
| Repositorio ajeno que no conoces | No recomendado | Las defensas reducen el riesgo, no lo eliminan: el núcleo del sistema es compartido y preparar las dependencias usa red |

«Alto» quiere decir que el diseño lo cubre y que hay pruebas automáticas; no que se haya medido una tasa de éxito. Probar en tu equipo (`pruebas_en: equipo`, lo que proponen las especificaciones nuevas) no se ha usado nunca con un modelo real.

## Otros usos

Son usos para los que Fragua tiene órdenes; salvo que se diga, ninguno se ha probado con personas ajenas al proyecto.

### Añadir una función a un servicio existente con pruebas

Especificar, aprobar en una terminal, planificar, crear tareas (con `parte_de_codigo_existente` donde toque y `no_cambiar` para las pruebas que no deben romperse) e implementar. Otro rol escribe las pruebas nuevas y el implementador no puede tocarlas. Recorrido: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).

### Comprobar un repositorio sin gastar

`fragua verificar --registrar` ejecuta las pruebas aisladas (exige Docker) y añade a la cadena de evidencia un eslabón firmado con una clave local de tu equipo, que no se puede comprobar en otro equipo ni sirve de prueba ante un tercero ([cadena-de-evidencia.md](cadena-de-evidencia.md)). Puede servir antes de confirmar cambios o en una revisión.

### Dejar que otro agente use el aislamiento

El servidor de herramientas con el perfil `verificacion` expone solo la comprobación: otro cliente puede pedir un veredicto sin poder escribir ni gastar ([servidor-mcp.md](servidor-mcp.md), [mcp-verificar.md](mcp-verificar.md)). Comprobado sin modelo con Codex CLI 0.172.0 y Gemini CLI 0.71.1; con otros clientes, no.

### Automatizar desde un programa

La API HTTP local, con credencial, permite lanzar tareas, consultar su estado y decidir pausas con las mismas comprobaciones que la orden; no lanza en tu equipo, sin aislamiento, tareas que lleguen en una petición ([api-http.md](api-http.md)). Probada con pruebas automáticas, no en un uso real.

### Llevar la especificación a otro agente

`fragua export` escribe la especificación, el plan y las tareas en archivos que otro agente puede leer, y `fragua import` vuelve a leer esos mismos archivos ([referencia-cli.md](referencia-cli.md)). Es un formato propio de Fragua, inspirado en Spec Kit y OpenSpec: no lee proyectos reales de esas herramientas y ellas no lo validan.

### Enseñar ingeniería de software con IA

El recorrido hace visible lo que un curso quiere enseñar: criterios comprobables, aprobación explícita, pruebas antes que código, veredicto por ejecución y tope de gasto. La fricción: una clave de proveedor por alumno, que se paga aparte, y Docker si se quiere aislamiento. No se ha probado en ningún aula.

## Qué resuelve y qué no

**Lo que el código intenta, con pruebas automáticas que lo cubren:** que el modelo no sea su propio juez; que el código generado no corra en tu equipo, solo si eliges `pruebas_en: docker` (lo que proponen las especificaciones nuevas es probar en tu equipo, sin aislamiento); que el gasto de una sesión tenga un tope, que es una estimación propia no contrastada con una factura y no cubre las tareas que no son de código; que un repositorio ajeno no pueda redirigir tu clave, subir tu tope ni fabricar un estado ya verificado.

**Reduce, no elimina:** los errores del modelo. No detecta que un modelo se equivoque; hace que el error no pase **si las pruebas son buenas**, y mide en parte si lo son.

**No resuelve:** la corrección más allá de las pruebas; proyectos grandes o en otros lenguajes; trabajo en equipo con varios aprobadores; uso sin terminal; que quien no programa construya algo sin ayuda.

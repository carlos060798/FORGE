# Quiero integrarlo en mi equipo

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder.

> Tipo: Tutorial
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4 (requisitos, integración continua y apartado 6). El 2026-12-06 se ejecutaron en Windows 11 con Node 24.20: la demostración del apartado 2 **sin Docker** (se detiene con código 4, como dice abajo), y `fragua init`, `fragua doctor` y `fragua desinstalar` en carpetas temporales nuevas con Claude Code y con Codex CLI. La demostración completa con Docker y `fragua verificar` **no** se ejecutaron para esta revisión.

Esta puerta es para quien programa, ya usa una herramienta de código en terminal y sabe leer una salida de pruebas. Fragua es una **beta pública experimental**, con Windows como única plataforma admitida. Las herramientas objetivo son **Claude Code y Codex CLI**; las demás son experimentales o no se han probado en una sesión real, y **ninguna herramienta de código está probada de extremo a extremo con un modelo** en esta versión. No es para producción ni para equipos que necesiten garantías. Hoy **no hay funciones de equipo**: se usa en un repositorio, persona por persona (apartado 4).

## Tu ruta

1. [Esta página](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md): ver el camino completo y probarlo en un repositorio.
2. [Primeros pasos](PRIMEROS-15-MINUTOS.md): la primera tarea con un modelo real y qué hacer en cada pausa.
3. [Uso en otras herramientas](USO-EN-OTRAS-HERRAMIENTAS.md): qué recibe cada herramienta y cómo se invoca.

## 1. Requisitos

- Windows 10 u 11 (referencia; Linux es experimental y macOS no se ha probado).
- Node 20 o superior y Git.
- Docker en marcha, solo para la demostración del apartado 2, para `fragua verificar` y para `fragua comprobar` (este último, sin él con `--sin-aislar`).
- Claude Code o Codex CLI, para usarlo después; los apartados 2 y 3 no abren ninguna herramienta.

**Dónde se escribe cada orden:** todas las de esta página van en la **TERMINAL**. Ninguna va en el chat de una herramienta.

> **En Windows:** si PowerShell dice que la ejecución de scripts está deshabilitada, escribe `npm.cmd` y `fragua.cmd`, o usa el Símbolo del sistema.

Para el apartado 2 no hace falta clave de ningún modelo. Docker es opcional: si la especificación que apruebas dice `pruebas_en: equipo`, las pruebas del ciclo corren en tu equipo, sin aislamiento; con `pruebas_en: docker` o sin el campo hace falta Docker, y sin él sale con código 4. La demostración del apartado 2 sí necesita Docker.

## 2. El camino completo en una orden, sin clave y sin gasto

**Dónde:** TERMINAL.

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
node scripts/demostracion.mjs
```

Sobre un proyecto desechable en una carpeta temporal: instala, diagnostica, enseña una especificación, comprueba que sin aprobación no se avanza, **te pide a ti la aprobación** (tecleas un código) y ejecuta el ciclo verificado: unas pruebas que deben fallar, el código, y el veredicto de las pruebas dentro de un contenedor sin red. Termina comprobando el resultado con `fragua verificar` y su registro de evidencia.

**Qué deberías ver:** pasos numerados («── 7. Ciclo verificado: …»), cada orden precedida de `$` con su salida, y avisos repetidos «*** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***». Al final dice en qué carpeta temporal quedó el proyecto de la demostración. Tu salida variará.

- No hay modelo: las respuestas son fijas y la salida lo dice. **No demuestra que un modelo sepa resolver tu tarea.**
- Sin Docker se detiene con código 4, sin ejecutar nada fuera del contenedor, con el mensaje «Sin aislamiento no se ejecuta código generado: arranca Docker y repite la demostración.» (observado el 2026-12-06).
- La primera vez Docker puede tener que descargar la imagen base (necesita red).
- Puede tardar varios minutos: en la única medición registrada (especificación del 2026-12-04, con Docker Desktop, una sola pasada), 399 segundos, de ellos 322 en el ciclo. No se repitió.
- Sin terminal interactivo (o con `--sin-preguntas`) no aprueba nada: fuerza el avance a la vista y queda registrado.

<!-- primer-resultado -->

### Solo el rojo, el bloqueo y el verde

Para ver en tres líneas qué hace distinto al ciclo, en la carpeta que clonaste: `node scripts/demostracion-rojo-verde.mjs`. Sin modelo ni clave, y sin red si Docker ya tiene la imagen. Termina con código 0 y escribe, en este orden: **ROJO** (las pruebas fallan antes de que exista el código), **BLOQUEO** (el implementador intenta reescribir las pruebas y el ciclo rechaza la escritura) y **VERDE** (las mismas pruebas pasan: código de salida 0). Las tres líneas salen del registro del proyecto desechable, no del guion.

El intento de reescribir las pruebas está en el guion de respuestas: se enseña qué hace el programa cuando ocurre, no que un modelo vaya a intentarlo. No aprueba nada (usa `--force`, que queda registrado) y solo habla del ciclo verificado, no de lo que haga tu asistente fuera de él. Sin Docker termina con código 4. Probado en Windows con un Docker simulado; con Docker real no se ha repetido para esta versión.

## 3. En un repositorio tuyo, todavía sin modelo

**Dónde:** TERMINAL. Desde la carpeta `FORGE`, instala la orden y úsala en tu proyecto (otras vías: `docs/INSTALAR.md`):

```bash
npm install -g .
cd <tu-proyecto>
fragua init --integracion <clave>
fragua doctor
fragua verificar
```

**Qué deberías ver:** `init` enseña una pantalla corta con «✓ Fragua instalado para …» y tu hoja de ruta (antes, en una terminal, pregunta si quieres una página o un programa: elige programa); para ver cada pieza que copia, `--detalle` o la ruta técnica (`--ruta tecnico`); `doctor` termina con «Diagnóstico OK — sin problemas críticos» o «N problema(s) detectado(s). Revisa arriba.» y la sección «Siguiente paso»; `verificar` da el veredicto de tus pruebas, o sale con código 4 si Docker no responde. Tu salida variará.

`<clave>` es la de tu herramienta: `claude` o `codex` son las dos objetivo; las demás (`gemini`, `cursor`, `copilot`…) son experimentales. Admite varias separadas por comas. `fragua verificar` ejecuta las pruebas de tu proyecto en un contenedor sin red, sin llamar a ningún modelo; el ciclo aislado cubre JavaScript o TypeScript, Python y Go. `fragua doctor` sale con 0 aunque encuentre problemas (`--estricto` sale con 1) y, si hay una clave de proveedor en tu entorno, hace una llamada mínima real al modelo. Ejecuta `fragua init` con el control de versiones limpio: así ves qué archivos añade. En un repositorio de Git añade además líneas a `.gitignore` (los archivos locales de cada persona) y a `.gitattributes` (para que Git no cambie el fin de línea de la copia del guardián).

## 4. Antes de repartirlo al equipo

| Asunto | Cómo está hoy |
|---|---|
| Especificaciones, decisiones y configuración | Son archivos de `.sdd/`: se comparten por el repositorio como cualquier otro |
| Aprobaciones | Se firman con una clave local de cada persona. Una aprobación hecha en un equipo **no se puede comprobar** en otro, y si `.sdd/aprobaciones.jsonl` viaja en el repositorio, la otra persona tampoco puede añadir la suya encima. Mantén ese archivo fuera del control de versiones: cada quien aprueba en su equipo. En un repositorio de Git, `fragua init` lo añade a `.gitignore` junto con otros archivos locales (memoria de máquina, estado del motor, registros de eventos y de consumo, índice semántico), sin tocar tus líneas |
| Ciclo a medias | El estado guardado va sellado con la misma clave: no se reanuda en otro equipo |
| Gasto | El ciclo llama al modelo con la clave de API de quien lo ejecuta, que se paga aparte de su suscripción a la herramienta de código: **una clave por persona**, cada una en su entorno (Fragua no la lee de archivos del proyecto). El tope es por sesión y por persona, y es una estimación propia, no contrastada con ninguna factura. No hay tope de equipo: ponlo en la cuenta del proveedor |
| Integración continua | No hay una acción publicada en ninguna tienda. El repositorio trae un flujo reutilizable de GitHub y una plantilla de GitLab para ejecutar `fragua comprobar` contra la base de la solicitud, que exigen que las pruebas demuestren el cambio; exigen Docker en el servidor, esta versión **no se ha ejecutado** ni en GitHub ni en GitLab y Linux es experimental |
| Herramientas distintas | `fragua init --integracion a,b` instala para varias a la vez. El guardián fuera de Claude Code es una red de seguridad que en varias herramientas deja pasar si falla |
| GitHub, GitLab y Jira | Probados solo contra servidores simulados |
| La orden en el PATH | Parte de lo instalado llama a `fragua` por su nombre, y el servidor MCP declarado también. Cada persona necesita la orden en el PATH de su herramienta; `fragua doctor` dice cuántas órdenes y skills fallarían sin ella (`docs/INSTALAR.md`) |
| Datos personales en el repositorio | `.sdd/verificaciones/` guarda el correo y el nombre de quien aprobó y `fragua init` **no** lo excluye de Git: `docs/DATOS-Y-PRIVACIDAD.md` |
| Actualizar | `fragua update` sobrescribe sin avisar los comandos, agentes y skills de Fragua que alguien haya editado: `docs/ACTUALIZAR.md` |
| Versión | **Todo el equipo con la misma versión de Fragua.** `fragua desinstalar` solo reconoce como suyo lo que escribe la versión instalada, y la comprobación del guardián compara su copia con la del paquete instalado: con versiones distintas, `fragua desinstalar` deja los archivos que instaló otra versión y la comprobación de integridad da por ajena la copia del guardián que instaló otra |

Las historias de una especificación se pueden crear como incidencias de GitHub (`fragua integraciones historias`); no se ha probado contra una cuenta real. Si tu equipo necesita varios aprobadores o políticas centrales, eso **no existe todavía**.

## 5. Para quitarlo del proyecto

**Dónde:** TERMINAL, en la raíz del proyecto. Página completa: `docs/DESINSTALAR.md`.

```bash
fragua desinstalar              # solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

Qué quita, y solo si lo reconoce como suyo (igual a lo que escribe esta versión de Fragua):

| Qué | Dónde |
|---|---|
| Comandos, agentes y skills | las carpetas de cada herramienta que instalaste (`.claude/`, `.codex/`, `.gemini/`, `.agents/`, `.cursor/`, `.opencode/`...) |
| Guardián y memoria de agentes | los hooks de cada herramienta y la copia `.fragua/guardian/` (se reconoce por su sello) |
| Servidor MCP | solo la entrada «fragua» de la configuración de cada herramienta |
| Instrucciones | `AGENTS.md` y `CLAUDE.md` si son lo que generó Fragua; si no, solo se quita su sección de `CLAUDE.md` |
| `.claudeignore` y las líneas de `.gitignore` y de `.gitattributes` que añadió `init` | en la raíz del proyecto |

Qué no toca nunca: `.sdd/` entero (especificaciones, memoria, decisiones, configuración y los registros con tus datos: ver el apartado 6 de [Primeros pasos](PRIMEROS-15-MINUTOS.md)), el plugin de Claude Code si lo instalaste como plugin (se quita desde Claude Code), la clave de API de tu entorno, tus hooks y servidores en esos mismos archivos, tus permisos, nada de tu carpeta personal y la clave local de aprobaciones (vive fuera del proyecto). Un archivo que cambiaste, o que escribió otra versión de Fragua, se deja y se lista: ejecuta antes `fragua update` si quieres que se reconozca. La tercera línea quita también la orden `fragua` del equipo (solo si la instalaste global). Sin probar en una herramienta real: lo comprobado es el efecto sobre los archivos en un proyecto temporal con Windows.

## 6. Comprobar un proyecto hecho con otro método

Si tus especificaciones las llevas con otra herramienta, o no llevas ninguna, puedes usar Fragua solo como comprobación: tu asistente escribe como siempre y Fragua ejecuta las pruebas del proyecto y dice qué comprobó. Fragua **no lee** la especificación de otro método, no la convierte ni la compara con el código.

Hace falta Docker en marcha y un proyecto en JavaScript o TypeScript, Python o Go con pruebas (si la orden no se detecta, `--comando "<pruebas>"`). No usa ningún modelo ni clave.

**Dónde:** TERMINAL, en la carpeta del proyecto.

```bash
fragua verificar                    # veredicto: PASA o FALLA, por el código de salida de las pruebas
fragua verificar --registrar        # lo mismo, y guarda el registro en .sdd/verificaciones/
fragua verificar --informe-entrega  # qué se comprobó y qué no; no ejecuta nada
```

**Qué deberías ver:** las dos primeras empiezan por `PASA` o `FALLA` y terminan con código 0 solo si pasa. El informe tiene una línea «No se comprobó:». En un proyecto así incluye quién aprobó lo pedido y que el programa haga lo que se pidió, y la orden termina con código 1 y el aviso de que **no se puede dar por entregado**: no hay una aprobación que Fragua pueda comprobar. No es un fallo de las pruebas.

Lo que escribe en tu proyecto es la carpeta `.sdd/`. Que las pruebas pasen solo dice que pasan esas pruebas. `fragua comprobar` va más lejos: comprueba que esas pruebas fallan sin tu cambio, pasan con él y notan un error puesto a propósito. Elige sola contra qué comparar, o se lo dices con `--desde <ref>`; con `--detalle` lista cada garantía con SÍ o NO. Con la beta.4, ante un aviso grave (pruebas borradas, código que ninguna ejecuta) termina con 1, y solo tú puedes aceptarlo, con `--aceptar-avisos "<por qué>"`.

Con la beta.4, que aún no está en npm, hay tres piezas más que tampoco piden especificación: `fragua comprobar --sin-aislar` hace el mismo examen sin Docker, en tu equipo, con tus permisos y con red; `fragua ejemplos` fija y firma un resultado antes del cambio; y `fragua defecto` cierra un fallo suelto con una prueba y tu firma. En un repositorio con varios paquetes de Node, `comprobar` prueba cada paquete cambiado.

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| La demostración termina con código 4 y «Sin aislamiento no se ejecuta código generado: arranca Docker y repite la demostración.» | Docker no responde | Abre Docker Desktop y repite |
| «✗ Docker no está disponible: …» seguido de «El ciclo verificado no ejecuta código generado fuera del entorno aislado.» | Lo mismo, en `fragua run` o `fragua verificar` | Arranca Docker, o usa `pruebas_en: equipo` en la especificación y apruébala (sin aislamiento) |
| «✗ Integración desconocida: "<x>". Las válidas son: claude, codex, …» | Clave mal escrita en `--integracion` | Usa una de la lista |
| «⚠ Ya existe y no es de Fragua, no se pisa: <ruta>» | El repositorio ya tenía un archivo con ese nombre | Muévelo y repite, si quieres la versión de Fragua |
| `doctor`: «La orden «fragua» no se encuentra: (…) N órdenes y skills instaladas la llaman por ese nombre y fallarán» | La orden no está en el PATH | Instálala (`docs/INSTALAR.md`) |
| Una persona no puede aprobar sobre el registro de otra | `.sdd/aprobaciones.jsonl` viajó en el repositorio | Sácalo del control de versiones: cada quien aprueba en su equipo |
| `fragua desinstalar` deja archivos en «Dejaría» | Los instaló otra versión, o alguien los cambió | Misma versión para todos; `fragua update` antes de desinstalar |

Más síntomas: `docs/TROUBLESHOOTING.md`.

## Próximos pasos

1. La primera tarea con un modelo real (gasta dinero): [Primeros pasos](PRIMEROS-15-MINUTOS.md).
2. Qué recibe cada herramienta y cómo se invoca: [Uso en otras herramientas](USO-EN-OTRAS-HERRAMIENTAS.md).
3. Ejecutar `fragua comprobar` en integración continua: `docs/verificar-en-ci.md`.
4. ¿Lo probaste? Cuéntalo en el [formulario de opinión de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md).

Límites: `docs/GARANTIAS-Y-LIMITES.md` y `docs/PROBLEMAS-CONOCIDOS.md`.

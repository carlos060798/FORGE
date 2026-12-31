# Quiero crear algo

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder.

> Tipo: Tutorial
> Última revisión: 2026-12-30. Los pasos 3 y 5, los puntos guardados y la preparación para publicar se ejecutaron ese día en Windows 11, en una carpeta nueva. El paso 2 (instalar) y el paso 4 (pedir la página a un asistente) **no**.

Para quien **no programa**, quiere una **página web sencilla** y tiene quien maneje la terminal. **No prometemos que puedas hacerlo sin ayuda.** Una aplicación con cuentas, datos o pagos pide alguien que programe: mira [Si lo que quieres es un programa](#si-lo-que-quieres-es-un-programa).

**Antes de empezar, la verdad:** Fragua es una **beta pública experimental**: cualquiera puede probarla y decir qué le falla. Este camino es lo menos rodado: **no se ha probado con personas** ni de principio a fin con un asistente real. La comprobación del final sí está probada, en Windows. La parte difícil es instalar: pide ayuda a alguien la primera vez.

## Tu ruta

1. [Esta página](QUIERO-CREAR-ALGO.md): hasta tu primera comprobación.
2. [Camino ligero](CAMINO-LIGERO.md): qué significa cada palabra del informe y qué hacer si algo falla.
3. [Fragua explicado sin jerga](PARA-NO-TECNICOS.md): qué hace por dentro y qué no hace.

## 1. Lo que necesitas

- Un ordenador con **Windows 10 u 11**. Todo lo medido lo está en Windows 11; en Windows 10 no consta ninguna prueba.
- Un **asistente de código** con tu cuenta, ya instalado: **Claude Code o Codex**, que son los dos para los que está pensada esta versión de prueba. Con otros (por ejemplo Gemini CLI) es experimental. Puede ser de pago; eso depende de su empresa.
- [Node.js](https://nodejs.org), gratuito, versión 20 o más nueva.

Para este recorrido Fragua no pide clave ni ningún otro programa, y es gratis. Lo que gastes hablando con tu asistente depende de tu plan: Fragua no lo cuenta ni lo limita.

**Dónde se escribe cada cosa.** Cada paso lo dice. **TERMINAL** es la ventana de PowerShell, donde se escriben órdenes. **CHAT** es la ventana de tu asistente, donde se escribe con tus palabras. Lo que es de una no funciona en la otra.

## 2. Instalar (una sola vez)

**Sin órdenes (Windows):** en GitHub, **Code** → **Download ZIP** → **Extraer todo**. Si dentro hay una carpeta `instalador`, lee su `LEEME.txt` (Windows avisará: no está firmado) y haz doble clic en **Instalar Fragua**. Hace este paso y el 3. No se ha probado con personas ni en un equipo recién instalado.

**Con la terminal.** Dónde: TERMINAL. Abre **PowerShell** (búscalo en el menú Inicio). Copia cada línea, pégala y pulsa Intro. Espera a que termine antes de la siguiente.

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema** (búscalo como `cmd` en el menú Inicio). No hace falta cambiar la seguridad de tu equipo.

Lo más corto. Si `npm view fragua version` responde con un número, está publicado:

```bash
npm install -g fragua@beta
```

Hoy instala la 5.0.0-beta.3, igual que el doble clic. Sirve para los cinco pasos. Lo marcado con **(beta.4)** llega con la versión siguiente, que está preparada y sin publicar.

El otro camino trae la versión que haya en el proyecto y pide [Git](https://git-scm.com), también gratuito:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd ..
```

**No borres la carpeta `FORGE` ni la muevas:** instalado así, Fragua funciona desde ella. Si una palabra no se entiende, mira el glosario: `docs/GLOSARIO.md`, en esa carpeta.

**Qué deberías ver:** varias líneas y, al final, la línea donde se escribe, sin la palabra «error». Para comprobarlo escribe `fragua --version`: responde con un número de versión. Si es `5.0.0-beta.1`, no sigas: tiene un problema de seguridad. Usa el primer camino.

## 3. Prepara una carpeta para tu página

**Dónde:** TERMINAL.

```bash
mkdir mi-pagina
cd mi-pagina
fragua init --integracion claude
```

Primero pregunta si quieres una página sencilla o un programa: escribe `1` (página) y pulsa Intro.

**Qué deberías ver:** una pantalla corta que empieza por «✓ Fragua instalado para Claude Code» y tus tres pasos. Una línea con `·` informa. `⚠` con «Qué hacer:» no es un fallo: te toca a ti. Tu salida variará.

Si tu asistente es Codex, escribe `codex` donde dice `claude`.

## 4. Pide la página

**Dónde:** CHAT de tu asistente. Abre tu asistente **dentro de esa carpeta**. Escribe la palabra de inicio: `/forge` en Claude Code, `$forge` en Codex. Después cuenta lo que quieres con tus palabras, por ejemplo:

> Quiero una página sencilla para mis alumnos con los horarios y un enlace a cada tarea.

**Qué deberías ver:** el asistente te hace preguntas y escribe los archivos de la página; al terminar hay un archivo `index.html` en la carpeta, que puedes abrir con doble clic para verla o, con la beta.4, con `fragua abrir` en la TERMINAL. Lo que responde depende del asistente y no se ha probado de principio a fin con ninguno: tu salida variará. Si te pide permiso para escribir archivos, léelo y decide tú.

## 5. Comprueba lo que tienes

**Dónde:** TERMINAL, en la carpeta de la página (o en el CHAT, diciéndole al asistente «comprueba el sitio»):

```bash
fragua comprobar-sitio
```

**Qué deberías ver:** un informe con dos partes. Tu salida variará según lo que tenga tu página:

- **Lo que comprobó el programa:** que la página tiene lo básico, que los enlaces llevan a archivos que existen, que las imágenes no pesan demasiado y que no hay contraseñas escritas dentro. Dice **PASA** o **FALLA**. Si falla, cada error explica cómo arreglarlo: pídele al asistente que lo haga y vuelve a comprobar.
- **Lo que tienes que mirar tú:** si se ve bien en un móvil, si los textos están bien y si puedes usar las imágenes.

Si lo automático está bien, la última línea dirá **PENDIENTE DE REVISIÓN HUMANA**. No es un error: significa que ahora te toca mirar. Con `fragua comprobar-sitio --responder` **(beta.4)** te explica cómo mirar cada cosa, te pregunta una por una y pide un solo código al final. «No» y «no lo sé» valen.

<!-- primer-resultado -->

**Ya tienes tu primer resultado:** una página en tu ordenador y un informe que separa lo que comprobó el programa de lo que te toca a ti.

## Cómo ponerla en internet

Fragua no publica la página: lo haces tú, en el servicio que elijas. Sirve cualquiera que admita **páginas estáticas** (archivos que solo se leen, sin programa detrás); algunos son gratuitos y piden una cuenta.

1. Termina el paso 5: sin errores y con las preguntas pendientes respondidas.
2. Mira que en la carpeta no haya nada privado. Lo que subas lo puede leer cualquiera.
3. Sube la página: el archivo `index.html`, con ese nombre y en la carpeta principal, y sus imágenes y estilos. La carpeta `.sdd/`, las de tu asistente (`.claude/`, `.agents/`, `.codex/`) y los archivos `CLAUDE.md` y `AGENTS.md` no son parte de la página: no los subas.
4. Abre la dirección que te dé el servicio, también en un móvil, y prueba los enlaces.

Si te pierdes en la web del servicio, díselo al asistente en el CHAT: di cuál elegiste y qué ves. No le des tu contraseña.

Para no subir de más, deja que Fragua prepare la carpeta y te diga los pasos **(beta.4)**. No publica nada:

```bash
fragua preparar-publicacion
```

## Si lo que quieres es un programa

Hazlo con alguien que programe: tiene que revisar lo hecho, y hay pasos que piden leer resultados técnicos. Tu parte son dos momentos:

- **Antes de construir,** `fragua aprobar spec` en la TERMINAL. Ves un resumen en lenguaje claro **(beta.4)**: qué se va a construir, qué no, qué tocará en tu equipo, cuánto puede gastar y qué quedará sin comprobar. Si algo no es lo que querías, pulsa Intro sin escribir nada: no se firma. Si más tarde falta un dato, lo das con `fragua resume --nota "tu dato"` **(beta.4)**.
- **Al terminar,** la lista de lo que pediste, en el apartado siguiente.

Construir gasta tu clave o el cupo de tu plan. Hay un tope, y antes ves una estimación **(beta.4)**; no es un precio.

## Saber si hace lo que pediste

**Dónde:** TERMINAL, dentro de la carpeta, cuando el asistente haya escrito una especificación **(beta.4)**:

```bash
fragua pedido
```

Sale cada cosa que pediste con su estado: comprobada, no cumple, míralo tú o sin comprobar. Con `fragua pedido --probar`, Fragua usa la página en tu Chrome o Edge, sin ventana y sin tus sesiones, y mira si cumple. Hace capturas y las deja en tu equipo.

## Acordar una cuenta antes de pedirla

**Dónde:** TERMINAL, dentro de la carpeta y **antes** de pedir el cambio. Sirve para precios, descuentos, notas o fechas de entrega contadas en días: todo lo que con un dato da siempre el mismo resultado.

```bash
fragua ejemplos anadir
```

Te pregunta la regla, dónde va a estar, un dato y qué tiene que salir. Si no sabes el archivo o la función, pregúntaselo a tu asistente. Al acabar te pide teclear un código: es tu firma. Cuando el cambio esté hecho, `fragua comprobar` dice si sale lo que acordaste.

## Volver a algo que funcionaba

**Dónde:** TERMINAL, dentro de la carpeta de tu página. Guarda un punto cuando algo te guste y vuelve a él si lo siguiente sale mal **(beta.4)**:

```bash
fragua versiones guardar "Con las fotos nuevas"
fragua versiones
fragua volver 1
```

`fragua volver` te enseña qué cambiará, guarda antes lo que tienes ahora y te pide un código. No hace falta saber Git.

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| PowerShell dice «la ejecución de scripts está deshabilitada en este sistema» | Windows no deja a PowerShell abrir esa orden tal cual | Escribe `fragua.cmd` en lugar de `fragua` y `npm.cmd` en lugar de `npm` |
| `fragua` «no se reconoce» | La ventana se abrió antes de instalar, o la instalación no terminó | Cierra PowerShell, ábrelo de nuevo y repite. Si sigue, repite el paso 2 con alguien que te ayude |
| «✗ Integración desconocida: "…". Las válidas son: claude, codex, …» | La palabra después de `--integracion` está mal escrita | Escribe `claude` o `codex` |
| El informe dice «Resultado: FALLA» y «Estado: CON ERRORES: corrige los errores antes de publicar.» | La página tiene un error que el programa sabe ver; cada uno trae una línea «Cómo arreglarlo» | Pídele al asistente que lo corrija y vuelve a comprobar |
| El asistente no reacciona a `/forge` o a `$forge` | No se abrió dentro de la carpeta del paso 3, o no ha vuelto a leerla | Ciérralo y ábrelo dentro de esa carpeta. Si tampoco, dile «usa la skill forge» |
| Escribes `/forge` en PowerShell y da error | Es una palabra para el CHAT del asistente, no para la TERMINAL | Escríbela en el asistente |

Si nada de esto lo explica, escribe `fragua doctor` en la TERMINAL y enseña lo que sale a quien te ayude.

## Para quitarlo

**Dónde:** TERMINAL, dentro de la carpeta de tu página:

```bash
fragua desinstalar              # solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

La primera línea no borra nada: enseña la lista. La segunda quita de la carpeta lo que Fragua instaló para tu asistente y deja lo que tú cambiaste. La tercera quita Fragua de tu ordenador. **No se quita:** tu página, la carpeta `.sdd/` (lo que Fragua anotó de tu proyecto), nada de tu asistente fuera de esa carpeta, ni ninguna clave. Si ya no quieres nada, borra después la carpeta de tu página y la carpeta `FORGE`. Solo se ha comprobado en Windows. Más detalle, para quien te ayude: `docs/DESINSTALAR.md` y el apartado 5, «Para quitarlo del proyecto», de `docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md`.

## Lo que Fragua no garantiza

- **No garantiza que la página esté bien** ni que se vea bien en tu móvil.
- **Nadie la aprueba:** el informe lo dice.
- **No la publica en internet** y no la borra.
- El asistente puede equivocarse. Lee lo que escribe antes de usarlo.

## Próximos pasos

1. Responder las preguntas pendientes del informe: [Camino ligero](CAMINO-LIGERO.md).
2. Qué hace Fragua por dentro y qué no hace: [Fragua explicado sin jerga](PARA-NO-TECNICOS.md).
3. Qué queda escrito en tu ordenador y cómo se borra: Datos y privacidad (`docs/DATOS-Y-PRIVACIDAD.md`).

¿Cómo te fue? Cuéntalo en el [formulario de opinión de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md): hace falta una cuenta gratuita de GitHub y lo que escribas lo puede leer cualquiera.

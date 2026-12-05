# Quiero crear algo

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder.

> Tipo: Tutorial
> Última revisión: 2026-12-03

Esta puerta es para ti si **no programas** y quieres una **página web sencilla**: para tus clases, tu negocio o una presentación. Hoy eso es lo que puedes crear con Fragua sin conocimientos técnicos. Para una aplicación con cuentas, datos guardados o pagos necesitas a alguien que programe.

**Antes de empezar, la verdad:** Fragua está en pruebas, y este camino **se prueba aparte**: la beta cerrada es para personas técnicas. Este recorrido **no se ha probado con personas** ni de principio a fin con un asistente real. La comprobación del final sí está probada, en Windows. La parte difícil es instalar: pide ayuda a alguien la primera vez.

## Tu ruta

1. [Esta página](QUIERO-CREAR-ALGO.md): hasta tu primera comprobación.
2. [Camino ligero](CAMINO-LIGERO.md): qué significa cada palabra del informe y qué hacer si algo falla.
3. [Fragua explicado sin jerga](PARA-NO-TECNICOS.md): qué hace por dentro y qué no hace.

## 1. Lo que necesitas

- Un ordenador con **Windows 10 u 11** (el único en el que se ha probado).
- Un **asistente de código** con tu cuenta, ya instalado: Claude Code, Codex o Gemini CLI. Puede ser de pago; eso depende de su empresa.
- Dos programas gratuitos: [Node.js](https://nodejs.org) (versión 20 o más nueva) y [Git](https://git-scm.com).

Para este recorrido Fragua no pide ninguna clave ni ningún otro programa.

## 2. Instalar (una sola vez)

Abre **PowerShell** (búscalo en el menú Inicio). Copia cada línea, pégala y pulsa Intro. Espera a que termine antes de la siguiente:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
```

Estos pasos instalan desde una copia del proyecto. Si `npm view fragua version` responde, puedes sustituirlos por la línea `npm install -g fragua@beta`.

## 3. Prepara una carpeta para tu página

```bash
cd ..
mkdir mi-pagina
cd mi-pagina
fragua init --integracion claude
```

Si tu asistente es Codex, escribe `codex` donde dice `claude`; si es Gemini CLI, escribe `gemini`.

## 4. Pide la página

Abre tu asistente **dentro de esa carpeta**. Escribe la palabra de inicio: `/forge` en Claude Code o en Gemini CLI, `$forge` en Codex. Después cuenta lo que quieres con tus palabras, por ejemplo:

> Quiero una página sencilla para mis alumnos con los horarios y un enlace a cada tarea.

El asistente te hará preguntas y escribirá los archivos de la página. Puedes abrir el archivo `index.html` con doble clic para verla.

## 5. Comprueba lo que tienes

Dile al asistente «comprueba el sitio», o hazlo tú en PowerShell, en la carpeta de la página:

```bash
fragua comprobar-sitio
```

Aparece un informe con dos partes:

- **Lo que comprobó el programa:** que la página tiene lo básico, que los enlaces llevan a archivos que existen, que las imágenes no pesan demasiado y que no hay contraseñas escritas dentro. Dice **PASA** o **FALLA**. Si falla, cada error explica cómo arreglarlo: pídele al asistente que lo haga y vuelve a comprobar.
- **Lo que tienes que mirar tú:** si se ve bien en un móvil, si los textos están bien y si puedes usar las imágenes.

Si lo automático está bien, la última línea dirá **PENDIENTE DE REVISIÓN HUMANA**. No es un error: significa que ahora te toca mirar.

<!-- primer-resultado -->

**Ya tienes tu primer resultado:** una página en tu ordenador y un informe que separa lo que comprobó el programa de lo que te toca a ti.

## Lo que Fragua no garantiza

- **No garantiza que la página esté bien** ni que se vea bien en tu móvil.
- **Nadie la aprueba:** el informe lo dice.
- **No la publica en internet** y no la borra.
- El asistente puede equivocarse. Lee lo que escribe antes de usarlo.

Para seguir, el segundo paso de [tu ruta](#tu-ruta) explica cómo responder las preguntas pendientes del informe.

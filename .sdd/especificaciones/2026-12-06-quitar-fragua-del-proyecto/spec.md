# Especificación: quitar Fragua de un proyecto sin perder lo propio

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: auditoría del 2026-12-05, informe 4 (facilidad y comunidad), hallazgo I6; plan de cambios C1-06 y C2-06.
> Relacionada con: spec `2026-12-05-aviso-de-restos-retirados` (reconocer lo que Fragua instaló y no borrarlo sin que se pida)

## 1. Contexto y motivación

Instalar Fragua en un proyecto deja decenas de archivos y entradas en la configuración de cada herramienta, y la guía de equipo pide mantener fuera del control de versiones algunos archivos locales, pero la instalación no lo hace: cada persona tiene que acordarse, y a una persona del equipo se le puede subir por error el registro de aprobaciones de otra. Tampoco hay forma de deshacer la instalación: la orden `fragua uninstall` no existe y «Para quitarlo» solo cubre el paquete global. Quien prueba Fragua en un repositorio y decide no seguir tiene que borrar a mano, sin lista, y con el riesgo de borrar algo suyo o de dejar un hook apuntando a un guardián que ya no existe.

## 2. Objetivo

1. Tras instalar, el control de versiones ignora los archivos locales de cada persona, sin tocar lo que la persona escribió.
2. Una orden quita Fragua de un proyecto en dos pasos: primero enseña qué borraría y qué dejaría, y solo con una confirmación explícita lo borra. Borra solo lo que Fragua creó y reconoce como suyo, y nunca toca la carpeta `.sdd/`.

## 3. Requisitos y criterios de aceptación

### 3.1 Archivos locales fuera del control de versiones

- **CA-001-01** Tras instalar en un proyecto con control de versiones, el control de versiones reconoce como ignorados: el registro de aprobaciones (`.sdd/aprobaciones.jsonl`), el registro de eventos (`.sdd/events.jsonl`), el estado de sesiones del motor (`.sdd/motor/`), la memoria de máquina (`.sdd/memoria/indice.jsonl` y `.sdd/memoria/memoria.db` con sus archivos auxiliares), el registro de consumo (`.sdd/observabilidad/`) y el índice semántico (`.sdd/indice/`).
- **CA-001-02** Instalar de nuevo no cambia el archivo de exclusiones ni una línea.
- **CA-001-03** Las líneas que la persona escribió no se modifican, no se reordenan ni se duplican; si la persona ya ignora uno de esos archivos, no se le añade otra vez.
- **CA-001-04** No se ignora nada que deba compartirse: las especificaciones, las decisiones, la configuración (`.sdd/sdd.config.yaml`) y la constitución siguen sin ignorar.
- **CA-001-05** Las líneas que añade Fragua van juntas bajo un encabezado reconocible, y el fin de línea del archivo (LF o CRLF) se conserva.
- **CA-001-06** Instalar para la carpeta personal (`--global`) no escribe el archivo de exclusiones de ningún proyecto.

### 3.2 La orden para quitar Fragua

- **CA-002-01** Sin confirmación, la orden solo muestra: lo que borraría, lo que editaría (quitando solo lo de Fragua) y lo que dejaría con su motivo. No cambia ningún archivo y sale con 0.
- **CA-002-02** Con la confirmación explícita (`--confirmar`), borra lo mostrado. Tras instalar en un proyecto limpio y quitar con confirmación, el árbol de archivos queda como antes de instalar, salvo `.sdd/`.
- **CA-002-03** La carpeta `.sdd/` (especificaciones, memoria, decisiones, configuración y todo lo demás) nunca se borra ni se edita, con o sin confirmación.
- **CA-002-04** Un hook o un servidor de herramientas que la persona tenía en la misma configuración que Fragua sobrevive: solo se quita la entrada que Fragua escribió y el archivo conserva el resto.
- **CA-002-05** Un hook cuya orden no es exactamente una que Fragua escribe no se quita, aunque nombre al guardián.
- **CA-002-06** Un archivo que Fragua habría escrito pero que la persona cambió, o que ya existía con el mismo nombre y otro contenido, se deja intacto y se lista con ese motivo.
- **CA-002-07** En los archivos de instrucciones (`AGENTS.md`, `CLAUDE.md` y los de otras herramientas) se quita la sección o el archivo solo si coincide con lo que Fragua escribiría; lo que la persona añadió se conserva.
- **CA-002-08** De los archivos de exclusiones del control de versiones solo se quitan las líneas que añadió Fragua; si el archivo queda vacío, se borra.
- **CA-002-09** La orden solo trabaja en el proyecto actual: no toca la configuración personal, los permisos de ninguna herramienta ni la clave local de aprobaciones.
- **CA-002-10** Un enlace simbólico o una unión no se sigue ni se borra: se deja y se lista.
- **CA-002-11** La orden no ejecuta nada del proyecto ni la copia del guardián.
- **CA-002-12** En un proyecto sin Fragua instalada dice que no hay nada que quitar, no escribe nada y sale con 0.
- **CA-002-13** Repetir la orden con confirmación después de quitar dice que no queda nada que quitar.
- **CA-002-14** Si no puede preparar lo que necesita para reconocer lo suyo, se detiene sin borrar nada y sale con 1.

## 4. Límites conocidos

- Reconoce lo suyo comparando con lo que escribe la versión instalada del paquete. Lo escrito por una versión anterior y distinto de lo de hoy se deja y se lista: actualizar antes (`fragua update`) lo deja reconocible.
- No desinstala el paquete global (`npm uninstall -g`), y no quita lo instalado en la carpeta personal.
- No prueba ninguna herramienta de código real: lo probado es el efecto sobre los archivos.

## 5. Fuera de alcance

Quitar la carpeta `.sdd/`, restaurar el estado exacto anterior de un archivo que la persona tenía antes de instalar, quitar solo una herramienta de varias, y deshacer instalaciones hechas con `--global`.

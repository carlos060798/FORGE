---
id: 2026-11-29-instalacion-y-primer-paso-2a
titulo: "Instalación y primer paso, subtrabajo 2A: settings.json previo, instalación incompleta y perfil"
tamano: pequeño  # micro | pequeño | mediano | grande
estado: borrador  # sin aprobar
creada: 2026-11-29
actualizada: 2026-11-29
autor: humano
constitucion_version: 1.1.0
etiquetas: [instalacion, guardian, fase-2a]
---

# Especificación: instalación y primer paso (2A)

> **Estado: borrador, sin aprobar.** La aprobación es del dueño del proyecto; ningún agente la marca. Parte de la Fase 2 del plan de cierre (informe general 2026-11-28, sección 3.4).

## 1. Contexto y motivación

Hoy `fragua init` en un proyecto que ya tiene `.claude/settings.json` no lo toca y solo avisa «revisa manualmente»: el guardián queda sin registrar y el instalador termina diciendo «FORGE instalado» con código 0. Además la plantilla de settings trae permisos de desarrollo del propio repositorio, `update` puede tomar por «completo» una instalación que solo tiene un comando propio de la persona, y la lectura de la configuración guardada pierde la integración si el archivo tiene fin de línea CRLF.

## 2. Objetivo

Que tras `init` el guardián quede registrado aunque ya existiera un `settings.json` válido, y que, si no se pudo registrar, el instalador lo diga y salga con código distinto de 0 en lugar de anunciar éxito.

## 3. Criterios de aceptación

- **CA-I01** Fusionar un `settings.json` existente con la plantilla añade los hooks de la plantilla que falten (guardián, memoria de agentes, convenciones, gestor de contexto) en su evento, sin duplicar los que ya estén.
- **CA-I02** La fusión conserva intactas `permissions` y todas las demás claves y hooks de la persona.
- **CA-I03** La fusión es idempotente: aplicarla dos veces da el mismo texto que aplicarla una.
- **CA-I04** Si el JSON existente no se puede leer, no se modifica el archivo y se avisa; la instalación se declara incompleta.
- **CA-I05** Un `settings.json` existente que no es un objeto, o cuyo `hooks` o evento no tiene la forma esperada, no se toca y se trata como CA-I04.
- **CA-I06** Si el guardián no quedó registrado al terminar, el instalador imprime «INSTALACIÓN INCOMPLETA: el guardián no quedó registrado», no imprime el banner «instalado» y sale con el código `CODIGO_SALIDA_INSTALACION_INCOMPLETA` (propuesta: 3; el valor definitivo es del dueño).
- **CA-I07** La plantilla de settings que se instala no contiene permisos de desarrollo del propio repositorio (`node --test tests/…`, `WebFetch(domain:arxiv.org)`).
- **CA-I08** `update` solo deduce perfil «completo» cuando hay comandos que existen en el catálogo del plugin y no son del perfil esencial; un comando propio de la persona no cuenta. Nunca se baja de perfil sin `--perfil` explícito.
- **CA-I09** La integración y el perfil guardados en `.sdd/sdd.config.yaml` se leen igual con fin de línea CRLF.
- **CA-I10** (opcional, NO HECHO) Anclar los hooks de memoria, convenciones y contexto a `$CLAUDE_PROJECT_DIR`. Se descartó: la prueba `guardian-cierre-c07` (CA-001-05) fija que esos hooks conservan la ruta relativa y su fallo no bloqueante, y no se pudo probar en un Claude Code real. Decisión del dueño.

## 4. Fuera de alcance

Ayuda `--help`, `ui`, `config`, `export` (2B); comandos y esquemas (2C); `doctor` (2D).

# Especificación: publicar con procedencia, y que la publicación no dependa de la memoria de nadie

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: fases F0 (trinquete de tipos) y F3 (infraestructura de publicación) del plan de la beta pública, aprobado por el dueño en conversación el 2026-12-04.
> Sustituye el criterio CA-004-01 de la spec `2026-12-02-higiene-proyecto-abierto` en lo que decía que el flujo de publicación no existía.

## 1. Contexto y motivación

El proyecto va a publicarse por primera vez. La publicación era una lista de pasos escrita a mano, con afirmaciones que no se podían sostener, sin nada que dijera de dónde sale el paquete que alguien descarga, y sin análisis automático de lo que entra. Además, la comprobación de tipos estricta no existe y nada impide que el código empeore en ese frente mientras se corrige por partes.

## 2. Objetivo

Quien descargue el paquete puede saber de qué confirmación y de qué proceso sale, a partir de la publicación automatizada. El dueño tiene una secuencia exacta de lo que hace él, y nada se publica sin que él lo lance. La deuda de tipos solo puede bajar.

## 3. Requisitos y criterios de aceptación

### Requisito 001: la deuda de tipos solo baja

- **CA-001-01** Hay una comprobación estricta del código del motor que compara los errores de cada archivo con una línea base guardada en el repositorio, y falla si un archivo tiene más que en ella o si un archivo que no figura trae alguno.
- **CA-001-02** La línea base se puede volver a escribir solo cuando ningún archivo empeora.
- **CA-001-03** Si la comprobación no se puede ejecutar o su resultado no se entiende, falla; nunca termina bien por no haber mirado.
- **CA-001-04** Hay una orden para ejecutarla, la integración continua la ejecuta y la línea base guardada es la del árbol que se entrega.

### Requisito 002: flujos automatizados con lo mínimo

- **CA-002-01** Toda pieza de terceros que usa un flujo queda fijada por el identificador completo de su confirmación, con la versión anotada al lado.
- **CA-002-02** Cada flujo declara permisos de solo lectura por defecto; un permiso de escritura solo lo tiene el trabajo que lo necesita.
- **CA-002-03** El código y sus dependencias se analizan: de forma periódica y en cada solicitud de cambio hacia la línea principal; las dependencias nuevas con fallos conocidos de gravedad media o mayor se rechazan; las actualizaciones se proponen solas.

### Requisito 003: publicar

- **CA-003-01** Publicar solo ocurre si una persona lo lanza a mano; el paso que puede publicar espera la aprobación del entorno protegido y no ejecuta el código del proyecto ni instala dependencias.
- **CA-003-02** Antes de publicar se comprueba que lo que se publica es la confirmación etiquetada con la versión declarada, que no hay cambios sin confirmar y que las pruebas pasan.
- **CA-003-03** Una versión preliminar nunca se publica como la estable, ni al revés sin pedirlo.
- **CA-003-04** Lo publicado lleva su origen firmado, sin una credencial de larga vida guardada en el repositorio, y deja guardadas las sumas y la lista de componentes.
- **CA-003-05** El paquete declara dónde se reportan los fallos y cómo se publica, sin impedir que el dueño publique desde su equipo.
- **CA-003-06** La lista de publicación dice la verdad sobre lo que ocurre con la versión que se instala por defecto en la primera publicación, y da la secuencia de lo que hace el dueño.

### Requisito 004: lo que sale fuera

- **CA-004-01** Ni el paquete ni la copia pública llevan rutas de la carpeta personal de nadie ni credenciales.
- **CA-004-02** La copia pública no lleva informes internos.

## 4. Fuera de alcance

Publicar, subir ramas, crear etiquetas o cambiar la configuración del repositorio alojado: lo hace el dueño. Corregir la deuda de tipos. Cambiar los correos que figuran en los manifiestos del complemento.

## 5. Riesgos

El flujo de publicación no se puede probar sin subirlo y sin que el paquete exista en el registro: lo que aquí se comprueba es la forma de los archivos y el guion de comprobaciones. La primera publicación, hecha desde el equipo del dueño, no lleva procedencia.

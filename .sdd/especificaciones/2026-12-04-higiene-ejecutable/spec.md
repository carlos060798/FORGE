# Especificación: higiene ejecutable sin dependencias nuevas ni publicación (D-06)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: plan maestro del 2026-12-02, brecha D-06; spec `2026-12-02-higiene-proyecto-abierto`; ADR-46 y ADR-34 (linter y formateador, en propuesta); ADR-60 (esta especificación, en propuesta)

## 1. Contexto y motivación

La higiene quedó descrita pero casi nada se puede ejecutar: no hay ninguna comprobación automática de estilo, el umbral de cobertura es una orden larga copiada en un documento y no hay manera de comprobar que un paquete preparado es el que alguien firmó.

## 2. Objetivo

Tres órdenes que funcionan hoy con lo que el proyecto ya tiene: comprobar el estilo y los errores corrientes, medir la cobertura contra el umbral provisional y preparar y comprobar un paquete con sus sumas y su firma. Nada se publica y nada bloquea la integración continua mientras el dueño no decida.

## 3. Decisiones y límites

- **Sin dependencias nuevas.** La herramienta de estilo y formato de terceros sigue propuesta y sin instalar.
- La comprobación de estilo cubre pocas reglas, elegidas porque el árbol ya las cumple casi todas; no es un linter completo ni un formateador de código.
- Arreglar solo toca blancos al final, salto final y marca de orden de bytes.
- El umbral sigue **provisional**. Si el entorno no admite umbrales, la orden lo dice y falla; no mide sin umbral en silencio.
- **Firmar es del dueño**: aquí se preparan las sumas y se comprueba una firma. No se crea ni se guarda ninguna clave del proyecto, ni se publica, ni se crea un flujo de publicación.

## 4. Requisitos y criterios de aceptación

### Requisito 001: estilo

- **CA-001-01** Hay una orden que comprueba el árbol y sale con error nombrando archivo, línea y regla cuando algo incumple; con el árbol actual sale sin hallazgos.
- **CA-001-02** El modo de arreglo corrige solo blancos al final, salto final y marca de orden de bytes, y conserva el tipo de fin de línea.
- **CA-001-03** Hay una configuración de editor compartida coherente con esas reglas.
- **CA-001-04** No se añade ninguna dependencia, y la decisión está escrita como propuesta.

### Requisito 002: cobertura

- **CA-002-01** Una orden ejecuta las pruebas midiendo cobertura con el umbral provisional, y sale con error si no se alcanza.
- **CA-002-02** El umbral de la orden es el que publica el documento de cobertura.

### Requisito 003: paquete verificable

- **CA-003-01** Preparar deja el paquete, sus sumas y un manifiesto con versión y confirmación de origen, en una carpeta indicada, sin publicar.
- **CA-003-02** Comprobar detecta un paquete alterado.
- **CA-003-03** Con una firma válida de un firmante autorizado la comprobación lo dice; si se exige firma y falta o no vale, falla.
- **CA-003-04** Las versiones declaradas en los distintos manifiestos coinciden, o preparar falla.

## 5. Fuera de alcance

Instalar la herramienta de estilo propuesta; añadir trabajos a la integración continua; publicar; firmar con una clave real.

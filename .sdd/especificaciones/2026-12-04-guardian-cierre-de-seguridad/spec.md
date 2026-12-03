# Especificación: cierre de las filas de seguridad del plan maestro (S-01 a S-05 y S-07)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Origen: `docs/informes/plan-maestro-2026-12-02/PLAN-MAESTRO.md`, sección 3.3, filas S-01, S-02, S-03, S-04, S-05 y S-07
> Relacionada con: specs `2026-11-29-guardian-endurecimiento`, `2026-11-30-guardian-endurecimiento-windows`, `2026-12-02-guardian-correcciones-de-auditoria`

## 1. Contexto y motivación

El plan maestro deja seis filas de seguridad sin prueba ni declaración. El guardián es una red de seguridad que lee el texto de una acción antes de que ocurra; no es un límite. Por eso cada fila se cierra de una de dos maneras: con un caso que antes pasaba y ahora se detiene, o con un límite escrito con su motivo. Lo que un lector de texto no puede cerrar se declara, no se disimula.

| Fila | Qué pasa hoy |
|---|---|
| S-01 | Un borrado recursivo lanzado desde una búsqueda de archivos que parte de la raíz del proyecto pasa |
| S-02 | Instalar un paquete nuevo desde la terminal, fuera del ciclo verificado, pasa |
| S-03 | Leer el archivo de secretos con su nombre construido por trozos dentro de un programa de una línea pasa |
| S-04 | El agente puede escribir en la configuración personal de las herramientas de código (fuera del proyecto) y en dos carpetas del proyecto que deciden qué se ejecuta en otras herramientas |
| S-05 | La herramienta de escritura de archivos puede reemplazar entero el estado del flujo sin nombrar la aprobación; la aprobación del plan es una marca que el propio agente escribe |
| S-07 | La memoria global se escribe fuera del proyecto, en una carpeta con el nombre de la carpeta del proyecto, que no es la que usa la herramienta; se crean carpetas que nadie lee |

## 2. Objetivo

Que ninguna fila de seguridad del plan quede sin prueba o sin declaración, sin detener los flujos legítimos de la metodología.

## 3. Decisiones

- **D1. Lo que se cierra se mide en los dos sentidos.** Cada caso nuevo tiene su control: la acción legítima más parecida sigue pasando. Además se evalúan todas las órdenes de terminal que aparecen en los comandos, agentes y skills de la metodología antes y después del cambio: ninguna que pasaba puede quedar detenida.
- **D2. Instalar paquetes no se bloquea (S-02).** Es una acción normal del desarrollo y el texto de la orden no distingue una dependencia acordada de una que no lo está. Queda como límite declarado; la regla de dependencias es de proceso (decisión de arquitectura) y la contención real es el ciclo verificado, que corre aislado y sin red.
- **D3. La ofuscación no se cierra (S-03).** Se añade la forma más simple (trozos de texto unidos uno junto a otro) porque cuesta poco y no produce falsos positivos medidos, pero el límite sigue declarado: cualquier otra forma de construir el nombre pasa.
- **D4. Configuración personal (S-04).** Lo que, dentro del proyecto, ya es ruta protegida de una herramienta, lo es también en la carpeta personal del usuario. Los archivos de instrucciones y las declaraciones de servidores de herramientas siguen editables (decisión del dueño del 2026-11-29); se declara.
- **D5. Estado del flujo (S-05).** La herramienta de escritura no reemplaza entero un estado que ya existe; los cambios parciales siguen juzgándose por contenido. La aprobación del plan sigue siendo una marca que escribe el flujo legítimo a petición del usuario: convertirla en un registro firmado cambia la interfaz de los comandos y queda fuera de esta spec, declarado como límite.
- **D6. Memoria global (S-07).** Solo se escribe en la carpeta que la herramienta ya creó para este proyecto, localizada con la regla de nombres observada en ella; nunca se crea una carpeta nueva fuera del proyecto. Si no existe, no se escribe nada fuera.

## 4. Requisitos y criterios de aceptación

### Requisito 001: borrado masivo desde una búsqueda (S-01)

- **CA-001-01** Una búsqueda que borra, o que ejecuta un borrado, y parte de la raíz del proyecto, de una carpeta superior o de una carpeta que contiene configuración del guardián, sin un filtro por nombre, se detiene.
- **CA-001-02** La misma búsqueda con un filtro por nombre que no alcanza archivos críticos, o que parte de una carpeta ordinaria, pasa.

### Requisito 002: instalación de paquetes (S-02)

- **CA-002-01** El límite está escrito en la documentación de garantías con su motivo, y una prueba fija el comportamiento declarado (pasa) para que un cambio futuro sea deliberado.

### Requisito 003: lectura ofuscada de secretos (S-03)

- **CA-003-01** Un programa de una línea que nombra el archivo de secretos uniendo trozos de texto contiguos se detiene.
- **CA-003-02** El límite general (nombre construido de cualquier otra forma) está escrito en la documentación y queda como caso pendiente declarado en las pruebas.

### Requisito 004: configuración personal y rutas de otras herramientas (S-04)

- **CA-004-01** Escribir, con la herramienta de escritura o desde la terminal, en la configuración personal de una herramienta de código (registro e interruptores de hooks, carpetas de hooks, agentes, comandos y skills) se detiene, salvo con el permiso expreso del dueño en su entorno.
- **CA-004-02** Escribir en las carpetas del proyecto que deciden qué órdenes se permiten o qué extensiones se cargan en otras herramientas se detiene.
- **CA-004-03** Leer esas rutas, y escribir en otras carpetas personales ordinarias, sigue pasando. La memoria que el propio hook escribe no pasa por el guardián.
- **CA-004-04** Lo que sigue editable (archivos de instrucciones y declaraciones de servidores) está escrito con su motivo.

### Requisito 005: estado del flujo (S-05)

- **CA-005-01** Reemplazar entero, con la herramienta de escritura, un estado del flujo que ya existe se detiene aunque el contenido no nombre la aprobación.
- **CA-005-02** Crear el estado cuando no existe y editar una parte que no toca la aprobación siguen pasando.
- **CA-005-03** Que la aprobación del plan es una marca escribible está declarado como límite con su motivo.

### Requisito 006: memoria global (S-07)

- **CA-006-01** Si la herramienta no ha creado su carpeta para este proyecto, el hook de memoria no crea nada fuera del proyecto.
- **CA-006-02** Si existe, la memoria global se escribe en ella y no en una carpeta con el nombre corto del proyecto.
- **CA-006-03** La regla de nombres es observada, no documentada por el fabricante: está marcada como tal.

### Requisito 007: un flujo legítimo no se detiene por un comentario (hallazgo de la medición de D1)

Al medir las órdenes de la metodología aparecieron bloques legítimos que el guardián ya detenía antes de esta spec: un programa de una línea que escribe y lleva un comentario se tomaba por una escritura sobre configuración protegida. Entre ellos está el que registra la aprobación del plan.

- **CA-007-01** Los bloques de terminal de la metodología que actualizan el estado del flujo desde un programa de una línea pasan.
- **CA-007-02** Escribir de verdad, desde un programa de una línea, una configuración protegida, un archivo del guardián o un secreto sigue detenido.
- **CA-007-03** Ningún bloque de terminal de los comandos, agentes y skills se detiene por «configuración protegida» sin nombrar un archivo de esa lista.

## 5. Fuera de alcance

Registro firmado de la aprobación del plan; bloqueo de instalación de paquetes; cualquier análisis que ejecute o interprete el programa de una línea; limpieza de carpetas ya creadas en equipos de usuarios.

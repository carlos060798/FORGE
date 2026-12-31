# Especificación: un resultado útil sin Docker

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con herramientas para programadores, brecha 4.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen.

## 1. Contexto y motivación

`fragua comprobar` sin Docker salía con 4 y no decía nada del cambio. Muchos equipos no pueden instalar Docker.

## 2. Requisitos y criterios de aceptación

### RF-001 Un veredicto, sin aparentar aislamiento

- **CA-001-01** Con `--sin-aislar` se ejecutan las mismas pasadas (con el cambio, sin él y con errores puestos a propósito) y se dan los mismos veredictos, avisos graves y códigos de salida.
- **CA-001-02** El título empieza por «SIN AISLAR» y la garantía de aislamiento sale NO en pantalla, en `--json` (`sinAislar`) y en el registro.
- **CA-001-03** Sin la opción, el código sigue siendo 4 y el mensaje la nombra diciendo lo que supone.

### RF-002 La elige una persona

- **CA-002-01** Antes de ejecutar nada se avisa de que el código corre con los permisos de la persona, con acceso a sus archivos y a la red, y se pide un código en su terminal.
- **CA-002-02** Un agente, la integración continua, una orden sin terminal o un código mal tecleado no ejecutan nada.
- **CA-002-03** Un agente puede solo si la especificación aprobada y vigente ya dice `pruebas_en: equipo`.
- **CA-002-04** Con `sandbox.requerido: true` no se puede de ninguna manera.
- **CA-002-05** Nunca se activa sola ni sustituye a Docker cuando falla. `verificar` no la tiene.

### RF-003 Sobre una copia, con límites y sin restos

- **CA-003-01** El proyecto y sus dependencias instaladas no cambian, y las claves que se reconocen por el nombre no llegan a las pruebas.
- **CA-003-02** Si faltan las dependencias se dice; no se cuenta como que las pruebas fallan.
- **CA-003-03** Un paquete de un repositorio con varios usa el código de la copia.
- **CA-003-04** Una prueba que no termina se corta con los procesos que lanzó.
- **CA-003-05** Si Fragua muere de golpe, los procesos se cierran y la siguiente comprobación borra la copia.
- **CA-003-06** Al interrumpirla, la copia se borra antes de salir.
- **CA-003-07** Con más procesos de los permitidos no hay éxito. Si el tope no se puede poner, se avisa.

## 3. Decisiones

- **La confirmación es en cada ejecución.** Recordarla convertiría una excepción en la costumbre.
- **El aislamiento del sistema (`aislado-so`) no se usa por su cuenta.** Está sin probar de punta a punta; quien lo quiera lo elige con `sandbox.runtime`.
- **Se usan las dependencias ya instaladas**, con enlaces y no con una copia. Instalar otra vez ejecutaría guiones de terceros sin aislar.

## 4. Fuera de alcance

- Impedir que código dañino haga daño: sin contenedor no se puede.
- Limitar la memoria o el disco.

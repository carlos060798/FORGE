# El veredicto de Fragua en las solicitudes de cambio

> Tipo: Guía
> Última revisión: 2026-12-02. Spec `.sdd/especificaciones/2026-12-04-veredicto-en-solicitudes-de-cambio/` (borrador), ADR-63 (propuesta).

> **Estado: el flujo no se ha ejecutado nunca en GitHub Actions.** Está comprobado en local el guion que da el veredicto (con un Docker falso y con Docker real en Windows) y la forma del archivo de flujo. Hasta que se suba y se llame desde un repositorio, trátalo como no verificado.

## Qué es

Un flujo reutilizable de GitHub Actions, `.github/workflows/verificar-reutilizable.yml`, que ejecuta `fragua verificar` sobre el código de una solicitud de cambio: las pruebas del proyecto, en un contenedor sin red, sin privilegios y con límites. No llama a ningún modelo, no usa claves y solo pide permiso de lectura. Da igual quién escribió el cambio: cualquier agente de código o una persona.

## Cómo se usa

En el repositorio que quiere el veredicto, crea `.github/workflows/veredicto.yml`. Sustituye `<COMMIT>` en **los dos sitios** por el mismo commit completo de Fragua (40 caracteres), uno que ya contenga este flujo:

```yaml
name: Veredicto de Fragua

on:
  pull_request:

permissions:
  contents: read

jobs:
  veredicto:
    uses: carlos060798/FORGE/.github/workflows/verificar-reutilizable.yml@<COMMIT>
    with:
      fragua-ref: <COMMIT>
      # directorio: .
      # comando: npm test
      # mutacion-minima: "0.6"
```

| Entrada | Obligatoria | Qué hace |
|---|---|---|
| `fragua-ref` | sí | Commit completo de Fragua que juzga. Una rama o una etiqueta se rechazan |
| `fragua-repositorio` | no | Repositorio de Fragua (por defecto `carlos060798/FORGE`). Debe poder leerse con el permiso del propio trabajo |
| `directorio` | no | Carpeta a verificar, relativa a la raíz. Fuera del proyecto, también por un enlace, se rechaza |
| `comando` | no | Orden de pruebas, si no vale la detectada. Sin intérprete de órdenes: no admite `&&`, `\|`, `;` ni redirecciones |
| `mutacion-minima` | no | Entre 0 y 1. Exige que las pruebas detecten esa proporción de cambios deliberados en lo que la solicitud añade o modifica. Solo en `pull_request`; fuera de ella se rechaza. Una medición no concluyente (por ejemplo, un cambio solo de documentos) cuenta como fallo |
| `minutos` | no | Tiempo máximo del trabajo (por defecto 20) |

Salidas: `veredicto` (`pasa`, `falla`, `sin_pruebas`, `infraestructura`) y `codigo` (0, 1 o 4). El trabajo solo termina en verde con `pasa`. El resumen de la ejecución muestra el motivo y la salida de las pruebas (acotada y redactada), y el artefacto `veredicto-fragua` guarda el resultado en JSON, con la forma de `fragua verificar --json`.

Para que el veredicto impida fusionar, márcalo como comprobación obligatoria en la protección de la rama.

## Qué demuestra y qué no

Demuestra que **las pruebas que trae la solicitud** terminaron bien al ejecutarlas en el contenedor aislado, y que pasan las [puertas de calidad](puertas-de-calidad.md) que el proyecto declare.

No demuestra:

- **Que las pruebas sirvan.** Una solicitud puede debilitar sus propias pruebas, cambiar la orden de pruebas, quitar una puerta o cambiar el flujo que la llama. Protege `.github/`, la configuración de pruebas y `.sdd/sdd.config.yaml` con propietarios de código y revisión obligatoria. `mutacion-minima` sube la exigencia sobre lo cambiado, pero no la garantiza.
- **Que el cambio haga lo pedido**, ni que sea seguro. No revisa el código.
- **Nada contra un código escrito para engañar** al ejecutor de pruebas desde dentro: el código de la solicitud y sus pruebas comparten proceso. Lo que el aislamiento protege es la máquina que ejecuta, no la verdad del veredicto.

## Seguridad

- Usa el disparador `pull_request`. No lo llames desde `pull_request_target` ni le pases secretos: ese disparador da al código ajeno el contexto del repositorio de destino.
- En el ejecutor solo se instala Fragua (`npm ci --omit=dev --ignore-scripts`). Las dependencias del proyecto se instalan dentro de la imagen aislada, con las reglas de [ciclo-verificado.md](ciclo-verificado.md); esa preparación usa red.
- Las entradas llegan al guion por variables de entorno, nunca pegadas dentro de una orden.
- La salida de las pruebas se imprime con las órdenes del ejecutor desactivadas y en el resumen va dentro de un bloque literal.

## Límites conocidos

- Solo GitHub Actions, en `ubuntu-latest`.
- Lenguajes: los que `fragua verificar` reconoce (JavaScript y TypeScript, Python, Go y Rust).
- Fragua no está publicado como paquete: el flujo copia su repositorio en el commit pedido. El commit se escribe dos veces porque el flujo no deduce por sí mismo con qué commit se le llamó.
- La imagen base se descarga y la imagen de dependencias se construye en cada ejecución: no hay caché entre ejecuciones.
- Sin comprobar: la ejecución real del flujo en GitHub, la llamada desde otro repositorio, una solicitud desde una bifurcación y el tiempo que tarda.

## Probarlo en local

El mismo guion que lanza el flujo:

```
VEREDICTO_PROYECTO=/ruta/al/proyecto node scripts/verificar-en-ci.mjs
```

En PowerShell: `$env:VEREDICTO_PROYECTO="C:\ruta"; node scripts/verificar-en-ci.mjs`. Pruebas: `node --test tests/verificar-en-ci.test.js` (con `FORGE_TEST_DOCKER=1` incluye la de Docker real).

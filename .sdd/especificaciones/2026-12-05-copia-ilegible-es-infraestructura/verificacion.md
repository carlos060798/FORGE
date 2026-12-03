# Verificación: copia de trabajo ilegible en el aislamiento es infraestructura (E-03)

> Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/fix-seguridad`
> Prueba: `tests/sandbox-copia-ilegible.test.js` (en rojo en su propio commit, antes del código). Con `FORGE_TEST_DOCKER=1`, contra Docker Desktop 29.7.2 en este equipo (Windows).

## Reproducción

Con Docker real, una copia montada bajo 18 carpetas más y el usuario sin privilegios: `npm test` sale con 251 y `EIO: i/o error, open '/deps/work/package.json'`; dentro del contenedor ya falla el listado de `/deps/work` (también con el montaje de solo lectura). Antes del cambio el resultado era `infraError: false`, código 251: «las pruebas no pasan».

## Criterio a criterio

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001 sonda que no lee → infraestructura con la causa | Hecho | «CA-001» (guionizado) y «E-03 con Docker real»: `ok=false infraError=true codigo=251` |
| CA-002 sonda que lee → fallo de pruebas sin cambios | Hecho | «CA-002» y el control con Docker real en una ruta corta (`clasificar` → `fail`) |
| CA-003 pruebas que pasan → sin sonda; una sonda buena no se repite en la sesión | Hecho | «CA-003» (dos pruebas) |
| CA-004 mismo aislamiento, sin escribir | Hecho | «CA-004»: red, usuario, capacidades, límites, IPC iguales; raíz de solo lectura y montaje `readonly` |
| CA-005 sonda que no arranca u otro código → se conserva el resultado | Hecho | «CA-005»: `null`, 127 y 1 |

## Cambios en pruebas existentes

- `tests/sandbox-politica.test.js` y `tests/puertas-verificar.test.js` contaban todos los contenedores lanzados; ahora la sonda (nombre con `-sonda`) aparece tras unas pruebas que fallan. La primera la incluye en la lista esperada; la segunda la excluye del recuento de puertas. Ninguna aserción se relajó en lo que comprobaba (puertas no ejecutadas, copia borrada, nombres distintos).

## Lo no verificado

- Solo se reprodujo en este equipo (Windows, Docker Desktop). En Linux o macOS no se ha visto el EIO; la sonda solo corre si las pruebas fallan.
- La causa exacta en Docker Desktop no está documentada por su fabricante: el mensaje dice «suele deberse», no lo afirma.
- No se ejecutó la demostración completa de la auditoría (`scripts/demostracion.mjs`) en ruta profunda; con este cambio el ciclo debería detenerse por infraestructura en vez de gastar iteraciones (el router ya trata `infraError` como `infra_error`).

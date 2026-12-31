# Cadena de evidencia

> Tipo: Referencia
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: campos del bloque, versión del contrato, comprobación de la cadena e informe de entrega

`fragua verificar --registrar` guarda cada verificación en `.sdd/verificaciones/<id>.json`. Desde esta fase, cada archivo lleva un bloque `evidencia` que lo **encadena** con el anterior y, si hay clave local, lo **firma**. Sirve para que alterar, borrar o reordenar informes ya guardados se note. No es una prueba de que lo que dice el informe sea cierto.

## Qué lleva el bloque `evidencia`

| Campo | Contenido |
|---|---|
| `fragua` | versión de Fragua que escribió el informe |
| `spec` | `{ id, sha256, aprobacion, fecha }` de la spec activa que declara `.sdd/estado.json`; `null` con motivo si no hay. `aprobacion` es `verificada` (hay un registro firmado y vigente en `.sdd/aprobaciones.jsonl` con el hash actual de la spec; entonces consta `aprobacion_nota`: «firma local, no verificable por terceros»), `declarada` (solo el booleano de `estado.json`, que cualquiera con acceso al archivo puede escribir) o `sin_dato` |
| `commit` | `HEAD`, leído sin ejecutar nada del repositorio (solo `git rev-parse` con la receta neutralizada de `core/verificar/cambios.js`) |
| `pruebas` | hash de las rutas y contenidos de los archivos de pruebas |
| `imagen` | `{ etiqueta, id, repoDigests }`: el `Id` local de la imagen; `repoDigests` queda vacío en una imagen construida aquí (no se inventa un digest) |
| `modelos` | pares `{ rol, agente, proveedor, modelo, modeloServido, llamadas }`; `[]` con motivo en `fragua verificar`, que no llama a ningún modelo. Es el modelo **pedido**, no una prueba de cuál respondió |
| `aprobador` | `{ email, nombre, usuarioSO, cuando }` de quien firmó la aprobación **cuando `spec.aprobacion` es `verificada`**; `null` con motivo en `omitidos` en los demás casos |
| `garantia`, `honestidad` | el nivel de garantía (G0 a G3) y cómo se obtuvo (modo, qué no se pudo evaluar, qué se rebajó, si se comprobó el rojo antes del verde); obligatorios desde la versión 2 del bloque |
| `omitidos` | el motivo de cada campo `null` o vacío |
| `anterior`, `sha256`, `firma`, `firmado` | la cadena (abajo) |

El resultado conserva `formato: 1`. El esquema (`docs/contrato/resultado-verificar.schema.json`, versión 1.11) declara `evidencia` como campo opcional; solo aparece en el archivo registrado, no en `--json`. Si el proyecto declara puertas (`docs/puertas-de-calidad.md`), `evidencia.puertas` resume una entrada por puerta (nombre, comando, categoría y código de salida) y el detalle va en `puertas` del informe; todo ello entra en el `sha256`, así que retocar una puerta rompe la cadena.

Desde el contrato 1.8 el bloque anota además `anfitrion` (la herramienta desde la que se lanzó la verificación: `FRAGUA_ANFITRION` o la señal propia de la herramienta) y `ejecutor` (`agente`, `ci` o `sin_dato`). Los declara el entorno y no se comprueban. El informe de entrega nombra las herramientas que constan en la cadena y dice si la especificación sigue siendo la que se verificó; si cambió, sale con código 1. El relevo entre herramientas no se ha probado en sesiones reales.

## Cómo se encadena y se firma

- `sha256` = SHA-256 del informe en JSON canónico (claves ordenadas), sin `evidencia.sha256` ni `evidencia.firma`.
- `anterior` = el `sha256` del informe previo (`null` en el primero).
- `firma` = HMAC-SHA256 con la clave local del usuario (`core/estado-usuario.js`, fuera del proyecto) sobre el informe con su `sha256`. **Se firma siempre que haya clave**; al registrar se crea si no existe. Sin clave no se firma y el informe lo dice (`firmado: false`).
- La **cabeza** (último `sha256`, firmada) se guarda en el estado del usuario: `cadena-cabeza.json`, junto a la clave.

## Comprobarla

```
fragua verificar --comprobar-evidencia [--exigir-informes] [--cwd <dir>] [--json]
```

Sin ningún informe y sin cabeza guardada no hay nada que contradiga la cadena: sale con 0 y lo dice («No se comprobó ningún informe»). Con `--exigir-informes` ese caso es un fallo (código 1, error `sin_informes`); úsalo donde se espere que haya evidencia, por ejemplo en la integración continua de un proyecto que ya registra informes. Que falle por defecto es una decisión sin tomar.

Solo lee: no crea la clave ni escribe nada. Sale con 0 si la cadena es íntegra y con 1 si está rota; dice qué informe falla y por qué (`alterado`, `borrado`, `bifurcada`, `firma`, `sin_firma`, `truncada`, `desfasada`, `cabeza`...). Si existe clave en esta máquina, todo informe sin firma es un error.

Una cadena rota no se arregla registrando otra verificación encima. El primer informe que se registra sobre la ruptura lleva dentro de su sello qué se rompió (`evidencia.ruptura`), y la cabeza guardada en tu estado de usuario conserva la marca, firmada. Desde entonces la cadena sale `con_ruptura` (código 0: lo registrado después está encadenado) y nunca vuelve a `firmada`; el informe de entrega lo dice. Una cabeza solo `desfasada` (no falta ningún informe; la escritura de la cabeza se interrumpió) no deja marca: el siguiente registro la pone al día.

## Qué detecta y qué no

Detecta: alterar un campo, borrar un informe del medio, reordenar, bifurcar, quitar las firmas donde hay clave, y firmas hechas con otra clave (otra máquina, o la que el proyecto deje en su árbol: ni la clave ni la cabeza del proyecto cuentan).

**No detecta, y conviene saberlo:**

- **Truncar los últimos informes** solo se detecta si en esta máquina existe la cabeza guardada. Sin ella (otra máquina, estado borrado, CI sin perfil persistente), la cadena que queda es válida. Quien tenga el repositorio y no tu estado de usuario puede **reconstruirla entera** con otros datos; con clave local no podrá firmarla, pero sin clave la cadena es solo «encadenada, no firmada».
- La firma es **HMAC simétrico**: solo la comprueba quien tiene la clave. No sirve a un auditor externo (haría falta firma asimétrica con la clave pública anclada fuera).
- Lo que el informe afirma (spec «aprobada», modelo) lo declara el proyecto o el cliente. La cadena prueba que no se retocó después, no que fuera verdad.
- Dos `--registrar` simultáneos pueden bifurcar la cadena: se detecta como error, no se arregla solo.
- Una escritura interrumpida entre el informe y la cabeza deja la cabeza un paso atrás y se avisa como desfase.

Estado de lo que antes figuraba como «siguiente fase»: las puertas declarables existen ([puertas-de-calidad.md](puertas-de-calidad.md)); la lista de configuración protegida de `core/evidencia/protegidos.js` ya la usa `core/ciclo/protocolo-archivos.js` para negar escrituras del agente. `modelos` solo se rellena si quien registra le pasa datos (`opciones.modelos` en `core/evidencia/cadena.js`), y hoy nadie los pasa: `fragua verificar --registrar`, que es lo único que registra, no llama a ningún modelo.

## Límites

- No prueba que lo que afirma el informe sea cierto ni que las pruebas sean buenas.
- No hay firma asimétrica ni verificación por terceros.
- `aprobador` lleva correo, nombre, usuario del sistema y fecha solo cuando hay un registro de aprobación firmado y vigente de la spec activa (`spec.aprobacion` = `verificada`); en los demás casos es `null` y `omitidos.aprobador` dice por qué. Es una firma local con la clave del usuario de esa máquina: no sirve como prueba de identidad frente a terceros.
- El resultado de `--comprobar-evidencia` distingue los niveles `firmada`, `encadenada_sin_firma`, `firmas_no_verificables`, `con_ruptura`, `rota` y `vacia`; el esquema público del informe es [`contrato/resultado-verificar.schema.json`](contrato/resultado-verificar.schema.json).

## Informe de entrega

`fragua verificar --informe-entrega [--guardar] [--cwd <dir>] [--json]` (spec `2026-12-05-informe-de-entrega-llano`, borrador) convierte el **último** informe de la cadena en un texto para quien no programa. Antes comprueba la cadena: si está rota o vacía, no genera nada.

- El resultado sale de `veredicto` y de los códigos de salida con reglas fijas (`core/evidencia/entrega.js`). Un registro que se contradice no da nada por comprobado.
- El nivel de garantía es el registrado, rebajado si los demás hechos del registro no lo respaldan; nunca se eleva.
- El código de salida dice si lo registrado permite entregar (spec `2026-12-06-informe-de-entrega-no-sale-bien-sin-aprobacion`, borrador). No exige cadena firmada ni rojo antes de verde: eso lo dice el informe. «Aprobación comprobable» es la registrada con firma local, no verificable por terceros.
- No copia la salida de las pruebas, los motivos, los avisos ni las órdenes de las puertas. La orden de pruebas, los nombres de puertas y el nombre de quien aprobó se redactan y se omiten si llevan una ruta de un equipo o un correo. La redacción cubre formatos de secreto conocidos, **no todos**: léelo antes de enviarlo.
- `--guardar` lo deja en `.sdd/entregas/entrega-<id>.md`. El archivo guardado no está firmado ni entra en la cadena.
- No está: versión en inglés, formato para imprimir, informe de sitios sin código ni resumen de verificaciones anteriores. No se ha probado con lectores no técnicos.

| Orden | Código y cuándo |
|---|---|
| `fragua verificar --informe-entrega` | 0: informe generado, la verificación pasó, el registro trae una aprobación comprobable de la especificación y no se hizo con el proveedor de pruebas |
| `fragua verificar --informe-entrega` | 1: no permite entregar (fallo, ninguna prueba ejecutada, registro contradictorio, sin aprobación comprobable, proveedor de pruebas o un criterio que no se cumple al probarlo en el navegador), o no se generó (cadena rota o sin verificaciones) o no se pudo guardar |
| `fragua verificar --informe-entrega` | 4: aquella verificación no se pudo completar porque falló el entorno donde se comprueba |

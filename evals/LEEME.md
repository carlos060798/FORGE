# Evals del marco

Tareas sacadas de fallos reales de este repositorio para saber si un cambio en las instrucciones (agentes, comandos, skills) o de modelo hace que el trabajo salga mejor o peor. Spec `2026-12-04-evals-propias`, ADR-62 (ambos pendientes de aprobación).

**Estado: ningún modelo real se ha medido todavía.** Lo único comprobado es el arnés, con el proveedor de pruebas.

## 1. Comprobar el arnés (gratis)

```
npm run evals -- --autoprueba --tope 1
```

Recorre todas las tareas con el proveedor de pruebas, que devuelve la solución correcta y la defectuosa de cada una, y exige que el calificador acepte la primera y rechace la segunda. No usa red ni claves. El resultado **no dice nada de la calidad de un modelo**.

Los calificadores que ejecutan código se corren aquí directamente, porque el código es el del repositorio. Para comprobarlos además dentro del entorno aislado (necesita Docker):

```
npm run evals -- --autoprueba --aislado --tope 1
```

`npm test` incluye la primera forma (`tests/evals/arnes-evals.test.js`).

## 2. Medir un modelo (gasta dinero)

Lo lanza el dueño. Necesita Docker en marcha, la clave del proveedor en el entorno y un tope:

```
npm run evals -- --tope 0.50 --solo spec-no-se-aprueba-sola,gasto-consumo-invalido --intentos 1
npm run evals -- --tope 5 --modelo medio --intentos 3 --guardar-linea-base
```

Conviene empezar por la primera forma. `--proveedor` y `--modelo` (nivel o identificador) eligen el modelo; sin ellos vale lo de tu entorno. `--tope` es obligatorio: no se inicia una llamada cuyo coste máximo estimado no quepa, así que con un modelo caro un tope muy bajo no llega a empezar.

Peor caso estimado de una pasada completa (31 tareas, 3 intentos, 4000 tokens de salida en cada una), con la tabla de precios del 2026-12-01: unos 0,25 USD con el nivel económico de Anthropic, 4,40 con el medio y 8,80 con el alto. Es una estimación sin contrastar con ninguna factura; el gasto real debería ser bastante menor.

El informe de cada medición queda en `evals/resultados/` (no se versiona). Las líneas base van en `evals/lineas-base/`, una por versión del marco, proveedor y modelo; versiónalas si quieres comparar entre versiones.

## 3. Comparar

```
npm run evals -- --tope 5 --comparar evals/lineas-base/<archivo>.json
```

Informa las tareas que empeoran o mejoran más que `--margen` (0,34 por defecto) y sale con 1 si alguna empeora. Una tarea cuya definición cambió desde la línea base sale como no comparable.

## 4. Medir pass@1 y pass^k (`medir.mjs`)

```
node evals/medir.mjs --proveedor stub --k 2 --tope 1      prueba del arnés: sin red, sin claves, no mide ningún modelo
node evals/medir.mjs --k 3 --tope 5                       con el proveedor de tu entorno (gasta dinero; necesita Docker)
node evals/medir.mjs --ciclo --proveedor stub --k 1 --tope 1   el ciclo verificado completo con el proveedor de pruebas: sin red, sin claves, sin Docker
node evals/medir.mjs --ciclo --k 3 --tope 5                con el proveedor de tu entorno, ejecutando el ciclo (gasta dinero; necesita Docker; aún no se ha ejecutado así)
node evals/informe.mjs evals/resultados/<archivo>.json    tabla markdown con arnés, proveedor y modelo
```

Ejecuta cada tarea k veces con el mismo arnés y el mismo tope **total** y escribe `evals/resultados/<fecha>-<proveedor>.json` con pass@1, pass^k (las k pasan), tokens por intento resuelto, coste del libro de gasto y acierto de caché si el proveedor lo informa (si no, «sin datos»). Sin `--ciclo`, bytes de historial y compactaciones no existen en este arnés (una llamada por intento): salen «no medido» salvo que se pase `--eventos <registro.jsonl>` de un ciclo ya ejecutado (eventos `ciclo:historial`, `ciclo:compactacion` y `ciclo:compactacion_omitida` de su registro de eventos). Imprime el gasto total para compararlo con la factura del proveedor. **Ningún modelo real se ha medido todavía.**

**Modo `--ciclo`** (`evals/arnes/ciclo.js`, cuya cabecera dice qué mide y qué no). Cada intento lanza `CicloVerificado` sobre un proyecto desechable con los archivos de partida de la tarea: planificador, pruebas, implementador por turnos (con compactación y memoria), ejecución de las pruebas y reintentos. El historial máximo y las compactaciones salen de los eventos del propio ciclo (`ciclo:historial`, uno por turno; `ciclo:compactacion`; `ciclo:compactacion_omitida`): valen 0 si el ciclo no compactó, y «sin datos» solo si ningún turno midió el historial. El intento pasa si el ciclo termina con éxito **y** el calificador de la tarea (el mismo de arriba) acepta lo que dejó. Límites: solo se ejecutan las tareas de rol `coder` (las de rol `qa` se listan como omitidas en el JSON y en la tabla); con el proveedor de pruebas (`--proveedor stub`) corre sin claves ni Docker, pero **no mide ningún modelo** y las pruebas del ciclo las comprueba un corredor de referencia en proceso, no un entorno aislado; con un proveedor real el ciclo verifica en el entorno aislado de siempre (Docker o aislado-so) y **esa ruta no se ha ejecutado todavía** (se probó solo hasta la comprobación previa del entorno). El tope de gasto se aplica por intento sobre lo que queda del total; el ciclo, a diferencia del arnés de una llamada, no estima el peor caso de cada llamada.

## Códigos de salida

| Código | Significado |
|---|---|
| 0 | Hecho; sin regresión |
| 1 | La autocomprobación falla, o hay regresión |
| 2 | No se ejecutó nada: opciones, tope o proveedor |
| 3 | Incompleta: tope alcanzado, proveedor caído o respuesta sin consumo |
| 4 | Sin entorno aislado |

Que un modelo falle tareas no cambia el código: es el resultado que se mide.

## Añadir una tarea

Carpeta `evals/tareas/<id>/` con `tarea.json` (título, `origen` con el fallo real y un archivo del repositorio donde consta, `instrucciones`, `rol` `coder` o `qa`, `calificador` `estatico` o `ejecucion`, `enunciado`), `proyecto/` (lo que ve el modelo), `calificador/califica.mjs`, `referencia/` y `defectuosa/`. Un archivo que un ejecutor de pruebas recogería solo se guarda con `.txt` añadido (`x.test.js.txt`). El conjunto admite entre 20 y 50.

- Calificador `estatico`: `node califica.mjs <carpeta del intento> <informe de lo aplicado>`; lee archivos, nunca los importa.
- Calificador `ejecucion`: un archivo de `node:test` que se ejecuta desde la raíz del intento.

## Límites

- Una sola llamada por intento: no mide conversaciones, herramientas ni el trabajo entre roles.
- En las tareas de ejecución, el calificador y el código del intento comparten proceso: no es una barrera contra un modelo que quiera engañarlo.
- Los calificadores de documentos buscan el fallo concreto que dio origen a la tarea; no puntúan la calidad del texto.

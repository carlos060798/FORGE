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

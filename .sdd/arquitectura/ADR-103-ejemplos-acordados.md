# ADR-103: Cómo se demuestra que un ejemplo es de una persona y de antes

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-30
> Relacionada con: especificación `2026-12-29-ejemplos-acordados`; ADR-81 (código tecleado)
> Autor: Claude

## Contexto

Un ejemplo de entrada y salida solo vale más que una prueba del autor si lo acordó otra persona y antes de que existiera el código. El archivo del ejemplo está en el proyecto, donde quien programa puede escribir: lo que diga de sí mismo no prueba nada.

## Decisión

1. **Los ejemplos van en `.sdd/ejemplos/*.json`.** Viajan con el repositorio y se revisan como el resto. `.sdd` ya está fuera del alcance de los agentes del motor y no se copia al contenedor. El guardián impide además que un asistente externo los escriba.
2. **La firma va en los datos del usuario,** con la clave local que ya existe, tras un terminal real y un código tecleado. Guarda la huella de cada ejemplo, el commit y la huella de cada archivo del proyecto. Se conservan las cinco últimas firmas, para que volver a firmar no haga posteriores los ejemplos que no cambiaron.
3. **«Antes» se calcula.** Un ejemplo es previo si alguna firma lo contiene y, en ella, cada archivo de código cambiado estaba como en la referencia, o el commit firmado es anterior a la referencia y ese archivo no tenía cambios sin confirmar.
4. **Donde no hay clave, solo se afirma lo que git permite ver:** que el ejemplo ya estaba igual en la referencia. Se dice que no se puede comprobar quién lo firmó.
5. **La comparación se hace fuera del contenedor.** Al contenedor llegan las entradas y un conductor que ejecuta cada una en su proceso. El código probado puede inventar lo que dice que da, pero no sabe qué valor le convendría.

## Alternativas descartadas

- **Firmar con git (GPG o SSH).** Se podría comprobar en la integración continua, pero pide una configuración que quien no programa no tiene. Se puede añadir después sin cambiar el formato.
- **Meter la firma en el repositorio.** La clave es local: fuera de ese equipo no se podría comprobar y parecería una garantía.
- **Fiarse de la fecha del archivo o del commit.** Las dos se pueden escribir a mano.
- **Enseñar la salida acordada a quien programa después de fallar.** Invita a devolver ese valor.

## Consecuencias

- Firmar desde otro equipo, o borrar los datos del usuario, deja los ejemplos sin firma comprobable: hay que volver a firmarlos.
- Cada comprobación con ejemplos añade una ejecución en el contenedor, y otra con el código de antes si hay referencia.
- Quien comprueba elige la referencia. Con una referencia equivocada, «antes» habla de esa.

# ADR-98: Un paso determinista crea el manifiesto mínimo de un proyecto vacío

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-14
> Relacionada con: ADR-97 (decisión de tecnología firmada); ficha E4-04 del plan Fragua 2.0
> Autor: Claude (falta la aceptación del dueño)

## Contexto

El implementador no puede crear manifiestos ni configuración. Un proyecto vacío, aun con el lenguaje ya decidido, no tenía
con qué arrancar el ciclo.

## Decisión

`core/ciclo/preparar.js` crea, sin modelo, el manifiesto mínimo del lenguaje decidido (JavaScript o TypeScript, Python o
Go), solo si no hay ningún manifiesto y sin sobrescribir nada. No declara dependencias: el archivo de decisión no las
recoge y el ciclo no instala lo que una persona no escribió. En Python se crea `requirements.txt`, que es lo único que la
imagen instala.

## Dónde se llama

`fragua run` lo llama tras las puertas de aprobación y cobertura y vuelve a detectar la pila, con la decisión que lee ADR-97.
Para que crear el manifiesto no parezca un cambio de lo aprobado, la firma cubre desde antes los guiones del
`package.json` que se va a crear.

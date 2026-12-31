# Especificación: construir con la suscripción de la herramienta de código

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-08
> Origen: encargo del dueño tras una prueba de uso (quería construir con su suscripción, sin clave de API).

## 1. Contexto y motivación

Construir con el motor pedía una clave de API, pagada aparte. En una prueba se rodeó con un puente que se hacía pasar por un modelo local: el registro decía coste cero y el tope de gasto dejó de actuar.

## 2. Objetivo

Que la persona elija entre su suscripción y una clave de API, con el mismo recorrido, y que el registro diga la verdad.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** La vía por suscripción solo se usa si la persona la elige: ninguna señal del equipo la selecciona sola.
- **CA-001-02** Al instalar en una terminal se pregunta cómo construir, sin opción marcada; sin terminal no se pregunta.
- **CA-001-03** Fragua no lee ni copia credenciales: usa el programa oficial con la sesión que la persona abrió.
- **CA-001-04** El programa responde sin herramientas, en una carpeta vacía y solo recibe las variables de entorno que necesita para arrancar y hallar su sesión.
- **CA-001-05** El registro guarda quién respondió y deja el importe sin medir, nunca cero.
- **CA-001-06** Hay un tope de llamadas y de tokens por proyecto y día, que un archivo del proyecto no puede cambiar; con tope cero no sale ninguna llamada.
- **CA-001-07** Si el programa falta o falla, se dice y se detiene; no se cambia de vía.
- **CA-001-08** El permiso de gasto solo se concede en un terminal real tecleando un código; ni un archivo del proyecto ni una variable de entorno lo conceden.

## 4. Fuera de alcance

- Suscripciones de Google: su herramienta para cuentas personales prohíbe usarla como motor de otro programa.
- Medir en dinero el consumo de un plan.

## 5. Riesgos

Las condiciones de cada proveedor pueden no permitir que un producto distribuido use la suscripción de quien lo usa. La vía queda marcada experimental y **publicarla es decisión del dueño** después de revisarlas.

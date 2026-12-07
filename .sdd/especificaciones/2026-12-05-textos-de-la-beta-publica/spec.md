# Especificación: los textos de la beta pública experimental

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: decisión del dueño del 2026-12-04: la beta pasa de cerrada, por invitación, a pública y experimental.

## 1. Contexto y motivación

Los documentos decían que la beta era cerrada y para invitados. Desde la decisión del dueño la van a leer personas de fuera, técnicas y no técnicas, que la descargarán y opinarán. Necesitan saber qué es, cómo se instala hoy y después de publicarse el paquete, qué se ha probado y qué no, y dónde dejar su opinión.

## 2. Objetivo

Quien llega de fuera entiende en la primera página que es una beta pública y experimental, puede probarla sin gastar, ve ejemplos que salen de verdad del producto y sabe cómo opinar. Ningún texto afirma lo que no se ha comprobado.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Ningún documento ni descripción vigente presenta la beta como cerrada, por invitación o previa a la beta. La historia (registro de cambios, informes, archivo) no se reescribe.
- **CA-001-02** Los documentos de entrada y las descripciones distribuidas dicen que es una beta pública experimental.
- **CA-002-01** Cada documento de entrada que da la orden de instalar el paquete dice cómo saber si ya está publicado y da la vía desde el repositorio, que vale antes y después.
- **CA-002-02** Ningún documento afirma que el paquete ya está publicado.
- **CA-003-01** Cada ejemplo de salida marcado como real lo produce la orden correspondiente; lo que cambia entre ejecuciones se recorta a la vista.
- **CA-004-01** Hay un plan de mejoras público, enlazado desde la portada y el índice, que dice en lenguaje llano qué es experimental, qué está probado y qué no, las fases y cómo influyen las opiniones.
- **CA-004-02** El plan de mejoras no lleva órdenes ni pasos para reproducir fallos.
- **CA-005-01** Hay un formulario de opinión sobre la beta que pide lo que hace falta, avisa de no pegar secretos y manda los fallos de seguridad al canal privado.
- **CA-005-02** Hay una guía corta para probarla sin clave, sin gasto y sin entorno aislado, que termina en ese formulario.
- **CA-005-03** Hay borradores de anuncio en español y en inglés que dicen que es experimental, que no están publicados, piden opiniones concretas y no traen cifras de uso ni elogios.
- **CA-006-01** El registro de cambios tiene una entrada para el conjunto de la beta.

## 4. Fuera de alcance

Publicar, anunciar, activar funciones del repositorio y aprobar especificaciones. Cambiar el comportamiento del producto. Los mensajes que escribe el propio programa.

## 5. Riesgos

Un texto sobre la instalación queda falso el día de la publicación si da por hecha cualquiera de las dos situaciones. Los ejemplos se desfasan si cambia un mensaje: la prueba que los compara lo detecta.

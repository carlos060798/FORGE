# Especificación: el perfil esencial instala solo lo que sus órdenes usan

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: brecha C-06 del plan maestro del 2026-12-02; spec `2026-11-09-puerta-de-entrada-solo-dev`

## 1. Contexto y motivación

Una instalación nueva trae seis órdenes, pero también catorce agentes (ocho desactivados), treinta y una instrucciones de apoyo y un archivo de configuración de 469 líneas. Quien empieza carga con lo que no usa.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** Una instalación esencial trae los agentes activos en su configuración, y los que active la plantilla pedida o la configuración que ya tenga el proyecto; ninguno más. Vale para cualquier herramienta de destino.
- **CA-001-02** Trae solo las instrucciones de apoyo que sus órdenes mandan usar, y las que estas necesitan.
- **CA-001-03** La configuración esencial es corta: cada valor que conserva es el mismo que el de la completa, y lo que el motor, las puertas, las rutas protegidas y la memoria leen de ambas es idéntico.
- **CA-001-04** El tamaño se mide con una comprobación con topes: agentes, instrucciones de apoyo y líneas de configuración.
- **CA-001-05** La ruta guiada, la de por defecto, se mide aparte con sus topes: 11 agentes, 21 instrucciones de apoyo, 7 órdenes y 6,5 KB de descripciones de las instrucciones de apoyo.
- **CA-002-01** La instalación completa se pide igual que antes y trae todo, incluida la configuración completa. Una configuración existente no se sobrescribe.
- **CA-002-02** Una instalación anterior no pierde nada: la actualización refresca también lo que ya estaba fuera del perfil.
- **CA-002-03** Todo texto instalado que nombra una orden de apoyo o un agente que no está dice cómo instalarlo.
- **CA-002-04** El diagnóstico avisa de un agente activado en la configuración que no está instalado, y dice qué hacer.
- **CA-002-05** El resumen de la instalación no afirma que no se omitió nada.

## 3. Fuera de alcance

Reducir plantillas y documentación copiadas al proyecto; recortar el plugin, que se distribuye entero; reescribir las órdenes.

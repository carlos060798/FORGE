# Especificación: al proveedor sin su paquete opcional se le da el código de «sin proveedor utilizable»

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> **Retrospectiva: escrita después del código.** La corrección (prueba en `fb6074e`, código en `fbd01a9`) se hizo sin especificación propia. Este texto describe lo que ya está hecho; no guió su construcción ni sustituye la aprobación.

## 1. Contexto y motivación

El cliente de un proveedor de modelos pasó a ser opcional y se carga solo al usarlo. Si faltaba, las órdenes que ejecutan y reanudan el trabajo lo descubrían a mitad de una tarea y salían sin un código propio; la verificación de aquel cambio lo dejó anotado como pendiente.

## 2. Objetivo

Quien eligió un proveedor al que le falta una pieza se entera antes de que empiece nada, con un código estable y cómo resolverlo.

## 3. Decisión que hay que ratificar

Se **reutiliza** el código 12, que hasta entonces significaba «no hay proveedor configurado», para este segundo caso: en ambos no hay proveedor utilizable. Consecuencia: por el código solo no se distinguen; los distingue el mensaje. La alternativa es un código nuevo. La decisión es del dueño.

## 4. Requisitos y criterios de aceptación

- **CA-001-01** Con el proveedor elegido y su clave, pero sin el paquete opcional, la comprobación previa responde con el código 12 y un mensaje que dice cómo instalarlo.
- **CA-001-02** Las órdenes que ejecutan y reanudan el trabajo hacen esa comprobación antes de empezar: no llaman a ningún modelo ni crean estado.
- **CA-001-03** Con el paquete presente, o con un proveedor que no lo necesita, la comprobación no dice nada.
- **CA-001-04** Cualquier otro fallo al cargar el paquete no se disfraza: se propaga.
- **CA-001-05** La falta de clave conserva su propio código.
- **CA-001-06** La documentación de los códigos de salida y la guía que sigue quien lanza el motor desde una herramienta explican las dos causas del código 12.

## 5. Enmiendas a especificaciones anteriores

Sus textos no se reescriben; esta, si se aprueba, deja sin efecto lo que sigue.

| Especificación | Qué cambia |
|---|---|
| `2026-12-01-independencia-del-anfitrion`, CA-005-01 | El código 12 deja de significar solo «ningún proveedor configurado» |
| `2026-12-04-sdk-anthropic-opcional`, verificación | Lo anotado como pendiente (sin código propio al ejecutar y reanudar) queda atendido |

## 6. Fuera de alcance

Otras órdenes y servidores que llaman a modelos; instalar el paquete por la persona.

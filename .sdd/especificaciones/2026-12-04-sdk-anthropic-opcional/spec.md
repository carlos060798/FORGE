---
id: 2026-12-04-sdk-anthropic-opcional
titulo: "El cliente de un proveedor de modelos concreto es una dependencia opcional y se carga solo al usarlo"
tamano: pequeño
estado: borrador
creada: 2026-12-02
autor: humano  # redactada por Claude (equipo de verificación); la aprobación es del dueño
etiquetas: [dependencias, proveedores, constitucion, brecha-C-10]
---

# Especificación: cliente de Anthropic opcional

## Contexto
Brecha C-10 del plan maestro y decisión de trabajo 6 («SDK de Anthropic opcional y de carga perezosa; los nombres de nivel no cambian ahora»). La constitución pide que las dependencias pesadas sean opcionales. Hoy el cliente de un proveedor concreto es dependencia obligatoria del paquete aunque la persona use otro proveedor o solo `verificar`. Su carga ya es diferida en el código, pero si falta, el error dice «falta la clave» aunque la clave esté puesta.

## Criterios de aceptación
- **CA-001**: El paquete declara ese cliente como dependencia opcional, no obligatoria; las obligatorias quedan solo con el analizador de código. El archivo de bloqueo coincide. (P1)
- **CA-002**: Ningún módulo lo importa de forma estática: solo se carga al hacer la primera llamada con ese proveedor. (P1)
- **CA-003**: Con clave pero sin el cliente instalado, la llamada falla con un error propio (no el de «falta la clave»), en español e inglés, que dice cómo instalarlo; no devuelve texto de relleno ni cambia de proveedor. Vale para las dos vías (llamada simple y conversación con herramientas). (P1)
- **CA-004**: Sin clave, el error sigue siendo el de clave ausente. (P1)
- **CA-005**: Los nombres de modelo por defecto de otros proveedores solo cambian si se confirman en su documentación oficial; si no se pudo confirmar, queda anotado. (P2)

## Fuera de alcance
- Cambiar el vocabulario de niveles (`opus/sonnet/haiku`): decisión 6, «no cambian ahora».

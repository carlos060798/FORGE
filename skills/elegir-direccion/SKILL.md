---
name: elegir-direccion
description: "Alias de direccion-de-arte, que la sustituye (este nombre se retira en la próxima versión mayor). Úsala cuando una orden antigua la nombre: haz lo que dice la skill direccion-de-arte."
compatibility: "Alias. La skill direccion-de-arte viene con el paquete; las bases de diseño las lee con la CLI fragua."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Elegir dirección (alias)

Esta skill repartía 5 bases visuales según el tipo de producto. Así dos productos del mismo tipo salían iguales, y por eso se sustituye.

Haz lo que dice la skill `direccion-de-arte`: tres direcciones que difieren en lo que manda en la pantalla, con ficha de 13 campos, móvil, escritorio, vacío y error.

Si `direccion-de-arte` no está instalada:
1. Propón tres direcciones con distinto eje dominante (dato, tiempo, objeto, persona, progreso, lugar o palabra), no solo con otro color.
2. Las bases de `$(fragua ruta-paquete)/design-systems/` sirven como contraejemplos de los que alejarse, no como plantilla.
3. Pide a la persona que elija una letra, y anota la elección en `.sdd/diseno/decision.md`.

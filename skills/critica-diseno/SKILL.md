---
name: critica-diseno
description: "Alias de critica-con-ojo-externo, que la sustituye (este nombre se retira en la próxima versión mayor). Úsala solo si una orden antigua la nombra tras generar un boceto: haz lo que dice la skill critica-con-ojo-externo."
compatibility: "Alias. La skill critica-con-ojo-externo viene con el paquete y la CLI fragua da sus reglas."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Crítica de diseño (alias)

Antes, esta skill puntuaba del 1 al 5 cuánto se parecía el boceto a la base elegida, y quien lo creaba se daba la nota. Eso premia parecerse a una plantilla, y por eso se sustituye.

Haz lo que dice la skill `critica-con-ojo-externo`: un revisor que no vio cómo se hizo, prueba de los 5 segundos, logo tapado, versión en grises, textos en voz alta y estados; como máximo tres hallazgos con elemento exacto y veredicto `presentable` o `rehacer: motivo`.

Si `critica-con-ojo-externo` no está instalada, empieza un turno nuevo que lea solo el brief y lo entregado, aplica esas cinco pruebas y escribe `.sdd/diseno/critica.md` con la línea `modo: mismo-modelo-sin-agente-aparte`. Las reglas de lo genérico están en `$(fragua ruta-paquete)/craft/anti-ai-slop.md`.

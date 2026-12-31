---
name: critica-con-ojo-externo
description: "Revisa direcciones, bocetos y textos contra el brief y contra lo genérico, como alguien que no vio cómo se hicieron: prueba de los 5 segundos, logo tapado, versión en grises, textos en voz alta y estados. Úsala tras crear direcciones o pantallas y antes de presentarlas, o cuando la persona pida otra opinión del diseño."
compatibility: "Lee la salida de la CLI fragua (orden diseno comprobar) si alguien la guardó; sin ella la crítica funciona igual."
allowed-tools: Read Write
metadata:
  fragua-nivel: "alto"
---

# Crítica con ojo externo

Quien crea no revisa. La hace el agente `critico-visual`. Sustituye a `critica-diseno`, que puntuaba del 1 al 5 el parecido con la plantilla.

## Contexto limpio
- Lee **solo**: `.sdd/diseno/brief.md`, lo que se presenta (`direcciones/*.md` y `*.html`, o `pantallas/*`), `microtexto.md` si existe y la salida de «diseno comprobar» de la CLI fragua si alguien la guardó.
- **Nunca** la conversación ni el razonamiento de quien lo creó.
- **Anfitrión sin agentes aparte:** el modelo principal empieza un **turno nuevo** con esta instrucción: «ignora cómo se hizo; lee solo estos archivos». Y escribe en la primera línea de `critica.md`: `modo: mismo-modelo-sin-agente-aparte`, para que nadie la confunda con una revisión externa.
- Con agente aparte: `modo: agente-aparte`.

## Rúbrica, por dirección o pantalla
1. **5 segundos:** lo primero, segundo y tercero que ve el ojo. Si no coincide con la jerarquía declarada en la ficha, es hallazgo.
2. **Logo tapado:** sin el nombre, ¿podría ser de otro producto de su categoría? Si sí, `rehacer`.
3. **En grises:** quitado el color, ¿la composición sigue siendo distinta de las otras direcciones? Si no, `rehacer`.
4. **Textos en voz alta:** cita el que serviría para cualquier app.
5. **Estados:** ¿el error dice qué pasó, qué sigue igual y qué hacer? ¿Hay vacío y carga?
6. **Mecánica visible:** foco que no se ve, objetivos pequeños, texto claro sobre claro, estado solo por color. Se marca «a comprobar» (lo mide `interfaz-base`), no «falla».

## Formato de `critica.md`
Los nombres de los campos se escriben tal cual: la comprobación de diseño los lee. El título de cada pieza lleva el archivo revisado («## Dirección A · direcciones/a.html») y `[2]` es el elemento con `data-n="2"`.

```
modo: agente-aparte | mismo-modelo-sin-agente-aparte
## Dirección A
cinco-segundos: 1 … · 2 … · 3 …
logo-tapado: se reconoce | podría ser de otro
- hallazgo: qué pasa | elemento: [2] o selector | cambio: cambio concreto
veredicto: presentable | rehacer: motivo
```
Como máximo tres hallazgos por pieza, cada uno con el elemento exacto y el cambio concreto, sin notas numéricas.

## Prohibido
- Editar direcciones, bocetos, textos o código.
- Notas numéricas de «calidad», elogios y adjetivos sin objeto («bonito», «moderno», «limpio»).
- Presentar el veredicto como garantía: ayuda a decidir y no es una prueba. Las pruebas son las comprobaciones sin modelo y la mirada de la persona.

## Salida
`.sdd/diseno/critica.md` y una línea por pieza con su veredicto, que `presentar-diseno` enseña junto a cada dirección.

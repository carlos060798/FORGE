---
name: entrevista-de-diseno
description: "Entrevista de diseñador para personas no técnicas: una pregunta por mensaje, con ejemplos y «no lo sé», sobre quién usa la app, dónde, cómo debe sentirse y hablar, pantallazos de referencia y marca. Deja .sdd/diseno/brief.md. Úsala cuando la idea tenga pantalla y falte el brief de diseño; en la ruta técnica usa el formulario."
compatibility: "La validación del brief técnico usa la CLI fragua (orden diseno comprobar todo); sin ella, el formulario trae la revisión manual."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Entrevista de diseño

Antes de dibujar nada, entiende a quién sirve la pantalla y cómo debe sentirse. El resultado es `.sdd/diseno/brief.md` (plantilla `plantillas/diseno/brief.md`).

## Al empezar (siempre)
Di: «No me des nombres de clientes, correos ni datos reales; con ejemplos inventados basta. Si me mandas una captura, tapa lo privado».

## Reglas
1. Una sola pregunta por mensaje, con 2 o 3 ejemplos concretos y la salida «no lo sé / decide tú».
2. Con «no lo sé» se aplica el valor por defecto de la tabla y se anota en el brief `decidido-por: fragua (por defecto)`.
3. Antes de la siguiente pregunta, repite en una línea lo entendido: «Anoto: gente mayor que usa el móvil».
4. Se puede saltar («sáltate esto»). Tras 3 «decide tú» seguidos, ofrece terminar con valores por defecto.
5. Sin jerga: «letra» y no «tipografía», «colores» y no «paleta», «botones» y no «componentes».
6. Al final, resumen de 8 a 10 líneas y «¿está bien así?». Esa confirmación es la única aprobación de la entrevista.

## Ruta fácil
Por defecto, solo tres preguntas: P2, P5 y P8 (más P6 si hay marca). Las demás se ofrecen con «¿quieres afinar más?».

## Guion (P1–P12)
| # | Pregunta | Ejemplos | Si «no lo sé» | Qué decide |
|---|---|---|---|---|
| P1 | ¿Qué hace tu aplicación, en una frase, como se lo contarías a un vecino? | «Apunto lo que vendo cada día» | la frase del proyecto | tipo de producto y densidad |
| P2 | ¿Quién la va a usar la mayoría de las veces? | «Solo yo»; «clientes mayores»; «un equipo de 5» | personas en general, sin prisa | letra de 16 px, o 18 px si hay mayores o poca vista |
| P3 | ¿Dónde la usarán sobre todo? | «En el móvil, en la calle»; «en la oficina» | las dos, empezando por el móvil | ancho de partida, botones de 44–48 px, modo oscuro |
| P4 | Si tu aplicación fuera una persona, ¿cómo hablaría? | «Cercana, de tú»; «seria, de usted» | cercana y clara, de tú | tono de voz y errores |
| P5 | Si fuera un sitio físico, ¿cuál sería? Y tres palabras de cómo se siente | «una ferretería de barrio: ordenada, confiable» | clara, tranquila, confiable | metáfora, temperatura del color, esquinas |
| P6 | ¿Ya tienes colores o logotipo? | «Verde y blanco»; «tengo un logo»; «nada» | nada: marca nueva | partir de una marca o de cero |
| P7 | ¿Hay algún color que no quieras o que en tu rubro signifique algo? | «Rojo no, parece error» | ninguno vetado | colores excluidos y acento |
| P8 | ¿Cómo hablaría: como un amigo, una tienda de barrio o un banco? ¿Conoces una app cuyo aspecto te guste? Puedes mandar pantallazo o enlace | «la tienda de barrio»; «lo limpia que es» | tienda de barrio, sin referencias | voz y referencias (skill `referencias-visuales`) |
| P9 | ¿Y alguna que te parezca fea o confusa? | «Demasiadas cosas a la vez» | se omite | lo que se evita |
| P10 | ¿Alguien que la use tiene dificultad para ver, oír o usar las manos, o la usará con el sol de frente? | «Mi mamá usa letra grande» | se asume que sí: AA con holgura | AA siempre; 7:1 en el texto principal si es que sí |
| P11 | ¿En qué idioma o idiomas estará? ¿Hay palabras muy largas? | «Español»; «español e inglés» | español | `lang`, holgura para textos largos |
| P12 | ¿Qué es lo más importante que alguien debe poder hacer en 5 segundos al abrirla? | «Ver cuánto vendí hoy» | se infiere de las historias | la acción principal y la jerarquía |

## Pantallazos y marca
- Si la persona manda una captura o un enlace (P8, P9), sigue la skill `referencias-visuales`: no se guarda la imagen y solo se anotan medidas.
- Si tiene colores o logo (P6), o no tiene nada, sigue la skill `marca-desde-cero` para calcular la paleta, la letra y el logotipo tipográfico.

## Ruta técnica
Un único formulario, sin preguntas de tono: [references/formulario-tecnico.md](references/formulario-tecnico.md).

## Salida
`.sdd/diseno/brief.md` con cada dato y su `decidido-por` (la persona o «fragua (por defecto)»). Cierre: «Con esto te propongo tres maneras distintas de verse. Eliges una y luego se puede ajustar».

# Lista de rasgos de plantilla

Son los mismos que busca «diseno comprobar» (y `comprobar-sitio`, como aviso, cuando el proyecto tiene DESIGN.md). Evitarlos no hace bueno un diseño: solo quita las señales de que nadie decidió.

| Regla | Qué se mira | Qué hacer |
|---|---|---|
| `degradado-violeta-azul` | un `linear-gradient` de violeta a azul | un color plano de la paleta |
| `sombra-unica` | el mismo `box-shadow` en más de 5 selectores | uno o dos niveles de elevación, cada uno con su motivo |
| `tarjetas-anidadas` | un contenedor con borde o sombra dentro de otro | separar con espacio o con un filete |
| `una-familia` | una sola `font-family` en todo el documento | una segunda familia con un papel (cifras, órdenes, titulares) |
| `radio-unico` | el mismo `border-radius` en todas sus declaraciones (3 o más) | radio de control y radio de contenedor distintos, o ninguno |
| `icono-en-baldosa` | 3 o más títulos con una baldosa de icono delante | quitar el icono o usarlo solo donde distingue |

---
name: eleccion-tecnologia
description: "Única tabla de Fragua para elegir lenguaje y datos: en la ruta guiada, hasta cinco preguntas de necesidad, una por mensaje y con «no lo sé»; en la ruta técnica decide la persona. Úsala cuando haya que fijar la constitución, crear una app o proponer la arquitectura."
compatibility: "La conversación no necesita nada. El sitio estático se comprueba y el ciclo verificado construye con la CLI fragua."
allowed-tools: Read Bash
metadata:
  fragua-nivel: "medio"
---

# Skill: Elección de tecnología

Es la única tabla de elección. Ningún otro comando, agente ni skill propone una pila por defecto: remiten aquí.

## Antes de preguntar

1. La ruta sale de la clave `ruta:` de `.sdd/sdd.config.yaml` (`guiado` o `tecnico`; la antigua `perfil: experto` vale como `tecnico`); si no está, usa `guiado`. No se adivina por las palabras de la persona. Si en guiado menciona una tecnología, anótala como preferencia: no cambia la ruta.
2. Si el proyecto ya tiene manifiesto (usa la skill `deteccion-stack`), no se pregunta: «Tu proyecto ya está en X; sigo con él».
3. La especificación recoge necesidades y no nombra tecnología. La decisión va en el plan.

## Modo guiado: preguntas de necesidad

Como mucho cinco, una por mensaje, esperando la respuesta antes de la siguiente. Omite la que la descripción ya conteste. «No lo sé» es una respuesta válida: queda escrita como suposición. Empieza diciendo: «Te haré como mucho cinco preguntas. Con eso escojo yo la tecnología y te explico por qué».

### P1. Quién
«¿Quién lo va a usar?» a) Solo yo · b) Yo y algunas personas de confianza · c) También gente de fuera, como clientes o familias · d) No lo sé

### P2. Dónde
«¿Desde dónde lo van a abrir?» a) Un solo computador · b) Varios computadores de la misma red · c) Desde cualquier sitio, también el teléfono · d) No lo sé

### P3. Cuánto
«¿Cuánta información va a manejar? Y si se perdiera, ¿sería grave?» a) Poca: cientos de fichas · b) Bastante: miles · c) Mucha: archivos grandes o cientos de miles de datos · d) No lo sé

### P4. Qué pesa
«¿Qué es lo que más tiene que hacer bien?» a) Pantallas para apuntar y consultar · b) Calcular, cruzar datos y sacar informes · c) Atender a muchas personas a la vez o avisar al momento · d) Hacer una tarea solo, cada cierto tiempo · e) Solo mostrar información · f) No lo sé

### P5. Instalar y cuidar
«¿Cómo lo vas a instalar y cuidar?» a) Yo, con ayuda de este asistente · b) Alguien que programa (¿qué sabe usar?) · c) Tiene que funcionar con solo copiarlo, sin instalar nada · d) No lo sé

Si P2 es b) o c), habla de servidor, cuentas y copias de seguridad antes de seguir.

## Tabla de decisión

Se aplica en orden; gana la primera fila que se cumple y, si dos chocan, se dice qué se pierde. Es criterio de ingeniería: no hay mediciones de rendimiento propias. «Ya está instalado» desempata, nunca decide.

| # | Si… | Tecnología | Datos | Se gana | Se pierde | Construcción con Fragua |
|---|---|---|---|---|---|---|
| 0 | Ya hay manifiesto | la existente | la existente | continuidad | nada | según el lenguaje |
| 1 | P4=e, sin cuentas ni datos guardados | HTML y CSS | ninguno | nada que instalar | no guarda nada | camino ligero (`fragua comprobar-sitio`), sin ejecución |
| 2 | Exige una aplicación de tienda para teléfono | ninguna verificada: ofrece una web adaptada al teléfono; si no sirve, dilo y para | — | — | — | no la cubre |
| 3 | P5=c (copiar y usar) | Go | SQLite o archivo | un solo programa | más difícil de retocar | cubierta |
| 4 | P4=b, o P3=c | Python (biblioteca estándar; librerías de datos solo si el volumen lo pide) | SQLite | cálculo e informes con poco código | hay que instalar Python | cubierta |
| 5 | P4=c | Go si es sobre todo un servicio; JavaScript o TypeScript si es sobre todo pantalla con avisos en vivo | PostgreSQL si hay acceso desde internet | aguanta muchas a la vez | más piezas y publicación | cubierta; las pruebas van sin red |
| 6 | P4=d | Python | archivo o SQLite | sencillo de leer | hay que instalar Python | cubierta |
| 7 | P4=a, o no lo sé | JavaScript con HTML y CSS, sin marco | SQLite; en red, un computador hace de servidor | un solo lenguaje | cálculo pesado más incómodo | cubierta; la única con construcción completa probada |

«Cubierta» quiere decir que el ciclo verificado sabe ejecutar sus pruebas, no que haya una construcción completa de principio a fin. Con Python y Go no hay una construcción completa probada. Por eso en guiado solo se ofrece lo que la tiene (la fila 7 y el sitio estático): si gana otra fila, di que para esa necesidad iría mejor ese lenguaje, que Fragua no lo tiene probado, y ofrece seguir con la fila 7 diciendo qué se pierde o pasar a la ruta `tecnico` para que lo decida la persona. La lista de lo probado, con su evidencia, es `core/modos/ofrecible.json`; la firma lo recuerda.

SQLite integrado en Node pide una versión de Node posterior a la mínima del paquete: compruébalo antes de proponerlo, o declara la dependencia.

### Lo que ve la persona

> «Para lo tuyo voy a usar **{tecnología}**.
> Por qué: dijiste que {necesidad 1} y {necesidad 2}.
> Lo que ganas: {…}. Lo que pierdes: {…}.
> Qué hay que instalar: {nada o qué}.
> Qué se comprobará solo: que las pruebas pasan. Qué mirarás tú: que haga lo que querías.
> ¿Sigo? **Sí** / **Explícame más** / **Tengo una condición** (cuéntamela y vuelvo a decidir)»

## Modo técnico: decide la persona

En la ruta `tecnico` no se hace ninguna de las cinco preguntas anteriores; lo que falte en la especificación se marca para aclarar. Se hace una sola:

> «¿Con qué lenguaje y marco de trabajo lo construyo? Indica lenguaje, marco, base de datos y orden de pruebas, o escribe **recomienda**.
> El ciclo verificado cubre JavaScript o TypeScript, Python y Go. Con otros puedo planificar, pero `fragua run` no construye. El motor no instala dependencias: las que el marco necesite se declaran antes de construir.»

- Con **recomienda**: usa la tabla de decisión con dos o tres candidatos y di qué gana, qué pierde y qué comprueba Fragua con cada uno.
- Si lo elegido no está cubierto: «Con {X} no habrá {pruebas aisladas, mutación o construcción}. ¿Confirmas?».
- Fragua puede señalar un riesgo una vez; no cambia su elección. Se respeta cualquier marco, aunque no salga en la tabla.

## Registro de la decisión

Se guarda en `.sdd/especificaciones/<id>/decision-tecnica.yaml`, junto al plan (con un ADR en `.sdd/arquitectura/` si contradice la constitución). La firma de la persona lo cubre y el motor lo lee antes de adivinar por los manifiestos: si ya hay un manifiesto de otro lenguaje, `fragua run` se detiene (`TEC-DECISION-CHOCA`). Una clave por línea; `orden_de_pruebas` solo se usa si es la habitual del lenguaje (por ejemplo `npm test`, `python -m pytest`, `go test ./...`):

```
ruta: guiado | tecnico
lenguaje: javascript | typescript | python | go | rust | java | csharp | ruby | php | dart | estatico
marco:
datos:
orden_de_pruebas:
recomendado:
elegido:
quien_decidio: fragua (guiado, con conformidad) | persona
necesidades_que_pesaron:
verificado_por_el_motor: si | no | parcial
```

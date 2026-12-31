# El departamento de diseño de Fragua

Cuando una idea tiene pantalla, Fragua enseña cómo se verá **antes** de construirla. Lo hacen cuatro agentes y varias skills, con una regla: **quien crea no revisa**. Todo son archivos Markdown y HTML sin red, así que funciona igual en Claude Code, Codex, Gemini CLI y los demás anfitriones que Fragua instala: los agentes viajan como agentes nativos donde el anfitrión los admite y como skills de rol (`rol-<agente>`) donde no.

## El recorrido

```mermaid
flowchart TD
  idea([Idea con pantalla]) --> entrevista[Entrevista: brief.md]
  entrevista --> flujos[Flujos: flujos.md]
  flujos --> director[director-de-arte: tres direcciones]
  director --> critica1[critico-visual: critica.md]
  critica1 --> presentar1[Presentar: index.html]
  presentar1 --> elige{La persona elige y hace la prueba de 5 segundos}
  elige --> producto[disenador-de-producto: pantallas]
  producto --> redactor[redactor-de-interfaz: microtexto.md]
  redactor --> critica2[critico-visual otra vez]
  critica2 --> presentar2[Presentar otra vez]
  presentar2 --> design[DESIGN.md]
  design --> spec([Especificación y construcción])
  elige -- otra dirección --> director
```

En texto:
1. La idea tiene pantalla → entrevista corta (3 preguntas en la ruta fácil) → `brief.md`.
2. Flujos de cada tarea con sus finales (éxito, error, vacío, cancelación) → `flujos.md`.
3. `director-de-arte` crea tres direcciones que difieren en lo que manda en la pantalla.
4. `critico-visual`, sin ver cómo se hicieron, las revisa → `critica.md`.
5. Se presentan en `.sdd/diseno/index.html`; la persona elige por letra y hace la prueba de 5 segundos → `decision.md`. Si ninguna convence, vuelve al paso 3.
6. `disenador-de-producto` dibuja cada pantalla en gris, a 360 y 1280 px, con vacío y error.
7. `redactor-de-interfaz` escribe todos los textos → `microtexto.md`.
8. Segunda crítica y segunda presentación.
9. `DESIGN.md` con los tokens de la dirección elegida; después, especificación y construcción.

## Qué hace cada agente

| Agente | Entrega (solo él) | No hace |
|---|---|---|
| `director-de-arte` | `.sdd/diseno/direcciones/{a,b,c}.md` y `.html` | revisar su propio trabajo; usar las bases como plantilla |
| `disenador-de-producto` | `flujos.md`, `pantallas.md`, `pantallas/*.html` | elegir colores; nombres de pantalla genéricos |
| `redactor-de-interfaz` | `microtexto.md` | cambiar flujos o pantallas; culpar a la persona en los errores |
| `critico-visual` | `critica.md` | editar nada; notas numéricas; leer la conversación creativa |

`product-designer` sigue existiendo como alias de `disenador-de-producto` hasta la próxima versión mayor; `elegir-direccion` y `critica-diseno`, como alias de `direccion-de-arte` y `critica-con-ojo-externo`.

Skills del departamento: `entrevista-de-diseno`, `referencias-visuales`, `marca-desde-cero`, `diagramas`, `direccion-de-arte`, `critica-con-ojo-externo`, `presentar-diseno`, `wireframe-mvp`, `microtexto`, `design-md`, `interfaz-base` y `web-moderna`.

## Quién lo recibe

- Ruta **guiada**, la de por defecto (`fragua init --ruta guiado`): la orden `/sdd.diseñar`, los cuatro agentes de diseño, `architecture-designer` y todas las skills de diseño, en cada anfitrión elegido.
- Perfil **completo**: todo.
- Perfil **esencial** sin la ruta guiada (`--ruta tecnico --perfil esencial`): no cambia; el diseño se añade con `--ruta guiado` o `--ruta tecnico`.

## Qué se comprueba

- **Sin modelo**, con la orden «diseno comprobar» de la CLI (direcciones, pantallas, microtexto o todo): ficha completa, contraste de cada texto (también heredado o con el fondo puesto en otra regla), textos de relleno en la propia pantalla, composición distinta entre direcciones, lista negra, estados vacío y error, movimiento reducido, sin recursos de red y, con navegador, que nada se salga a 360 y 390 px. En una versión anterior la orden puede no estar aún: **si la orden no existe**, las skills traen la lista para revisarla a mano y lo dicen en el resultado. En «todo» comprueba también el `DESIGN.md` de la raíz y el formulario técnico del brief.
- **Con `comprobar-sitio`**, si el proyecto tiene un `DESIGN.md` con tokens: avisos de contraste, colores fuera de la paleta, zoom, nombres de controles, encabezados, estados solo por color, movimiento, créditos de fuentes y rasgos de plantilla. Sin ese archivo, la orden responde como siempre.
- **Trazabilidad** (en «todo»): cada criterio `[pantalla]` cita un boceto que existe, cada flujo tiene sus cuatro finales con criterio y cada elemento numerado tiene su nota. No detiene la construcción ni entra en la firma.
- **Lista de interfaz** de la skill `interfaz-base`: 24 criterios, cada uno marcado como comprobable por script, por navegador o por una persona.
- **Por la persona:** la elección, la prueba de 5 segundos y la marca «la vi» tras construir.

Las bases de `design-systems/` son ocho: cinco de estilo y tres de uso (institucional clara, producto denso y herramienta técnica). La comparación de paletas avisa y nunca detiene: avisa cuando el acento y el fondo se parecen a la vez. Herramientas que se pueden añadir aparte: [opcionales.md](opcionales.md). Procedencia de valores e ideas: `CREDITOS-TERCEROS.md`.

## Marcos, adornos y lo que queda sin determinar

- **Marco de dispositivo:** el teléfono o la ventana dibujados para enseñar una pantalla no cuentan como tarjeta. Se reconocen por borde grueso muy redondeado, o por recortar su contenido con proporción o alto de pantalla; para otro dibujo, `data-marco`.
- **Adorno:** un número o dibujo que no hay que leer se marca `aria-hidden="true"` y no se mide.
- **Sin determinar:** con imagen de fondo, transparencia, opacidad, elemento posicionado, selector complejo u hoja de estilos aparte, el contraste sale «sin comprobar». Nunca se da por bueno.

## La muestra del estudio como caso fijo

La muestra con la que se diseñó el departamento (tres direcciones de una pantalla) está en las pruebas del comprobador. Al pasarla por primera vez aparecieron cuatro hallazgos:

| Hallazgo | Qué era | Qué se corrigió |
|---|---|---|
| tarjetas anidadas | **falso positivo**: el borde era el del teléfono dibujado alrededor del resguardo (y el del sello, que no es una tarjeta) | el comprobador |
| falta el estado vacío | la sección existía, pero sin la marca `data-estado`: incumplía el contrato | la muestra |
| falta el estado de error | igual que el anterior | la muestra |
| contraste 1,41:1 en el «0» del estado vacío | **fallo real**: se ve apagado sobre fondo oscuro | la muestra (color más claro) |

Con eso, sus resultados son: sin errores ni avisos; el desborde (sin navegador) y dos textos sobre degradado transparente quedan para revisión humana.

## Qué no se promete

- No se promete que el diseño sea accesible ni que cumpla una norma: se dice «pasa N de M comprobaciones automáticas; K quedan para revisión humana».
- No se promete un diseño irrepetible: las comprobaciones miden distancia a las bases y a proyectos anteriores, que es una condición mínima, no una garantía.
- La crítica del `critico-visual` ayuda a decidir; no es una prueba.
- No se comprueba si un nombre o logotipo coincide con una marca registrada.
- Fragua no incluye fuentes tipográficas, no copia marcas ni logotipos y no descarga guías ajenas: `web-moderna` es texto propio con su atribución.

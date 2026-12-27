# Lista comprobable de interfaz

Cómo: **[S]** lo comprueba un script sin modelo leyendo HTML, CSS o tokens · **[N]** necesita un navegador sin interfaz · **[H]** lo mira una persona. Lo [H] nunca se presenta como aprobado por la máquina. Los números entre paréntesis son criterios de WCAG 2.2; su texto no se copia aquí.

| Id | Criterio | Referencia | Umbral | Cómo |
|---|---|---|---|---|
| UI-01 | Contraste del texto en los pares de tokens | 1.4.3 | 4,5:1; grande 3:1 | [S] fórmula |
| UI-02 | Contraste del texto sobre la página real | 1.4.3 | ídem | [N] estilos calculados |
| UI-03 | Contraste de bordes de campo, foco e iconos | 1.4.11 | 3:1 | [S] tokens + [N] |
| UI-04 | Colores del CSS dentro de la paleta de DESIGN.md | propio | 0 fuera | [S] |
| UI-05 | Tamaño de objetivo | 2.5.8 | ≥ 24×24 px; Fragua pide 44 en móvil | [N] medidas de cada control |
| UI-06 | Reflujo a 320 px sin desplazamiento horizontal | 1.4.10 | ancho de página ≤ ancho de ventana | [N] |
| UI-07 | Espaciado de texto ampliado sin cortar contenido | 1.4.12 | sin desbordes | [N] inyectando el espaciado |
| UI-08 | Todo operable con teclado, sin trampas | 2.1.1, 2.1.2 | 100 % | [N] recorrido con Tab + [H] |
| UI-09 | Orden de foco igual al visual | 2.4.3 | — | [H] |
| UI-10 | Foco visible y no tapado | 2.4.7, 2.4.11 | se ve el elemento con foco | [N] + [H] |
| UI-11 | `lang`, `<title>` y viewport sin bloquear el zoom | 3.1.1, 2.4.2, 1.4.4 | presentes | [S] |
| UI-12 | `alt` en imágenes, nombre en controles, etiqueta en campos | 1.1.1, 4.1.2, 3.3.2 | 0 faltantes | [S] / [N] árbol de accesibilidad |
| UI-13 | Un solo `h1` y encabezados sin saltos | 1.3.1 | — | [S] |
| UI-14 | Estado no indicado solo por color | 1.4.1 | texto o icono junto al color | [S] heurística + [H] |
| UI-15 | `prefers-reduced-motion` si hay animación o transición | 2.3.3 (AAA), práctica habitual | presente | [S] |
| UI-16 | Nada parpadea más de 3 veces por segundo | 2.3.1 | 0 | [S] duraciones + [H] |
| UI-17 | Estado vacío en cada pantalla con datos | propio | presente (`data-estado="vacio"`) | [S] |
| UI-18 | Estado de error con qué pasó, qué sigue igual y qué hacer | propio, 3.3.1 | presente y en tres partes | [S] + [H] |
| UI-19 | Estado de carga si la respuesta tarda | propio | presente (`data-estado="carga"`) | [S] + [N] |
| UI-20 | Errores de formulario junto al campo y anunciados | 3.3.1, 4.1.3 | asociados al campo | [S] / [N] |
| UI-21 | Móvil primero: el diseño existe a 360 px | propio | boceto y página a 360 | [S] boceto + [N] |
| UI-22 | Licencia anotada de cada fuente y foto | propio | 100 % | [S] |
| UI-23 | Sin recursos de red no declarados | propio | 0 | [S] |
| UI-24 | «Se siente como pedí» y coherencia con la referencia | — | — | [H] la persona marca «la vi» |

Informe: «pasa N de M comprobaciones automáticas; K quedan para revisión humana».

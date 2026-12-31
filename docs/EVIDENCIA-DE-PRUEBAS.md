# Evidencia de pruebas con proyectos

> Tipo: Referencia

Qué se probó construyendo proyectos pequeños con Fragua, qué se midió, qué se intervino a mano y qué **no** se probó. Corte: 2026-12-08, en Windows 11, sobre código aún sin publicar. Es evidencia de recorridos concretos: de aquí no sale ninguna tasa de éxito, tiempo medio ni coste medio. Las revisiones las hicieron asistentes de IA; no hubo auditoría externa ni participó ninguna persona sin conocimientos técnicos.

## Recorridos

| Prueba | Con qué se construyó | Resultado | Intervención y límites |
|---|---|---|---|
| Conversor de temperaturas | Un puente local hecho aparte, que no es parte de Fragua ni se recomienda | 16 de 16 criterios citados en pruebas; 60 pruebas en verde | El gasto quedó anotado como cero, que no es cierto |
| Guardián | Claude Code sin interfaz | Bloqueó leer un archivo de secretos, borrar `.sdd` y editar aprobaciones | No se vio en una sesión interactiva |
| Gestor de tienda | — | Solo la especificación | No se construyó |
| Sistema de notas | Claude Code con la suscripción (experimental) | 8 de 8 tareas; 159 pruebas en verde | Constitución copiada a mano y tres tareas corregidas; dos sesiones; pruebas en Docker. Ver el [tutorial](TUTORIAL-SISTEMA-DE-NOTAS.md) |
| Instalación por una persona no técnica | Simulada por asistentes en carpeta aparte | Se identificaron tropiezos | Ninguna persona real |

La vía con la suscripción de Codex no ha construido ningún proyecto y no consta ninguna respuesta suya registrada.

## Sistema de notas, en cifras

| Dato | Primera sesión | Segunda sesión |
|---|---|---|
| Llamadas al modelo | 19 | 10 |
| Tokens contados, con caché | 476.304 | 398.132 |
| Tareas terminadas | 5 | 3 |

- Importe: sin medir. Con suscripción no se anota dinero.
- El 64 % de los tokens contados fue escritura de caché del programa de la herramienta.
- Una tarea se pausó tres veces y consumió 175.184 tokens sin producir nada.

## Qué se comprobó de la aplicación construida

Con peticiones reales sobre una copia: registrar, corregir una nota, redondeo de 2,95, boletín, lista de quienes van reprobando, datos que siguen ahí tras reiniciar, archivo dañado y rechazo de peticiones de otro origen. La pantalla se revisó en un navegador sin interfaz: contraste sin fallos y sin desplazamiento de página a 320 px (la tabla del boletín sí se desplaza y oculta el promedio), y varios defectos de uso (borra sin confirmar, al ampliar mucho un aviso tapa campos, falta un estado en la lista de reprobando).

## Qué mostró sobre Fragua

- El plan aprobado no llegó completo a quien escribía el código: las rutas construidas difieren de las del plan y las pruebas pasaron.
- De 8 fallos introducidos a propósito (7 en la pantalla o en su unión con el servidor y 1 en el redondeo), 5 no los detectó ninguna prueba.
- El aviso de una pausa no decía su causa.

Están anotados en [problemas conocidos](PROBLEMAS-CONOCIDOS.md).

## Piloto externo de la ronda «Fragua 2.0» (comprobado el 2026-12-08)

Otro asistente entregó un piloto: la beta.1 con cambios en el estado, la exportación y el panel. Lo comprobamos ejecutándolo sobre una copia, en Windows 11 con Node 24, sin tocar el repositorio:

| Qué | Resultado |
|---|---|
| Sus 14 pruebas propias | 14 de 14 en verde |
| 35 archivos de prueba de Fragua relacionados (510 pruebas), sin el piloto | 500 pasan, 0 fallan |
| Los mismos, con el piloto encima | 492 pasan, 8 fallan |

De esas 8 roturas, cuatro las causa un fallo que la base ya tenía (la prueba fijaba el fallo o una regla de accesibilidad demasiado estrecha), tres son defectos del piloto (una vista del panel quedaba vacía y un número de versión que los textos prohíben) y una depende de si se adopta su vista nueva. El informe del piloto no ejecutó la suite de Fragua: sus capturas solo muestran sus propias 14 pruebas.

## Cambios «aplicables ya», prueba antes y después (2026-12-08)

Cada prueba se escribió antes del cambio y se vio fallar; después, en verde. Windows 11, Node 24, sin Docker.

| Cambio | Antes | Después |
|---|---|---|
| Contrato: veredicto `no_verificable` | 3 y luego 4 pruebas fallan de 39 | 39 de 39 |
| `aprobar` con estado que no es un objeto | 4 de 7 fallan | 7 de 7 |
| `decisions` no carga código del proyecto | 1 de 1 falla | 1 de 1 |
| Servidor de herramientas y rutas protegidas | 3 de 3 fallan | 3 de 3 |
| Textos sin promesas de Spec Kit ni OpenSpec | 3 de 4 fallan | 4 de 4 |
| Arranque del panel | 6 de 6 fallan | 6 de 6 |
| Detector de cortes forzados | 1 de 8 falla | 8 de 8 |

El resultado de la suite rápida completa está en el informe de la ronda, fuera del paquete. No se probó en Linux ni en macOS.

## Lo que falta por probar

1. Repetir el sistema de notas desde cero sin ninguna intervención.
2. Un proyecto en Python y otro en Go.
3. Una construcción completa con Codex.
4. Cinco personas sin conocimientos técnicos instalando y llegando a su primera especificación.
5. La aplicación construida usada por una persona de secretaría y por otra con lector de pantalla.
6. Intentos de engaño desde un proyecto clonado.

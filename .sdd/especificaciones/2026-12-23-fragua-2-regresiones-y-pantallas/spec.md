# Especificación: regresiones parciales y pantallas sin revisar (Fragua 2.0)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-23
> Origen: plan de la ronda «Fragua 2.0» y auditoría externa del 2026-12-14; fichas E1-08, E1-12, E2-01, E4-02, E5-03, E5-07, E5-08, la regla I1 y ADR-94.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen.

## 1. Contexto y motivación

La auditoría encontró fichas que se daban por cerradas con un hueco: lectores del estado que se tragan un archivo ilegible, una importación que fija la etapa sin que lo decida una persona, una skill que nadie enlaza y una pantalla que nadie ha mirado y de la que el veredicto no dice nada. También una regla de ingeniería que no distingue un comentario de un cambio de conducta.

## 2. Objetivo

Cerrar esos huecos sin tocar el guardián, sin dependencias nuevas y sin cambiar el contrato público.

## 3. Requisitos y criterios de aceptación

- **CA-001-01 (E1-08)** El estado del proyecto se lee por el lector único. Con un `estado.json` ilegible, la decisión de tecnología no se da por inexistente: se dice que el estado no se puede leer. Que no exista el archivo sigue siendo «sin decisión». `medidas` y `verificar --comprobar-aprobaciones` lo dicen y salen con 1, también con `--json`; `doctor` es un diagnóstico y solo sale con 1 con `--estricto`.
- **CA-001-02 (E1-12)** `fragua import` no fija la etapa que trae el archivo importado sin una terminal y el código tecleado (ADR-81). Sin ellos importa lo demás, conserva la etapa anterior, lo dice y sale con 1. Lo mismo con un código que no coincide o una etapa que no es de Fragua.
- **CA-001-03 (E2-01)** En modo por turnos, el mismo rechazo dos veces seguidas detiene la tarea con motivo, archivo y qué hacer, sin gastar un tercer intento.
- **CA-001-04 (E5-07)** Las pruebas de mutación alteran también el código JavaScript escrito dentro de los `<script>` de un HTML, sin tocar el resto del documento. Lo que no se pueda analizar se dice; no cuenta como aprobado.
- **CA-001-05 (E4-02)** `sdd.constitucion`, `sdd.crear-app` y `architecture-designer` usan la skill `eleccion-tecnologia`, y ningún otro comando, agente ni skill propone una pila por defecto.
- **CA-001-06 (E5-08)** Si la especificación activa tiene pantalla, `verificar` dice «pantalla sin revisar» mientras una persona no marque que la vio. La marca la pone solo una persona, en una terminal y con código tecleado, y deja de valer si la pantalla cambia. No cambia el veredicto, el código de salida ni el JSON.
- **CA-001-07 (I1)** Un commit que toca código del producto pasa la regla si toca `tests/` o si el árbol sintáctico de cada archivo tocado es igual antes y después. Lo demás necesita una dispensa firmada por la persona, con la prueba posterior que lo cubre. Una dispensa sin firma no exime.
- **CA-001-08 (E4-05)** Al leer los manifiestos del proyecto para el mensaje al modelo, una ruta vetada no llega al mensaje.
- **CA-001-09 (ADR-94)** El permiso de subir tiene su prueba en la puerta, su fila en el mapa de controles, sus límites en los documentos de garantías y sus casos de evaluación.
- **CA-001-10 (E5-08, parte sin navegador)** Al marcar la pantalla como vista, la persona puede adjuntar dos capturas hechas por ella, de anchos distintos. Fragua lee el ancho de cada imagen, guarda su huella y su ancho en la marca firmada y lo dice al verificar. Una captura que no es una imagen legible, o dos del mismo ancho, no se aceptan. Si después falta o cambia una captura, se dice. Sin capturas sigue diciendo «sin captura». Fragua no las toma ni comprueba que muestren esa pantalla.
- **CA-001-11 (E2-03)** En JavaScript, si la orden de pruebas es `npm test` y el proyecto no tiene script `test`, o tiene el que deja `npm init`, eso no vale como rojo: `fragua run` se detiene, dice la causa y qué hacer, y no llama al implementador. `verificar --rojo-desde` usa el mismo criterio.
- **CA-001-12 (E1-12)** `fragua comprobar-sitio --marcar` pide terminal real, fuera de integración continua, y un código tecleado. Sin ellos no marca nada, lo dice y sale con 1.
- **CA-001-13 (E1-08)** `fragua` sin argumentos, con un `estado.json` ilegible, lo dice y sale con 1.
- **CA-001-14 (E2-05)** `requirements.txt` no admite `--index-url`, `--extra-index-url`, `--find-links`, `--trusted-host`, `--pre`, `-e` ni `--no-binary`, tampoco en su forma corta: se detiene con el motivo.
- **CA-001-15 (J-04)** Ninguna clave de la configuración de ejemplo promete un efecto que nadie aplica.

## 4. Fuera de alcance

- El navegador real (E5-06) y las capturas automáticas de E5-08, tomadas por Fragua: dependen de que el dueño acepte ADR-90 y de sus tres comprobaciones previas.
- Borrar `core/libro-clasico.js`: se hace en 6.0.0.
- La lógica del guardián, y renombrar o fusionar órdenes y agentes.
- El tope de skills de la ruta guiada (20 o 21): lo decide el dueño.

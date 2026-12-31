# Depurar por la causa

Se usa cuando una verificación o una prueba falla. No se cambia código hasta saber por qué falla.

1. **Reproducir.** La orden exacta, la entrada y la salida. Si no se reproduce, se dice; no se «arregla» a ciegas.
2. **Leer el error entero**, con su archivo y línea, y mirar qué cambió desde la última vez que pasaba.
3. **Acotar.** Seguir el dato malo hacia atrás hasta el primer sitio donde ya está mal. En un recorrido de varias piezas, comprobar la entrada y la salida de cada una antes de culpar a la última.
4. **Una hipótesis por vez**, escrita en una frase: «falla porque…». Se comprueba con el cambio más pequeño o con una medición. Si no se cumple, se deshace antes de probar otra.
5. **Prueba primero.** Una prueba que falle por esa causa; luego el arreglo; luego la suite.
6. **Parar a tiempo.** Tras tres arreglos fallidos, el problema suele estar en el diseño: se explica a la persona y se decide con ella.

Prohibido: dar por bueno un arreglo sin haber visto fallar y pasar la prueba; borrar o aflojar una prueba para que pase; juntar el arreglo con una limpieza (la simplificación va en un cambio pequeño aparte, con las pruebas en verde antes y después).

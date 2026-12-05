# Verificación: 2026-12-04-asistente-guiado-en-cualquier-sistema

Fecha: 2026-12-04. Escrita por quien implementa (sin revisión independiente). Ejecutado en Windows 11 con Node 24.
Rojo: commit `f576a00` (las pruebas fallaban porque no existían las preguntas en código). Código: commit `6e83360`.
Prueba: `tests/asistente-guiado.test.js` (la CLI de verdad, con la entrada por una tubería y un perfil de usuario temporal).

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 | Cumplido por tubería | «cada pregunta recibe su línea…» y «ningún archivo de la CLI abre la entrada por una ruta del sistema». Teclado en una consola real: no verificado |
| CA-001-02 | Cumplido | «Enter toma la opción por defecto…», «tres respuestas no válidas…» |
| CA-001-03 | Cumplido | «entrada vacía», «entrada cortada a la mitad»: carpeta vacía al terminar |
| CA-001-04 | Cumplido | «sin asistente no se lee la entrada» |
| CA-002-01 | Cumplido | «seis preguntas en orden…», «la séptima pregunta fija la persona…» |
| CA-002-02 | Cumplido | «no sé da la misma salida completa que sí» (324 combinaciones) |
| CA-002-03 | Cumplido | «sobre las 324 combinaciones…», «si las respuestas apuntan más arriba…» |
| CA-002-04 | Cumplido en parte | «una frase, nombra las causas y es determinista». Que no use red ni claves se apoya en que el módulo no importa nada de proveedores, no en una prueba con la red cortada |
| CA-003-01 | Cumplido | «rechazar permite elegir igual o mayor…», «un proyecto que declaraba más no baja…», «un mínimo previo solo sube» |
| CA-003-02 | Cumplido | «cada pregunta recibe su línea y todo queda escrito» |
| CA-003-03 | Cumplido | Misma prueba y «la sección del modo sobrevive» |

## Frente a la spec 2026-11-27-asistente-guiado-multiplataforma

Cubre CA-001-01 a CA-001-05, CA-002-01, CA-002-02, CA-003-01 a CA-003-09, CA-004-01, CA-004-02, CA-005-02. CA-004-03 ya no aplica (la clave del modo existe y se escribe).

- CA-001-06 (integración continua en Windows y Linux): **no verificado en Linux**.
- CA-003-10 (sin red ni claves): cumplido en parte, ver CA-002-04.
- CA-005-01 (mismo archivo que antes para las mismas elecciones): **cambia a propósito** en un punto: la respuesta sobre cómo trabajar ahora escribe `perfil:` (antes se perdía).

## No verificado

- Teclado en una consola de Windows, macOS o Linux; Ctrl+C durante una pregunta.
- Que una persona no técnica lo entienda y el tiempo que tarda.

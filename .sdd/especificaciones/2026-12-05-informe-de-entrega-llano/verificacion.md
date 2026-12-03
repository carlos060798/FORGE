---
spec_id: 2026-12-05-informe-de-entrega-llano
fecha_verificacion: 2026-12-03
veredicto: CUMPLE_CON_LIMITES  # spec en borrador, pendiente de aprobación del dueño
---

# Verificación: informe de entrega en lenguaje llano (C-08)

Pruebas: `tests/informe-entrega.test.js` (19). Las 19 se vieron en rojo antes del código; después se añadieron dos exigencias (fecha legible y aislamiento dicho junto a las pruebas), también en rojo antes de su corrección. Los resultados se construyen como los de la verificación; una prueba usa la orden real con el Docker falso.

| CA | Qué lo prueba | Estado |
|---|---|---|
| CA-001 | Opciones que no se combinan con nada que ejecute; recorrido con la orden real; cadena idéntica antes y después. Sin red ni modelo: por lectura del código (no hay prueba con interceptor) | verificado, red y modelo solo por lectura |
| CA-002 | Sin verificaciones (código 1, nada creado) y cadena alterada (código 1, identificador y tipo de fallo) | verificado |
| CA-003 | Tabla de resultados: fallo, sin pruebas, sin entorno, rechazo previo, dos registros contradictorios, puerta que falla | verificado |
| CA-004 | Sección propia; puertas no disponibles o no lanzadas; sin puertas, sin rojo, sin medición | verificado |
| CA-005 | Registro G3 rehecho sin firma se muestra G1; registro anterior sin nivel; tabla de niveles; firma local; sin firma; G2 con rojo comprobado. El aviso con firmas que no se pueden comprobar en este equipo no tiene prueba propia | verificado salvo ese aviso |
| CA-006 | Marca en la primera línea con el proveedor de pruebas; atajo listado; frase de lo que no se puede saber | verificado |
| CA-007 | Centinelas de salida, motivo, aviso, orden de puerta, usuario, correo, rutas y un token; nombre de puerta que intenta abrir otra sección | verificado para esos casos; la redacción no cubre todos los formatos de secreto ni nombres propios sueltos dentro de la orden |
| CA-008 | Lista cerrada de términos sobre los textos de la tabla de resultados, el proveedor de pruebas y la orden real | verificado para el texto propio; un nombre puesto por el proyecto puede contener esas palabras |
| CA-009 | Guarda, repite sin error, no sobrescribe un archivo retocado; sin la opción no se crea la carpeta | verificado |
| CA-010 | Dos generaciones iguales; huella y posición; sección de origen y glosario. La cita es por sección y tabla, no frase a frase | verificado con ese límite |
| CA-011 | Pasadas las pruebas existentes relacionadas, comprobación de tipos y de estilo; el formato del resultado de la verificación no cambia | verificado en esta rama, sin la suite completa |

## Respecto de la spec 2026-11-27-informe-de-entrega

No se implementa: inglés (HU-004), cita por campo en cada afirmación (CA-002-02, aquí por tabla), revisión con IA (CA-003-07), título de la especificación (CA-002-06) ni prueba con lectores (§12). Esa spec sigue en borrador y no se tocó.

## No verificado

- Ningún lector no técnico lo ha leído.
- Con Docker real y en Linux no se ha ejecutado.
- Rendimiento con una cadena grande.

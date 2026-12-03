---
id: 2026-12-05-informe-de-entrega-llano
titulo: "Informe de entrega en lenguaje llano, generado desde la última verificación registrada"
tamano: pequeño
estado: borrador
creada: 2026-12-02
autor: humano  # redactada por Claude por encargo; la aprobación es del dueño
etiquetas: [informe, entrega, evidencia, no-tecnicos, honestidad, brecha-C-08]
---

# Especificación: informe de entrega en lenguaje llano

> **Estado: borrador, sin aprobar.** Brecha C-08 del plan maestro (2026-12-02).

## Contexto

La evidencia de cada verificación está pensada para una máquina. Quien recibe una entrega y no es técnico no puede saber qué se comprobó, qué no, ni cuánto vale. La spec `2026-11-27-informe-de-entrega` (borrador) pide ese informe en español e inglés. Esta entrega su parte en español; no la sustituye. El inglés depende de una decisión del dueño que no está tomada.

## Criterios de aceptación

- **CA-001**: Una opción de la orden de verificación produce el informe a partir de la última verificación de la cadena de evidencia, comprobada antes, y de nada más. No llama a ningún modelo, no usa la red, no ejecuta pruebas y no cambia la cadena. (P1)
- **CA-002**: Con la cadena rota o sin ninguna verificación registrada no se genera informe: la orden termina con un código distinto de 0 y dice qué informe falla y por qué, o cómo registrar una verificación. (P1)
- **CA-003**: El informe abre con un resumen que dice el resultado, qué se comprobó, qué no y el nivel de garantía. El resultado y cada línea salen de los datos y códigos de resultado registrados. Nunca dice que pasó si las pruebas o una comprobación adicional no pasaron, si no se ejecutó nada o si el registro se contradice. (P1)
- **CA-004**: «Lo que no se comprobó» es una sección propia: comprobaciones adicionales sin ejecutar o no declaradas, rojo antes de verde, medición de la fuerza de las pruebas, aprobación de la especificación y lo que la verificación nunca cubre. (P1)
- **CA-005**: El nivel de garantía mostrado es el registrado, rebajado si los hechos registrados no lo respaldan, y nunca elevado. Un registro sin nivel se muestra como no registrado. El informe explica todos los niveles, dice si la firma es local o no hay firma, y si no se puede detectar el borrado de las verificaciones más recientes. (P1)
- **CA-006**: Lo hecho con el proveedor de pruebas lleva la marca de «sin modelo real» en la primera línea. Los atajos registrados se listan; el informe nunca afirma que no se usó ninguno. (P1)
- **CA-007**: El informe no incluye salida de las pruebas, textos libres de error, secretos, rutas absolutas, correo ni usuario del sistema. Los textos que vienen del proyecto salen redactados, acotados y sin poder alterar la estructura del documento. (P1)
- **CA-008**: El informe no usa palabras de garantía sin respaldo («certificado», «garantizado», «seguro», «libre de errores», «aprobado por Fragua»). (P1)
- **CA-009**: Con una opción explícita se guarda dentro de la carpeta del proyecto, con la verificación a la que corresponde en el nombre, sin sobrescribir un archivo distinto. Sin la opción no se crea ningún informe. (P2)
- **CA-010**: La misma cadena produce el mismo texto. El informe identifica la verificación (huella y posición), dice de qué campo sale cada dato y define los términos técnicos que usa. (P2)
- **CA-011**: Las formas de uso, el formato del resultado de la verificación y los códigos de salida que ya existían no cambian. (P1)

## Significado del código de salida

0 quiere decir que el informe se generó, no que la entrega haya pasado: eso lo dice el informe y, para un programa, su salida legible por máquina. 1: no se generó o no se pudo guardar.

## Fuera de alcance

- Versión en inglés, formato para imprimir y datos de quien entrega o recibe.
- Informe de sitios sin código: la revisión de un sitio estático tiene su propio informe y no entra en la cadena.
- Prueba con lectores no técnicos.

# Especificación: el diagnóstico no se contradice

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: informe de producto del cierre (2026-12-03), mejora 3.
> Relacionada con: specs `2026-12-04-modos-en-init-y-diagnostico` (CA-002-02, que esta precisa) y `2026-12-01-independencia-del-anfitrion`

## 1. Contexto y motivación

Recién instalado, el diagnóstico daba por bueno el proveedor de modelos y a la vez avisaba dos veces de que no había ninguno (una de ellas en dos idiomas), decía que no encontraba un archivo de instrucciones que la instalación acababa de crear y enumeraba once requisitos de un modo que nadie había pedido.

## 2. Objetivo

Quien acaba de instalar lee cada hecho una sola vez, sin contradicciones y en un solo idioma.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Sin proveedor configurado, el diagnóstico lo dice en un único aviso, lo cuenta como un único problema y no marca como correcto nada sobre el proveedor.
- **CA-001-02** Ese aviso está solo en español.
- **CA-001-03** El diagnóstico no dice que falte un archivo de instrucciones que la instalación creó. El archivo opcional adicional solo se menciona cuando existe, y con su ruta.
- **CA-001-04** Si el proyecto no declaró un modo de riesgo, la lista de requisitos del modo siguiente no se muestra: una línea dice cómo pedirla.
- **CA-001-05** Con el modo declarado, o pidiéndola, la lista se muestra como antes.

## 4. Fuera de alcance

El mensaje que da la ejecución del ciclo cuando no hay proveedor; los demás apartados del diagnóstico.

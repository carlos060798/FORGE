# Especificación: no gastar a ciegas ni dar por bueno lo que no lo es

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-28
> Origen: dos pruebas de la beta.3 y el consenso de sus informes (mejoras M1 a M6).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No toca el guardián ni las firmas ya registradas.

## 1. Contexto y motivación

En las pruebas, criterios numerados de otra forma no llegaron a ningún agente y nadie avisó; se gastó en tareas que se pausaron. Además, una variable de autor contaba como autenticación, un proyecto sin pruebas recibía una orden de pruebas que siempre salía bien, la constitución sin rellenar viajaba a los agentes, la pausa perdía el principio de lo pedido y el paquete publicado decía no estarlo.

## 2. Criterios de aceptación

- **CA-001-01** Una especificación o una tarea con identificadores de criterio que no siguen la forma `CA-001-01` detiene la aprobación, la ejecución y la reanudación antes de llamar a ningún modelo, y se dice cuáles son y cuál es la forma esperada.
- **CA-001-02** Un nombre de variable que solo habla del autor no se toma por autenticación; los de autenticación y autorización se siguen detectando.
- **CA-001-03** Sin forma de probar detectada, la orden de pruebas propuesta no puede salir bien y ningún archivo generado la presenta como una orden válida.
- **CA-001-04** Ningún texto de la plantilla de constitución que sigue sin rellenar llega a un agente.
- **CA-001-05** El motivo de una pausa conserva su principio, es el mismo al ejecutar y al retomar, y dice qué recibió el agente.
- **CA-001-06** Los textos del paquete no dicen que la versión que se está leyendo está sin publicar.

## 3. Fuera de alcance

- Cerrar el ciclo tras volver a firmar, quién decide en una pausa y el guardián (tandas siguientes).
- Cambiar los tiempos de espera.

---
id: 2026-12-04-aislamiento-so-declarado
titulo: "Aislamiento de sistema operativo: nivel declarado y nunca silencioso, antes de que exista el mecanismo"
tamano: pequeño
estado: borrador
creada: 2026-12-02
autor: humano  # redactada por Claude (equipo de verificación); la aprobación es del dueño
etiquetas: [sandbox, aislamiento, garantia, brecha-C-05]
---

# Especificación: aislamiento de sistema operativo declarado

## Contexto
Brecha C-05. La spec `2026-12-02-aislamiento-sin-docker` (borrador) y ADR-47 (propuesta) diseñan un nivel `aislado-so`. Su mecanismo exige instalar un paquete y, en Windows, una instalación con elevación que cambia el equipo; eso no se puede comprobar aquí sin instalar en el sistema. Esta spec cubre solo lo que se puede comprobar ya: el nivel existe en el cálculo de garantía con su techo, su texto de límites, y pedir el mecanismo hoy detiene la orden diciendo por qué.

## Criterios de aceptación
- **CA-001**: El cálculo del nivel de garantía acepta el hecho de aislamiento `aislado`, `aislado-so` o `local`; con `aislado-so` nunca da G2 ni G3, aunque todo lo demás se cumpla (tabla de combinaciones). (P1)
- **CA-002**: Existe un texto único, en español e inglés, de lo que `aislado-so` **no** garantiza: lectura del equipo fuera de la copia, kernel compartido, sin límites de recursos. (P1)
- **CA-003**: Si el proyecto pide como mecanismo de aislamiento uno de sistema operativo y el usuario lo autorizó, la orden se detiene con el código de «sin aislamiento» y un mensaje que dice que esta versión no lo implementa, que no se ejecutó nada y cómo volver al contenedor. No se usa el contenedor por defecto en su lugar ni se ejecuta sin aislamiento, haya o no Docker. (P1)
- **CA-004**: Sin la autorización del usuario, el comportamiento es el de hoy (mecanismo no autorizado). (P1)

## Fuera de alcance
- El ejecutor real con el mecanismo, sus sondas y `doctor` (spec `2026-12-02-aislamiento-sin-docker`, CA-002-02 a CA-004).

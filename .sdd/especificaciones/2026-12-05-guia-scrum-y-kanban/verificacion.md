# Verificación: guía breve de uso con Scrum y Kanban

> Autoevaluación de Claude, sin revisión independiente. Fecha: 2026-12-05.

## Qué se ejecutó

- `tests/guia-scrum-kanban.test.js`: en rojo antes de escribir la guía (4 de 4: no existía) y en verde después.

## Criterios

| Criterio | Cómo se comprobó |
|---|---|
| CA-001-01 | la sección «Lo que Fragua no hace» nombra cada ausencia |
| CA-001-02 | cada orden citada se busca en la línea de órdenes y en `commands/`; las de fuera del perfil esencial llevan el aviso |
| CA-001-03, CA-001-04 | texto de la guía y enlace del índice |

## Límites

- La prueba comprueba que las órdenes existen, no que cada frase describa bien lo que hacen: eso se contrastó leyendo el código y la documentación.
- Ningún equipo ha seguido la guía.

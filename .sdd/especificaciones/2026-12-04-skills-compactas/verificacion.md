# Verificación: instrucciones más cortas y menos atadas entre sí

> Fecha: 2026-12-02. Escrita por quien implementó; **no es una revisión independiente**.
> Pruebas: `tests/skills-compactas.test.js` y `tests/skills-estandar.test.js`.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | Planificar pasa de 554 líneas de archivo a 481; cumplimiento, de 524 a menos de 410 |
| CA-001-02 | Hecho | Prueba. También se corrigió el paso repetido del comando de constitución |
| CA-001-03 | Parcial | La prueba busca las dos formas halladas. Quedan en el comando de cumplimiento ejemplos ilustrativos que nadie ha contrastado, y su descripción sigue prometiendo cumplimiento regulatorio (brecha C-13, sin tocar) |
| CA-002-01 | Hecho | Prueba |
| CA-003-01 | Hecho en el texto | Prueba sobre el texto. El comportamiento de un modelo con el comando acortado no se ha medido |

## Sin hacer o sin comprobar

- Las dependencias entre skills siguen existiendo en otros comandos y skills; quedan anotadas en `docs/limitations.md`. `deploy-vercel` no se fundió (retirar una skill cambia la interfaz pública).
- Quedan 16 líneas de margen en planificar.

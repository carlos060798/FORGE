# Verificación: quien llega nuevo termina el recorrido sin quedarse atascado

> **Autoevaluación de Claude, sin revisión independiente.** La especificación está en borrador y sin aprobar.

## Criterios y cómo se comprobaron

Salvo donde se dice otra cosa, la prueba es `tests/recorrido-usuario-nuevo.test.js`, que ejecuta la orden real en carpetas temporales con la carpeta personal también temporal. Cada grupo se confirmó en rojo antes de su corrección.

| Criterio | Cómo | Resultado |
|---|---|---|
| CA-001-01 y CA-001-02 | Cada guía de entrada dice, antes de su primer bloque de órdenes, lo de PowerShell, `npm.cmd`, `fragua.cmd` y el Símbolo del sistema, sin proponer rebajar la política | Pasan. Es una comprobación del texto |
| CA-002-01 | Se buscan los motivos de ejemplo en código, órdenes, skills y documentos, y se ejecuta la orden que propone el rechazo de `step plan` | Pasa. La búsqueda es por patrón (`--motivo "…"`) |
| CA-003-01 a CA-003-03 | `init --template`, `aprobar spec` sin terminal, `step plan` antes y después de una aprobación registrada solo en el proyecto temporal; proyecto con estado previo | Pasan |
| CA-003-04 | Cabecera de las tres plantillas; con `--preset startup`, la especificación copiada dice `docker` | Pasan |
| CA-004-01 a CA-004-03 | `config set` y `config get` sobre la configuración de ejemplo, con finales de línea de Windows y sin la sección | Pasan |
| CA-004-04 | `run` con dos secciones `llm:` | Pasa: no sale con 12 y nombra archivo y línea, sin traza |
| CA-004-05 | Guías, mensaje de «sin proveedor» y ayuda de `config` | Pasa |
| CA-005-01 y CA-005-02 | Opciones y argumentos desconocidos: código 7 y carpetas vacías; todas las opciones que lista la ayuda se aceptan | Pasan |
| CA-006-01 y CA-006-02 | `init --preset startup`, `enterprise` y `lean`; las cuatro guías | Pasan. Aparte, en un proyecto temporal con `--preset startup`, `fragua verificar` falló diciendo que falta la puerta de seguridad |
| CA-007-01 a CA-007-07 | Códigos 12 y 6 reales; texto del ejemplo sin modelo; `status` con carpetas vacías; `doctor` recién instalado, estricto y con `.sdd/motor/`; nombre en `package-lock.json`; forma del registro de cambios; enlaces de `FABRICA.md` | Pasan |

## Pruebas existentes que cambian

- `tests/doctor-instalacion.test.js` (CA-D06) y `tests/instalacion-que-bloquea.test.js` (CA-006-01): los recuentos de problemas que incluyen el proveedor se piden ahora con `doctor --estricto`, con las mismas cifras. Es la enmienda declarada en la especificación.
- `tests/asistente-guiado.test.js`: la línea `modo:` que escribe la instalación guiada conserva su comentario.

## Pruebas y comprobaciones ejecutadas

En Windows 11 con Node 24, un archivo cada vez (`--test-concurrency=1`), sin Docker y sin ningún modelo real:

- `tests/recorrido-usuario-nuevo.test.js`: 34 pruebas, 34 pasan.
- Archivos relacionados con instalación, configuración, diagnóstico, proveedor, aprobación y documentos: pasan, salvo dos con fallos en código que esta especificación no toca:
  - `tests/contrato-publico.test.js`: 1 falla de 38 (`integracion:comparar_historias` está en el tipo de eventos y no en `tipos-evento.json`).
  - `tests/modos-lectores.test.js`: 3 fallan de 10 (la caracterización no incluye los valores por defecto de la sección `revision`).
- `npm run typecheck`, `npm run estilo`, `node scripts/generar-skills.mjs --verificar` y `node scripts/generar-anfitriones.mjs --verificar`: código 0.
- `npm run emular`: 26 instalaciones emuladas, 0 comprobaciones con fallo.

## Límites

- No se ejecutó la suite completa ni la rápida desde esta rama.
- El fallo de PowerShell con los guiones `.ps1` no se ha reproducido en esta verificación: el aviso se basa en el recorrido que lo observó. Que `npm.cmd` y `fragua.cmd` arranquen no lo comprueba ninguna prueba.
- `fragua aprobar spec` en una terminal real no se ha ejercitado: la prueba comprueba que sin terminal pide una, y registra la aprobación del proyecto temporal por código.
- `config set` trabaja por líneas, con claves de uno o dos niveles. Una sección escrita en una sola línea no se amplía.
- `doctor` entiende «ya se ejecutaron tareas» como que existe `.sdd/motor/`. El modo clásico y una ejecución que se detiene antes de empezar pueden no crearlo.
- El aviso de los presets exigentes se decide por lo que declara la configuración; la instalación no comprueba si Docker responde.
- Rechazar opciones desconocidas vale solo para `init`.
- Repetir `init --template` vuelve a escribir la especificación de la plantilla encima de la que hubiera, igual que antes de esta especificación: los cambios hechos a mano en ese archivo se pierden.
- Las traducciones al inglés no las ha revisado una persona.

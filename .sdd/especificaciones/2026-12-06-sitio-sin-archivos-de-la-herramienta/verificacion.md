# Verificación: la comprobación del sitio no cuenta los archivos de la herramienta

> Spec en borrador. Pruebas: `tests/sitio-archivos-de-la-herramienta.test.js` (Windows).

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 | Cumplido | «una página con la herramienta instalada cuenta 1 archivo y no avisa de programas»; comprobado también a mano tras `fragua init` en una carpeta vacía (antes 48 archivos y 14 programas; después 1 y ninguno) |
| CA-001-02 | Cumplido | «el informe declara qué se dejó fuera…», «sin nada que excluir…» |
| CA-001-03 | Cumplido | «un secreto o un archivo de credenciales dentro de lo instalado sigue siendo un error» |
| CA-001-04 | Cumplido con límite | Rutas directa, codificada, escrita en un programa y dirección base. Una ruta que un programa compone por trozos no se detecta: queda solo la declaración de lo excluido y el aviso de programas propios |
| CA-001-05 | Cumplido | «una carpeta con ese nombre fuera de la raíz…», «el resto de .github sigue siendo parte del sitio» |
| CA-001-06 | Cumplido | «lo que ya se dejaba fuera se declara y enlazar ahí sigue fallando» |

No se distingue, dentro de una carpeta de la herramienta, lo que instaló Fragua de lo que puso otra persona (fuera de alcance). No se probó con personas.

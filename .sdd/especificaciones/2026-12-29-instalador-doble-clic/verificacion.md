# Verificación: instalar en Windows con doble clic

Autoevaluación del 2026-12-30 en Windows 11 (un equipo de desarrollo que ya tenía Node.js). Sin revisión independiente. La especificación está sin aprobar.

Las pruebas (`tests/instalador-doble-clic.test.js`) abren los mismos `.cmd` que la persona, con un registro de npm local, un paquete de mentira y todas las carpetas en una temporal con espacios y tildes.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Parcial | El recorrido completo con la política `Restricted` en ese proceso. Falta un Windows recién instalado |
| CA-001-02 | Parcial | Sin Node.js y con uno antiguo; sin un sí no se llama a winget, y si winget falla se dice. La instalación real de Node.js y la apertura del navegador no se probaron |
| CA-001-03 | Sí | Huella distinta, huella ausente y dos paquetes a la vez: no se instala nada |
| CA-001-04 | Sí | Conexión rechazada, respuesta 407 y versión inexistente. No se probó con un proxy real ni con una red que inspecciona el tráfico |
| CA-001-05 | Sí | «José Núñez», «Descargas ñ», «mi página». Alfabetos que la página de códigos de Windows no cubre: sin probar; si el acceso no se guarda bien, se borra y se dice cómo abrir la carpeta |
| CA-001-06 | Sí | Repetir, versión más nueva ofrecida, más antigua ignorada, carpeta con archivos y preparación que falló |
| CA-001-07 | Sí | Se conservan los archivos de la persona y un acceso ajeno con nombre parecido |
| CA-001-08 | Parcial | La prueba mira que el texto lo diga; el aviso de SmartScreen no se provocó |

Además, a mano y en una carpeta temporal «real Peña»: la 5.0.0-beta.3 descargada de npm y su `init` real; después la 5.0.0-beta.4 desde un `.tgz` al lado, y la desinstalación. Ahí se vio que el instalador no reconocía una carpeta ya preparada (miraba un archivo que `init` no crea); está corregido y con prueba. Quitar los archivos del proyecto lo confirma una persona en su terminal: sin ella, Fragua se niega y el instalador sigue; con ella no se probó. En una ventana real oculta se comprobó que `init` ve a la persona y puede preguntar; las preguntas en sí no se contestaron.

No se hizo: probarlo con una persona no técnica, en un Windows limpio, en Windows 10, con una política impuesta por una organización, ni un equivalente para macOS y Linux.

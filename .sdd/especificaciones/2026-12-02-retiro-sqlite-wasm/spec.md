# Especificación: retiro de `@sqlite.org/sqlite-wasm` y aviso de traducción no revisada

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: ADR-33 (propuesta; esta spec ejecuta lo que decide, sin cambiar su estado); spec `2026-11-27-honestidad-documental-2` (I6, número de dependencias); spec `2026-12-02-higiene-proyecto-abierto` (R006, entrada bilingüe; su §«Fuera de alcance» dejaba el retiro como decisión del dueño); constitución, Principio IV (dependencias)
> Origen: el dueño ordenó en el chat de la sesión del 2026-12-02 ejecutar las decisiones 8 (retirar la dependencia) y 9 (marcar la traducción al inglés como no revisada) del análisis de la fase de higiene. La orden no cambia el estado de ningún ADR ni de ninguna especificación.

## 1. Contexto y motivación

`package.json` declara tres dependencias de ejecución: `@anthropic-ai/sdk`, `@sqlite.org/sqlite-wasm` y `acorn`. La constitución dice que el paquete «tiene dos» y ningún ADR justifica la tercera. El ADR-33 documentó el 2026-11-27 que ningún archivo de código la importa; lo que usa el código es el módulo nativo `node:sqlite`, cargado de forma perezosa y solo en Node 22.5 o superior (`core/decisions/decision-store.js`, `guardian/agent-memory.js`, `guardian/shared/config.js`). El paquete además declara `engines.node >=22`, por encima del mínimo del proyecto (Node 20), que el Principio IV pide evitar para dependencias de ejecución.

Las traducciones al inglés de `README.md` y `QUICK-START.md` (`README.en.md`, `QUICK-START.en.md`) las hizo un modelo y no las ha leído ninguna persona. Su cabecera dice que la versión en español manda, pero no dice que nadie las revisó.

## 2. Objetivo

El paquete declara las dependencias que usa: dos. Los documentos vigentes dicen lo mismo que `package.json`. Quien lea una traducción al inglés sabe, desde la primera línea, que no la ha revisado una persona y que manda el español.

## 3. Decisiones

- Se retira `@sqlite.org/sqlite-wasm` de `package.json` y de `package-lock.json`, editando los dos a mano (sin `npm install`, sin tocar `node_modules`). Antes se comprobó otra vez con búsqueda que ningún archivo de código, prueba ni script la importa, y que en el archivo de bloqueo solo el proyecto raíz la exige.
- Los documentos vigentes pasan a nombrar dos dependencias. Los documentos con fecha (análisis, informes de seguridad, tabla de problemas conocidos) conservan lo que dijeron ese día y llevan una nota que dice que quedó superado, como pedía el ADR-33.
- El ADR-33 sigue en `propuesta`. Se le añade una nota fechada: el dueño ordenó el retiro en el chat; pasar el ADR a `aceptada` es acto suyo.
- La constitución no se toca: tras el retiro su razón («dos dependencias») vuelve a ser cierta.
- El aviso de las traducciones es la primera línea visible de cada archivo, con el texto exacto «Machine-assisted translation, not reviewed by a person; the Spanish text prevails».

## 4. Requisitos y criterios de aceptación

### Requisito 001: la dependencia

- **CA-001-01** `package.json` declara exactamente dos dependencias de ejecución: `@anthropic-ai/sdk` y `acorn`.
- **CA-001-02** `package-lock.json` coincide: el proyecto raíz declara esas dos y ningún paquete del archivo se llama `sqlite-wasm`.
- **CA-001-03** Ningún archivo `.js`, `.mjs` ni `.cjs` de `core/`, `cli/`, `guardian/`, `claude-hooks/` ni `scripts/` nombra `@sqlite.org`.
- **CA-001-04** Los documentos vigentes (`CONTRIBUTING.md`, `SECURITY.md`, `docs/mapa-de-modulos.md`, los tres capítulos de la guía desde cero que lo citaban, `docs/MIGRACION-5.0.md`, `docs/MERCADO-CLASIFICACION.md` y `docs-site/assets/data.js`) no nombran `sqlite-wasm` ni dicen «tres dependencias» (ni «3 dependencias», ni «three dependencies»); `docs/mapa-de-modulos.md` dice que son dos.
- **CA-001-05** El análisis DOFA, el informe de ciberseguridad y la tabla de problemas conocidos conservan su texto y llevan una nota que dice que ese punto quedó superado por el retiro (ADR-33).
- **CA-001-06** El ADR-33 sigue en estado `propuesta` y lleva la nota fechada de la orden del dueño, que deja el cambio de estado para él.
- **CA-001-07** La constitución sigue diciendo «dos dependencias» y no se modifica.

### Requisito 002: aviso de traducción

- **CA-002-01** `README.en.md` y `QUICK-START.en.md` empiezan, en su primera línea, por un aviso visible con el texto «Machine-assisted translation, not reviewed by a person; the Spanish text prevails».
- **CA-002-02** Las pruebas existentes de la entrada bilingüe (órdenes, cifras, versión, enlaces a los originales) siguen pasando.

## 5. Fuera de alcance

Cambiar el estado del ADR-33 o de cualquier otro; editar la constitución; revisar la calidad de la traducción; retirar `node:sqlite` ni la memoria con SQLite, que siguen igual (opcional, Node 22.5 o superior, con alternativa en archivos); reescribir los documentos con fecha más allá de la nota.

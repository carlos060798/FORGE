# Especificación: una portada con dos entradas

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con otras herramientas, brecha de la portada y las guías de entrada (I8).

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen. No cambia ninguna orden, garantía ni aprobación.

## 1. Contexto y motivación

La portada tenía unas 5.000 palabras y un solo público, quien ya programa. Quien no programa no encontraba su camino, las opciones de la 5.0.0-beta.4 no salían, y quien instala desde npm recibe la 5.0.0-beta.3, que no las tiene.

## 2. Requisitos y criterios de aceptación

### RF-001 Dos entradas

- **CA-001-01** La portada ofrece, en su primera sección, una entrada para quien no programa y otra para quien programa. Cada una dice qué se puede hacer hoy, qué se necesita, qué puede costar y qué no se garantiza.
- **CA-001-02** No promete a quien no programa que pueda construir un programa sin ayuda ni llevarlo a producción, y dice que no se ha probado con personas.
- **CA-001-03** La versión en inglés tiene los mismos apartados, órdenes y enlaces; si difieren, manda el español.

### RF-002 Corta y sin pérdidas

- **CA-002-01** La portada baja de 3.500 palabras. Lo que sale de ella queda en `docs/` y se enlaza.

### RF-003 Lo que dice es verdad

- **CA-003-01** Las salidas que enseña son reales, y una prueba repite la orden y compara.
- **CA-003-02** Dice qué versión da cada vía de instalación y qué opciones faltan en la publicada.
- **CA-003-03** Las guías de entrada y el sitio de documentación no contradicen a la portada.

## 3. Decisiones

- **Orden:** primero la página web y el examen de un cambio, que no gastan; después construir, que sí.
- **Marca (beta.4):** las guías la ponen junto a cada opción que la versión publicada no tiene.
- **El ciclo sin modelo**, que era un ejemplo largo de la portada, pasa a la guía de prueba.

## 4. Fuera de alcance

- Traducir las guías al inglés.
- Probar las guías con personas.
- Reescribir el sitio de documentación: solo se corrige lo que repetía la portada.

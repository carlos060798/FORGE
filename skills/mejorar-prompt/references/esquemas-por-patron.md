# Esquemas de prompt por patrón

Detalle de la skill `mejorar-prompt`: [volver a SKILL.md](../SKILL.md).

**Patrón 1 — Implementar feature:**
```
Contexto: [proyecto, stack, qué existe ya relevante para esta feature]

Tarea: Implementa [feature] con estos requisitos:
- [requisito concreto 1]
- [requisito concreto 2]

Restricciones:
- [qué no cambiar]
- [dependencias que no instalar]
- [patrones del proyecto a respetar]

Verificación: [tests a crear y ejecutar, o comando para comprobar]
```

**Patrón 2 — Depurar problema:**
```
Contexto: [qué estaba haciendo cuando ocurrió]

Tarea: Tengo este error:
[pegar el error completo con stack trace]
Archivo: [archivo y línea si lo sabes]

Formato: Antes de corregir nada:
1. Identifica la causa raíz, no el síntoma
2. Explica por qué ocurre
3. Propón el fix y justifícalo
4. ¿Qué más podría verse afectado?

Verificación: Añade un test que reproduzca el bug antes del fix y pase después.
```

**Patrón 3 — Refactorizar:**
```
Contexto: [qué módulo y por qué refactorizarlo]

Tarea: Refactoriza [archivo/módulo] para [objetivo concreto].

Restricciones:
- La API pública NO debe cambiar
- Los tests existentes deben seguir pasando sin modificarlos
- Sigue el patrón [patrón del proyecto]

Formato: Antes de tocar código, muéstrame qué cambiarías y por qué.

Verificación: Ejecuta todos los tests sin cambiarlos. Si alguno falla, el refactoring rompió algo.
```

**Patrón 4 — Explorar proyecto:**
```
Tarea: Analiza [proyecto/módulo] y responde:
- [pregunta sobre estructura]
- [pregunta sobre patrones]

Formato: [resumen breve por pregunta + diagrama ASCII si aplica]

Restricciones: No modifiques nada. Solo lectura.
```

**Patrón 5 — Escribir tests:**
```
Contexto: [qué módulo/servicio y qué hace]

Tarea: Genera tests para [archivo]. Para cada función pública:
- Un test del caso normal (happy path)
- Un test de caso edge [ejemplos]
- Un test de error [ejemplos]

Restricciones: [framework de testing del proyecto]

Verificación: Ejecuta los tests. Muéstrame la cobertura del archivo.
```

**Patrón 6 — Documentar:**
```
Contexto: [quién va a leer esta doc y para qué]

Tarea: Genera documentación para [archivo/módulo/API] incluyendo:
- [secciones necesarias]

Formato: [Markdown, JSDoc, README, etc.]

Verificación: Compara el resultado con el código real. Si falta algo, añádelo.
```

**Patrón 7 — Pedir justificación:**
```
Sobre [la implementación que acabas de hacer]:
1. ¿Qué alternativas consideraste y por qué elegiste esta?
2. ¿Qué trade-offs tiene tu decisión?
3. ¿Qué podría fallar con este enfoque?
4. ¿Qué harías diferente con más tiempo o a mayor escala?
```

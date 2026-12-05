# Especificación: un comentario en la configuración del proveedor no forma parte del valor

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> **Retrospectiva: escrita después del código.** La corrección del lector de esa sección, `leerConfigLlm` (prueba en `24d8e73`, código en `97a07ad`), se hizo sin especificación propia. Este texto describe lo que ya está hecho; no guió su construcción ni sustituye la aprobación.

## 1. Contexto y motivación

En la sección del proveedor de modelos del archivo de configuración, un comentario al final de una línea llegaba pegado al valor: el nombre elegido pasaba a incluir la explicación que la persona había escrito al lado.

## 2. Objetivo

La persona puede anotar su configuración sin cambiar lo que dice.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Un comentario al final de la línea, separado por espacios o tabulación, no forma parte del valor, con cualquiera de los dos finales de línea habituales.
- **CA-001-02** El signo de comentario dentro de comillas, o pegado al texto, se conserva como parte del valor.
- **CA-001-03** Una clave cuyo valor es solo un comentario queda sin definir.
- **CA-001-04** Se conserva el rechazo, con un error claro, de una sección escrita de una forma que el lector no entiende (sangría no admitida o todo en una línea).

## 4. Límites conocidos

Es un lector sencillo de esa sección, no un intérprete completo del formato: no trata secuencias de escape dentro de comillas, ni texto que siga a un valor entre comillas y no sea un comentario.

## 5. Fuera de alcance

Las demás secciones de la configuración; sustituir el lector por uno completo.

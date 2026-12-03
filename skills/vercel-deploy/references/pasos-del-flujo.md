# El despliegue en Vercel, paso a paso

Detalle de la skill `vercel-deploy`: [volver a SKILL.md](../SKILL.md). Las reglas de confirmación, bloqueo y copia de seguridad de SKILL.md mandan sobre cualquier paso de aquí. El código que ejecuta los pasos es [el guion](../scripts/deploy.sh): no copies fragmentos sueltos para publicar.

## 1. Comprobaciones previas (bloquean)

- `VERCEL_TOKEN` en el entorno, git, la CLI de Vercel y un repositorio git (si falta algo, código 4).
- Sin cambios sin confirmar. El guion no añade ni confirma nada: lo hace la persona, nombrando los archivos.
- Sin secretos evidentes en `src/` (lista corta de formas; no sustituye a una revisión).
- Con `package.json`: `npm test`. Sin él (sitio estático): `fragua comprobar-sitio --exigir-revision`.

## 2. Confirmación

Sin `--confirmar` el guion enseña destino, carpeta y tipo de proyecto, y termina con código 3 sin haber publicado nada.

## 3. Compilación y publicación

Si hay un framework reconocido y falta `vercel.json`, se crea. Con un guion `build`, se compila. Después, `vercel deploy --prod`; si falla o no devuelve dirección, código 1.

## 4. Comprobación de salud

Tres intentos contra la dirección publicada, esperando entre ellos; solo vale un 200.

## 5. Reversión

Si la comprobación falla, `vercel rollback` y código 1. Si la reversión también falla, se dice sin rodeos.

## 6. Registrar el resultado

Cada despliegue se **añade** como una línea a `.sdd/despliegues.jsonl`. Nunca se escribe en el estado del proyecto. El guion lo hace solo; si el despliegue se hizo por otro camino (por ejemplo, por MCP), añade la línea así, con `DEPLOY_URL` y `ESTADO` (`OK`, `REVERTIDO` o `FALLIDO`) ya definidos:

```bash
mkdir -p .sdd
printf '{"fecha":"%s","url":"%s","estado":"%s"}\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$DEPLOY_URL" "$ESTADO" >> .sdd/despliegues.jsonl
```

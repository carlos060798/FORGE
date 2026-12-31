#!/usr/bin/env bash
# vercel-deploy: comprobaciones previas, publicación, comprobación de salud y reversión.
#
# Uso (desde la raíz del proyecto):
#   bash deploy.sh [--spec-id ID] [--profile P]               comprueba y enseña qué se publicaría
#   bash deploy.sh --confirmar [--spec-id ID] [--profile P]   publica en producción
#
# Códigos de salida: 0 completado · 1 fallo · 2 uso incorrecto · 3 pendiente de confirmación · 4 falta una precondición
#
# No hace commits, no añade archivos a git y no escribe en el estado ni en la configuración del proyecto: cada despliegue se
# AÑADE como una línea a su propio registro, .sdd/despliegues.jsonl.

set -euo pipefail

CONFIRMADO=0
SPEC_ID=""
PERFIL=""
REGISTRO_DESPLIEGUES=".sdd/despliegues.jsonl"
INTENTOS=3
ESPERA=5

fallar() { local codigo=$1; shift; printf 'vercel-deploy: %s\n' "$*" >&2; exit "$codigo"; }
paso() { printf '\n── %s\n' "$*"; }
redactar() {
  local texto=$1
  if [ -n "${VERCEL_TOKEN:-}" ]; then texto=${texto//"$VERCEL_TOKEN"/[oculto]}; fi
  printf '%s\n' "$texto"
}

while [ $# -gt 0 ]; do
  case "$1" in
    --confirmar) CONFIRMADO=1; shift ;;
    --spec-id) [ $# -ge 2 ] || fallar 2 "falta el valor de --spec-id"; SPEC_ID=$2; shift 2 ;;
    --profile) [ $# -ge 2 ] || fallar 2 "falta el valor de --profile"; PERFIL=$2; shift 2 ;;
    *) fallar 2 "argumento desconocido: $1" ;;
  esac
done
# Se escriben en el registro: solo caracteres que no rompen una línea JSON
SPEC_ID=${SPEC_ID//[!A-Za-z0-9._-]/}
PERFIL=${PERFIL//[!A-Za-z0-9._-]/}

# ── Precondiciones (código 4) ────────────────────────────────────────────────
[ -n "${VERCEL_TOKEN:-}" ] || fallar 4 "falta VERCEL_TOKEN en el entorno (créalo en https://vercel.com/account/tokens y expórtalo; no lo pegues en el chat)"
command -v git > /dev/null || fallar 4 "git no está instalado"
command -v vercel > /dev/null || fallar 4 "la CLI de Vercel no está instalada (npm i -g vercel)"
git rev-parse --is-inside-work-tree > /dev/null 2>&1 || fallar 4 "este directorio no es un repositorio git"
if [ -L .sdd ] || [ -L "$REGISTRO_DESPLIEGUES" ]; then fallar 4 "«${REGISTRO_DESPLIEGUES}» es un enlace: no se escribe a través de él"; fi

# ── Comprobaciones previas ───────────────────────────────────────────────────
paso "Comprobaciones previas"
SIN_CONFIRMAR=0
git diff --quiet || SIN_CONFIRMAR=1
git diff --cached --quiet || SIN_CONFIRMAR=1
if [ "$SIN_CONFIRMAR" = 1 ]; then
  git status --short >&2
  fallar 1 "hay cambios sin confirmar. Revísalos y haz tú el commit (nombrando los archivos); este guion no los añade"
fi

if [ -d src ]; then
  codigo=0
  encontrados=$(grep -rnE 'VERCEL_TOKEN|API_KEY|SECRET|password|-----BEGIN [A-Z ]*PRIVATE KEY-----' src/) || codigo=$?
  case $codigo in
    0) printf '%s\n' "$encontrados" | cut -d: -f1,2 >&2; fallar 1 "hay nombres de secretos en src/ (archivo y línea arriba; no se muestra el contenido): revísalos" ;;
    1) ;;
    *) fallar 1 "no se pudo revisar src/" ;;
  esac
fi

if [ -f package.json ]; then
  command -v npm > /dev/null || fallar 4 "npm no está instalado"
  npm test || fallar 1 "las pruebas fallan: no se publica"
else
  command -v fragua > /dev/null || fallar 4 "sitio estático: hace falta la CLI fragua para comprobarlo"
  fragua comprobar-sitio --exigir-revision || fallar 1 "la comprobación del sitio falló o hay casillas de revisión pendientes: no se publica"
fi

FRAMEWORK="estatico"
SALIDA_BUILD=""
if [ -f package.json ]; then
  FRAMEWORK="desconocido"
  if grep -q '"next"' package.json; then FRAMEWORK="nextjs"; SALIDA_BUILD=".next"
  elif grep -q '"react"' package.json; then FRAMEWORK="react"; SALIDA_BUILD="build"
  elif grep -q '"vue"' package.json; then FRAMEWORK="vue"; SALIDA_BUILD="dist"
  elif grep -q '"astro"' package.json; then FRAMEWORK="astro"; SALIDA_BUILD="dist"
  fi
fi

# ── Confirmación: hasta aquí nada ha salido del equipo ───────────────────────
if [ "$CONFIRMADO" != 1 ]; then
  echo
  echo "Vista previa (todavía no se ha publicado nada):"
  echo "  Destino: Vercel, producción${VERCEL_PROJECT_ID:+ (proyecto $VERCEL_PROJECT_ID)}"
  echo "  Carpeta: $PWD"
  echo "  Tipo: $FRAMEWORK"
  echo "Pide confirmación expresa a la persona y, solo si la da, repite la orden con --confirmar."
  exit 3
fi

if [ -n "$SALIDA_BUILD" ] && [ ! -f vercel.json ]; then
  printf '{\n  "buildCommand": "npm run build",\n  "outputDirectory": "%s",\n  "framework": "%s"\n}\n' "$SALIDA_BUILD" "$FRAMEWORK" > vercel.json || fallar 1 "no se pudo crear vercel.json"
  echo "vercel.json creado."
fi
if [ -f package.json ] && grep -q '"build"' package.json; then
  paso "Compilación"
  npm run build || fallar 1 "la compilación falló: no se publica"
fi

# Añade una línea al registro propio; nunca reemplaza lo anterior
registrar() { # estado salud
  mkdir -p .sdd
  printf '{"fecha":"%s","url":"%s","estado":"%s","health_check":"%s","framework":"%s","spec_id":"%s","perfil":"%s"}\n' \
    "$(date -u +%Y-%m-%dT%H:%M:%SZ)" "$DEPLOY_URL" "$1" "$2" "$FRAMEWORK" "$SPEC_ID" "$PERFIL" >> "$REGISTRO_DESPLIEGUES"
}

# ── Publicación ──────────────────────────────────────────────────────────────
paso "Publicación en Vercel"
DEPLOY_URL=""
codigo=0
SALIDA=$(vercel deploy --prod --token="$VERCEL_TOKEN" 2>&1) || codigo=$?
redactar "$SALIDA"
if [ "$codigo" != 0 ]; then
  registrar "FALLIDO" "sin comprobar" || true
  fallar 1 "vercel salió con código $codigo: no se da por publicado"
fi
while IFS= read -r linea; do
  if [[ "$linea" =~ ^[[:space:]]*(https://[^[:space:]\"\\]+) ]]; then DEPLOY_URL=${BASH_REMATCH[1]}; fi
done <<< "$SALIDA"
if [ -z "$DEPLOY_URL" ]; then
  registrar "SIN_DIRECCION" "sin comprobar" || true
  fallar 1 "vercel no devolvió ninguna dirección: compruébalo en su panel"
fi

# ── Comprobación de salud ────────────────────────────────────────────────────
paso "Comprobación de salud"
CODIGO_HTTP=""
for ((i = 1; i <= INTENTOS; i++)); do
  CODIGO_HTTP=$(curl -s -o /dev/null -w '%{http_code}' --max-time 10 "$DEPLOY_URL") || CODIGO_HTTP="sin respuesta"
  echo "Intento $i/$INTENTOS: $DEPLOY_URL -> $CODIGO_HTTP"
  [ "$CODIGO_HTTP" = "200" ] && break
  if [ "$i" -lt "$INTENTOS" ]; then sleep "$ESPERA"; fi
done

if [ "$CODIGO_HTTP" != "200" ]; then
  paso "Reversión"
  if vercel rollback --yes --token="$VERCEL_TOKEN"; then
    registrar "REVERTIDO" "$CODIGO_HTTP" || fallar 1 "se revirtió, pero no se pudo anotar en $REGISTRO_DESPLIEGUES"
    fallar 1 "la comprobación de salud falló y se revirtió al despliegue anterior"
  fi
  registrar "REVERSION_FALLIDA" "$CODIGO_HTTP" || true
  fallar 1 "la comprobación de salud falló Y la reversión también: revisa el panel de Vercel ya"
fi

registrar "OK" "200" || fallar 1 "publicado en $DEPLOY_URL, pero no se pudo anotar en $REGISTRO_DESPLIEGUES"
echo
echo "DESPLIEGUE COMPLETADO: $DEPLOY_URL"
echo "Anotado en $REGISTRO_DESPLIEGUES."

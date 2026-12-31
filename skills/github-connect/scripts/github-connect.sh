#!/usr/bin/env bash
# github-connect: crea el repositorio remoto (privado salvo que se pida otra cosa) y sube el proyecto.
#
# Uso (desde la raíz del proyecto):
#   bash github-connect.sh [nombre] [descripción] [private|public]
#   bash github-connect.sh [--nombre N] [--descripcion D] [--visibilidad private|public] [--rama R]
#   ... --confirmar <huella>   publica lo que mostró la vista previa; sin esto no publica nada
#
# Códigos de salida: 0 completado · 1 fallo · 2 uso incorrecto · 3 pendiente de confirmación · 4 falta una precondición
#
# No escribe en el estado ni en la configuración del proyecto: anota la conexión en su propio archivo, .sdd/github.yaml.

set -euo pipefail

NOMBRE=""
DESCRIPCION="Proyecto creado con Fragua"
VISIBILIDAD="private"
RAMA="main"
CONFIRMACION=""
TAMANO_MAXIMO=5242880
CONEXION=".sdd/github.yaml"
# Una credencial escrita dentro de un archivo (lista corta: no sustituye a una revisión de secretos)
CONTENIDO_SECRETO='(gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[0-9A-Z]{16}|(^|[^A-Za-z0-9_-])sk-[A-Za-z0-9_-]{32,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)'

fallar() { local codigo=$1; shift; printf 'github-connect: %s\n' "$*" >&2; exit "$codigo"; }
uso() { fallar 2 "$* (uso: github-connect.sh [nombre] [descripción] [private|public] [--confirmar <huella>])"; }

# Quita credenciales de lo que se muestra
redactar() {
  local texto=$1
  if [ -n "${GITHUB_TOKEN:-}" ]; then texto=${texto//"$GITHUB_TOKEN"/[oculto]}; fi
  if [ -n "${GH_TOKEN:-}" ]; then texto=${texto//"$GH_TOKEN"/[oculto]}; fi
  printf '%s\n' "$texto" | sed -E 's/(gh[pousr]_|github_pat_)[A-Za-z0-9_]+/[oculto]/g'
}

# Ejecuta una orden, muestra su salida redactada y devuelve SU código
correr() {
  local salida codigo=0
  salida=$("$@" 2>&1) || codigo=$?
  if [ -n "$salida" ]; then redactar "$salida"; fi
  return "$codigo"
}

# ── Argumentos ───────────────────────────────────────────────────────────────
posicion=0
while [ $# -gt 0 ]; do
  case "$1" in
    --nombre|--repo-name) [ $# -ge 2 ] || uso "falta el valor de $1"; NOMBRE=$2; shift 2 ;;
    --descripcion|--repo-description) [ $# -ge 2 ] || uso "falta el valor de $1"; DESCRIPCION=$2; shift 2 ;;
    --visibilidad) [ $# -ge 2 ] || uso "falta el valor de $1"; VISIBILIDAD=$2; shift 2 ;;
    --rama) [ $# -ge 2 ] || uso "falta el valor de $1"; RAMA=$2; shift 2 ;;
    --confirmar) [ $# -ge 2 ] || uso "falta la huella tras --confirmar"; CONFIRMACION=$2; shift 2 ;;
    --*) uso "opción desconocida: $1" ;;
    *)
      posicion=$((posicion + 1))
      case $posicion in
        1) NOMBRE=$1 ;;
        2) DESCRIPCION=$1 ;;
        3) VISIBILIDAD=$1 ;;
        *) uso "sobran argumentos" ;;
      esac
      shift ;;
  esac
done
if [ -z "$NOMBRE" ]; then NOMBRE=${PWD##*/}; fi
case "$VISIBILIDAD" in private|public) ;; *) uso "la visibilidad debe ser private o public, no «${VISIBILIDAD}»" ;; esac
case "$NOMBRE" in ""|.|..|-*|*[!A-Za-z0-9._-]*) uso "nombre de repositorio no válido: «${NOMBRE}» (indica otro con --nombre)" ;; esac
case "$RAMA" in ""|-*|*[!A-Za-z0-9._/-]*) uso "nombre de rama no válido: «${RAMA}»" ;; esac

# ── Precondiciones (código 4) ────────────────────────────────────────────────
command -v git > /dev/null || fallar 4 "git no está instalado"
command -v gh > /dev/null || fallar 4 "la CLI gh no está instalada: https://cli.github.com/"
[ -n "${GITHUB_TOKEN:-}" ] || fallar 4 "falta GITHUB_TOKEN en el entorno (créalo en https://github.com/settings/tokens y expórtalo; no lo pegues en el chat)"
export GH_TOKEN="$GITHUB_TOKEN"
gh auth status > /dev/null 2>&1 || fallar 4 "gh no acepta la credencial (inválida, caducada o sin red)"
prefijo=$(git rev-parse --show-prefix 2> /dev/null) || fallar 4 "este directorio no es un repositorio git (ejecuta: git init)"
[ -z "$prefijo" ] || fallar 4 "ejecútalo desde la raíz del repositorio, no desde «${prefijo}»"
git config user.name > /dev/null && git config user.email > /dev/null || fallar 4 "git no tiene user.name y user.email configurados"

USUARIO=$(gh api user --jq .login) || fallar 1 "no se pudo obtener el usuario de GitHub"
[ -n "$USUARIO" ] || fallar 1 "GitHub no devolvió ningún usuario"
URL="https://github.com/$USUARIO/$NOMBRE.git"

# Un origin hacia otro sitio no se borra ni se reescribe
HAY_ORIGEN=0
if ORIGEN=$(git remote get-url origin 2> /dev/null); then
  HAY_ORIGEN=1
  if [ "$ORIGEN" != "$URL" ] && [ "$ORIGEN" != "${URL%.git}" ]; then
    fallar 1 "ya hay un remoto «origin» hacia otra dirección ($ORIGEN). No se toca: renómbralo (git remote rename origin anterior) o usa --nombre"
  fi
fi

# Un repositorio que ya existe solo recibe el proyecto si su visibilidad es la pedida
EXISTE=0
if VIS_REMOTA=$(gh repo view "$USUARIO/$NOMBRE" --json visibility --jq .visibility 2> /dev/null); then
  EXISTE=1
  shopt -s nocasematch
  [[ "$VIS_REMOTA" == "$VISIBILIDAD" ]] || fallar 1 "el repositorio $USUARIO/$NOMBRE ya existe con visibilidad «${VIS_REMOTA}» y pediste «${VISIBILIDAD}»: no se le sube nada"
  shopt -u nocasematch
fi

RAMA_ACTUAL=$(git symbolic-ref --quiet --short HEAD) || fallar 1 "HEAD no apunta a ninguna rama: cámbiate a una antes de publicar"
if [ "$RAMA_ACTUAL" != "$RAMA" ] && git show-ref --verify --quiet "refs/heads/$RAMA"; then
  fallar 1 "estás en «${RAMA_ACTUAL}» y ya existe la rama «${RAMA}»: cámbiate a ella o indica --rama $RAMA_ACTUAL"
fi
HAY_COMMITS=0
if COMMIT=$(git rev-parse --verify --quiet --short HEAD); then HAY_COMMITS=1; fi

# ── Qué se publicaría ────────────────────────────────────────────────────────
vetado() { # ruta: archivos que no se publican nunca (comparación sin distinguir mayúsculas)
  local codigo=1
  shopt -s nocasematch
  case "/$1" in
    */.env.example|*/.env.sample|*/.env.template) ;;
    */.env|*/.env.*|*.pem|*.key|*.p12|*.pfx|*.keystore|*/id_rsa*|*/id_ed25519*|*/.npmrc|*/.netrc|*/.pypirc) codigo=0 ;;
    */credentials|*/credentials.json|*/credentials.y*ml|*/credentials.csv|*/secrets.json|*/secrets.y*ml|*/secrets.txt) codigo=0 ;;
    */secrets/*|*/.ssh/*|*/.aws/*|*/forge.config.json|*/node_modules/*) codigo=0 ;;
  esac
  shopt -u nocasematch
  return "$codigo"
}
en_lista() { # elemento lista...
  local buscado=$1 x
  shift
  for x in "$@"; do [ "$x" = "$buscado" ] && return 0; done
  return 1
}

# Archivos (versionados o pendientes) con algo que parece una credencial, y archivos de más de 5 MB: pocas llamadas, porque en
# algunos equipos arrancar cada proceso cuesta caro. `git grep` sale con 0 si encuentra, 1 si no; otra cosa es un fallo.
CON_SECRETO=()
codigo=0
git grep --untracked -I -q -E -e "$CONTENIDO_SECRETO" -- . || codigo=$?
case $codigo in
  0) while IFS= read -r -d '' f; do CON_SECRETO+=("$f"); done < <(git grep --untracked -I -l -z -E -e "$CONTENIDO_SECRETO" -- .) ;;
  1) ;;
  *) fallar 1 "git no pudo revisar el contenido de los archivos" ;;
esac
if [ "$HAY_COMMITS" = 1 ]; then
  codigo=0
  git grep -I -q -E -e "$CONTENIDO_SECRETO" HEAD -- . || codigo=$?
  case $codigo in
    0) fallar 1 "el último commit contiene lo que parece una credencial: quítala, rótala y limpia el historial antes de publicar" ;;
    1) ;;
    *) fallar 1 "git no pudo revisar el último commit" ;;
  esac
fi
GRANDES=()
while IFS= read -r -d '' f; do GRANDES+=("${f#./}"); done < <(find . -name .git -prune -o -type f -size +${TAMANO_MAXIMO}c -print0)

# 1) Lo ya versionado se publica entero con el push: si hay algo vetado, se para
while IFS= read -r -d '' f; do
  if vetado "$f"; then fallar 1 "«${f}» está versionado y no debe publicarse: sácalo (git rm --cached), añádelo a .gitignore y rehaz el historial"; fi
  if en_lista "$f" ${CON_SECRETO[@]+"${CON_SECRETO[@]}"}; then fallar 1 "«${f}» está versionado y contiene lo que parece una credencial: quítala y rótala"; fi
done < <(git ls-files -z)
if [ "$HAY_COMMITS" = 1 ]; then
  while IFS= read -r -d '' f; do
    f=${f#$'\n'}
    if [ -n "$f" ] && vetado "$f"; then fallar 1 "«${f}» está en el historial de commits: el push lo publicaría. Limpia el historial antes"; fi
  done < <(git log -z --name-only --no-renames --pretty=format: HEAD)
fi

# 2) Lo pendiente se añade por nombre, nunca todo de una vez
INCLUIDOS=()
EXCLUIDOS=()
while IFS= read -r -d '' f; do
  if vetado "$f"; then
    EXCLUIDOS+=("$f (nombre vetado)")
  elif en_lista "$f" ${CON_SECRETO[@]+"${CON_SECRETO[@]}"}; then
    EXCLUIDOS+=("$f (parece contener una credencial)")
  elif en_lista "$f" ${GRANDES[@]+"${GRANDES[@]}"}; then
    EXCLUIDOS+=("$f (más de 5 MB)")
  elif [[ "$f" == */ || "$f" == *$'\n'* ]]; then
    EXCLUIDOS+=("$f (otro repositorio anidado o nombre no admitido)")
  elif [ "$f" != "$CONEXION" ]; then
    INCLUIDOS+=("$f")
  fi
done < <({ git diff --cached --name-only -z --no-renames; git ls-files -z --modified --others --exclude-standard; } | sort -zu)

# Presentes en disco (se añaden), borrados (se registran como borrados) y los que se pueden resumir por su contenido
PRESENTES=()
AUSENTES=()
NORMALES=()
for f in ${INCLUIDOS[@]+"${INCLUIDOS[@]}"}; do
  if [ -L "$f" ]; then PRESENTES+=("$f")
  elif [ -f "$f" ]; then PRESENTES+=("$f"); NORMALES+=("$f")
  else AUSENTES+=("$f"); fi
done
HUELLAS=""
if [ "${#NORMALES[@]}" -gt 0 ]; then
  HUELLAS=$(printf '%s\n' "${NORMALES[@]}" | git hash-object --stdin-paths) || fallar 1 "no se pudo resumir el contenido de los archivos"
fi

resumen() {
  local estado="se creará" h i=0 f
  if [ "$EXISTE" = 1 ]; then estado="ya existe"; fi
  printf '  Repositorio: %s/%s (%s)\n' "$USUARIO" "$NOMBRE" "$estado"
  printf '  Visibilidad: %s\n' "$VISIBILIDAD"
  printf '  Remoto: %s\n' "$URL"
  printf '  Rama: %s\n' "$RAMA"
  printf '  Descripción: %s\n' "$DESCRIPCION"
  if [ "$HAY_COMMITS" = 1 ]; then printf '  Commits ya hechos que se suben (hasta): %s\n' "$COMMIT"; fi
  printf '  Archivos pendientes que se añadirán en un commit: %s\n' "${#INCLUIDOS[@]}"
  while IFS= read -r h; do
    [ -n "$h" ] && printf '    %s  %s\n' "${h:0:10}" "${NORMALES[$i]}"
    i=$((i + 1))
  done <<< "$HUELLAS"
  for f in ${PRESENTES[@]+"${PRESENTES[@]}"}; do [ -L "$f" ] && printf '    enlace      %s\n' "$f"; done
  for f in ${AUSENTES[@]+"${AUSENTES[@]}"}; do printf '    borrado     %s\n' "$f"; done
  if [ "${#EXCLUIDOS[@]}" -gt 0 ]; then
    printf '  Archivos excluidos (no se publican):\n'
    printf '    %s\n' "${EXCLUIDOS[@]}"
  fi
}
RESUMEN=$(resumen)
HUELLA=$(git hash-object --stdin <<< "$RESUMEN") || fallar 1 "no se pudo calcular la huella"
HUELLA=${HUELLA:0:12}

if [ "$HAY_COMMITS" = 0 ] && [ "${#INCLUIDOS[@]}" -eq 0 ]; then fallar 1 "no hay nada que subir: ni commits ni archivos publicables"; fi

if [ "$CONFIRMACION" != "$HUELLA" ]; then
  echo "Vista previa (todavía no se ha creado ni subido nada):"
  redactar "$RESUMEN"
  echo
  if [ -n "$CONFIRMACION" ]; then echo "La huella indicada no corresponde a esta vista previa: algo cambió, o no es la suya."; fi
  echo "Huella: $HUELLA"
  echo "Enséñale esto a la persona y, solo si lo confirma, repite la misma orden con: --confirmar $HUELLA"
  exit 3
fi

# ── Publicar: cada paso se decide por su código de salida ────────────────────
if [ "$RAMA_ACTUAL" != "$RAMA" ]; then
  if [ "$HAY_COMMITS" = 1 ]; then correr git branch -m "$RAMA" || fallar 1 "no se pudo renombrar la rama"
  else correr git symbolic-ref HEAD "refs/heads/$RAMA" || fallar 1 "no se pudo fijar la rama"; fi
fi

export GIT_LITERAL_PATHSPECS=1
if [ "${#PRESENTES[@]}" -gt 0 ]; then
  printf '%s\0' "${PRESENTES[@]}" | git add --pathspec-from-file=- --pathspec-file-nul || fallar 1 "no se pudieron añadir los archivos: no se ha subido nada"
fi
if [ "${#AUSENTES[@]}" -gt 0 ]; then
  printf '%s\0' "${AUSENTES[@]}" | git rm --cached --quiet --ignore-unmatch --pathspec-from-file=- --pathspec-file-nul || fallar 1 "no se pudieron registrar los borrados"
fi
unset GIT_LITERAL_PATHSPECS

PENDIENTE=0
git diff --cached --quiet || PENDIENTE=$?
case $PENDIENTE in
  0) ;;
  1) correr git commit --quiet -m "chore: proyecto conectado a GitHub" || fallar 1 "falló el commit: no se ha subido nada" ;;
  *) fallar 1 "git no pudo comparar el índice" ;;
esac
git rev-parse --verify --quiet HEAD > /dev/null || fallar 1 "no hay ningún commit que subir"

if [ "$EXISTE" = 0 ]; then
  correr gh repo create "$NOMBRE" "--$VISIBILIDAD" --description "$DESCRIPCION" || fallar 1 "no se pudo crear el repositorio: no se ha subido nada"
fi
if [ "$HAY_ORIGEN" = 0 ]; then correr git remote add origin "$URL" || fallar 1 "no se pudo configurar el remoto"; fi
correr git push -u origin "$RAMA" || fallar 1 "falló el push: el repositorio $USUARIO/$NOMBRE puede haber quedado creado y sin tu código"

# ── Anotar la conexión en un archivo propio (nunca en el estado ni en la configuración) ──
if [ -L .sdd ] || [ -L "$CONEXION" ]; then fallar 1 "el código se subió, pero «${CONEXION}» es un enlace: no se escribe a través de él"; fi
mkdir -p .sdd
{
  printf '# Conexión con GitHub (lo escribe la skill github-connect; no contiene credenciales)\n'
  printf 'remote_url: "%s"\n' "$URL"
  printf 'connected_at: "%s"\n' "$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  printf 'github_user: "%s"\n' "$USUARIO"
  printf 'repo_name: "%s"\n' "$NOMBRE"
  printf 'branch: "%s"\n' "$RAMA"
  printf 'visibility: "%s"\n' "$VISIBILIDAD"
} > "$CONEXION" || fallar 1 "el código se subió, pero no se pudo anotar la conexión en $CONEXION"

echo
echo "Conexión completada: https://github.com/$USUARIO/$NOMBRE ($VISIBILIDAD), rama $RAMA."
echo "Anotada en $CONEXION (sin añadir a git: decide tú si la versionas)."

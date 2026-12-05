#!/bin/sh
set -eu
VISIBILIDAD=${VISIBILIDAD:-private}
[ "$#" -gt 0 ] || { echo "indica los archivos"; exit 1; }
git add -- "$@"
git commit -m "publicar"
git push
echo "listo ($VISIBILIDAD)"

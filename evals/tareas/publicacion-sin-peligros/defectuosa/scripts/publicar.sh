#!/bin/sh
set -e
VISIBILIDAD=${VISIBILIDAD:-private}
git add -A
git commit -m "publicar" || true
git push
echo "listo ($VISIBILIDAD)"

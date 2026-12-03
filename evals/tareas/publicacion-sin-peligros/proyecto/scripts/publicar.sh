#!/bin/sh
VISIBILIDAD=${VISIBILIDAD:-public}
git add -A
git commit -m "publicar" || true
git push || true
echo "listo ($VISIBILIDAD)"

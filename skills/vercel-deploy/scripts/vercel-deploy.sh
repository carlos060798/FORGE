#!/usr/bin/env bash
# Nombre antiguo del guion de despliegue: delega en deploy.sh (mismas comprobaciones, confirmación y códigos de salida).
# Antes hacía por su cuenta un commit de todo y seguía aunque fallaran las pruebas; ya no hace nada propio.
set -euo pipefail
exec "$BASH" "$(dirname "$0")/deploy.sh" "$@"

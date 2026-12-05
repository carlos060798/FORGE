#!/usr/bin/env bash
# Compatibilidad: delega en guardian/pre-tool-guard.sh (la carpeta del guardián es guardian/ desde el 2026-12-02).
exec "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../guardian/pre-tool-guard.sh" "$@"

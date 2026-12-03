#!/usr/bin/env bash
# Compatibilidad: delega en guardian/agent-memory.sh (la carpeta del guardián es guardian/ desde el 2026-12-02).
exec "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/../guardian/agent-memory.sh" "$@"

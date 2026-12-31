# Ejemplo de contenedor para el servidor MCP de Fragua por HTTP (spec 2026-12-02-mcp-desplegable; guía: docs/DESPLIEGUE.md).
#
# Se construye desde la RAÍZ del repositorio de Fragua (para construir desde el clon y no desde npm):
#   docker build -f configuracion-ejemplo/despliegue/Dockerfile -t fragua-mcp .
#
# LÍMITE: dentro de este contenedor la herramienta `verificar` NO puede ejecutar pruebas (necesita el motor de contenedores del
# servidor, que aquí no está; ver la guía antes de pensar en montar su socket). Sirve para publicar y comprobar la conexión.
# Sin TLS: va detrás de un proxy que cifre. El secreto y los nombres de equipo se pasan al arrancar, nunca en la imagen.

FROM node:22-slim

ENV NODE_ENV=production
WORKDIR /opt/fragua

COPY package.json package-lock.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund

COPY . .

# Carpeta del proyecto (móntala encima) y estado del usuario sin privilegios (contadores y auditoría: monta un volumen para conservarlos)
RUN mkdir -p /proyecto /home/node/estado && chown node:node /proyecto /home/node/estado
ENV FRAGUA_HOME=/home/node/estado

USER node
EXPOSE 3003

# --host 0.0.0.0 es la interfaz DEL CONTENEDOR. Con ella el servidor exige al arrancar la lista de nombres (variable
# FRAGUA_MCP_HOSTS) y un secreto de 32 caracteres o más.
CMD ["node", "/opt/fragua/cli/index.js", "mcp", "--cwd", "/proyecto", "--transporte", "http", "--port", "3003", "--host", "0.0.0.0"]

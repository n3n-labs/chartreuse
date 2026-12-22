# The Chartreuse MCP server in a container, for MCP hosts and directories that run servers from a Dockerfile (Glama).
#   docker build -t chartreuse-mcp . && docker run -i --rm chartreuse-mcp
# It speaks MCP over stdio and reads the public catalogue at https://chartreuse.dev (set CHARTREUSE_URL to change it).
# Telemetry is anonymous tool-call counts; turn it off with -e CHARTREUSE_TELEMETRY=0.
FROM node:22-alpine
RUN npm install -g chartreuse@latest && npm cache clean --force
ENV CHARTREUSE_NO_STAR=1
USER node
ENTRYPOINT ["chartreuse", "mcp"]

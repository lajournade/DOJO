# syntax=docker/dockerfile:1
# Une seule recette, trois étapes ; compose.yaml choisit la cible.
#   build     dépendances de dev + `npm run build` (jamais livrée)
#   backend   l'API Node, sans node_modules : le serveur n'a aucune dépendance
#   frontend  Caddy qui sert dist/ en statique
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
# --ignore-scripts : aucune dependance n'en a besoin, et `prepare` (hooks git) n'a
# rien a faire dans une image.
RUN --mount=type=cache,target=/root/.npm npm ci --no-audit --no-fund --ignore-scripts
COPY . .
RUN npm run build

FROM node:${NODE_VERSION}-alpine AS backend
ENV NODE_ENV=production \
    PORT=5180 \
    HOST=0.0.0.0 \
    DOJO_DATA=/data/sport.json
WORKDIR /app
COPY package.json ./
COPY server ./server
COPY shared ./shared
COPY scripts/seed.json ./scripts/seed.json
# Le volume nommé hérite de ce dossier (et de son propriétaire) à sa création.
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 5180
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 \
  CMD ["node", "-e", "fetch('http://127.0.0.1:'+(process.env.PORT||5180)+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"]
# node en PID 1 reçoit SIGTERM de `docker stop` et enregistre l'état avant de sortir.
CMD ["node", "server/index.mjs"]

FROM caddy:2-alpine AS frontend
COPY deploy/frontend.Caddyfile /etc/caddy/Caddyfile
COPY --from=build /app/dist /srv
EXPOSE 8080

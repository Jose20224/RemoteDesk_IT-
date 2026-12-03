FROM node:24-bookworm-slim AS build
WORKDIR /srv
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY tsconfig.json ./
COPY shared shared
COPY server server
RUN ./node_modules/.bin/tsc
FROM node:24-bookworm-slim
ENV NODE_ENV=production HOST=0.0.0.0 PORT=8080
WORKDIR /srv
COPY --from=build /srv/dist dist
COPY --from=build /srv/node_modules/ws node_modules/ws
COPY --from=build /srv/node_modules/zod node_modules/zod
COPY package.json ./
USER node
EXPOSE 8080
CMD ["node","dist/server/index.js"]

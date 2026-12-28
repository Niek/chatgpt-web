FROM --platform=$BUILDPLATFORM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY index.html vite.config.ts svelte.config.js tsconfig*.json ./
COPY src ./src
RUN npm run build -- --mode docker && echo '{}' > dist/config.json

FROM ghcr.io/static-web-server/static-web-server:2 AS server
FROM scratch
LABEL org.opencontainers.image.source="https://github.com/Niek/chatgpt-web"
COPY --from=server /static-web-server /
COPY --from=build /app/dist /public
USER 65534:65534
EXPOSE 8080
ENV SERVER_CACHE_CONTROL_HEADERS=false
ENTRYPOINT ["/static-web-server", "--port", "8080", "--root", "/public"]

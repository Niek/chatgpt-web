FROM node:26-alpine
WORKDIR /app
COPY server.mjs ./
USER node
EXPOSE 5174
CMD ["node", "server.mjs", "0.0.0.0"]

# Little Postroom · production image
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    POSTROOM_HOST=0.0.0.0 \
    PORT=8080 \
    POSTROOM_DATA=/data/cards
COPY package.json build.mjs server.mjs preview.mjs ./
COPY src ./src
COPY .openai ./.openai
RUN node build.mjs && mkdir -p /data/cards && chown -R node:node /data
USER node
VOLUME /data
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s CMD wget -qO- http://127.0.0.1:${PORT}/healthz || exit 1
CMD ["node", "server.mjs"]

FROM node:20-bookworm-slim

WORKDIR /usr/src/app

ENV NODE_ENV=production

# Install font packages for canvas text rendering
RUN apt-get update && apt-get install -y --no-install-recommends \
    fonts-dejavu-core \
    fonts-freefont-ttf \
    ca-certificates \
    && rm -rf /var/lib/apt/lists/*

COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY --chown=node:node . .

# Jalan sebagai user biasa, bukan root. Folder logs harus bisa ditulis oleh user ini.
RUN mkdir -p logs && chown node:node logs
USER node

EXPOSE 3000

CMD ["node", "src/app.js"]

# --- Builder ---
FROM node:22-slim AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ libsodium-dev libopus-dev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
RUN npm run build

# --- Runner ---
FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends \
    libsodium23 libopus0 ffmpeg curl \
    && rm -rf /var/lib/apt/lists/*

RUN groupadd -r nebu && useradd -r -g nebu -m nebu

WORKDIR /app

COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./

RUN chown -R nebu:nebu /app
USER nebu

EXPOSE 8080

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD curl -f http://localhost:8080/health || exit 1

CMD ["node", "dist/index.js"]

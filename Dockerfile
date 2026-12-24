# Multi-stage production build for Unraid Container Dashboard
FROM node:20-alpine AS base

# Step 1: Install dependencies
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci

# Step 2: Build application
FROM base AS builder
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production

RUN npm run build

# Step 3: Production runner
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Create unprivileged system user
RUN addgroup --system --gid 1001 nodejs && \
    adduser --system --uid 1001 nextjs

# Copy built artifacts
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Unraid reads these labels to show the WebUI item in the Docker tab.
# [PORT:3000] is the host port mapped to the container's port 3000.
LABEL net.unraid.docker.webui="http://[IP]:[PORT:3000]/" \
      net.unraid.docker.icon="https://raw.githubusercontent.com/fitzf00l/harbor/main/public/harbor.png" \
      org.opencontainers.image.source="https://github.com/fitzf00l/harbor" \
      org.opencontainers.image.description="Harbor, an icon launcher for Unraid containers" \
      org.opencontainers.image.licenses="MIT" \
      description="Harbor, an icon launcher for Unraid containers"

EXPOSE 3000

CMD ["node", "server.js"]

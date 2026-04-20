FROM node:20-alpine AS base
RUN npm install -g pnpm@9 --silent

# ---- Build frontend ----
FROM base AS frontend-builder
WORKDIR /monorepo
COPY package.json pnpm-workspace.yaml .npmrc tsconfig.base.json ./
COPY libs/contracts/package.json ./libs/contracts/
COPY libs/contracts/ ./libs/contracts/
COPY apps/frontend/web/package.json ./apps/frontend/web/
RUN pnpm install --no-frozen-lockfile --filter=@report-platform/web
RUN pnpm --filter=@report-platform/contracts build
COPY apps/frontend/web/ ./apps/frontend/web/
RUN pnpm --filter=@report-platform/web build

# ---- Install gateway deps ----
FROM base AS gateway-installer
WORKDIR /monorepo
COPY package.json pnpm-workspace.yaml .npmrc turbo.json tsconfig.base.json ./
COPY apps/backend/api-gateway/package.json ./apps/backend/api-gateway/
RUN pnpm install --no-frozen-lockfile --filter=@report-platform/api-gateway

# ---- Build gateway ----
FROM gateway-installer AS gateway-builder
WORKDIR /monorepo
COPY apps/backend/api-gateway/src ./apps/backend/api-gateway/src
COPY apps/backend/api-gateway/tsconfig.json ./apps/backend/api-gateway/
COPY apps/backend/api-gateway/tsconfig.build.json ./apps/backend/api-gateway/
COPY apps/backend/api-gateway/nest-cli.json ./apps/backend/api-gateway/
RUN pnpm --filter=@report-platform/api-gateway build

# ---- Runtime ----
FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm@9 --silent
COPY --from=gateway-builder /monorepo/package.json /monorepo/pnpm-workspace.yaml /monorepo/.npmrc ./
COPY --from=gateway-installer /monorepo/node_modules ./node_modules
COPY --from=gateway-builder /monorepo/apps/backend/api-gateway/dist ./apps/backend/api-gateway/dist
COPY --from=gateway-builder /monorepo/apps/backend/api-gateway/package.json ./apps/backend/api-gateway/
COPY --from=gateway-installer /monorepo/apps/backend/api-gateway/node_modules ./apps/backend/api-gateway/node_modules
# Copy built frontend into the public directory served by gateway
COPY --from=frontend-builder /monorepo/apps/frontend/web/dist ./apps/backend/api-gateway/public
EXPOSE 3000
ENV NODE_ENV=production
ENV STATIC_PATH=/app/apps/backend/api-gateway/public
WORKDIR /app/apps/backend/api-gateway
CMD ["node", "dist/main.js"]

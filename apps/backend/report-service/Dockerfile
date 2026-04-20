FROM node:20-alpine AS base
RUN npm install -g pnpm@9 --silent

# ---- Install dependencies ----
FROM base AS installer
WORKDIR /monorepo
COPY package.json pnpm-workspace.yaml .npmrc turbo.json tsconfig.base.json ./
COPY libs/contracts/package.json ./libs/contracts/
COPY libs/plugin-system/package.json ./libs/plugin-system/
COPY libs/logger/package.json ./libs/logger/
COPY libs/eslint-config/package.json ./libs/eslint-config/
COPY libs/mime-map/package.json ./libs/mime-map/
COPY apps/backend/report-service/package.json ./apps/backend/report-service/
RUN pnpm install --no-frozen-lockfile

# ---- Build ----
FROM installer AS builder
WORKDIR /monorepo
COPY libs/ ./libs/
COPY apps/backend/report-service/src ./apps/backend/report-service/src
COPY apps/backend/report-service/tsconfig.json ./apps/backend/report-service/
COPY apps/backend/report-service/tsconfig.build.json ./apps/backend/report-service/
COPY apps/backend/report-service/nest-cli.json ./apps/backend/report-service/
RUN pnpm --filter=@report-platform/contracts build && \
    pnpm --filter=@report-platform/plugin-system build && \
    pnpm --filter=@report-platform/logger build && \
    pnpm --filter=@report-platform/mime-map build && \
    pnpm --filter=@report-platform/report-service build

# ---- Runtime ----
FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm@9 --silent
COPY --from=builder /monorepo/package.json /monorepo/pnpm-workspace.yaml /monorepo/.npmrc ./
COPY --from=installer /monorepo/node_modules ./node_modules
COPY --from=builder /monorepo/libs/contracts/dist ./libs/contracts/dist
COPY --from=builder /monorepo/libs/contracts/package.json ./libs/contracts/
COPY --from=installer /monorepo/libs/contracts/node_modules ./libs/contracts/node_modules
COPY --from=builder /monorepo/libs/plugin-system/dist ./libs/plugin-system/dist
COPY --from=builder /monorepo/libs/plugin-system/package.json ./libs/plugin-system/
COPY --from=installer /monorepo/libs/plugin-system/node_modules ./libs/plugin-system/node_modules
COPY --from=builder /monorepo/libs/logger/dist ./libs/logger/dist
COPY --from=builder /monorepo/libs/logger/package.json ./libs/logger/
COPY --from=installer /monorepo/libs/logger/node_modules ./libs/logger/node_modules
COPY --from=builder /monorepo/libs/mime-map/dist ./libs/mime-map/dist
COPY --from=builder /monorepo/libs/mime-map/package.json ./libs/mime-map/
COPY --from=installer /monorepo/libs/mime-map/node_modules ./libs/mime-map/node_modules
COPY --from=builder /monorepo/apps/backend/report-service/dist ./apps/backend/report-service/dist
COPY --from=builder /monorepo/apps/backend/report-service/package.json ./apps/backend/report-service/
COPY --from=installer /monorepo/apps/backend/report-service/node_modules ./apps/backend/report-service/node_modules
EXPOSE 4001
ENV NODE_ENV=production
WORKDIR /app/apps/backend/report-service
CMD ["node", "dist/main.js"]

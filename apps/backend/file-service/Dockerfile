FROM node:20-alpine AS base
RUN npm install -g pnpm@9 --silent

FROM base AS installer
WORKDIR /monorepo
COPY package.json pnpm-workspace.yaml .npmrc turbo.json tsconfig.base.json ./
COPY libs/contracts/package.json ./libs/contracts/
COPY libs/eslint-config/package.json ./libs/eslint-config/
COPY libs/mime-map/package.json ./libs/mime-map/
COPY apps/backend/file-service/package.json ./apps/backend/file-service/
RUN pnpm install --no-frozen-lockfile

FROM installer AS builder
WORKDIR /monorepo
COPY libs/contracts/ ./libs/contracts/
COPY libs/mime-map/ ./libs/mime-map/
COPY apps/backend/file-service/src ./apps/backend/file-service/src
COPY apps/backend/file-service/tsconfig.json ./apps/backend/file-service/
COPY apps/backend/file-service/tsconfig.build.json ./apps/backend/file-service/
COPY apps/backend/file-service/nest-cli.json ./apps/backend/file-service/
RUN pnpm --filter=@report-platform/contracts build && \
    pnpm --filter=@report-platform/mime-map build && \
    pnpm --filter=@report-platform/file-service build

FROM node:20-alpine
WORKDIR /app
RUN npm install -g pnpm@9 --silent
COPY --from=builder /monorepo/package.json /monorepo/pnpm-workspace.yaml /monorepo/.npmrc ./
COPY --from=installer /monorepo/node_modules ./node_modules
COPY --from=builder /monorepo/libs/contracts/dist ./libs/contracts/dist
COPY --from=builder /monorepo/libs/contracts/package.json ./libs/contracts/
COPY --from=installer /monorepo/libs/contracts/node_modules ./libs/contracts/node_modules
COPY --from=builder /monorepo/libs/mime-map/dist ./libs/mime-map/dist
COPY --from=builder /monorepo/libs/mime-map/package.json ./libs/mime-map/
COPY --from=installer /monorepo/libs/mime-map/node_modules ./libs/mime-map/node_modules
COPY --from=builder /monorepo/apps/backend/file-service/dist ./apps/backend/file-service/dist
COPY --from=builder /monorepo/apps/backend/file-service/package.json ./apps/backend/file-service/
COPY --from=installer /monorepo/apps/backend/file-service/node_modules ./apps/backend/file-service/node_modules
EXPOSE 4002
ENV NODE_ENV=production
WORKDIR /app/apps/backend/file-service
CMD ["node", "dist/main.js"]

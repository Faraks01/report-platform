# Report Platform

Прототип платформы для генерации отчётов. Демонстрирует архитектуру, позволяющую добавлять новый отчёт за один рабочий день.

## Быстрый старт (Docker)

```bash
docker compose up --build
```

После сборки (~3–5 минут) UI и API доступны через **api-gateway**: http://localhost:3000

Опционально скопируйте `cp .env.example .env` в корне репозитория. В `docker-compose.yml` для Postgres и report-service используются переменные `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD` и `REDIS_PORT` (значения по умолчанию заданы в compose, без `.env` всё поднимается как раньше).

## Локальная разработка

**Требования:** Node.js 20+, pnpm 9+, Docker (для PostgreSQL и Redis).

### Переменные окружения

Все приложения читают **корневой** `.env` (каталог с `pnpm-workspace.yaml`). Пример и комментарии — в [`.env.example`](.env.example).

| Область | Переменные (фрагмент) | Назначение |
|---------|------------------------|------------|
| Vite dev | `FRONTEND_DEV_PORT`, `FRONTEND_PROXY_TARGET` | Порт dev-сервера и куда проксировать `/api` (обычно gateway) |
| API Gateway | `API_GATEWAY_PORT`, `REPORT_SERVICE_URL`, `GATEWAY_VITE_DEV_URL`, `STATIC_PATH` | Порт gateway, URL report-service; при отсутствии `public/index.html` прокси на Vite; путь к SPA в production |
| Report service | `REPORT_SERVICE_PORT`, `DATABASE_*`, `REDIS_*`, `FILE_STORAGE_PATH` | Порт, Postgres, Redis, каталог файлов отчётов |
| File service | `FILE_SERVICE_PORT`, `FILE_STORAGE_PATH` | Порт и тот же каталог файлов, что у report-service |
| Логи | `LOG_LEVEL` | Уровень логирования (`libs/logger`) |

В корневом `.env` не задавайте общий `PORT`: при `pnpm turbo dev` все backend-процессы читают один файл; для портов используйте `API_GATEWAY_PORT`, `REPORT_SERVICE_PORT`, `FILE_SERVICE_PORT` (см. `.env.example`).

Если файла `.env` нет, используются значения по умолчанию в коде (например `apps/backend/report-service/src/config/configuration.ts` и `main.ts` сервисов).

### Команды

```bash
cp .env.example .env   # по желанию

pnpm install

# Инфраструктура (PostgreSQL + Redis; порты 5432 и 6379 проброшены на localhost для dev на хосте)
docker compose up postgres redis -d

# Сборка библиотек (перед первым turbo dev или при изменении libs)
pnpm --filter=@report-platform/contracts build
pnpm --filter=@report-platform/mime-map build
pnpm --filter=@report-platform/plugin-system build
pnpm --filter=@report-platform/logger build

# Все сервисы в dev-режиме
pnpm turbo dev
```

Корневые скрипты: `pnpm build` (turbo build), `pnpm lint`, `pnpm test`, `pnpm clean`.

### URL сервисов при локальном запуске

Порты по умолчанию; при смене `FRONTEND_DEV_PORT` / `PORT` / `REPORT_SERVICE_URL` в `.env` подставьте свои значения.

| Сервис | URL по умолчанию |
|--------|------------------|
| Frontend (Vite) | http://localhost:5173 |
| API Gateway | http://localhost:3000 |
| Report service | http://localhost:4001 |
| File service | http://localhost:4002 |

## Сервисы

| Сервис | Порт (по умолчанию) | Назначение |
|--------|---------------------|------------|
| `api-gateway` | 3000 | HTTP прокси → report-service, раздача React SPA |
| `report-service` | 4001 | REST API, генерация отчётов, плагин-система, BullMQ |
| `file-service` | 4002 | Раздача готовых файлов отчётов |
| `postgres` | 5432 | Метаданные задач |
| `redis` | 6379 | Очередь BullMQ |

## API

```
GET    /api/reports                   # Список доступных типов отчётов
POST   /api/reports/generate          # Запустить генерацию (async)
GET    /api/reports/jobs              # История запусков
GET    /api/reports/jobs/:jobId       # Статус задачи
GET    /api/reports/download/:jobId   # Скачать готовый файл
```

## Доступные отчёты

| Тип | Название | Источник данных | Форматы |
|-----|----------|-----------------|---------|
| `sales-summary` | Sales Summary Report | Database (mock) | XLSX |
| `user-activity` | User Activity Report | External API (mock) | XLSX |

## Стек

- **Backend**: Node.js 20, TypeScript, NestJS 10
- **Очереди**: BullMQ + Redis 7
- **БД**: PostgreSQL 16 + TypeORM
- **Frontend**: React 18, TypeScript, Ant Design 5, TanStack Query 5, Vite
- **Монорепо**: Turborepo + pnpm workspaces
- **Генерация файлов**: ExcelJS (XLSX)

## Структура монорепо

```
signal-lab/
├── apps/
│   ├── backend/
│   │   ├── api-gateway/      # HTTP gateway, SPA hosting
│   │   ├── report-service/   # Генерация отчётов, плагины, очередь
│   │   └── file-service/     # Файловый сервер
│   └── frontend/
│       └── web/              # React SPA
└── libs/
    ├── contracts/            # Shared TypeScript типы и DTO
    ├── eslint-config/        # Shared ESLint конфигурация
    ├── logger/               # Structured logger (pino)
    ├── mime-map/             # MIME-типы по расширению (report-service, file-service)
    └── plugin-system/        # @ReportPlugin декоратор, IReportGenerator
```

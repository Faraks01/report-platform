# Report Platform

Прототип платформы для генерации отчётов. Демонстрирует архитектуру, позволяющую добавлять новый отчёт за один рабочий день.

## Быстрый старт (Docker)

```bash
docker compose up --build
```

После сборки (~3-5 минут) платформа доступна на http://localhost:3000

## Локальная разработка

**Предварительные требования:**
- Node.js 20+
- pnpm 9+
- Docker (для PostgreSQL и Redis)

```bash
# Зависимости
pnpm install

# Поднять инфраструктуру (PostgreSQL + Redis)
docker compose up postgres redis -d

# Сборка библиотек
pnpm --filter=@report-platform/contracts build
pnpm --filter=@report-platform/plugin-system build
pnpm --filter=@report-platform/logger build

# Запуск всех сервисов в dev-режиме
pnpm turbo dev
```

Сервисы:
| Сервис           | URL                     |
|-----------------|-------------------------|
| Frontend (UI)   | http://localhost:5173   |
| API Gateway     | http://localhost:3000   |
| Report Service  | http://localhost:4001   |
| File Service    | http://localhost:4002   |

## Сервисы

| Сервис            | Порт | Назначение                                          |
|------------------|------|-----------------------------------------------------|
| `api-gateway`    | 3000 | HTTP прокси → report-service, раздача React SPA     |
| `report-service` | 4001 | REST API, генерация отчётов, плагин-система, BullMQ |
| `file-service`   | 4002 | Файловый сервер (скачивание готовых отчётов)        |
| `postgres`       | 5432 | Хранение метаданных задач                           |
| `redis`          | 6379 | Брокер очереди BullMQ                               |

## API

```
GET    /api/reports                   # Список доступных типов отчётов
POST   /api/reports/generate          # Запустить генерацию (async)
GET    /api/reports/jobs              # История запусков
GET    /api/reports/jobs/:jobId       # Статус задачи
GET    /api/reports/download/:jobId   # Скачать готовый файл
```

## Доступные отчёты

| Тип              | Название               | Источник данных | Форматы |
|-----------------|------------------------|-----------------|---------|
| `sales-summary`  | Sales Summary Report   | Database (mock) | XLSX    |
| `user-activity`  | User Activity Report   | External API (mock) | XLSX |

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
    └── plugin-system/        # @ReportPlugin декоратор, IReportGenerator
```

# Report Platform

Прототип платформы для генерации отчётов (тестовое задание, см. [`TASK.pdf`](./TASK.pdf)).
Цель архитектуры — сделать так, чтобы **новый отчёт добавлялся за один рабочий день**: разные разработчики, разные источники данных, несколько форматов выгрузки. Подробности архитектуры и принятых решений — в [`ARCHITECTURE.md`](./ARCHITECTURE.md).

## Быстрый старт (Docker)

```bash
docker compose up --build
```

Сборка занимает ~3–5 минут. После этого UI и API доступны через **api-gateway**: http://localhost:3000.

`.env` не обязателен — значения по умолчанию захардкожены в `docker-compose.yml`. Чтобы переопределить их, скопируйте и отредактируйте:

```bash
cp .env.example .env
```

Compose использует переменные `POSTGRES_*`, `MOCK_POSTGRES_*`, `REDIS_PORT`; без `.env` всё поднимается с дефолтами.

### Production override

В репо также есть [`docker-compose.prod.yml`](./docker-compose.prod.yml). Он:

- требует явного задания `DATABASE_*` / `REDIS_*` (никаких дефолтов);
- отключает сервис `mock-postgres` через профиль `dev-only` (в реальном деплое это заглушка для демо-данных — её не поднимают).

Использование:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up --build
```

## Локальная разработка

**Требования:** Node.js 20+, pnpm 9+, Docker (для Postgres и Redis).

### Переменные окружения

Все приложения читают **корневой** `.env` (каталог с `pnpm-workspace.yaml`). Образец и комментарии — в [`.env.example`](./.env.example).

| Область | Переменные (фрагмент) | Назначение |
|---------|------------------------|------------|
| Vite dev | `FRONTEND_DEV_PORT`, `FRONTEND_PROXY_TARGET` | Порт dev-сервера и куда проксировать `/api` (обычно gateway) |
| API Gateway | `API_GATEWAY_PORT`, `REPORT_SERVICE_URL`, `GATEWAY_VITE_DEV_URL`, `STATIC_PATH` | Порт gateway, URL report-service; при отсутствии `public/index.html` — прокси на Vite; путь к SPA в production |
| Report service (app DB) | `REPORT_SERVICE_PORT`, `DATABASE_*`, `REDIS_*`, `FILE_STORAGE_PATH` | Порт, служебная Postgres (метаданные задач), Redis, каталог файлов отчётов |
| Report service (mock DB) | `MOCK_DATABASE_*` | Отдельная Postgres с засеянными демо-данными для `sales-summary` |
| File service | `FILE_SERVICE_PORT`, `FILE_STORAGE_PATH` | Порт и тот же каталог файлов, что у report-service |
| Логи | `LOG_LEVEL` | Уровень логирования (`libs/logger`) |

В корневом `.env` **не задавайте общий `PORT`**: при `pnpm turbo dev` все backend-процессы читают один файл; для портов используйте `API_GATEWAY_PORT`, `REPORT_SERVICE_PORT`, `FILE_SERVICE_PORT`.

Без `.env` используются значения по умолчанию в коде (см. `apps/backend/report-service/src/config/configuration.ts` и `main.ts` сервисов).

### Команды

```bash
cp .env.example .env   # по желанию

pnpm install

# Инфраструктура: две Postgres + Redis
# (postgres — метаданные задач, mock-postgres — демо-данные для sales-summary)
# Порты проброшены на localhost: 5432, 5433, 6379
docker compose up postgres mock-postgres redis -d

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

Порты по умолчанию; при смене `FRONTEND_DEV_PORT` / `API_GATEWAY_PORT` / `REPORT_SERVICE_URL` в `.env` подставьте свои значения.

| Сервис | URL по умолчанию |
|--------|------------------|
| Frontend (Vite)   | http://localhost:5173 |
| API Gateway       | http://localhost:3000 |
| Report service    | http://localhost:4001 |
| File service      | http://localhost:4002 |
| Postgres (app)    | localhost:5432 |
| Postgres (mock)   | localhost:5433 |
| Redis             | localhost:6379 |

## Сервисы

| Сервис | Порт (по умолчанию) | Назначение |
|--------|---------------------|------------|
| `api-gateway`    | 3000 | HTTP-прокси `/api/*` → report-service, раздача React SPA (или прокси на Vite в dev) |
| `report-service` | 4001 | REST API, оркестрация генерации отчётов, плагин-система, BullMQ-воркер |
| `file-service`   | 4002 | Раздача готовых файлов отчётов из общего volume (заготовка под S3/MinIO) |
| `postgres`       | 5432 | Метаданные job'ов (TypeORM) |
| `mock-postgres`  | 5433 | Демо-данные для mock-database адаптера (засеяны `docker/mock-postgres/init/*.sql`) |
| `redis`          | 6379 | Очередь BullMQ |

## API

Все запросы из браузера идут через api-gateway на `/api/*`, который прокси на report-service (сам report-service слушает `/api/*` напрямую через global prefix).

```
GET    /api/reports                   # Список доступных типов отчётов (плагинов)
POST   /api/reports/generate          # Запустить генерацию (202 Accepted + jobId, async)
GET    /api/reports/jobs              # История запусков (limit/offset)
GET    /api/reports/jobs/:jobId       # Статус задачи
GET    /api/reports/download/:jobId   # Скачать готовый файл
```

## Доступные отчёты

| Тип | Название | Источник данных | Форматы |
|-----|----------|-----------------|---------|
| `sales-summary` | Sales Summary Report  | Mock Postgres (`mock-postgres`, реальный `pg.Pool`, SQL-агрегация) | XLSX |
| `user-activity` | User Activity Report  | Mock External API (синтетика в памяти адаптера) | XLSX |

Два отчёта специально сделаны с **разными источниками**, чтобы показать паттерн: добавление нового отчёта не зависит от того, откуда берутся данные — плагин просит нужный `IDataSourceAdapter` через DI.

Как добавить свой отчёт — пошагово в [`ARCHITECTURE.md`](./ARCHITECTURE.md#2-как-добавить-новый-отчёт).

## Стек

- **Backend:** Node.js 20, TypeScript, NestJS 10
- **Очереди:** BullMQ + Redis 7
- **БД:** PostgreSQL 16 + TypeORM (метаданные), отдельный `pg.Pool` для mock-данных
- **Frontend:** React 18, TypeScript, Ant Design 5, TanStack Query 5, Vite, React Router
- **Монорепо:** Turborepo + pnpm workspaces
- **Генерация файлов:** ExcelJS (XLSX); заложен интерфейс `IFileGenerator` для PDF/CSV

## Структура монорепо

```
signal-lab/
├── apps/
│   ├── backend/
│   │   ├── api-gateway/        # HTTP gateway, SPA hosting, прокси на report-service
│   │   ├── report-service/     # Домен отчётов: плагины, очередь, генерация, хранилище
│   │   └── file-service/       # Файловый сервер (раздача отчётов из общего volume)
│   └── frontend/
│       └── web/                # React SPA (список отчётов + история запусков)
├── libs/
│   ├── contracts/              # Shared TS-типы и DTO (API + плагин-метаданные)
│   ├── eslint-config/          # Общая ESLint-конфигурация
│   ├── logger/                 # Структурированный логгер (pino)
│   ├── mime-map/               # MIME-типы по расширению (report-service, file-service)
│   └── plugin-system/          # @ReportPlugin декоратор, IReportGenerator, IDataSourceAdapter, IFileGenerator
├── docker/
│   └── mock-postgres/init/     # SQL-скрипты для посева демо-данных в mock-postgres
├── docker-compose.yml          # Полный стек (dev-friendly defaults)
├── docker-compose.prod.yml     # Production override (убирает mock-postgres, требует явные переменные)
├── TASK.pdf                    # Исходное ТЗ
├── ARCHITECTURE.md             # Компоненты, решения, как добавлять отчёт
└── README.md
```

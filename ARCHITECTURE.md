# Architecture — Report Platform

Документ описывает архитектуру прототипа платформы отчётов (ТЗ — [`TASK.pdf`](./TASK.pdf)). Цель прототипа: показать, как построить платформу, где **новый отчёт добавляется за один рабочий день**, данные приходят из разных источников, а формат вывода легко расширяется (сейчас XLSX; на подходе PDF с инфографикой).

Документ структурирован по обязательным пунктам ТЗ:

1. Архитектура: компоненты, потоки данных, границы ответственности.
2. Как добавить новый отчёт — пошагово для разработчика в команде.
3. Ключевые архитектурные решения и альтернативы (почему так).
4. Что не сделано и почему; что добавить для продакшена.

---

## 1. Обзор архитектуры

### Компоненты и потоки данных

```
┌────────────────────────────────────────────────────────────────┐
│                         Browser                                │
└──────────────────────────┬─────────────────────────────────────┘
                           │ HTTP :3000
┌──────────────────────────▼─────────────────────────────────────┐
│                    api-gateway (:3000)                         │
│  • /api/*  → proxy → report-service:4001                       │
│  • /*      → serve React SPA (static) или proxy → Vite (dev)   │
└──────────────────────────┬─────────────────────────────────────┘
                           │ HTTP :4001
┌──────────────────────────▼─────────────────────────────────────┐
│                   report-service (:4001)                       │
│                                                                │
│  Presentation: ReportsController + DomainErrorFilter           │
│       ↓                                                        │
│  Application:                                                  │
│    GenerateReportUseCase                                       │
│       ├── PluginRegistryService ──► SalesSummaryPlugin         │
│       │                          └► UserActivityPlugin         │
│       ├── jobRepository.create (status=pending)                │
│       └── Queue.add(job) ──────► BullMQ Worker                 │
│                                     │                          │
│    GetJobStatusUseCase              ▼                          │
│    ListJobsUseCase             ReportProcessor (background)    │
│                                     │                          │
│                                Plugin.generate()               │
│                                     │                          │
│                    IDataSourceAdapter (DI: mock-db / mock-api) │
│                                     │                          │
│                                IFileGenerator (XLSX, …)        │
│                                     │                          │
│                                IFileStorage (Local, …)         │
│                                                                │
│  Infrastructure: TypeORM, BullMQ, pg.Pool, ExcelJS, FS I/O     │
└────────┬──────────────┬──────────────────────┬─────────────────┘
         │              │                      │
  ┌──────▼───────┐ ┌────▼─────┐  ┌─────────────▼────────────┐
  │  PostgreSQL  │ │  Redis   │  │   Mock Postgres (:5433)  │
  │ (jobs meta)  │ │ (BullMQ) │  │  seeded by init/*.sql    │
  └──────────────┘ └──────────┘  └──────────────────────────┘

   Shared volume: report_files/
   ┌────────────────────────────────┐
   │     file-service (:4002)       │
   │  GET /files/:filename          │
   │  (streams from shared volume)  │
   └────────────────────────────────┘
```

**Две Postgres — намеренно.** `postgres` хранит метаданные запусков отчётов (TypeORM-миграции, домен платформы). `mock-postgres` стоит **на месте реальной продуктовой БД клиента**: SQL-скрипты в `docker/mock-postgres/init/` засевают демо-таблицу `mock_sales_records`, которую `sales-summary` читает настоящим `pg.Pool` с агрегацией на стороне БД. Так мы показываем, что источник — *реальная SQL БД*, а не хардкод в коде; в проде эта БД не поднимается (см. `docker-compose.prod.yml`, профиль `dev-only`).

### Потоки данных

**Генерация отчёта (happy path):**

1. UI → `POST /api/reports/generate { reportType, parameters, format }` → gateway → report-service.
2. `GenerateReportUseCase`:
   - `PluginRegistryService.getPlugin(reportType)` — ищет плагин в реестре.
   - `plugin.validateParams(parameters)` — Zod-валидация параметров, домены ошибки → `DomainErrorFilter` → HTTP 4xx.
   - `jobRepository.create({...})` — запись в Postgres со статусом `pending`.
   - `queue.add('generate', jobData, { jobId, attempts: 3, backoff: exponential })` — BullMQ.
3. HTTP **202 Accepted** `{ jobId }` → клиент.
4. Воркер (тот же процесс report-service, `ReportProcessor`) поднимает job из Redis:
   - `jobRepository.markStarted` → `updateStatus('processing', 20 → 40 → 70 → 90)`;
   - `plugin.generate(params, ctx)` возвращает абстрактный `ReportData` (sheets/headers/rows) — **плагин не знает про формат**;
   - `FileGeneratorRegistry.getGenerator(format).generate(data)` — превращает в `Buffer` нужного формата (сейчас только XLSX);
   - `fileStorage.save(jobId, format, buffer)` — сохраняет в общий volume, возвращает `downloadUrl`;
   - `jobRepository.complete(jobId, { downloadUrl, fileSizeBytes })`.
5. UI поллит `GET /api/reports/jobs/:jobId` каждые 2 сек, при `completed` показывает кнопку «скачать».
6. `GET /api/reports/download/:jobId` — контроллер читает файл через `IFileStorage` и стримит ответом. `file-service` — альтернативный путь раздачи напрямую по имени файла (заготовка под CDN/S3 signed URLs).

### Границы ответственности

| Компонент | Отвечает за | НЕ отвечает за |
|-----------|-------------|----------------|
| `api-gateway`          | Единая точка входа из браузера, проксирование `/api/*` на report-service, хостинг SPA (или прокси на Vite в dev), в будущем — TLS/authN | Бизнес-логику, знание про конкретные отчёты |
| `report-service`       | Весь домен отчётов: плагины, очередь, оркестрация, хранение метаданных, генерация файлов | AuthN/Z, маршрутизацию пользовательских роутов |
| `file-service`         | HTTP-раздача готовых файлов из общего volume | Генерацию, метаданные job'ов |
| `libs/plugin-system`   | Контракты: `IReportGenerator`, `IDataSourceAdapter`, `IFileGenerator`, декоратор `@ReportPlugin` | Регистрацию конкретных плагинов и адаптеров |
| `libs/contracts`       | Shared TS-типы для API (DTO) и плагин-метаданных | Реализацию |
| `libs/mime-map`        | MIME-тип по расширению (единый источник правды для report-service и file-service) | Логику стриминга |

### Слои внутри `report-service` (Clean Architecture)

```
presentation/   ← Controllers, filters (HTTP-слой, DTO-формат)
application/    ← UseCases, PluginRegistry, Ports (интерфейсы к инфраструктуре)
domain/         ← Entities (TypeORM), domain errors (не зависят ни от чего)
infrastructure/ ← TypeORM-репозитории, BullMQ, pg.Pool mock-адаптеры,
                  ExcelJS-генератор, LocalFileStorage
```

Потоки зависимостей идут **внутрь**: `presentation → application → domain`. `infrastructure` реализует порты из `application/ports/*` и подключается через DI (Nest provider-токены, например `FILE_STORAGE_TOKEN`, `REPORT_JOB_REPOSITORY_TOKEN`). Это позволяет подменять Postgres на Mongo или Local FS на S3, не трогая юзкейсы и плагины.

---

## 2. Как добавить новый отчёт

> Цель: от идеи до отчёта в проде — один рабочий день. Паттерн отработан на `SalesSummaryPlugin` (источник: Postgres) и `UserActivityPlugin` (источник: mock API) — специально разные источники данных.

### Шаг 1. Создать файл плагина

```bash
touch apps/backend/report-service/src/application/plugins/my-new-report.plugin.ts
```

### Шаг 2. Реализовать плагин

```typescript
// apps/backend/report-service/src/application/plugins/my-new-report.plugin.ts
import { Inject, Injectable } from '@nestjs/common';
import { ReportPlugin } from '@report-platform/plugin-system';
import type {
  IReportGenerator,
  IDataSourceAdapter,
  ReportData,
  ReportContext,
  ReportMetadata,
} from '@report-platform/plugin-system';
import { z } from 'zod';
import { MOCK_DATABASE_ADAPTER } from '../../infrastructure/data-sources/mock-database.adapter';
import { parseReportParams } from './parse-report-params';

const MyReportParamsSchema = z.object({
  dateFrom: z.string(),
  dateTo: z.string(),
});
type MyReportParams = z.infer<typeof MyReportParamsSchema>;

const PLUGIN_METADATA: ReportMetadata = {
  name: 'my-new-report',                // уникальный ID — он же reportType в API
  displayName: 'My New Report',
  description: 'Что отчёт показывает',
  version: '1.0.0',
  formats: ['xlsx'],                    // форматы из libs/contracts ReportFormat
  dataSources: ['database'],
  parametersSchema: {                   // схема для UI-рендеринга формы (JSON-schema-подобная)
    type: 'object',
    properties: {
      dateFrom: { type: 'string', title: 'From Date' },
      dateTo:   { type: 'string', title: 'To Date' },
    },
    required: ['dateFrom', 'dateTo'],
  },
  estimatedDurationMs: 5000,
  tags: ['analytics'],
};

@ReportPlugin(PLUGIN_METADATA)
@Injectable()
export class MyNewReportPlugin implements IReportGenerator<MyReportParams> {
  readonly metadata = PLUGIN_METADATA;

  constructor(
    @Inject(MOCK_DATABASE_ADAPTER)
    private readonly db: IDataSourceAdapter,
  ) {}

  async validateParams(params: unknown): Promise<MyReportParams> {
    return parseReportParams(MyReportParamsSchema, params);
  }

  async generate(params: MyReportParams, ctx: ReportContext): Promise<ReportData> {
    const result = await this.db.query({ type: 'mock', query: 'my-data', params });

    return {
      title: `My Report (${params.dateFrom} – ${params.dateTo})`,
      generatedAt: new Date(),
      metadata: { jobId: ctx.jobId },
      sheets: [{
        name: 'Data',
        headers: ['Col A', 'Col B'],
        rows: result.data.map(/* map row to { 'Col A': ..., 'Col B': ... } */),
      }],
    };
  }
}
```

### Шаг 3. Зарегистрировать в `PresentationModule`

```typescript
// apps/backend/report-service/src/presentation/presentation.module.ts
import { MyNewReportPlugin } from '../application/plugins/my-new-report.plugin';

@Module({
  providers: [
    /* ... */
    MyNewReportPlugin,                // ← добавить как provider
  ],
})
export class PresentationModule implements OnModuleInit {
  constructor(
    /* ... */
    private readonly myNewReport: MyNewReportPlugin,  // ← inject
  ) {}

  onModuleInit(): void {
    /* ... */
    this.pluginRegistry.register(this.myNewReport);   // ← зарегистрировать
  }
}
```

**Всё.** Плагин сам появится в `GET /api/reports`, в UI отрендерится карточка и форма по `parametersSchema`, `POST /api/reports/generate { reportType: 'my-new-report', ... }` будет запускаться через общую очередь.

### Паттерн: новый источник данных

Если нужен новый источник (реальная клиентская Postgres, внешнее REST API, файл на S3):

1. Создать `apps/backend/report-service/src/infrastructure/data-sources/my-source.adapter.ts`, реализующий `IDataSourceAdapter` (наследуйте `AbstractMockDataSourceAdapter`, если это mock/demo — там готов `query` с искусственной задержкой и `healthCheck`).
2. Объявить Symbol-токен, например `export const MY_SOURCE_ADAPTER = Symbol('MySourceAdapter')`.
3. Зарегистрировать провайдером в `PresentationModule`: `{ provide: MY_SOURCE_ADAPTER, useClass: MySourceAdapter }`.
4. Инжектить в плагин: `@Inject(MY_SOURCE_ADAPTER) private readonly src: IDataSourceAdapter`.

### Паттерн: новый формат (PDF, CSV, JSON)

1. Добавить значение в `ReportFormat` в `libs/contracts/src/reports.types.ts` (уже есть `'pdf' | 'csv' | 'json'`, но без генераторов).
2. Создать `apps/backend/report-service/src/infrastructure/file-generators/pdf-generator.ts`, реализующий `IFileGenerator` (поля `format`, `generate(data): Promise<Buffer>`, `supports(format)`).
3. Зарегистрировать в `PresentationModule.onModuleInit` через `this.fileGeneratorRegistry.register(this.pdfGenerator)`.
4. Добавить новый формат в `formats` тех плагинов, которые его поддерживают.
5. При необходимости — добавить MIME-тип в `libs/mime-map` (общий для report-service и file-service).

Плагины не меняются: они возвращают абстрактный `ReportData`; за формат отвечает `FileGeneratorRegistry`.

---

## 3. Ключевые архитектурные решения

### Решение 1. Plugin System через декоратор `@ReportPlugin` + ручная регистрация

**Выбрано:** декоратор несёт `ReportMetadata`, `PluginRegistryService` хранит Map<name, plugin>, регистрация — явная в `PresentationModule.onModuleInit`.

**Альтернативы:**

- **A) Auto-discovery через file-scan / NestJS DiscoveryService.** Плагины появляются сами, если лежат в нужной папке. Красиво для конечного пользователя, но непрозрачно: сложнее контролировать порядок, циклы DI, сложнее unit-тестировать регистрацию.
- **B) Config-based (JSON/YAML список плагинов).** Просто, но теряется типобезопасность и всё равно нужен отдельный механизм подгрузки классов.
- **C) *Выбрано*: декоратор + ручная регистрация.** Метаданные живут рядом с классом (один источник правды), регистрация явная и читаемая в одном файле. NestJS DI сам инстанциирует плагин и инжектит в него адаптеры источников данных.

**Почему C.** Для прототипа важнее понятность, чем магия. Шаг «добавить в `PresentationModule`» — это 2 строки и он *очевиден из кода* — именно это спрашивает ТЗ («чтобы был виден паттерн добавления»). Auto-discovery добавляется сверху одним `ModuleRef`-сканом, если понадобится.

### Решение 2. Асинхронная генерация через BullMQ + Redis, статусы в Postgres

**Выбрано:** BullMQ (`@nestjs/bullmq`) как очередь, Redis как брокер, **статусы** job'ов хранятся в Postgres через TypeORM, а не читаются из BullMQ.

**Альтернативы:**

- **A) Прямой `setImmediate` / fire-and-forget.** Минимум зависимостей, но нет persistence, нет retry, при рестарте контейнера все «процессящиеся» отчёты теряются.
- **B) Своя очередь в Postgres (`pending_jobs` + cron).** Без Redis, но нужно руками писать лизинг, heartbeats, backoff — повторяем BullMQ хуже.
- **C) *Выбрано*: BullMQ + Redis, метаданные в Postgres.** BullMQ даёт retry/backoff/конкурентные воркеры/масштабирование из коробки. Redis всё равно часто нужен (кэш, rate limit).

**Почему именно так с двумя хранилищами.** BullMQ по `removeOnComplete` чистит Redis — хорошо для перформанса, но тогда пропадает история запусков, которая требуется по ТЗ (`GET /api/reports/jobs`). Поэтому **source of truth для статусов — Postgres** (`ReportJobEntity`): туда пишем `pending → processing → completed/failed` с прогрессом (`20 → 40 → 70 → 90`). BullMQ отвечает только за «есть задача — возьми и выполни».

### Решение 3. Clean Architecture в `report-service` (слои + порты)

**Выбрано:** `domain → application → infrastructure → presentation`; use-case'ы зависят только от интерфейсов (`IReportJobRepository`, `IFileStorage`, `IDataSourceAdapter`, `IFileGenerator`).

**Альтернативы:**

- **A) Service-layer монолит.** NestJS-сервисы напрямую используют TypeORM-репозитории и ExcelJS. Быстрее для CRUD, но плагины оказываются завязаны на конкретную БД/файловую систему, их сложнее тестировать.
- **B) *Выбрано*: слои + порты.** Плагин знает только про `IDataSourceAdapter`, use-case — про `IReportJobRepository` и `IFileStorage`, `ReportProcessor` — про `IFileGenerator`. Реализация приходит через DI-токены.

**Почему B.** Плагин-система — главная точка расширения. Она должна быть максимально изолирована от деталей инфраструктуры. Сейчас `LocalFileStorage` без единой строчки в use-case меняется на `S3FileStorage`; `MockDatabaseAdapter` меняется на `RealProductDatabaseAdapter`; плагин про это не знает.

### Решение 4. Три сервиса вместо монолита

**Выбрано:** `api-gateway` + `report-service` + `file-service` в одном docker-compose, общий volume для файлов.

**Альтернативы:**

- **A) Монолит.** Один NestJS-процесс, простой dev-опыт, нет сетевых вызовов между сервисами.
- **B) *Выбрано*: 3 сервиса.** Явные границы, каждый сервис масштабируется независимо. `api-gateway` в будущем — это реальный edge (TLS, rate limit, auth). `file-service` — это заготовка под S3/MinIO (заменяется без изменений в report-service).

**Почему B.** ТЗ явно просит именно такую структуру (`apps/backend/{api-gateway, report-service, file-service}`). По сути и по дизайну тоже логично: воркеры генерации отчётов — тяжёлая нагрузка (CPU/память), их хочется масштабировать отдельно; раздача файлов — IO-bound, её хочется вынести на CDN/S3. Прямо сейчас `file-service` частично дублирует `GET /api/reports/download/:jobId` из report-service, но он здесь **намеренно**: чтобы показать границу, куда уйдёт раздача в проде.

### Решение 5. Mock Postgres как отдельный сервис (а не хардкод в коде)

**Выбрано:** отдельный контейнер `mock-postgres` на порту 5433, засеивается SQL-скриптами из `docker/mock-postgres/init/`. `MockDatabaseAdapter` использует **настоящий** `pg.Pool` и делает реальный SQL (с `GROUP BY`, агрегацией, фильтрами по датам).

**Альтернативы:**

- **A) In-memory массив в адаптере.** Самый простой mock, но не показывает паттерн «работы с реальной БД» — ТЗ явно говорит, что в реальности источники разные, в том числе БД.
- **B) Один контейнер Postgres с двумя БД.** Меньше ресурсов, но смешивает доменные данные платформы и данные, принадлежащие продукту клиента. Плохо для демонстрации границ.
- **C) *Выбрано*: отдельная Postgres, сеится из init-скриптов, отключается в prod override.** `sales-summary` работает через `pg.Pool`, агрегация на стороне БД — ровно как в реальном отчёте.

**Почему C.** Это даёт ровно то, что ждёт ТЗ: *источник — настоящая БД, код плагина читает реальный SQL, mock-природа — только в данных*. В `docker-compose.prod.yml` сервис помечен профилем `dev-only` и не поднимается; в проде `DATABASE_HOST` будет указывать на клиентскую БД без изменений в коде адаптера. `AbstractMockDataSourceAdapter` добавлен, чтобы единообразно покрыть задержку/health-check и оставить место для расширения другими mock-адаптерами.

### Решение 6. Монорепо: Turborepo + pnpm workspaces

**Выбрано:** Turborepo для оркестрации тасок, pnpm workspaces для управления зависимостями, `workspace:*` для внутренних пакетов.

**Альтернативы.** Отдельные репы + публикация `contracts` в npm (слишком тяжело для прототипа); просто pnpm workspaces без Turbo (нет кэша сборки).

**Почему так.** ТЗ явно фиксирует стек и структуру монорепо. Turbo-кэш экономит секунды при итеративной разработке (libs не пересобираются, если не менялись). `workspace:*` + pnpm даёт детерминированные деревья зависимостей.

### Решение 7. Разделение API-контрактов и плагин-контрактов (`libs/contracts` vs `libs/plugin-system`)

**Выбрано:** `libs/contracts` — чистые типы DTO и доменные enum'ы (используются и фронтом, и бэком, и плагинами). `libs/plugin-system` — интерфейсы и декоратор, зависит от `contracts`.

**Почему.** Фронтенду не нужны `IReportGenerator` / `IDataSourceAdapter` — это бэкенд-контракт. Но ему нужны `ReportTypeDto`, `ReportFormat`, `ReportJobStatus`. Разделение не даёт фронту тянуть лишнее (NestJS-зависимости и пр.) и прямо говорит новому разработчику: «хочешь делать плагин — смотри `plugin-system`».

---

## 4. Что не сделано и почему

### Осознанные заглушки (с комментариями в коде)

| Компонент | Статус | Причина | Что нужно для прода |
|-----------|--------|---------|---------------------|
| **AuthN/AuthZ**                | Нет вовсе | Scope прототипа; в ТЗ не требуется | JWT (access + refresh), RBAC (viewer/author/admin), row-level scoping по job.createdBy |
| **PDF-генерация с инфографикой** | Только слот в `ReportFormat`, нет `IFileGenerator` | XLSX достаточен, чтобы показать паттерн; PDF — упомянут в ТЗ как следующий шаг | `PDFKit` для табличных данных или `Puppeteer`/`Chromium` для богатого layout'а; новый класс `PdfGenerator implements IFileGenerator` |
| **Реальные источники данных (кроме sales-summary Postgres)** | `UserActivityPlugin` — синтетика в адаптере | Один источник на настоящем SQL уже показывает паттерн | `ExternalApiAdapter` с axios + retry + circuit breaker; конфигурация через ConfigModule |
| **Мониторинг (metrics, tracing)** | Нет | Scope | Prometheus-экспортёр для BullMQ (длина очереди, время выполнения), OpenTelemetry-трейсы gateway → report-service → DB |
| **Bull Board / очередь-UI**    | Нет | Scope | `@bull-board/express` — подключить к api-gateway под авторизацией |
| **Тесты**                       | Нет | Scope ~4ч | Unit: VO/UseCases с мок-репозиторием; integration: `ReportProcessor` + in-memory Redis; e2e: supertest на controller'ы |
| **Distributed file storage**   | `LocalFileStorage` + shared docker volume | Для прототипа достаточно; `file-service` — заготовка под замену | `S3FileStorage implements IFileStorage`, presigned URLs, lifecycle policy для TTL |
| **Очистка старых файлов**      | Нет | Нет TTL на прототип | Cron в report-service (`@nestjs/schedule`) или S3 lifecycle rules |
| **Rate limiting**              | Нет | Scope | `@nestjs/throttler` на gateway, отдельные лимиты для `POST /generate` |
| **SSE/WebSocket уведомления о готовности**      | Поллинг из UI каждые 2с | Прототип, работает | Server-Sent Events по `jobId` или webhook в UI-notification-шину |
| **Health-check report-service**     | `wget /api/reports` — может отдавать 500, пока DB не готова | В docker-compose стоит `start_period: 30s`, хватает | Отдельный `/health` endpoint с пингом Postgres + Redis |
| **Централизованное логирование** | `libs/logger` (pino) есть, но в сервисах пока используется Nest Logger | Унификация не успела | Заменить Nest Logger на обёртку над pino, добавить correlation-id через middleware |
| **Валидация schema параметров на фронте** | Только required/enum из JSON-schema-подобного описания | Форма Ant Design рендерится из `parametersSchema` | `react-jsonschema-form` или аналог; сейчас парсер простой |
| **CI/CD**                      | Нет | Scope | GitHub Actions: lint → build → test → docker build → push в реестр |

### Что бы добавил в первую очередь для прода

1. **AuthN/AuthZ** (JWT + RBAC) — всё остальное упирается в «кто запросил отчёт» (история, доступ к файлу, rate limits).
2. **Real data sources + per-source healthcheck + circuit breaker** — внешние API падают, плагины не должны класть воркер.
3. **S3FileStorage + presigned URLs** — `file-service` исчезает или становится тонким прокси с авторизацией.
4. **Observability (Prometheus + Grafana + Tempo/Jaeger)** — без метрик очередь и SLA отладить невозможно.
5. **Тесты** — хотя бы unit по `application/use-cases` и `plugins`, интеграционные по `ReportProcessor`. Без них рефакторинг плагин-системы становится страшным.

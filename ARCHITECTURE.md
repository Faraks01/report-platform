# Architecture — Report Platform

## 1. Обзор архитектуры

### Компоненты и потоки данных

```
┌────────────────────────────────────────────────────────────────┐
│                         Browser                                │
└──────────────────────────┬─────────────────────────────────────┘
                           │ HTTP :3000
┌──────────────────────────▼─────────────────────────────────────┐
│                    api-gateway (:3000)                          │
│  • /api/* → proxy → report-service:4001                        │
│  • /*     → serve React SPA (static build)                     │
└──────────────────────────┬─────────────────────────────────────┘
                           │ HTTP :4001
┌──────────────────────────▼─────────────────────────────────────┐
│                  report-service (:4001)                         │
│                                                                 │
│  Presentation: ReportsController                                │
│       ↓                                                         │
│  Application: GenerateReportUseCase                             │
│       ├── PluginRegistryService ──► SalesSummaryPlugin          │
│       │                        └──► UserActivityPlugin          │
│       ├── Queue.add(job)        ──► BullMQ Worker               │
│       │                              │                          │
│       │                              ▼                          │
│       │                         ReportProcessor                 │
│       │                         (background)                    │
│       │                              │                          │
│       │                         Plugin.generate()               │
│       │                              │                          │
│       │                         XlsxGenerator                   │
│       │                              │                          │
│       │                         LocalFileStorage                │
│       │                              │                          │
│       └── PostgreSQL (job metadata)◄─┘                          │
│                                                                 │
│  Infrastructure: TypeORM, BullMQ, file I/O                      │
└──────────────┬───────────────────────┬──────────────────────────┘
               │                       │
        ┌──────▼──────┐        ┌───────▼──────┐
        │  PostgreSQL  │        │     Redis     │
        │  (jobs DB)   │        │  (BullMQ)     │
        └─────────────┘        └──────────────┘

     Shared volume: report_files/
        ┌─────────────────────────────┐
        │    file-service (:4002)     │
        │  GET /files/:filename       │
        │  (streams from shared vol)  │
        └─────────────────────────────┘
```

### Потоки данных

**Генерация отчёта:**
1. `POST /api/reports/generate` → api-gateway → report-service
2. GenerateReportUseCase: валидирует плагин, параметры → создаёт job (status=pending) → enqueue BullMQ
3. HTTP 202 Accepted `{ jobId }` → клиент
4. BullMQ Worker (фон): plugin.generate() → XLSX → файл на диск → job status=completed
5. `GET /api/reports/jobs/:jobId` → клиент опрашивает статус каждые 2с
6. `GET /api/reports/download/:jobId` → читает файл с диска → стримит ответ

### Границы ответственности

| Компонент         | Отвечает за                                        | НЕ отвечает за                             |
|------------------|----------------------------------------------------|---------------------------------------------|
| `api-gateway`    | Маршрутизация, SPA hosting, TLS-терминация (prod)  | Бизнес-логику                               |
| `report-service` | Весь домен генерации отчётов, очередь, плагины     | Аутентификацию, маршрутизацию               |
| `file-service`   | HTTP-раздача файлов отчётов                        | Генерацию, метаданные                       |
| `libs/plugin-system` | Интерфейсы и декоратор @ReportPlugin           | Регистрацию конкретных плагинов             |
| `libs/contracts` | Shared TypeScript типы (DTO, enum)                 | Реализацию                                  |

---

## 2. Как добавить новый отчёт

> Цель: от идеи до рабочего отчёта — один рабочий день.

### Шаг 1. Создать файл плагина

```bash
touch apps/backend/report-service/src/application/plugins/my-new-report.plugin.ts
```

### Шаг 2. Реализовать плагин

```typescript
// apps/backend/report-service/src/application/plugins/my-new-report.plugin.ts
import { Injectable, Inject } from '@nestjs/common';
import { ReportPlugin } from '@report-platform/plugin-system';
import type { IReportGenerator, ReportData, ReportContext, ReportMetadata } from '@report-platform/plugin-system';
import { z } from 'zod';
import { MOCK_DATABASE_ADAPTER } from '../../infrastructure/data-sources/mock-database.adapter';
import type { IDataSourceAdapter } from '@report-platform/plugin-system';
import { InvalidReportParametersError } from '../../domain/errors/domain.errors';

const MyNewReportParamsSchema = z.object({
  dateFrom: z.string(),
  dateTo: z.string(),
  // ... add your parameters
});

type MyNewReportParams = z.infer<typeof MyNewReportParamsSchema>;

const PLUGIN_METADATA: ReportMetadata = {
  name: 'my-new-report',           // уникальный идентификатор
  displayName: 'My New Report',
  description: 'Description here',
  version: '1.0.0',
  formats: ['xlsx'],
  dataSources: ['database'],       // или 'external-api', 'mock'
  parametersSchema: {
    type: 'object',
    properties: {
      dateFrom: { type: 'string', title: 'From Date' },
      dateTo: { type: 'string', title: 'To Date' },
    },
    required: ['dateFrom', 'dateTo'],
  },
  estimatedDurationMs: 5000,
  tags: ['analytics'],
};

@ReportPlugin(PLUGIN_METADATA)
@Injectable()
export class MyNewReportPlugin implements IReportGenerator<MyNewReportParams> {
  readonly metadata = PLUGIN_METADATA;

  constructor(
    @Inject(MOCK_DATABASE_ADAPTER)
    private readonly db: IDataSourceAdapter,
  ) {}

  async validateParams(params: unknown): Promise<MyNewReportParams> {
    const result = MyNewReportParamsSchema.safeParse(params);
    if (!result.success) throw new InvalidReportParametersError(result.error.message);
    return result.data;
  }

  async generate(params: MyNewReportParams, context: ReportContext): Promise<ReportData> {
    // 1. Получить данные через адаптер
    const result = await this.db.query({ type: 'mock', query: 'my-data' });

    // 2. Трансформировать данные
    const rows = result.data.map(/* ... */);

    // 3. Вернуть структуру
    return {
      title: `My Report (${params.dateFrom} – ${params.dateTo})`,
      generatedAt: new Date(),
      sheets: [{
        name: 'Report Data',
        headers: ['Column1', 'Column2'],
        rows,
      }],
    };
  }
}
```

### Шаг 3. Зарегистрировать в PresentationModule

```typescript
// apps/backend/report-service/src/presentation/presentation.module.ts
import { MyNewReportPlugin } from '../application/plugins/my-new-report.plugin';

@Module({
  providers: [
    // ... existing providers
    MyNewReportPlugin,  // ← добавить сюда
  ],
})
export class PresentationModule implements OnModuleInit {
  constructor(
    // ... existing injections
    private readonly myNewReport: MyNewReportPlugin,  // ← inject
  ) {}

  onModuleInit(): void {
    // ... existing registrations
    this.pluginRegistry.register(this.myNewReport);  // ← register
  }
}
```

**Всё.** Плагин доступен через `GET /api/reports` и в UI без изменений в других местах.

### Паттерн добавления нового источника данных

Если нужен новый тип источника (реальная PostgreSQL, внешнее API):
1. Создать `apps/backend/report-service/src/infrastructure/data-sources/my-source.adapter.ts` реализующий `IDataSourceAdapter`
2. Объявить Symbol-токен (например `MY_SOURCE_ADAPTER`)
3. Зарегистрировать как провайдер в `PresentationModule`
4. Инжектировать в плагин через `@Inject(MY_SOURCE_ADAPTER)`

### Паттерн добавления нового формата (PDF, CSV)

1. Создать `apps/backend/report-service/src/infrastructure/file-generators/pdf-generator.ts` реализующий `IFileGenerator`
2. Зарегистрировать в `FileGeneratorRegistry` через `PresentationModule.onModuleInit()`
3. Добавить формат в `parametersSchema` плагина
4. В `@report-platform/contracts/src/reports.types.ts` добавить `'pdf'` в `ReportFormat` union

---

## 3. Ключевые архитектурные решения

### Решение 1: Plugin System через декоратор @ReportPlugin

**Выбрано:** `@ReportPlugin(metadata)` декоратор + `PluginRegistryService` с ручной регистрацией в `onModuleInit`.

**Альтернативы:**
- **A) Auto-discovery через file scan** — сканирование файловой системы и динамический `require()` плагинов. Позволяет добавлять плагины без изменения кода. Используется в NestJS Discovery Service.
- **B) Config-based** — JSON/YAML конфиг со списком плагинов. Простое, но не типобезопасное.
- **C) Chosen: Decorator + manual registration** — декоратор несёт метаданные, регистрация явная через DI в `PresentationModule.onModuleInit`. Декоратор читаем, типобезопасен, совместим с NestJS DI.

**Почему выбрано C:** В прототипе явная регистрация надёжнее и понятнее. Декоратор документирует плагин прямо у класса. NestJS DI управляет инстанциированием, включая инъекцию адаптеров источников данных. Auto-discovery добавить можно (см. `PRODUCTION` комментарии в коде).

---

### Решение 2: BullMQ для асинхронной генерации

**Выбрано:** BullMQ + Redis.

**Альтернативы:**
- **A) Прямой async вызов** — запустить `plugin.generate()` в фоне через `setTimeout` или `setImmediate`. Просто, но нет retry, нет персистентности при перезапуске, нет мониторинга.
- **B) Простая DB-очередь** — таблица `pending_jobs`, cron-воркер опрашивает таблицу. Без Redis-зависимости, но сложнее масштабировать и медленнее.
- **C) Chosen: BullMQ + Redis** — продакшн-готовый брокер с retry, backoff, мониторингом (Bull Board), горизонтальным масштабированием воркеров.

**Почему выбрано C:** BullMQ — стандарт для Node.js очередей. Redis уже нужен как dependency; дополнительного сервиса не требует. NestJS имеет `@nestjs/bullmq` модуль с нулевым бойлерплейтом.

**Важный паттерн:** Статус job хранится в PostgreSQL (не читается из BullMQ). Причина: BullMQ удаляет задачи из Redis по `removeOnComplete`, история теряется. БД даёт постоянную историю запусков.

---

### Решение 3: Монорепо Turborepo + pnpm workspaces

**Выбрано:** Turborepo для оркестрации сборки, pnpm для управления зависимостями.

**Альтернативы:**
- **A) Отдельные репозитории** — каждый сервис в своём репо. Нет проблем с монорепо. Но `libs/contracts` нужно публиковать в npm или дублировать.
- **B) npm/yarn workspaces без Turborepo** — аналогично, но без инкрементального кэша сборки Turbo.
- **C) Chosen: Turborepo + pnpm** — инкрементальные билды с кэшем, параллельные задачи, `workspace:*` deps без лишних публикаций.

**Почему выбрано C:** ТЗ явно требует Turborepo + pnpm. Кэш сборки критичен при итеративной разработке (libs не пересобираются, если не изменились).

---

### Решение 4: Clean Architecture в report-service

**Выбрано:** Слои Domain → Application → Infrastructure → Presentation с явными границами через интерфейсы (порты).

**Альтернативы:**
- **A) Service-layer монолит** — NestJS сервисы напрямую вызывают TypeORM репозитории. Проще для CRUD, но плохо тестируется и плагин-систему сложнее изолировать.
- **B) Chosen: Clean Architecture** — UseCase-ы знают только об интерфейсах (IReportJobRepository, IFileStorage). Infrastructure реализует интерфейсы. Domain не зависит ни от чего.

**Почему выбрано B:** Для платформы отчётов с плагин-системой изоляция критична. Каждый плагин тестируется независимо с MockDataAdapter. UseCase-ы тестируются с мок-репозиторием. При замене PostgreSQL на другую БД не меняется ни один UseCase.

---

### Решение 5: Три сервиса вместо монолита

**Выбрано:** api-gateway + report-service + file-service.

**Альтернативы:**
- **A) Монолит** — один NestJS app делает всё. Проще для прототипа, один порт, нет сетевых вызовов.
- **B) Chosen: 3 сервиса** — явные границы ответственности, каждый сервис масштабируется независимо. file-service можно заменить CDN или S3 без изменения report-service.

**Почему выбрано B:** ТЗ задаёт структуру. В реальности воркеры генерации (report-service) масштабируются по нагрузке отдельно от gateway. File-service в будущем — это S3 или MinIO.

---

## 4. Что не сделано и почему

### Не реализовано в прототипе:

| Компонент | Причина | Что нужно для прода |
|-----------|---------|---------------------|
| **Аутентификация/авторизация** | Не входит в scope прототипа | JWT + refresh tokens, RBAC для разных ролей |
| **PDF генерация** | XLSX достаточен для демонстрации паттерна | `PDFKit` или `Puppeteer` + `IFileGenerator` реализация |
| **Реальные источники данных** | Mock-адаптеры демонстрируют паттерн | `DatabaseAdapter` с real PostgreSQL pool, `ExternalApiAdapter` с axios |
| **Мониторинг (Prometheus, Grafana)** | Scope прототипа | Метрики генерации: p95 latency, failed rate, queue depth |
| **Bull Board** | Заглушка в коде, UI для очередей | Раскомментировать `setupBullBoard()` в main.ts |
| **Тесты** | Scope прототипа (~4ч) | Unit: domain VO, Application UseCases; Integration: Processor + BullMQ |
| **Retry с уведомлением** | BullMQ сам ретраит | Webhook/SSE уведомление клиента при завершении |
| **Распределённое хранилище файлов** | Local volume в Docker | S3 / MinIO с presigned URLs |
| **Очистка старых файлов** | Нет TTL | Cron job или S3 lifecycle rules |
| **Rate limiting** | Нет throttle | `@nestjs/throttler` на api-gateway |
| **Docker healthcheck report-service** | Опрашивает `/api/reports` (может быть 500 пока DB не готова) | Отдельный `/health` endpoint с DB ping |

### Что добавить в первую очередь для прода:
1. **Auth** (JWT) — всё остальное зависит от этого
2. **Real data sources** — PostgreSQL и хотя бы один реальный внешний API
3. **Tests** — domain + application unit tests достаточно для уверенности в рефакторинге
4. **S3 for file storage** — local volume не масштабируется горизонтально
5. **Мониторинг** — без метрик невозможно отлаживать проблемы в проде

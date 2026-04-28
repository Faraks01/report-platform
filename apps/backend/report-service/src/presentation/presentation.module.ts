import { Module, OnModuleInit, Logger } from '@nestjs/common';
import { ReportsController } from './reports.controller';
import { GenerateReportUseCase } from '../application/use-cases/generate-report.use-case';
import { GetJobStatusUseCase } from '../application/use-cases/get-job-status.use-case';
import { ListJobsUseCase } from '../application/use-cases/list-jobs.use-case';
import { DownloadReportUseCase } from '../application/use-cases/download-report.use-case';
import { PluginRegistryService } from '../application/plugins/plugin-registry.service';
import { SalesSummaryPlugin } from '../application/plugins/sales-summary.plugin';
import { UserActivityPlugin } from '../application/plugins/user-activity.plugin';
import { MockDatabaseAdapter, MOCK_DATABASE_ADAPTER } from '../infrastructure/data-sources/mock-database.adapter';
import { MockApiAdapter, MOCK_API_ADAPTER } from '../infrastructure/data-sources/mock-api.adapter';
import { XlsxGenerator } from '../infrastructure/file-generators/xlsx-generator';
import { FileGeneratorRegistry } from '../infrastructure/file-generators/file-generator-registry';
import { LocalFileStorage } from '../infrastructure/file-storage/local-file-storage';
import { FILE_STORAGE_TOKEN } from '../application/ports/i-file-storage.interface';
import { DatabaseModule } from '../infrastructure/database/database.module';
import { ReportQueueModule } from '../infrastructure/queues/report-queue.module';

@Module({
  imports: [DatabaseModule, ReportQueueModule],
  controllers: [ReportsController],
  providers: [
    GenerateReportUseCase,
    GetJobStatusUseCase,
    ListJobsUseCase,
    DownloadReportUseCase,
    PluginRegistryService,
    { provide: MOCK_DATABASE_ADAPTER, useClass: MockDatabaseAdapter },
    { provide: MOCK_API_ADAPTER, useClass: MockApiAdapter },
    SalesSummaryPlugin,
    UserActivityPlugin,
    XlsxGenerator,
    FileGeneratorRegistry,
    { provide: FILE_STORAGE_TOKEN, useClass: LocalFileStorage },
  ],
  exports: [
    PluginRegistryService,
    FileGeneratorRegistry,
    FILE_STORAGE_TOKEN,
    DatabaseModule,
    ReportQueueModule,
  ],
})
export class PresentationModule implements OnModuleInit {
  private readonly logger = new Logger(PresentationModule.name);

  constructor(
    private readonly pluginRegistry: PluginRegistryService,
    private readonly salesSummaryPlugin: SalesSummaryPlugin,
    private readonly userActivityPlugin: UserActivityPlugin,
    private readonly xlsxGenerator: XlsxGenerator,
    private readonly fileGeneratorRegistry: FileGeneratorRegistry,
  ) {}

  onModuleInit(): void {
    this.pluginRegistry.register(this.salesSummaryPlugin);
    this.pluginRegistry.register(this.userActivityPlugin);
    this.fileGeneratorRegistry.register(this.xlsxGenerator);
    this.logger.log('All plugins and file generators registered');
  }
}

import { join } from 'path';
import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import configuration from './config/configuration';

const rootEnvPath = join(__dirname, '../../../../.env');
import { PresentationModule } from './presentation/presentation.module';
import { ReportProcessor } from './infrastructure/queues/report.processor';

/**
 * Root module. PresentationModule owns all app providers and re-exports
 * DatabaseModule + ReportQueueModule so ReportProcessor (declared here) can
 * inject REPORT_JOB_REPOSITORY_TOKEN and BullMQ queue from those exports.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      envFilePath: rootEnvPath,
      load: [configuration],
    }),
    PresentationModule,
  ],
  providers: [ReportProcessor],
})
export class AppModule {}

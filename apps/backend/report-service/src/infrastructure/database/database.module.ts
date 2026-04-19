import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ReportJobEntity } from '../../domain/entities/report-job.entity';
import { PostgresReportJobRepository } from './postgres-report-job.repository';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../../application/ports/i-report-job-repository.interface';

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        type: 'postgres',
        host: config.get<string>('database.host'),
        port: config.get<number>('database.port'),
        database: config.get<string>('database.name'),
        username: config.get<string>('database.user'),
        password: config.get<string>('database.password'),
        entities: [ReportJobEntity],
        synchronize: true,
      }),
    }),
    TypeOrmModule.forFeature([ReportJobEntity]),
  ],
  providers: [
    PostgresReportJobRepository,
    {
      provide: REPORT_JOB_REPOSITORY_TOKEN,
      useExisting: PostgresReportJobRepository,
    },
  ],
  exports: [REPORT_JOB_REPOSITORY_TOKEN, PostgresReportJobRepository],
})
export class DatabaseModule {}

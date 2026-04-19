import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Inject, Logger } from '@nestjs/common';
import type { Job } from 'bullmq';
import { REPORT_QUEUE_NAME } from './report-queue.constants';
import type { GenerateReportJobData } from './report-queue.types';
import { PluginRegistryService } from '../../application/plugins/plugin-registry.service';
import { FileGeneratorRegistry } from '../file-generators/file-generator-registry';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../../application/ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../../application/ports/i-report-job-repository.interface';
import { FILE_STORAGE_TOKEN } from '../../application/ports/i-file-storage.interface';
import type { IFileStorage } from '../../application/ports/i-file-storage.interface';
import {
  ReportPluginNotFoundError,
  InvalidReportParametersError,
} from '../../domain/errors/domain.errors';

@Processor(REPORT_QUEUE_NAME)
export class ReportProcessor extends WorkerHost {
  private readonly logger = new Logger(ReportProcessor.name);

  constructor(
    private readonly pluginRegistry: PluginRegistryService,
    private readonly fileGeneratorRegistry: FileGeneratorRegistry,
    @Inject(REPORT_JOB_REPOSITORY_TOKEN)
    private readonly jobRepository: IReportJobRepository,
    @Inject(FILE_STORAGE_TOKEN)
    private readonly fileStorage: IFileStorage,
  ) {
    super();
  }

  async process(job: Job<GenerateReportJobData>): Promise<void> {
    const { jobId, reportType, parameters, format } = job.data;
    this.logger.log(`Processing report job ${jobId} (type: ${reportType})`);

    try {
      await this.jobRepository.markStarted(jobId);

      const plugin = this.pluginRegistry.getPlugin(reportType);
      if (!plugin) {
        throw new ReportPluginNotFoundError(reportType);
      }

      await this.jobRepository.updateStatus(jobId, 'processing', 20);

      const validatedParams = await plugin.validateParams(parameters);

      await this.jobRepository.updateStatus(jobId, 'processing', 40);

      const context = {
        jobId,
        format: format as import('@report-platform/contracts').ReportFormat,
        startTime: new Date(),
      };

      const reportData = await plugin.generate(validatedParams, context);

      await this.jobRepository.updateStatus(jobId, 'processing', 70);

      const generator = this.fileGeneratorRegistry.getGenerator(format);
      const buffer = await generator.generate(reportData);

      await this.jobRepository.updateStatus(jobId, 'processing', 90);

      const downloadUrl = await this.fileStorage.save(jobId, format, buffer);

      await this.jobRepository.complete(jobId, {
        downloadUrl,
        fileSizeBytes: buffer.length,
      });

      this.logger.log(`Job ${jobId} completed successfully (${buffer.length} bytes)`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      this.logger.error(`Job ${jobId} failed: ${message}`);

      await this.jobRepository.fail(jobId, message).catch(() => {});

      // Non-retryable errors — bad input, not infrastructure issues
      if (
        error instanceof ReportPluginNotFoundError ||
        error instanceof InvalidReportParametersError
      ) {
        return;
      }

      throw error;
    }
  }
}

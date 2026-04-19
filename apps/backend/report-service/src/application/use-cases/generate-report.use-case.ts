import { Inject, Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import type { Queue } from 'bullmq';
import type { GenerateReportRequestDto, GenerateReportResponseDto } from '@report-platform/contracts';
import { PluginRegistryService } from '../plugins/plugin-registry.service';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../ports/i-report-job-repository.interface';
import { ReportPluginNotFoundError, InvalidReportParametersError } from '../../domain/errors/domain.errors';
import { REPORT_QUEUE_NAME } from '../../infrastructure/queues/report-queue.constants';
import type { GenerateReportJobData } from '../../infrastructure/queues/report-queue.types';

@Injectable()
export class GenerateReportUseCase {
  constructor(
    private readonly pluginRegistry: PluginRegistryService,
    @Inject(REPORT_JOB_REPOSITORY_TOKEN)
    private readonly jobRepository: IReportJobRepository,
    @InjectQueue(REPORT_QUEUE_NAME)
    private readonly queue: Queue<GenerateReportJobData>,
  ) {}

  async execute(request: GenerateReportRequestDto): Promise<GenerateReportResponseDto> {
    const plugin = this.pluginRegistry.getPlugin(request.reportType);
    if (!plugin) {
      throw new ReportPluginNotFoundError(request.reportType);
    }

    try {
      await plugin.validateParams(request.parameters);
    } catch (err) {
      if (err instanceof InvalidReportParametersError) throw err;
      throw new InvalidReportParametersError(
        err instanceof Error ? err.message : String(err),
      );
    }

    const title =
      request.title ?? `${plugin.metadata.displayName} — ${new Date().toLocaleDateString()}`;

    const job = await this.jobRepository.create({
      reportType: request.reportType,
      title,
      parameters: request.parameters,
      format: request.format,
    });

    const jobData: GenerateReportJobData = {
      jobId: job.id,
      reportType: request.reportType,
      parameters: request.parameters,
      format: request.format,
      title,
      requestedAt: new Date().toISOString(),
    };

    await this.queue.add('generate', jobData, {
      jobId: job.id,
      attempts: 3,
      backoff: { type: 'exponential', delay: 2000 },
    });

    return {
      jobId: job.id,
      status: 'pending',
      message: `Report generation queued. Track status at /api/reports/jobs/${job.id}`,
    };
  }
}

import { Inject, Injectable } from '@nestjs/common';
import type { ReportJobDto } from '@report-platform/contracts';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../ports/i-report-job-repository.interface';
import { ReportJobNotFoundError } from '../../domain/errors/domain.errors';

@Injectable()
export class GetJobStatusUseCase {
  constructor(
    @Inject(REPORT_JOB_REPOSITORY_TOKEN)
    private readonly jobRepository: IReportJobRepository,
  ) {}

  async execute(jobId: string): Promise<ReportJobDto> {
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      throw new ReportJobNotFoundError(jobId);
    }
    return job;
  }
}

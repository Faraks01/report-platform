import { Inject, Injectable } from '@nestjs/common';
import type { ListJobsResponseDto } from '@report-platform/contracts';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../ports/i-report-job-repository.interface';

@Injectable()
export class ListJobsUseCase {
  constructor(
    @Inject(REPORT_JOB_REPOSITORY_TOKEN)
    private readonly jobRepository: IReportJobRepository,
  ) {}

  async execute(limit = 50, offset = 0): Promise<ListJobsResponseDto> {
    return this.jobRepository.findAll(limit, offset);
  }
}

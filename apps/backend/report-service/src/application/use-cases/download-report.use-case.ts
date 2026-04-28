import { Inject, Injectable } from '@nestjs/common';
import { getMimeTypeForExtension } from '@report-platform/mime-map';
import { FILE_STORAGE_TOKEN } from '../ports/i-file-storage.interface';
import type { IFileStorage } from '../ports/i-file-storage.interface';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../ports/i-report-job-repository.interface';
import {
  ReportFileNotFoundError,
  ReportJobNotCompletedError,
  ReportJobNotFoundError,
} from '../../domain/errors/domain.errors';

export interface DownloadReportResult {
  buffer: Buffer;
  contentType: string;
  contentDispositionFilename: string;
}

@Injectable()
export class DownloadReportUseCase {
  constructor(
    @Inject(REPORT_JOB_REPOSITORY_TOKEN)
    private readonly jobRepository: IReportJobRepository,
    @Inject(FILE_STORAGE_TOKEN)
    private readonly fileStorage: IFileStorage,
  ) {}

  async execute(jobId: string): Promise<DownloadReportResult> {
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      throw new ReportJobNotFoundError(jobId);
    }
    if (job.status !== 'completed') {
      throw new ReportJobNotCompletedError(jobId, job.status);
    }

    const { format } = job;
    const fileExists = await this.fileStorage.exists(jobId, format);
    if (!fileExists) {
      throw new ReportFileNotFoundError(jobId);
    }

    const buffer = await this.fileStorage.readFile(jobId, format);
    const contentDispositionFilename = `${job.title.replace(/[^a-z0-9]/gi, '_')}_${jobId.slice(0, 8)}.${format}`;

    return {
      buffer,
      contentType: getMimeTypeForExtension(format),
      contentDispositionFilename,
    };
  }
}

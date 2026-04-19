import type { ReportJobDto } from '@report-platform/contracts';

export const REPORT_JOB_REPOSITORY_TOKEN = Symbol('IReportJobRepository');

export interface CreateJobInput {
  reportType: string;
  title: string;
  parameters: Record<string, unknown>;
  format: string;
}

export interface CompleteJobInput {
  downloadUrl: string;
  fileSizeBytes: number;
}

export interface IReportJobRepository {
  create(input: CreateJobInput): Promise<ReportJobDto>;
  findById(jobId: string): Promise<ReportJobDto | null>;
  findAll(limit?: number, offset?: number): Promise<{ jobs: ReportJobDto[]; total: number }>;
  updateStatus(jobId: string, status: string, progress?: number): Promise<void>;
  markStarted(jobId: string): Promise<void>;
  complete(jobId: string, input: CompleteJobInput): Promise<void>;
  fail(jobId: string, error: string): Promise<void>;
}

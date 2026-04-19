import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { ReportJobDto, ReportFormat, ReportJobStatus } from '@report-platform/contracts';
import { ReportJobEntity } from '../../domain/entities/report-job.entity';
import type {
  IReportJobRepository,
  CreateJobInput,
  CompleteJobInput,
} from '../../application/ports/i-report-job-repository.interface';

@Injectable()
export class PostgresReportJobRepository implements IReportJobRepository {
  constructor(
    @InjectRepository(ReportJobEntity)
    private readonly repo: Repository<ReportJobEntity>,
  ) {}

  async create(input: CreateJobInput): Promise<ReportJobDto> {
    const entity = this.repo.create({
      reportType: input.reportType,
      title: input.title,
      parameters: input.parameters,
      format: input.format,
      status: 'pending',
      progress: 0,
    });
    const saved = await this.repo.save(entity);
    return this.toDto(saved);
  }

  async findById(jobId: string): Promise<ReportJobDto | null> {
    const entity = await this.repo.findOneBy({ id: jobId });
    return entity ? this.toDto(entity) : null;
  }

  async findAll(limit = 50, offset = 0): Promise<{ jobs: ReportJobDto[]; total: number }> {
    const [entities, total] = await this.repo.findAndCount({
      order: { createdAt: 'DESC' },
      take: limit,
      skip: offset,
    });
    return { jobs: entities.map((e) => this.toDto(e)), total };
  }

  async updateStatus(jobId: string, status: string, progress?: number): Promise<void> {
    const update: Record<string, unknown> = { status };
    if (progress !== undefined) {
      update['progress'] = progress;
    }
    await this.repo.update(jobId, update as Parameters<typeof this.repo.update>[1]);
  }

  async markStarted(jobId: string): Promise<void> {
    await this.repo.update(jobId, {
      status: 'processing',
      startedAt: new Date(),
      progress: 5,
    });
  }

  async complete(jobId: string, input: CompleteJobInput): Promise<void> {
    await this.repo.update(jobId, {
      status: 'completed',
      progress: 100,
      completedAt: new Date(),
      downloadUrl: input.downloadUrl,
      fileSizeBytes: input.fileSizeBytes,
    });
  }

  async fail(jobId: string, error: string): Promise<void> {
    await this.repo.update(jobId, {
      status: 'failed',
      error,
      completedAt: new Date(),
    });
  }

  private toDto(entity: ReportJobEntity): ReportJobDto {
    return {
      id: entity.id,
      reportType: entity.reportType,
      title: entity.title,
      format: entity.format as ReportFormat,
      status: entity.status as ReportJobStatus,
      progress: entity.progress,
      createdAt: entity.createdAt.toISOString(),
      startedAt: entity.startedAt?.toISOString(),
      completedAt: entity.completedAt?.toISOString(),
      error: entity.error,
      downloadUrl: entity.downloadUrl,
      fileSizeBytes: entity.fileSizeBytes,
    };
  }
}

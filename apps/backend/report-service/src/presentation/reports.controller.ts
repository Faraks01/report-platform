import {
  Controller,
  Get,
  Post,
  Param,
  Body,
  Query,
  Res,
  HttpCode,
  HttpStatus,
  NotFoundException,
  BadRequestException,
  Logger,
  Inject,
} from '@nestjs/common';
import type { Response } from 'express';
import type {
  GenerateReportRequestDto,
  ListReportTypesResponseDto,
  ListJobsResponseDto,
  ReportJobDto,
  GenerateReportResponseDto,
} from '@report-platform/contracts';
import { GenerateReportUseCase } from '../application/use-cases/generate-report.use-case';
import { GetJobStatusUseCase } from '../application/use-cases/get-job-status.use-case';
import { ListJobsUseCase } from '../application/use-cases/list-jobs.use-case';
import { PluginRegistryService } from '../application/plugins/plugin-registry.service';
import { FILE_STORAGE_TOKEN } from '../application/ports/i-file-storage.interface';
import type { IFileStorage } from '../application/ports/i-file-storage.interface';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../application/ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../application/ports/i-report-job-repository.interface';
import {
  ReportPluginNotFoundError,
  ReportJobNotFoundError,
  InvalidReportParametersError,
} from '../domain/errors/domain.errors';

@Controller('reports')
export class ReportsController {
  private readonly logger = new Logger(ReportsController.name);

  constructor(
    private readonly generateReportUseCase: GenerateReportUseCase,
    private readonly getJobStatusUseCase: GetJobStatusUseCase,
    private readonly listJobsUseCase: ListJobsUseCase,
    private readonly pluginRegistry: PluginRegistryService,
    @Inject(FILE_STORAGE_TOKEN)
    private readonly fileStorage: IFileStorage,
    @Inject(REPORT_JOB_REPOSITORY_TOKEN)
    private readonly jobRepository: IReportJobRepository,
  ) {}

  @Get()
  getReportTypes(): ListReportTypesResponseDto {
    return { reports: this.pluginRegistry.getAllMetadata() };
  }

  @Post('generate')
  @HttpCode(HttpStatus.ACCEPTED)
  async generate(@Body() body: GenerateReportRequestDto): Promise<GenerateReportResponseDto> {
    try {
      return await this.generateReportUseCase.execute(body);
    } catch (err) {
      if (err instanceof ReportPluginNotFoundError) {
        throw new NotFoundException(err.message);
      }
      if (err instanceof InvalidReportParametersError) {
        throw new BadRequestException(err.message);
      }
      throw err;
    }
  }

  @Get('jobs')
  async listJobs(
    @Query('limit') limit?: string,
    @Query('offset') offset?: string,
  ): Promise<ListJobsResponseDto> {
    return this.listJobsUseCase.execute(
      limit ? parseInt(limit, 10) : 50,
      offset ? parseInt(offset, 10) : 0,
    );
  }

  @Get('jobs/:jobId')
  async getJobStatus(@Param('jobId') jobId: string): Promise<ReportJobDto> {
    try {
      return await this.getJobStatusUseCase.execute(jobId);
    } catch (err) {
      if (err instanceof ReportJobNotFoundError) {
        throw new NotFoundException(err.message);
      }
      throw err;
    }
  }

  @Get('download/:jobId')
  async downloadReport(
    @Param('jobId') jobId: string,
    @Res() res: Response,
  ): Promise<void> {
    const job = await this.jobRepository.findById(jobId);
    if (!job) {
      throw new NotFoundException(`Job ${jobId} not found`);
    }
    if (job.status !== 'completed') {
      throw new BadRequestException(`Job ${jobId} is not completed yet (status: ${job.status})`);
    }

    const format = job.format;
    const fileExists = await this.fileStorage.exists(jobId, format);
    if (!fileExists) {
      throw new NotFoundException(`File for job ${jobId} not found`);
    }

    const buffer = await this.fileStorage.readFile(jobId, format);
    const filename = `${job.title.replace(/[^a-z0-9]/gi, '_')}_${jobId.slice(0, 8)}.${format}`;

    const mimeTypes: Record<string, string> = {
      xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      pdf: 'application/pdf',
      csv: 'text/csv',
      json: 'application/json',
    };

    res.set({
      'Content-Type': mimeTypes[format] ?? 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}

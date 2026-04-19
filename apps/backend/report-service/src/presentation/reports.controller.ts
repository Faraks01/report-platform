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
import { getMimeTypeForExtension } from '@report-platform/mime-map';
import { GenerateReportUseCase } from '../application/use-cases/generate-report.use-case';
import { GetJobStatusUseCase } from '../application/use-cases/get-job-status.use-case';
import { ListJobsUseCase } from '../application/use-cases/list-jobs.use-case';
import { PluginRegistryService } from '../application/plugins/plugin-registry.service';
import { FILE_STORAGE_TOKEN } from '../application/ports/i-file-storage.interface';
import type { IFileStorage } from '../application/ports/i-file-storage.interface';
import { REPORT_JOB_REPOSITORY_TOKEN } from '../application/ports/i-report-job-repository.interface';
import type { IReportJobRepository } from '../application/ports/i-report-job-repository.interface';
@Controller('reports')
export class ReportsController {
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
    return this.generateReportUseCase.execute(body);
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
    return this.getJobStatusUseCase.execute(jobId);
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

    res.set({
      'Content-Type': getMimeTypeForExtension(format),
      'Content-Disposition': `attachment; filename="${filename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}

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
import { DownloadReportUseCase } from '../application/use-cases/download-report.use-case';
import { PluginRegistryService } from '../application/plugins/plugin-registry.service';
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly generateReportUseCase: GenerateReportUseCase,
    private readonly getJobStatusUseCase: GetJobStatusUseCase,
    private readonly listJobsUseCase: ListJobsUseCase,
    private readonly downloadReportUseCase: DownloadReportUseCase,
    private readonly pluginRegistry: PluginRegistryService,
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
    const { buffer, contentType, contentDispositionFilename } =
      await this.downloadReportUseCase.execute(jobId);

    res.set({
      'Content-Type': contentType,
      'Content-Disposition': `attachment; filename="${contentDispositionFilename}"`,
      'Content-Length': buffer.length,
    });
    res.send(buffer);
  }
}

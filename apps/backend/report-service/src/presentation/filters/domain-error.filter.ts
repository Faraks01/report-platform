import { ArgumentsHost, Catch, ExceptionFilter, HttpStatus } from '@nestjs/common';
import type { Response } from 'express';
import {
  InvalidReportParametersError,
  ReportFileNotFoundError,
  ReportJobNotCompletedError,
  ReportJobNotFoundError,
  ReportPluginNotFoundError,
} from '../../domain/errors/domain.errors';

@Catch(
  ReportPluginNotFoundError,
  ReportJobNotFoundError,
  InvalidReportParametersError,
  ReportJobNotCompletedError,
  ReportFileNotFoundError,
)
export class DomainErrorFilter implements ExceptionFilter {
  catch(
    exception:
      | ReportPluginNotFoundError
      | ReportJobNotFoundError
      | InvalidReportParametersError
      | ReportJobNotCompletedError
      | ReportFileNotFoundError,
    host: ArgumentsHost,
  ): void {
    const res = host.switchToHttp().getResponse<Response>();

    if (exception instanceof InvalidReportParametersError) {
      res.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: exception.message,
        error: 'Bad Request',
      });
      return;
    }

    if (exception instanceof ReportJobNotCompletedError) {
      res.status(HttpStatus.BAD_REQUEST).json({
        statusCode: HttpStatus.BAD_REQUEST,
        message: exception.message,
        error: 'Bad Request',
      });
      return;
    }

    res.status(HttpStatus.NOT_FOUND).json({
      statusCode: HttpStatus.NOT_FOUND,
      message: exception.message,
      error: 'Not Found',
    });
  }
}

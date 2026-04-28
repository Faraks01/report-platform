export class ReportPluginNotFoundError extends Error {
  constructor(reportType: string) {
    super(`Report plugin not found: "${reportType}"`);
    this.name = 'ReportPluginNotFoundError';
  }
}

export class ReportJobNotFoundError extends Error {
  constructor(jobId: string) {
    super(`Report job not found: "${jobId}"`);
    this.name = 'ReportJobNotFoundError';
  }
}

export class InvalidReportParametersError extends Error {
  constructor(message: string) {
    super(`Invalid report parameters: ${message}`);
    this.name = 'InvalidReportParametersError';
  }
}

export class ReportJobNotCompletedError extends Error {
  constructor(jobId: string, status: string) {
    super(`Report job "${jobId}" is not completed yet (status: ${status})`);
    this.name = 'ReportJobNotCompletedError';
  }
}

export class ReportFileNotFoundError extends Error {
  constructor(jobId: string) {
    super(`Report file not found for job "${jobId}"`);
    this.name = 'ReportFileNotFoundError';
  }
}

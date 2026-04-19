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

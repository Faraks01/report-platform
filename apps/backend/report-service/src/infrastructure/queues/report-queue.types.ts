export interface GenerateReportJobData {
  jobId: string;
  reportType: string;
  parameters: Record<string, unknown>;
  format: string;
  title: string;
  requestedAt: string;
}

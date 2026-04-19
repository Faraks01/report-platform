export type ReportFormat = 'xlsx' | 'pdf' | 'csv' | 'json';
export type ReportJobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface ReportTypeDto {
  name: string;
  displayName: string;
  description: string;
  formats: ReportFormat[];
  dataSources: string[];
  parametersSchema: {
    type: string;
    properties?: Record<string, ParameterSchema>;
    required?: string[];
  };
  estimatedDurationMs?: number;
  tags: string[];
}

export interface ParameterSchema {
  type: string;
  title?: string;
  description?: string;
  enum?: string[];
  format?: string;
  default?: unknown;
}

export interface ReportJobDto {
  id: string;
  reportType: string;
  title: string;
  format: ReportFormat;
  status: ReportJobStatus;
  progress: number;
  createdAt: string;
  startedAt?: string;
  completedAt?: string;
  error?: string;
  downloadUrl?: string;
  fileSizeBytes?: number;
}

export interface GenerateReportPayload {
  reportType: string;
  parameters: Record<string, unknown>;
  format: string;
  title?: string;
}

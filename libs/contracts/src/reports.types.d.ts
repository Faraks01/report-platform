export type ReportFormat = 'xlsx' | 'pdf' | 'csv' | 'json';
export type DataSourceType = 'database' | 'external-api' | 'file' | 'mock';
export type ReportJobStatus = 'pending' | 'processing' | 'completed' | 'failed';
export interface ReportParameterSchema {
    type: string;
    title?: string;
    description?: string;
    properties?: Record<string, ReportParameterSchema>;
    required?: string[];
    enum?: string[];
    default?: unknown;
    minimum?: number;
    maximum?: number;
}
export interface ReportTypeDto {
    name: string;
    displayName: string;
    description: string;
    formats: ReportFormat[];
    dataSources: DataSourceType[];
    parametersSchema: ReportParameterSchema;
    estimatedDurationMs?: number;
    tags: string[];
}
export interface GenerateReportRequestDto {
    reportType: string;
    parameters: Record<string, unknown>;
    format: ReportFormat;
    title?: string;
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
export interface GenerateReportResponseDto {
    jobId: string;
    status: ReportJobStatus;
    message: string;
}
export interface ListReportTypesResponseDto {
    reports: ReportTypeDto[];
}
export interface ListJobsResponseDto {
    jobs: ReportJobDto[];
    total: number;
}
export interface ErrorResponseDto {
    statusCode: number;
    message: string;
    error?: string;
}
//# sourceMappingURL=reports.types.d.ts.map
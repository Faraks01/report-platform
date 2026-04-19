import type { DataSourceType, ReportFormat, ReportParameterSchema } from '@report-platform/contracts';
export interface ReportMetadata {
    name: string;
    displayName: string;
    description: string;
    version: string;
    formats: ReportFormat[];
    dataSources: DataSourceType[];
    parametersSchema: ReportParameterSchema;
    estimatedDurationMs?: number;
    tags: string[];
}
export interface ReportDataRow {
    [column: string]: string | number | Date | null | undefined;
}
export interface ReportSheet {
    name: string;
    headers: string[];
    rows: ReportDataRow[];
}
export interface ReportData {
    title: string;
    sheets: ReportSheet[];
    generatedAt: Date;
    metadata?: Record<string, unknown>;
}
export interface ReportContext {
    jobId: string;
    format: ReportFormat;
    startTime: Date;
}
export interface IReportGenerator<TParams = Record<string, unknown>> {
    readonly metadata: ReportMetadata;
    validateParams(params: unknown): Promise<TParams>;
    generate(params: TParams, context: ReportContext): Promise<ReportData>;
    beforeGenerate?(params: TParams): Promise<void>;
    afterGenerate?(data: ReportData): Promise<void>;
    onError?(error: Error, params: TParams): Promise<void>;
}
export interface DataQuery {
    type: 'sql' | 'rest' | 'mock';
    query?: string;
    endpoint?: string;
    params?: Record<string, unknown>;
}
export interface DataResult<T = unknown> {
    data: T[];
    count: number;
    executionTimeMs?: number;
}
export interface HealthStatus {
    status: 'healthy' | 'unhealthy';
    error?: string;
    timestamp: Date;
}
export interface IDataSourceAdapter {
    readonly type: DataSourceType;
    readonly name: string;
    query<T = unknown>(query: DataQuery): Promise<DataResult<T>>;
    healthCheck(): Promise<HealthStatus>;
}
export interface IFileGenerator {
    readonly format: ReportFormat;
    generate(data: ReportData): Promise<Buffer>;
    supports(format: ReportFormat): boolean;
}
//# sourceMappingURL=interfaces.d.ts.map
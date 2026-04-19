import type {
  IDataSourceAdapter,
  DataQuery,
  DataResult,
  HealthStatus,
} from '@report-platform/plugin-system';

/**
 * Shared delay + health check for in-memory mock data sources.
 */
export abstract class AbstractMockDataSourceAdapter implements IDataSourceAdapter {
  abstract readonly type: IDataSourceAdapter['type'];
  abstract readonly name: string;
  protected abstract readonly delayMs: number;

  async query<T>(query: DataQuery): Promise<DataResult<T>> {
    await AbstractMockDataSourceAdapter.sleep(this.delayMs);
    return this.dispatchQuery<T>(query);
  }

  protected abstract dispatchQuery<T>(query: DataQuery): Promise<DataResult<T>>;

  async healthCheck(): Promise<HealthStatus> {
    return { status: 'healthy', timestamp: new Date() };
  }

  protected emptyResult<T>(): DataResult<T> {
    return { data: [], count: 0, executionTimeMs: this.delayMs };
  }

  private static sleep(ms: number): Promise<void> {
    return new Promise((r) => setTimeout(r, ms));
  }
}

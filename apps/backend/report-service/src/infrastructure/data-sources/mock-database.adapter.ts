import { Injectable } from '@nestjs/common';
import type {
  IDataSourceAdapter,
  DataQuery,
  DataResult,
  HealthStatus,
} from '@report-platform/plugin-system';

export const MOCK_DATABASE_ADAPTER = Symbol('MockDatabaseAdapter');

interface SalesRecord {
  period: string;
  revenue: number;
  orders: number;
  product: string;
  units: number;
  avg_order_value: number;
}

const MOCK_SALES_DATA: SalesRecord[] = [
  { period: '2024-01', revenue: 142300, orders: 1120, product: 'Electronics', units: 340, avg_order_value: 127 },
  { period: '2024-01', revenue: 58400, orders: 870, product: 'Clothing', units: 1050, avg_order_value: 67 },
  { period: '2024-01', revenue: 21600, orders: 540, product: 'Books', units: 1620, avg_order_value: 40 },
  { period: '2024-01', revenue: 34200, orders: 680, product: 'Food', units: 2100, avg_order_value: 50 },
  { period: '2024-02', revenue: 155800, orders: 1240, product: 'Electronics', units: 370, avg_order_value: 126 },
  { period: '2024-02', revenue: 62100, orders: 920, product: 'Clothing', units: 1130, avg_order_value: 68 },
  { period: '2024-02', revenue: 19800, orders: 495, product: 'Books', units: 1500, avg_order_value: 40 },
  { period: '2024-02', revenue: 38700, orders: 760, product: 'Food', units: 2350, avg_order_value: 51 },
  { period: '2024-03', revenue: 168400, orders: 1350, product: 'Electronics', units: 410, avg_order_value: 125 },
  { period: '2024-03', revenue: 71500, orders: 1050, product: 'Clothing', units: 1280, avg_order_value: 68 },
  { period: '2024-03', revenue: 24300, orders: 610, product: 'Books', units: 1840, avg_order_value: 40 },
  { period: '2024-03', revenue: 41900, orders: 820, product: 'Food', units: 2540, avg_order_value: 51 },
  { period: '2024-04', revenue: 139600, orders: 1080, product: 'Electronics', units: 320, avg_order_value: 129 },
  { period: '2024-04', revenue: 64200, orders: 960, product: 'Clothing', units: 1180, avg_order_value: 67 },
  { period: '2024-04', revenue: 22100, orders: 550, product: 'Books', units: 1660, avg_order_value: 40 },
  { period: '2024-04', revenue: 36500, orders: 715, product: 'Food', units: 2200, avg_order_value: 51 },
  { period: '2024-05', revenue: 174200, orders: 1400, product: 'Electronics', units: 430, avg_order_value: 124 },
  { period: '2024-05', revenue: 89300, orders: 1320, product: 'Clothing', units: 1620, avg_order_value: 68 },
  { period: '2024-05', revenue: 26700, orders: 670, product: 'Books', units: 2010, avg_order_value: 40 },
  { period: '2024-05', revenue: 45600, orders: 895, product: 'Food', units: 2780, avg_order_value: 51 },
  { period: '2024-06', revenue: 198500, orders: 1580, product: 'Electronics', units: 490, avg_order_value: 126 },
  { period: '2024-06', revenue: 95100, orders: 1400, product: 'Clothing', units: 1720, avg_order_value: 68 },
  { period: '2024-06', revenue: 28400, orders: 710, product: 'Books', units: 2140, avg_order_value: 40 },
  { period: '2024-06', revenue: 49800, orders: 975, product: 'Food', units: 3020, avg_order_value: 51 },
];

@Injectable()
export class MockDatabaseAdapter implements IDataSourceAdapter {
  readonly type = 'database' as const;
  readonly name = 'Mock PostgreSQL Database';

  async query<T>(query: DataQuery): Promise<DataResult<T>> {
    await new Promise((r) => setTimeout(r, 200));

    if (query.query === 'sales') {
      return {
        data: MOCK_SALES_DATA as unknown as T[],
        count: MOCK_SALES_DATA.length,
        executionTimeMs: 200,
      };
    }

    return { data: [], count: 0, executionTimeMs: 200 };
  }

  async healthCheck(): Promise<HealthStatus> {
    return { status: 'healthy', timestamp: new Date() };
  }
}

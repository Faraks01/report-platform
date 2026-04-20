import { Injectable, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool } from 'pg';
import type { DataQuery, DataResult } from '@report-platform/plugin-system';
import { AbstractMockDataSourceAdapter } from './abstract-mock-data-source.adapter';

export const MOCK_DATABASE_ADAPTER = Symbol('MockDatabaseAdapter');

interface SalesRecord {
  period: string;
  revenue: number;
  orders: number;
  product: string;
  units: number;
  avg_order_value: number;
}

function toIsoDate(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0) {
    return null;
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return null;
  }
  return date.toISOString().slice(0, 10);
}

@Injectable()
export class MockDatabaseAdapter
  extends AbstractMockDataSourceAdapter
  implements OnModuleDestroy
{
  readonly type = 'database' as const;
  readonly name = 'Mock PostgreSQL Database';
  protected readonly delayMs = 50;
  private pool: Pool | null = null;

  constructor(private readonly config: ConfigService) {
    super();
  }

  async onModuleDestroy(): Promise<void> {
    if (this.pool) {
      await this.pool.end();
      this.pool = null;
    }
  }

  private getPool(): Pool {
    if (this.pool) {
      return this.pool;
    }

    this.pool = new Pool({
      host: this.config.get<string>('mockDatabase.host'),
      port: this.config.get<number>('mockDatabase.port'),
      database: this.config.get<string>('mockDatabase.name'),
      user: this.config.get<string>('mockDatabase.user'),
      password: this.config.get<string>('mockDatabase.password'),
    });
    return this.pool;
  }

  protected async dispatchQuery<T>(query: DataQuery): Promise<DataResult<T>> {
    if (query.query === 'sales') {
      const fromDate = toIsoDate(query.params?.dateFrom);
      const toDate = toIsoDate(query.params?.dateTo);
      const pool = this.getPool();
      const sql = `
        SELECT
          to_char(date_trunc('month', sale_date), 'YYYY-MM') AS period,
          SUM(revenue)::integer AS revenue,
          SUM(orders)::integer AS orders,
          product,
          SUM(units)::integer AS units,
          CASE
            WHEN SUM(orders) = 0 THEN 0
            ELSE ROUND(SUM(revenue)::numeric / SUM(orders))::integer
          END AS avg_order_value
        FROM mock_sales_records
        WHERE ($1::date IS NULL OR sale_date >= $1::date)
          AND ($2::date IS NULL OR sale_date <= $2::date)
        GROUP BY 1, product
        ORDER BY 1, product
      `;
      const rows = await pool.query<SalesRecord>(sql, [fromDate, toDate]);
      return {
        data: rows.rows as unknown as T[],
        count: rows.rowCount ?? rows.rows.length,
        executionTimeMs: this.delayMs,
      };
    }

    return this.emptyResult<T>();
  }
}

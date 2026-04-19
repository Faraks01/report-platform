import { Injectable } from '@nestjs/common';
import type {
  IDataSourceAdapter,
  DataQuery,
  DataResult,
  HealthStatus,
} from '@report-platform/plugin-system';

export const MOCK_API_ADAPTER = Symbol('MockApiAdapter');

interface UserActivityRecord {
  date: string;
  dau: number;
  wau: number;
  mau: number;
  new_users: number;
  churned_users: number;
  segment: string;
  avg_sessions: number;
  retention_rate: number;
}

function generateActivityData(): UserActivityRecord[] {
  const records: UserActivityRecord[] = [];
  const baseDate = new Date('2024-06-01');

  for (let i = 0; i < 30; i++) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() + i);
    const dateStr = d.toISOString().split('T')[0]!;

    const mau = 85000 + Math.round(Math.sin(i / 10) * 5000) + i * 200;
    const wau = Math.round(mau * 0.45);
    const dau = Math.round(mau * 0.12);

    records.push({
      date: dateStr,
      dau,
      wau,
      mau,
      new_users: 800 + Math.round(Math.random() * 400),
      churned_users: 200 + Math.round(Math.random() * 150),
      segment: 'all',
      avg_sessions: 3 + Math.round(Math.random() * 3),
      retention_rate: 72 + Math.round(Math.random() * 10),
    });
  }

  return records;
}

const MOCK_SEGMENTS: UserActivityRecord[] = [
  { date: '', dau: 0, wau: 0, mau: 48000, new_users: 0, churned_users: 0, segment: 'active', avg_sessions: 6, retention_rate: 91 },
  { date: '', dau: 0, wau: 0, mau: 12500, new_users: 12500, churned_users: 0, segment: 'new', avg_sessions: 2, retention_rate: 45 },
  { date: '', dau: 0, wau: 0, mau: 8200, new_users: 0, churned_users: 8200, segment: 'churned', avg_sessions: 1, retention_rate: 0 },
  { date: '', dau: 0, wau: 0, mau: 16300, new_users: 0, churned_users: 0, segment: 'all', avg_sessions: 3, retention_rate: 72 },
];

@Injectable()
export class MockApiAdapter implements IDataSourceAdapter {
  readonly type = 'external-api' as const;
  readonly name = 'Mock External Analytics API';

  async query<T>(query: DataQuery): Promise<DataResult<T>> {
    await new Promise((r) => setTimeout(r, 300));

    if (query.query === 'user-activity') {
      const data = generateActivityData();
      return { data: data as unknown as T[], count: data.length, executionTimeMs: 300 };
    }

    if (query.query === 'user-segments') {
      return { data: MOCK_SEGMENTS as unknown as T[], count: MOCK_SEGMENTS.length, executionTimeMs: 300 };
    }

    return { data: [], count: 0, executionTimeMs: 300 };
  }

  async healthCheck(): Promise<HealthStatus> {
    return { status: 'healthy', timestamp: new Date() };
  }
}

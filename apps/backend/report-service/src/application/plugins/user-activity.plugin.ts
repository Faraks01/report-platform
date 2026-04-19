import { Inject, Injectable } from '@nestjs/common';
import { ReportPlugin } from '@report-platform/plugin-system';
import type {
  IReportGenerator,
  IDataSourceAdapter,
  ReportData,
  ReportContext,
  ReportMetadata,
} from '@report-platform/plugin-system';
import { z } from 'zod';
import { MOCK_API_ADAPTER } from '../../infrastructure/data-sources/mock-api.adapter';
import { InvalidReportParametersError } from '../../domain/errors/domain.errors';

const UserActivityParamsSchema = z.object({
  dateFrom: z.string().describe('Start date (YYYY-MM-DD)'),
  dateTo: z.string().describe('End date (YYYY-MM-DD)'),
  segment: z.enum(['all', 'active', 'churned', 'new']).default('all'),
});

type UserActivityParams = z.infer<typeof UserActivityParamsSchema>;

interface ActivityRecord {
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

const PLUGIN_METADATA: ReportMetadata = {
  name: 'user-activity',
  displayName: 'User Activity Report',
  description: 'User engagement, retention, and churn analysis',
  version: '1.0.0',
  formats: ['xlsx'],
  dataSources: ['external-api'],
  parametersSchema: {
    type: 'object',
    properties: {
      dateFrom: { type: 'string', title: 'From Date' },
      dateTo: { type: 'string', title: 'To Date' },
      segment: {
        type: 'string',
        enum: ['all', 'active', 'churned', 'new'],
        default: 'all',
        title: 'User Segment',
      },
    },
    required: ['dateFrom', 'dateTo'],
  },
  estimatedDurationMs: 5000,
  tags: ['users', 'analytics', 'retention'],
};

@ReportPlugin(PLUGIN_METADATA)
@Injectable()
export class UserActivityPlugin implements IReportGenerator<UserActivityParams> {
  readonly metadata = PLUGIN_METADATA;

  constructor(
    @Inject(MOCK_API_ADAPTER)
    private readonly api: IDataSourceAdapter,
  ) {}

  async validateParams(params: unknown): Promise<UserActivityParams> {
    const result = UserActivityParamsSchema.safeParse(params);
    if (!result.success) {
      throw new InvalidReportParametersError(result.error.message);
    }
    return result.data;
  }

  async generate(params: UserActivityParams, context: ReportContext): Promise<ReportData> {
    const [activityResult, segmentResult] = await Promise.all([
      this.api.query<ActivityRecord>({ type: 'mock', query: 'user-activity' }),
      this.api.query<ActivityRecord>({ type: 'mock', query: 'user-segments' }),
    ]);

    const overviewRows = activityResult.data.map((r) => ({
      Date: r.date,
      DAU: r.dau,
      WAU: r.wau,
      MAU: r.mau,
      'New Users': r.new_users,
      'Churned Users': r.churned_users,
    }));

    const segmentRows = segmentResult.data.map((r) => ({
      Segment: r.segment,
      Users: r.mau,
      'Avg Sessions': r.avg_sessions,
      'Retention Rate': `${r.retention_rate}%`,
    }));

    return {
      title: `User Activity (${params.dateFrom} – ${params.dateTo})`,
      generatedAt: new Date(),
      metadata: { jobId: context.jobId, segment: params.segment },
      sheets: [
        {
          name: 'Overview',
          headers: ['Date', 'DAU', 'WAU', 'MAU', 'New Users', 'Churned Users'],
          rows: overviewRows,
        },
        {
          name: 'Segments',
          headers: ['Segment', 'Users', 'Avg Sessions', 'Retention Rate'],
          rows: segmentRows,
        },
      ],
    };
  }
}

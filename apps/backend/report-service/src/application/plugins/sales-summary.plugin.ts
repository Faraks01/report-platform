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
import { MOCK_DATABASE_ADAPTER } from '../../infrastructure/data-sources/mock-database.adapter';
import { InvalidReportParametersError } from '../../domain/errors/domain.errors';

const SalesSummaryParamsSchema = z.object({
  dateFrom: z.string().describe('Start date (YYYY-MM-DD)'),
  dateTo: z.string().describe('End date (YYYY-MM-DD)'),
  groupBy: z.enum(['day', 'week', 'month']).default('month'),
});

type SalesSummaryParams = z.infer<typeof SalesSummaryParamsSchema>;

interface SalesRecord {
  period: string;
  revenue: number;
  orders: number;
  product: string;
  units: number;
  avg_order_value: number;
}

const PLUGIN_METADATA: ReportMetadata = {
  name: 'sales-summary',
  displayName: 'Sales Summary Report',
  description: 'Monthly/weekly/daily breakdown of sales revenue and orders',
  version: '1.0.0',
  formats: ['xlsx'],
  dataSources: ['database'],
  parametersSchema: {
    type: 'object',
    properties: {
      dateFrom: { type: 'string', title: 'From Date', description: 'YYYY-MM-DD' },
      dateTo: { type: 'string', title: 'To Date', description: 'YYYY-MM-DD' },
      groupBy: { type: 'string', enum: ['day', 'week', 'month'], default: 'month', title: 'Group By' },
    },
    required: ['dateFrom', 'dateTo'],
  },
  estimatedDurationMs: 3000,
  tags: ['sales', 'analytics', 'finance'],
};

@ReportPlugin(PLUGIN_METADATA)
@Injectable()
export class SalesSummaryPlugin implements IReportGenerator<SalesSummaryParams> {
  readonly metadata = PLUGIN_METADATA;

  constructor(
    @Inject(MOCK_DATABASE_ADAPTER)
    private readonly db: IDataSourceAdapter,
  ) {}

  async validateParams(params: unknown): Promise<SalesSummaryParams> {
    const result = SalesSummaryParamsSchema.safeParse(params);
    if (!result.success) {
      throw new InvalidReportParametersError(result.error.message);
    }
    return result.data;
  }

  async generate(params: SalesSummaryParams, context: ReportContext): Promise<ReportData> {
    const result = await this.db.query<SalesRecord>({ type: 'mock', query: 'sales' });
    const records = result.data;

    const summaryMap = new Map<string, { revenue: number; orders: number }>();
    for (const r of records) {
      const key = r.period;
      const existing = summaryMap.get(key) ?? { revenue: 0, orders: 0 };
      summaryMap.set(key, {
        revenue: existing.revenue + r.revenue,
        orders: existing.orders + r.orders,
      });
    }

    const summaryRows = Array.from(summaryMap.entries()).map(([period, agg]) => ({
      Period: period,
      Revenue: agg.revenue,
      Orders: agg.orders,
      'Avg Order Value': Math.round(agg.revenue / agg.orders),
    }));

    const productMap = new Map<string, { revenue: number; units: number }>();
    for (const r of records) {
      const existing = productMap.get(r.product) ?? { revenue: 0, units: 0 };
      productMap.set(r.product, {
        revenue: existing.revenue + r.revenue,
        units: existing.units + r.units,
      });
    }

    const productRows = Array.from(productMap.entries())
      .sort((a, b) => b[1].revenue - a[1].revenue)
      .map(([product, agg]) => ({
        Product: product,
        Revenue: agg.revenue,
        Units: agg.units,
      }));

    return {
      title: `Sales Summary (${params.dateFrom} – ${params.dateTo})`,
      generatedAt: new Date(),
      metadata: { jobId: context.jobId, groupBy: params.groupBy },
      sheets: [
        {
          name: 'Summary',
          headers: ['Period', 'Revenue', 'Orders', 'Avg Order Value'],
          rows: summaryRows,
        },
        {
          name: 'Top Products',
          headers: ['Product', 'Revenue', 'Units'],
          rows: productRows,
        },
      ],
    };
  }
}

import type { z } from 'zod';
import { InvalidReportParametersError } from '../../domain/errors/domain.errors';

export function parseReportParams<Schema extends z.ZodTypeAny>(
  schema: Schema,
  params: unknown,
): z.infer<Schema> {
  const result = schema.safeParse(params);
  if (!result.success) {
    throw new InvalidReportParametersError(result.error.message);
  }
  return result.data;
}

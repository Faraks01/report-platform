import dayjs from 'dayjs';
import type { ReportJobDto } from '../types';

/** Renders a millisecond interval (e.g. estimated time — with `~` on coarser units). */
export function formatDurationMs(ms: number, variant: 'estimate' | 'elapsed'): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) {
    if (variant === 'estimate') return `~${Math.round(ms / 1000)}s`;
    return `${(ms / 1000).toFixed(1)}s`;
  }
  if (variant === 'estimate') return `~${Math.round(ms / 60000)}min`;
  return `${Math.round(ms / 60000)}min`;
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Elapsed time from job start to completion (or now if still running). */
export function formatJobElapsedDuration(
  job: Pick<ReportJobDto, 'startedAt' | 'completedAt'>,
): string {
  if (!job.startedAt) return '—';
  const end = job.completedAt ? dayjs(job.completedAt) : dayjs();
  const ms = end.diff(dayjs(job.startedAt));
  return formatDurationMs(ms, 'elapsed');
}

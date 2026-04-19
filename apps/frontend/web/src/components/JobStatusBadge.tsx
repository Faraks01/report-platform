import { Tag } from 'antd';
import type { ReportJobStatus } from '../types';

const STATUS_CONFIG: Record<ReportJobStatus, { color: string; text: string }> = {
  pending: { color: 'default', text: 'Pending' },
  processing: { color: 'processing', text: 'Processing' },
  completed: { color: 'success', text: 'Completed' },
  failed: { color: 'error', text: 'Failed' },
};

export function JobStatusBadge({ status }: { status: ReportJobStatus }) {
  const config = STATUS_CONFIG[status];
  return <Tag color={config.color}>{config.text}</Tag>;
}

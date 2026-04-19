import { Table, Progress, Button, Tooltip, Typography } from 'antd';
import { DownloadOutlined, ExclamationCircleOutlined } from '@ant-design/icons';
import type { ColumnsType } from 'antd/es/table';
import dayjs from 'dayjs';
import { JobStatusBadge } from './JobStatusBadge';
import { reportsApi } from '../api/reports.api';
import type { ReportJobDto } from '../types';
import { formatFileSize, formatJobElapsedDuration } from '../utils/format';

const { Text } = Typography;

interface Props {
  jobs: ReportJobDto[];
  loading: boolean;
}

export function JobsTable({ jobs, loading }: Props) {
  const columns: ColumnsType<ReportJobDto> = [
    {
      title: 'Title',
      dataIndex: 'title',
      key: 'title',
      ellipsis: true,
      render: (title: string) => <Text strong>{title}</Text>,
    },
    {
      title: 'Report Type',
      dataIndex: 'reportType',
      key: 'reportType',
      render: (type: string) => (
        <Text style={{ fontFamily: 'monospace', fontSize: 12 }}>{type}</Text>
      ),
    },
    {
      title: 'Format',
      dataIndex: 'format',
      key: 'format',
      width: 80,
      render: (fmt: string) => fmt.toUpperCase(),
    },
    {
      title: 'Status',
      dataIndex: 'status',
      key: 'status',
      width: 130,
      render: (_, record) => (
        <div>
          <JobStatusBadge status={record.status} />
          {record.status === 'failed' && record.error && (
            <Tooltip title={record.error}>
              <ExclamationCircleOutlined style={{ color: '#ff4d4f', marginLeft: 6 }} />
            </Tooltip>
          )}
        </div>
      ),
    },
    {
      title: 'Progress',
      dataIndex: 'progress',
      key: 'progress',
      width: 120,
      render: (progress: number, record) => {
        if (record.status !== 'processing') return null;
        return (
          <Progress
            percent={Math.round(progress)}
            size="small"
            status="active"
            style={{ margin: 0 }}
          />
        );
      },
    },
    {
      title: 'Created',
      dataIndex: 'createdAt',
      key: 'createdAt',
      width: 160,
      render: (date: string) => dayjs(date).format('MM/DD HH:mm:ss'),
    },
    {
      title: 'Duration',
      key: 'duration',
      width: 90,
      render: (_, record) => formatJobElapsedDuration(record),
    },
    {
      title: 'Size',
      dataIndex: 'fileSizeBytes',
      key: 'size',
      width: 90,
      render: (size?: number) => (size !== undefined ? formatFileSize(size) : '—'),
    },
    {
      title: 'Actions',
      key: 'actions',
      width: 100,
      render: (_, record) => {
        if (record.status === 'completed') {
          return (
            <Button
              type="link"
              icon={<DownloadOutlined />}
              size="small"
              onClick={() => window.open(reportsApi.getDownloadUrl(record.id), '_blank')}
            >
              Download
            </Button>
          );
        }
        return null;
      },
    },
  ];

  return (
    <Table<ReportJobDto>
      dataSource={jobs}
      columns={columns}
      rowKey="id"
      loading={loading}
      pagination={{ pageSize: 20, showSizeChanger: true, showTotal: (total) => `${total} jobs` }}
      size="middle"
    />
  );
}

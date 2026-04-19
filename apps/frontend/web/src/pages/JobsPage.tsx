import { Alert, Button, Space, Typography } from 'antd';
import { ReloadOutlined } from '@ant-design/icons';
import { useJobs } from '../hooks/useReports';
import { JobsTable } from '../components/JobsTable';

const { Text } = Typography;

export default function JobsPage() {
  const { data, isLoading, error, refetch, isFetching } = useJobs();

  const jobs = data?.jobs ?? [];
  const total = data?.total ?? 0;

  if (error) {
    return (
      <Alert
        type="error"
        message="Failed to load jobs"
        description={(error as Error).message}
        showIcon
      />
    );
  }

  return (
    <div>
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: 16,
        }}
      >
        <Space>
          <Text type="secondary">
            {total > 0 ? `${total} job${total !== 1 ? 's' : ''} total` : 'No jobs yet'}
          </Text>
          <Text type="secondary" style={{ fontSize: 12 }}>
            · Auto-refreshes every 5s
          </Text>
        </Space>
        <Button
          icon={<ReloadOutlined />}
          onClick={() => refetch()}
          loading={isFetching}
          size="small"
        >
          Refresh
        </Button>
      </div>

      <JobsTable jobs={jobs} loading={isLoading} />
    </div>
  );
}

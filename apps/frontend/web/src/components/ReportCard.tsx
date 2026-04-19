import { Card, Tag, Button, Space, Typography, Tooltip } from 'antd';
import { ClockCircleOutlined, DatabaseOutlined, PlayCircleOutlined } from '@ant-design/icons';
import type { ReportTypeDto } from '../types';

const { Text, Paragraph } = Typography;

const DATA_SOURCE_COLORS: Record<string, string> = {
  database: 'blue',
  'external-api': 'green',
  file: 'orange',
  mock: 'purple',
};

function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `~${Math.round(ms / 1000)}s`;
  return `~${Math.round(ms / 60000)}min`;
}

interface Props {
  report: ReportTypeDto;
  onGenerate: (report: ReportTypeDto) => void;
}

export function ReportCard({ report, onGenerate }: Props) {
  return (
    <Card
      hoverable
      style={{ height: '100%', display: 'flex', flexDirection: 'column' }}
      bodyStyle={{ flex: 1, display: 'flex', flexDirection: 'column' }}
      actions={[
        <Button
          key="generate"
          type="primary"
          icon={<PlayCircleOutlined />}
          onClick={() => onGenerate(report)}
          style={{ margin: '0 16px' }}
          block
        >
          Generate Report
        </Button>,
      ]}
    >
      <div style={{ flex: 1 }}>
        <Typography.Title level={5} style={{ marginBottom: 8 }}>
          {report.displayName}
        </Typography.Title>

        <Paragraph type="secondary" style={{ marginBottom: 12, fontSize: 13 }}>
          {report.description}
        </Paragraph>

        {report.tags.length > 0 && (
          <div style={{ marginBottom: 12 }}>
            {report.tags.map((tag) => (
              <Tag key={tag} style={{ marginBottom: 4 }}>
                {tag}
              </Tag>
            ))}
          </div>
        )}

        <Space direction="vertical" size={6} style={{ width: '100%' }}>
          <div>
            <DatabaseOutlined style={{ marginRight: 6, color: '#8c8c8c' }} />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Sources:{' '}
            </Text>
            {report.dataSources.map((source) => (
              <Tag
                key={source}
                color={DATA_SOURCE_COLORS[source] ?? 'default'}
                style={{ fontSize: 11 }}
              >
                {source}
              </Tag>
            ))}
          </div>

          <div>
            <Text type="secondary" style={{ fontSize: 12 }}>
              Formats:{' '}
            </Text>
            {report.formats.map((fmt) => (
              <Tag key={fmt} style={{ fontSize: 11 }}>
                {fmt.toUpperCase()}
              </Tag>
            ))}
          </div>

          {report.estimatedDurationMs !== undefined && (
            <div>
              <Tooltip title="Estimated generation time">
                <ClockCircleOutlined style={{ marginRight: 6, color: '#8c8c8c' }} />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {formatDuration(report.estimatedDurationMs)}
                </Text>
              </Tooltip>
            </div>
          )}
        </Space>
      </div>
    </Card>
  );
}

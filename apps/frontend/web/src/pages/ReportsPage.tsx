import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Row, Col, Alert, Skeleton, notification, Empty } from 'antd';
import { ReportCard } from '../components/ReportCard';
import { GenerateModal } from '../components/GenerateModal';
import { useReportTypes, useGenerateReport } from '../hooks/useReports';
import type { ReportTypeDto, GenerateReportPayload } from '../types';

export default function ReportsPage() {
  const navigate = useNavigate();
  const { data: reports, isLoading, error } = useReportTypes();
  const generateMutation = useGenerateReport();

  const [selectedReport, setSelectedReport] = useState<ReportTypeDto | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  const handleOpenModal = (report: ReportTypeDto) => {
    setSelectedReport(report);
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    setModalOpen(false);
    setSelectedReport(null);
  };

  const handleGenerate = (payload: GenerateReportPayload) => {
    generateMutation.mutate(payload, {
      onSuccess: (result) => {
        notification.success({
          message: 'Report generation started!',
          description: `Job ID: ${result.jobId}`,
          duration: 5,
        });
        handleCloseModal();
        navigate('/jobs');
      },
      onError: (err) => {
        notification.error({
          message: 'Failed to start report generation',
          description: String(err),
        });
      },
    });
  };

  if (isLoading) {
    return (
      <Row gutter={[16, 16]}>
        {[1, 2, 3].map((i) => (
          <Col key={i} xs={24} sm={12} lg={8}>
            <Skeleton active paragraph={{ rows: 5 }} />
          </Col>
        ))}
      </Row>
    );
  }

  if (error) {
    return (
      <Alert
        type="error"
        message="Failed to load report types"
        description={(error as Error).message}
        showIcon
      />
    );
  }

  if (!reports || reports.length === 0) {
    return <Empty description="No report types available" />;
  }

  return (
    <>
      <Row gutter={[16, 16]}>
        {reports.map((report) => (
          <Col key={report.name} xs={24} sm={12} lg={8} xl={6}>
            <ReportCard report={report} onGenerate={handleOpenModal} />
          </Col>
        ))}
      </Row>

      <GenerateModal
        report={selectedReport}
        open={modalOpen}
        onClose={handleCloseModal}
        onGenerate={handleGenerate}
        loading={generateMutation.isPending}
      />
    </>
  );
}

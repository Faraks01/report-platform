import axios from 'axios';
import type { ReportTypeDto, ReportJobDto, GenerateReportPayload } from '../types';

const api = axios.create({ baseURL: '/api' });

export const reportsApi = {
  listReportTypes: async (): Promise<ReportTypeDto[]> => {
    const { data } = await api.get<{ reports: ReportTypeDto[] }>('/reports');
    return data.reports;
  },

  generateReport: async (
    payload: GenerateReportPayload,
  ): Promise<{ jobId: string; status: string; message: string }> => {
    const { data } = await api.post('/reports/generate', payload);
    return data;
  },

  listJobs: async (): Promise<{ jobs: ReportJobDto[]; total: number }> => {
    const { data } = await api.get('/reports/jobs');
    return data;
  },

  getJobStatus: async (jobId: string): Promise<ReportJobDto> => {
    const { data } = await api.get(`/reports/jobs/${jobId}`);
    return data;
  },

  getDownloadUrl: (jobId: string): string => `/api/reports/download/${jobId}`,
};

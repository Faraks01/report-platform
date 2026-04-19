import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { reportsApi } from '../api/reports.api';
import type { GenerateReportPayload } from '../types';

export const QUERY_KEYS = {
  reportTypes: ['reportTypes'] as const,
  jobs: ['jobs'] as const,
  job: (id: string) => ['jobs', id] as const,
};

export function useReportTypes() {
  return useQuery({
    queryKey: QUERY_KEYS.reportTypes,
    queryFn: reportsApi.listReportTypes,
  });
}

export function useJobs() {
  return useQuery({
    queryKey: QUERY_KEYS.jobs,
    queryFn: reportsApi.listJobs,
    refetchInterval: 5000,
  });
}

export function useJobStatus(jobId: string | null) {
  return useQuery({
    queryKey: QUERY_KEYS.job(jobId ?? ''),
    queryFn: () => reportsApi.getJobStatus(jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === 'pending' || status === 'processing' ? 2000 : false;
    },
  });
}

export function useGenerateReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload: GenerateReportPayload) => reportsApi.generateReport(payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.jobs });
    },
  });
}

/** TanStack Query keys of D3. */
export const queryKeys = {
  jobs: ['jobs'] as const,
  employees: ['employees'] as const,
  coSummary: ['co-summary'] as const,
  coByJob: (jobId: number) => ['co-by-job', jobId] as const,
  co: (id: number) => ['co', id] as const,
  coCosts: (id: number) => ['co-costs', id] as const,
};

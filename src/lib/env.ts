const baseUrl = import.meta.env.BASE_URL;

export const env = Object.freeze({
  /** Empty = same origin (through the Vite proxy in dev). */
  gatewayUrl: import.meta.env.VITE_GATEWAY_URL ?? '',
  /** Empty = same origin (through the Vite proxy in dev). */
  jobManagementUrl: import.meta.env.VITE_JOB_MANAGEMENT_URL ?? '',
  loginUrl: import.meta.env.VITE_LOGIN_URL ?? '',
  mockCosts: import.meta.env.VITE_MOCK_COSTS === 'true',
  /** Dev only: MSW answers every API (login, jobs, employees, orders and costs) with the fixtures. */
  mockApi: import.meta.env.VITE_MOCK_API === 'true',
  /** Dev only: MSW answers the batch PDF `POST` where the backend does not have it yet (D16). */
  mockPdfBatch: import.meta.env.VITE_MOCK_PDF_BATCH === 'true',
  /** BASE_URL without the trailing slash; '/' when served at the root. */
  routerBasename: baseUrl === '/' ? '/' : baseUrl.replace(/\/+$/, ''),
});

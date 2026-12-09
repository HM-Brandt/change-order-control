const baseUrl = import.meta.env.BASE_URL;

export const env = Object.freeze({
  /** Empty = same origin (through the Vite proxy in dev). */
  // gatewayUrl: import.meta.env.VITE_GATEWAY_URL ?? 'https://api-gateway-px44.onrender.com',
  gatewayUrl: 'https://api-gateway-px44.onrender.com',
  /** Empty = same origin (through the Vite proxy in dev). */
  jobManagementUrl: import.meta.env.VITE_JOB_MANAGEMENT_URL ?? '',
  // loginUrl: import.meta.env.VITE_LOGIN_URL ?? 'https://ckarlosdev.github.io/login/',
  loginUrl: 'https://ckarlosdev.github.io/login/',
  mockCosts: import.meta.env.VITE_MOCK_COSTS === 'true',
  /** Dev only: MSW answers every API (login, jobs, employees, orders and costs) with the fixtures. */
  mockApi: import.meta.env.VITE_MOCK_API === 'true',
  /** BASE_URL without the trailing slash; '/' when served at the root. */
  routerBasename: baseUrl === '/' ? '/' : baseUrl.replace(/\/+$/, ''),
});

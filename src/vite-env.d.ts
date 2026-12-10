/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_GATEWAY_URL: string;
  readonly VITE_JOB_MANAGEMENT_URL: string;
  readonly VITE_LOGIN_URL: string;
  readonly VITE_BASE_PATH: string;
  readonly VITE_MOCK_COSTS: string;
  readonly VITE_MOCK_API: string;
  readonly VITE_MOCK_PDF_BATCH: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

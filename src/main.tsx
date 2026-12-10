import '@fontsource/barlow/latin-400.css';
import '@fontsource/barlow/latin-500.css';
import '@fontsource/barlow/latin-600.css';
import '@fontsource/barlow-semi-condensed/latin-500.css';
import '@fontsource/barlow-semi-condensed/latin-600.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/app/App';
import { env } from '@/lib/env';

// D8: the mock starts before the first request (/costs and/or the batch PDF, or the whole API with
// VITE_MOCK_API). The DEV guard drops it from the build.
if (import.meta.env.DEV && (env.mockCosts || env.mockApi || env.mockPdfBatch)) {
  const { startMockWorker } = await import('@/mocks/browser');
  await startMockWorker();
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

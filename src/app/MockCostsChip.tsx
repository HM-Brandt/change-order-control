import Chip from '@mui/material/Chip';
import { env } from '@/lib/env';

// Dev-only copy: it lives here and not in i18n/en.ts so it never reaches the production bundle.
// The router loads this module only when a mock is on (DEV && (VITE_MOCK_COSTS || VITE_MOCK_API)).
const labels = { costs: 'Mock costs', api: 'Mock API' } as const;

/** Header marker that MSW answers the costs endpoint, or the whole API. Service blue: orange means pending costs. */
export function MockCostsChip() {
  return (
    <Chip
      size="small"
      variant="outlined"
      color="info"
      label={env.mockApi ? labels.api : labels.costs}
    />
  );
}

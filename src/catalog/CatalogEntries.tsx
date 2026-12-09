import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { catalogText } from './text';
import type { CatalogEntry } from './types';

export function CatalogEntries({ entries }: { entries: CatalogEntry[] }) {
  if (entries.length === 0) {
    return <Typography color="textSecondary">{catalogText.empty}</Typography>;
  }
  return (
    <Stack spacing={4}>
      {entries.map((entry) => (
        <Box key={entry.name} component="article">
          <Typography variant="h3" component="h3" sx={{ mb: 2 }}>
            {entry.name}
          </Typography>
          <Stack spacing={2}>
            {entry.states.map((state) => (
              <Box key={state.label}>
                <Typography variant="caption" color="textSecondary" component="p" sx={{ mb: 0.5 }}>
                  {state.label}
                </Typography>
                <Paper sx={{ p: 2 }}>{state.render()}</Paper>
              </Box>
            ))}
          </Stack>
        </Box>
      ))}
    </Stack>
  );
}

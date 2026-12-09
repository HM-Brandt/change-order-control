import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';

export interface PendingMarkProps {
  label: string;
}

// Orange text with a small square marker, not a plate: "pending costs" is the only plate.
export function PendingMark({ label }: PendingMarkProps) {
  return (
    <Box component="span" sx={{ display: 'inline-flex', alignItems: 'center', gap: 1 }}>
      <Box
        component="span"
        aria-hidden="true"
        sx={{ width: 8, height: 8, borderRadius: '1px', bgcolor: 'warning.main', flexShrink: 0 }}
      />
      <Typography component="span" variant="body2" sx={{ color: 'warning.main', fontWeight: 600 }}>
        {label}
      </Typography>
    </Box>
  );
}

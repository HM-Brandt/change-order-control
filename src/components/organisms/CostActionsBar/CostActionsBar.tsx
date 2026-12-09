import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { LoadingIndicator, MoneyText, PendingMark } from '@/components/atoms';
import { en } from '@/i18n/en';
import type { MoneyInput } from '@/lib/money';

export interface CostActionsBarProps {
  /** Live order total (the page adds up the subtotals). */
  total: MoneyInput;
  /** There are unsaved changes. */
  dirty: boolean;
  saving?: boolean;
  /** Hides Save and Discard. */
  readOnly?: boolean;
  /** The page calls handleSubmit (11.4). */
  onSave: () => void;
  onDiscard: () => void;
}

/** Order total next to the buttons that save it. The fixed position belongs to DetailLayout (8.1). */
export function CostActionsBar({
  total,
  dirty,
  saving = false,
  readOnly = false,
  onSave,
  onDiscard,
}: CostActionsBarProps) {
  const disabled = !dirty || saving;

  let saveState = null;
  if (saving) {
    saveState = <LoadingIndicator size="small" label={en.costs.saving} showLabel />;
  } else if (dirty) {
    saveState = <PendingMark label={en.costs.unsavedChanges} />;
  }

  return (
    <Paper
      sx={{
        display: 'flex',
        flexWrap: 'wrap',
        alignItems: 'center',
        gap: 2,
        py: 1.5,
        px: 2,
      }}
    >
      <Box sx={{ display: 'flex', alignItems: 'baseline', gap: 1 }}>
        <Typography component="span" variant="body2" color="textSecondary">
          {en.costs.orderTotal}
        </Typography>
        <MoneyText value={total} strong variant="h4" />
      </Box>
      <Box role="status" aria-live="polite" sx={{ display: 'flex', alignItems: 'center' }}>
        {saveState}
      </Box>
      {!readOnly && (
        <Box
          sx={{
            ml: 'auto',
            display: 'flex',
            gap: 1,
            // Phones: the buttons drop to their own line and share its width.
            width: { xs: '100%', sm: 'auto' },
            '& > *': { flex: { xs: 1, sm: 'none' } },
          }}
        >
          <Button variant="text" color="inherit" disabled={disabled} onClick={onDiscard}>
            {en.costs.discard}
          </Button>
          <Button variant="contained" disabled={disabled} onClick={onSave}>
            {en.costs.save}
          </Button>
        </Box>
      )}
    </Paper>
  );
}

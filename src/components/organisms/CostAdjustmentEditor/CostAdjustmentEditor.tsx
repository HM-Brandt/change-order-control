import { useId } from 'react';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useController, useFormContext } from 'react-hook-form';
import { DecimalInput, TextInput } from '@/components/atoms';
import { TotalRow } from '@/components/molecules';
import { en } from '@/i18n/en';
import { parseAdjustmentPercent, type MoneyInput } from '@/lib/money';
import type { CostFormValues } from '../TaskCostEditor';
import { useIsDesktop } from '../useIsDesktop';

export interface CostAdjustmentEditorProps {
  /** Sum of the task subtotals, without the adjustment. */
  subtotal: MoneyInput;
  adjustment: MoneyInput;
  /** subtotal + adjustment: the same value the page gives CostActionsBar. */
  total: MoneyInput;
  /** Hides the inputs: only the breakdown. */
  readOnly?: boolean;
}

const text = en.costs.adjustment;

/**
 * "Order summary" of the detail form (D10): the name and percentage of the order's adjustment, and
 * the breakdown Subtotal / `<Name> (<n>%)` / Order total. The page calculates the amounts.
 */
export function CostAdjustmentEditor({
  subtotal,
  adjustment,
  total,
  readOnly = false,
}: CostAdjustmentEditorProps) {
  const isDesktop = useIsDesktop();
  const titleId = useId();
  const { control } = useFormContext<CostFormValues>();
  const label = useController({ control, name: 'adjustmentLabel' });
  const percent = useController({ control, name: 'adjustmentPercent' });

  // Same rule as the amount the page shows: only a valid percentage above 0 has an adjustment row.
  const percentValue = parseAdjustmentPercent(percent.field.value);
  const hasAdjustment = percentValue !== null && percentValue.gt(0);
  const name = label.field.value.trim() || text.defaultName;

  const breakdown = (
    <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
      <TotalRow label={en.costs.subtotal} value={subtotal} />
      {hasAdjustment && (
        <TotalRow label={text.rowLabel(name, percentValue.toString())} value={adjustment} />
      )}
      <Box sx={{ pt: 1, borderTop: 1, borderColor: 'divider' }}>
        <TotalRow label={en.costs.orderTotal} value={total} emphasis="total" />
      </Box>
    </Box>
  );

  const fields = readOnly ? null : (
    <Box
      sx={{
        display: 'grid',
        // Desktop: the name gets more room than the percentage. Phones: one field per row.
        gridTemplateColumns: isDesktop ? 'minmax(0, 2fr) minmax(0, 1fr)' : 'minmax(0, 1fr)',
        gap: 2,
        alignItems: 'start',
      }}
    >
      <TextInput
        label={text.nameLabel}
        placeholder={text.namePlaceholder}
        value={label.field.value}
        onChange={label.field.onChange}
        onBlur={label.field.onBlur}
        name={label.field.name}
        inputRef={label.field.ref}
        error={label.fieldState.error?.message}
      />
      <DecimalInput
        label={text.percentLabel}
        placeholder={text.percentPlaceholder}
        endAdornment={text.percentSuffix}
        value={percent.field.value}
        onChange={percent.field.onChange}
        onBlur={percent.field.onBlur}
        name={percent.field.name}
        inputRef={percent.field.ref}
        error={percent.fieldState.error?.message}
      />
    </Box>
  );

  let body = breakdown;
  if (fields) {
    body = isDesktop ? (
      <Box
        sx={{
          display: 'grid',
          // Fields on the left, the breakdown on the right like the bottom of an invoice.
          gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)',
          gap: 4,
          alignItems: 'start',
        }}
      >
        {fields}
        {breakdown}
      </Box>
    ) : (
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
        {fields}
        {breakdown}
      </Box>
    );
  }

  return (
    <Paper component="section" aria-labelledby={titleId} sx={{ p: { xs: 2, md: 3 } }}>
      <Typography id={titleId} component="h3" variant="h4" sx={{ mb: 2 }}>
        {text.sectionTitle}
      </Typography>
      {body}
    </Paper>
  );
}

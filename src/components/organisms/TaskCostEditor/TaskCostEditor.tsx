import { useId, type ReactNode } from 'react';
import Add from '@mui/icons-material/Add';
import Box from '@mui/material/Box';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import { useController, useFieldArray, useFormContext, useWatch } from 'react-hook-form';
import {
  CostLineRow,
  TotalRow,
  costLineColumns,
  type CostLineField,
  type CostLineValues,
} from '@/components/molecules';
import { en } from '@/i18n/en';
import { lineTotal, sumTotals } from '@/lib/money';
import { useIsDesktop } from '../useIsDesktop';
import { emptyCostLine, type CostFormValues } from './costForm';

export interface TaskCostEditorProps {
  /** Position of the task in `values.tasks`. */
  taskIndex: number;
  taskId: number;
  taskName: string;
  readOnly?: boolean;
}

// Same gap as CostLineRow's row grid, so the header and the footer line up with the lines.
const ROW_GAP = 1.25;
// Same horizontal padding for the header, the lines and the footer.
const ROW_PX = 1.5;

const headerColumns: { label: string; numeric?: boolean }[] = [
  { label: en.costs.fields.category },
  { label: en.costs.fields.description },
  { label: en.costs.fields.quantity, numeric: true },
  { label: en.costs.fields.hours, numeric: true },
  { label: en.costs.fields.rate, numeric: true },
  { label: en.costs.fields.total, numeric: true },
  // The column of the delete button has no header.
  { label: '' },
];

interface ConnectedCostLineProps {
  taskIndex: number;
  index: number;
  lineNumber: number;
  onRemove: () => void;
  readOnly: boolean;
  variant: 'row' | 'card';
}

/** Binds one CostLineRow to the form: one controller per field. */
function ConnectedCostLine({
  taskIndex,
  index,
  lineNumber,
  onRemove,
  readOnly,
  variant,
}: ConnectedCostLineProps) {
  const { control } = useFormContext<CostFormValues>();
  const base = `tasks.${taskIndex}.lines.${index}` as const;
  const category = useController({ control, name: `${base}.category` });
  const description = useController({ control, name: `${base}.description` });
  const quantity = useController({ control, name: `${base}.quantity` });
  const hours = useController({ control, name: `${base}.hours` });
  const rate = useController({ control, name: `${base}.rate` });
  const controllers = { category, description, quantity, hours, rate };

  const value: CostLineValues = {
    category: category.field.value,
    description: description.field.value,
    quantity: quantity.field.value,
    hours: hours.field.value,
    rate: rate.field.value,
  };

  return (
    <CostLineRow
      value={value}
      // The text goes to the form as typed; the schema parses it (D9, D10).
      onFieldChange={(field, fieldValue) => controllers[field].field.onChange(fieldValue)}
      onFieldBlur={(field: CostLineField) => controllers[field].field.onBlur()}
      fieldRefs={{
        category: category.field.ref,
        description: description.field.ref,
        quantity: quantity.field.ref,
        hours: hours.field.ref,
        rate: rate.field.ref,
      }}
      errors={{
        category: category.fieldState.error?.message,
        description: description.fieldState.error?.message,
        quantity: quantity.fieldState.error?.message,
        hours: hours.fieldState.error?.message,
        rate: rate.fieldState.error?.message,
      }}
      onRemove={onRemove}
      readOnly={readOnly}
      lineLabel={en.costs.lineLabel(lineNumber)}
      variant={variant}
    />
  );
}

/** Cost lines of one task inside the detail form (D10): add, remove and a live subtotal. */
export function TaskCostEditor({
  taskIndex,
  taskId,
  taskName,
  readOnly = false,
}: TaskCostEditorProps) {
  const isDesktop = useIsDesktop();
  const titleId = useId();
  const { control } = useFormContext<CostFormValues>();
  const { fields, append, remove } = useFieldArray({
    control,
    name: `tasks.${taskIndex}.lines`,
  });
  const lines = useWatch({ control, name: `tasks.${taskIndex}.lines` });
  const subtotal = sumTotals((lines ?? []).map(lineTotal));

  const variant = isDesktop ? 'row' : 'card';
  const hasLines = fields.length > 0;

  const addButton = readOnly ? null : (
    <Button
      variant="text"
      startIcon={<Add />}
      onClick={() => append(emptyCostLine())}
      fullWidth={!isDesktop}
    >
      {en.costs.addLine}
    </Button>
  );
  const subtotalRow = <TotalRow label={en.costs.subtotal} value={subtotal} />;

  let body: ReactNode;
  if (!hasLines) {
    body = (
      <Typography variant="body2" color="textSecondary" sx={{ px: isDesktop ? ROW_PX : 0, py: 1 }}>
        {readOnly ? en.costs.noLinesReadOnly : en.costs.noLines}
      </Typography>
    );
  } else {
    body = (
      <>
        {isDesktop && (
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: costLineColumns,
              gap: ROW_GAP,
              px: ROW_PX,
              py: 1,
              bgcolor: 'background.default',
              borderRadius: 1,
            }}
          >
            {headerColumns.map((column, index) => (
              <Typography
                key={index}
                component="span"
                variant="caption"
                color="textSecondary"
                sx={{ fontWeight: 600, textAlign: column.numeric ? 'right' : 'left' }}
              >
                {column.label}
              </Typography>
            ))}
          </Box>
        )}
        <Box sx={{ '& > * + *': { borderTop: 1, borderColor: 'divider' } }}>
          {fields.map((field, index) => (
            <Box key={field.id} sx={{ px: isDesktop ? ROW_PX : 0, py: isDesktop ? 1.25 : 2 }}>
              <ConnectedCostLine
                taskIndex={taskIndex}
                index={index}
                lineNumber={index + 1}
                onRemove={() => remove(index)}
                readOnly={readOnly}
                variant={variant}
              />
            </Box>
          ))}
        </Box>
      </>
    );
  }

  const footer = isDesktop ? (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: costLineColumns,
        gap: ROW_GAP,
        alignItems: 'center',
        px: ROW_PX,
        pt: 1.5,
        mt: hasLines ? 0 : 1,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      {addButton && (
        // Columns 1–4: right where the new line will appear.
        <Box sx={{ gridColumn: '1 / 5', justifySelf: 'start' }}>{addButton}</Box>
      )}
      {/* Columns 5–6: the subtotal sits under the line totals, like an invoice. */}
      <Box sx={{ gridColumn: '5 / 7' }}>{subtotalRow}</Box>
    </Box>
  ) : (
    <Box
      sx={{
        display: 'flex',
        flexDirection: 'column',
        gap: 1.5,
        pt: 1.5,
        mt: hasLines ? 0 : 1,
        borderTop: 1,
        borderColor: 'divider',
      }}
    >
      {addButton}
      {subtotalRow}
    </Box>
  );

  return (
    <Paper
      component="section"
      aria-labelledby={titleId}
      data-task-id={taskId}
      sx={{ p: { xs: 2, md: 3 } }}
    >
      <Typography id={titleId} component="h3" variant="h4" sx={{ mb: 2, overflowWrap: 'anywhere' }}>
        {taskName}
      </Typography>
      {body}
      {footer}
    </Paper>
  );
}

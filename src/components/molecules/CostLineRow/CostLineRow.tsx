import type { ReactNode, Ref } from 'react';
import DeleteOutlined from '@mui/icons-material/DeleteOutlined';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import {
  CategoryText,
  DecimalInput,
  IconActionButton,
  MoneyText,
  SelectInput,
  TextInput,
} from '@/components/atoms';
import { en } from '@/i18n/en';
import { lineTotal } from '@/lib/money';
import { COST_CATEGORIES, type CostCategory } from '@/types';
import { costLineColumns } from './columns';

/** One line of the form: every field is a string, as the form keeps it (D9, D10). */
export interface CostLineValues {
  category: CostCategory | '';
  description: string;
  quantity: string;
  /** `''` = no hours. */
  hours: string;
  rate: string;
}

export type CostLineField = keyof CostLineValues;

export interface CostLineRowProps {
  value: CostLineValues;
  /** Reports every change per field, with the text as typed; TaskCostEditor wires it to useController (7.4). */
  onFieldChange?: <K extends CostLineField>(field: K, value: CostLineValues[K]) => void;
  onFieldBlur?: (field: CostLineField) => void;
  /** Lets the form focus the first invalid field. */
  fieldRefs?: Partial<Record<CostLineField, Ref<HTMLInputElement>>>;
  errors?: Partial<Record<CostLineField, string>>;
  onRemove?: () => void;
  readOnly?: boolean;
  /** E.g. "Line 2": the group's aria-label, so each line has its own name. */
  lineLabel: string;
  /** `'row'` by default. The frame belongs to TaskCostEditor. */
  variant?: 'row' | 'card';
}

const categoryOptions = COST_CATEGORIES.map((category) => ({
  value: category,
  label: en.costs.categories[category],
}));

// Matches the height of a small TextField, so text cells line up with the inputs.
const CELL_MIN_HEIGHT = 40;

const cardAreas = `"cat cat del" "desc desc desc" "qty hrs rate" "tot tot tot"`;

export function CostLineRow({
  value,
  onFieldChange,
  onFieldBlur,
  fieldRefs,
  errors,
  onRemove,
  readOnly = false,
  lineLabel,
  variant = 'row',
}: CostLineRowProps) {
  const isRow = variant === 'row';
  const total = lineTotal({ quantity: value.quantity, hours: value.hours, rate: value.rate });

  const inputProps = (field: CostLineField) => ({
    label: en.costs.fields[field],
    hideLabel: isRow,
    error: errors?.[field],
    onBlur: onFieldBlur ? () => onFieldBlur(field) : undefined,
    inputRef: fieldRefs?.[field],
  });

  /** A grid cell: in `card` it takes its grid area; numbers and totals align right. */
  const cell = (
    area: string,
    content: ReactNode,
    options: { end?: boolean; label?: string } = {},
  ) => (
    <Box
      sx={[
        { minWidth: 0 },
        !isRow && { gridArea: area },
        Boolean(options.end) && { textAlign: 'right' },
      ]}
    >
      {options.label && !isRow && (
        <Typography
          component="span"
          variant="caption"
          color="textSecondary"
          sx={{ display: 'block', fontWeight: 600 }}
        >
          {options.label}
        </Typography>
      )}
      {content}
    </Box>
  );

  /** Read-only text, vertically centered on the line of an input. */
  const text = (content: ReactNode, end = false) => (
    <Typography
      component="span"
      variant="body2"
      sx={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: end ? 'flex-end' : 'flex-start',
        minHeight: isRow ? CELL_MIN_HEIGHT : undefined,
        overflowWrap: 'anywhere',
      }}
    >
      {content}
    </Typography>
  );

  const totalCell = isRow
    ? cell('tot', text(<MoneyText value={total} />, true), { end: true })
    : cell(
        'tot',
        <Box
          sx={{
            display: 'flex',
            justifyContent: 'flex-end',
            alignItems: 'baseline',
            gap: 2,
            pt: 0.5,
          }}
        >
          <Typography component="span" variant="body2" color="textSecondary">
            {en.costs.fields.total}
          </Typography>
          <MoneyText value={total} variant="body1" strong />
        </Box>,
      );

  let cells: ReactNode;
  if (readOnly) {
    const fields = en.costs.fields;
    cells = (
      <>
        {cell(
          'cat',
          text(value.category ? <CategoryText category={value.category} /> : en.common.emptyValue),
          { label: fields.category },
        )}
        {cell('desc', text(value.description || en.common.emptyValue), {
          label: fields.description,
        })}
        {cell('qty', text(value.quantity || en.common.emptyValue, true), {
          end: true,
          label: fields.quantity,
        })}
        {cell('hrs', text(value.hours || en.common.emptyValue, true), {
          end: true,
          label: fields.hours,
        })}
        {cell('rate', text(<MoneyText value={value.rate} />, true), {
          end: true,
          label: fields.rate,
        })}
        {totalCell}
        {/* Keeps the column of the delete button so the row stays aligned with the header. */}
        {isRow && <Box aria-hidden="true" />}
      </>
    );
  } else {
    cells = (
      <>
        {cell(
          'cat',
          <SelectInput<CostCategory>
            {...inputProps('category')}
            options={categoryOptions}
            placeholder={en.costs.categoryPlaceholder}
            value={value.category}
            onChange={(category) => onFieldChange?.('category', category)}
          />,
        )}
        {cell(
          'desc',
          <TextInput
            {...inputProps('description')}
            placeholder={en.costs.descriptionPlaceholder}
            value={value.description}
            onChange={(description) => onFieldChange?.('description', description)}
          />,
        )}
        {cell(
          'qty',
          <DecimalInput
            {...inputProps('quantity')}
            value={value.quantity}
            onChange={(quantity) => onFieldChange?.('quantity', quantity)}
          />,
        )}
        {cell(
          'hrs',
          <DecimalInput
            {...inputProps('hours')}
            placeholder={en.common.emptyValue}
            value={value.hours}
            onChange={(hours) => onFieldChange?.('hours', hours)}
          />,
        )}
        {cell(
          'rate',
          <DecimalInput
            {...inputProps('rate')}
            startAdornment={en.costs.currencySymbol}
            value={value.rate}
            onChange={(rate) => onFieldChange?.('rate', rate)}
          />,
        )}
        {totalCell}
        {cell(
          'del',
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'flex-end',
              minHeight: CELL_MIN_HEIGHT,
            }}
          >
            <IconActionButton
              label={en.costs.removeLine}
              icon={<DeleteOutlined fontSize="small" />}
              color="error"
              onClick={onRemove}
            />
          </Box>,
        )}
      </>
    );
  }

  return (
    <Box
      role="group"
      aria-label={lineLabel}
      data-variant={variant}
      sx={[
        { display: 'grid', alignItems: 'start', minWidth: 0 },
        isRow
          ? { gridTemplateColumns: costLineColumns, gap: 1.25 }
          : {
              gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
              gridTemplateAreas: cardAreas,
              gap: 1.5,
            },
      ]}
    >
      {cells}
    </Box>
  );
}

import Big from 'big.js';
import { z } from 'zod';
import type { CostFormValues } from '@/components/organisms';
import { en } from '@/i18n/en';
import { toBig } from '@/lib/money';
import { COST_CATEGORIES } from '@/types';

const messages = en.costs.validation;

// The schema checks the form's strings without transforming them, so its output is exactly
// CostFormValues; the conversion to numbers happens only in toSaveRequest (11.1, 11.4).
const costLineShape = z.object({
  lineId: z.number().int().nullable(),
  category: z.union([z.enum(COST_CATEGORIES), z.literal('')]),
  description: z.string(),
  quantity: z.string(),
  hours: z.string(),
  rate: z.string(),
});

type CostLineShape = z.infer<typeof costLineShape>;
type NumericField = 'quantity' | 'hours' | 'rate';

export const costLineSchema = costLineShape.superRefine((line, ctx) => {
  const fail = (field: keyof CostLineShape, message: string) => {
    ctx.addIssue({ code: 'custom', message, path: [field], input: line[field] });
  };
  /** Reads a numeric field; reports and returns null when it is blank (required) or not a number. */
  const readNumber = (field: NumericField, requiredMessage: string | null): Big | null => {
    const raw = line[field];
    if (raw.trim() === '') {
      if (requiredMessage !== null) fail(field, requiredMessage);
      return null;
    }
    const value = toBig(raw);
    if (value === null) fail(field, messages.notANumber);
    return value;
  };

  if (line.category === '') fail('category', messages.categoryRequired);

  const quantity = readNumber('quantity', messages.quantityRequired);
  if (quantity !== null && quantity.lte(0)) fail('quantity', messages.quantityPositive);

  // Blank hours = a line without hours (quantity × rate), which is valid.
  const hours = readNumber('hours', null);
  if (hours !== null && hours.lte(0)) fail('hours', messages.hoursPositive);

  const rate = readNumber('rate', messages.rateRequired);
  if (rate !== null) {
    if (rate.lt(0)) fail('rate', messages.rateNonNegative);
    else if (!rate.eq(rate.round(2, Big.roundDown))) fail('rate', messages.rateDecimals);
  }

  if (line.category === 'OTHER' && line.description.trim() === '') {
    fail('description', messages.descriptionRequired);
  }
});

const ADJUSTMENT_LABEL_MAX = 50;

const costFormShape = z.object({
  tasks: z.array(z.object({ taskId: z.number().int(), lines: z.array(costLineSchema) })),
  adjustmentPercent: z.string(),
  adjustmentLabel: z.string(),
});

/** The line rules plus the adjustment rules of the costing spec ("Validación del ajuste"). */
export const costFormSchema = costFormShape.superRefine((values, ctx) => {
  const fail = (field: 'adjustmentPercent' | 'adjustmentLabel', message: string) => {
    ctx.addIssue({ code: 'custom', message, path: [field], input: values[field] });
  };

  // Blank = 0, which is valid and needs no name.
  let percent: Big | null = null;
  const rawPercent = values.adjustmentPercent;
  if (rawPercent.trim() !== '') {
    const parsed = toBig(rawPercent);
    if (parsed === null) fail('adjustmentPercent', messages.notANumber);
    else if (parsed.lt(0) || parsed.gt(100)) fail('adjustmentPercent', messages.percentRange);
    else if (!parsed.eq(parsed.round(2, Big.roundDown))) {
      fail('adjustmentPercent', messages.percentDecimals);
    } else {
      percent = parsed;
    }
  }

  // With 0 %, blank or an invalid percentage the name is ignored: toSaveRequest sends null.
  if (percent !== null && percent.gt(0)) {
    const label = values.adjustmentLabel.trim();
    if (label === '') fail('adjustmentLabel', messages.labelRequired);
    else if (label.length > ADJUSTMENT_LABEL_MAX) fail('adjustmentLabel', messages.labelTooLong);
  }
});

type AdjustmentField = 'adjustmentPercent' | 'adjustmentLabel';

/** A draft's values: drafts saved before the adjustment existed (group 17) do not have it. */
export type CostDraftValues = Omit<CostFormValues, AdjustmentField> &
  Partial<Pick<CostFormValues, AdjustmentField>>;

/** The same shape without the rules: checks that a draft read from localStorage fits the form. */
export const costFormStructureSchema = z.object({
  tasks: z.array(z.object({ taskId: z.number().int(), lines: z.array(costLineShape) })),
  adjustmentPercent: z.string().optional(),
  adjustmentLabel: z.string().optional(),
});

// Compile-time check: the schemas' output must keep the shape of the form and of its drafts.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const schemaMatchesForm: Same<z.infer<typeof costFormSchema>, CostFormValues> = true;
const structureMatchesDraft: Same<z.infer<typeof costFormStructureSchema>, CostDraftValues> = true;
void schemaMatchesForm;
void structureMatchesDraft;

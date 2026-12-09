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

export const costFormSchema = z.object({
  tasks: z.array(z.object({ taskId: z.number().int(), lines: z.array(costLineSchema) })),
});

/** The same shape without the line rules: checks that a draft read from localStorage fits the form. */
export const costFormStructureSchema = z.object({
  tasks: z.array(z.object({ taskId: z.number().int(), lines: z.array(costLineShape) })),
});

// Compile-time check: the schema's output and CostFormValues must stay the same shape.
type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;
const schemaMatchesForm: Same<z.infer<typeof costFormSchema>, CostFormValues> = true;
const structureMatchesForm: Same<z.infer<typeof costFormStructureSchema>, CostFormValues> = true;
void schemaMatchesForm;
void structureMatchesForm;

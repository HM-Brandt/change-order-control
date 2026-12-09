import Big from 'big.js';
import { toBig } from '@/lib/money';
import { COST_CATEGORIES, type ChangeOrderResponseDTO } from '@/types';

export interface CostsValidationError {
  /** For example `tasks[0].lines[1].quantity`. */
  path: string;
  message: string;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** A JSON number that big.js can read (no strings, NaN or Infinity). */
function toNumberBig(value: unknown): Big | null {
  return typeof value === 'number' ? toBig(value) : null;
}

const isCategory = (value: unknown): boolean =>
  typeof value === 'string' && (COST_CATEGORIES as readonly string[]).includes(value);

function validateLine(line: unknown, path: string): CostsValidationError[] {
  const errors: CostsValidationError[] = [];
  const fail = (field: string, message: string) =>
    errors.push({ path: field ? `${path}.${field}` : path, message });

  if (!isRecord(line)) {
    fail('', 'Line must be an object');
    return errors;
  }

  if (line.id !== null && !(typeof line.id === 'number' && Number.isInteger(line.id))) {
    fail('id', 'Line id must be an integer or null');
  }

  if (!isCategory(line.category)) {
    fail('category', `Category must be one of ${COST_CATEGORIES.join(', ')}`);
  }

  if (line.description !== null && typeof line.description !== 'string') {
    fail('description', 'Description must be text or null');
  } else if (
    line.category === 'OTHER' &&
    (typeof line.description !== 'string' || line.description.trim() === '')
  ) {
    fail('description', 'Description is required for OTHER');
  }

  const quantity = toNumberBig(line.quantity);
  if (quantity === null) fail('quantity', 'Quantity must be a number');
  else if (!quantity.gt(0)) fail('quantity', 'Quantity must be greater than 0');

  if (line.hours !== null) {
    const hours = toNumberBig(line.hours);
    if (hours === null) fail('hours', 'Hours must be a number or null');
    else if (!hours.gt(0)) fail('hours', 'Hours must be greater than 0');
  }

  const rate = toNumberBig(line.rate);
  if (rate === null) fail('rate', 'Rate must be a number');
  else if (rate.lt(0)) fail('rate', 'Rate must be 0 or greater');
  else if (!rate.eq(rate.round(2, Big.roundDown))) {
    fail('rate', 'Rate must have at most 2 decimals');
  }

  return errors;
}

/** Shape of the `PUT .../costs` body plus the line rules of the costing spec (D7). */
export function validateCosts(
  order: ChangeOrderResponseDTO,
  body: unknown,
): CostsValidationError[] {
  if (!isRecord(body) || !Array.isArray(body.tasks)) {
    return [{ path: 'tasks', message: 'Body must have a tasks array' }];
  }

  const taskIds = new Set(order.tasks.map((task) => task.id));
  const seenTaskIds = new Set<number>();
  // Line ids are unique across the whole body, not per task (D7).
  const seenLineIds = new Set<number>();
  const errors: CostsValidationError[] = [];

  body.tasks.forEach((task: unknown, taskIndex) => {
    const path = `tasks[${taskIndex}]`;
    if (!isRecord(task)) {
      errors.push({ path, message: 'Task must be an object' });
      return;
    }

    if (typeof task.taskId !== 'number' || !taskIds.has(task.taskId)) {
      errors.push({ path: `${path}.taskId`, message: 'Task does not belong to this change order' });
    } else if (seenTaskIds.has(task.taskId)) {
      errors.push({ path: `${path}.taskId`, message: 'Task is listed more than once' });
    } else {
      seenTaskIds.add(task.taskId);
    }

    if (!Array.isArray(task.lines)) {
      errors.push({ path: `${path}.lines`, message: 'Lines must be an array' });
      return;
    }
    task.lines.forEach((line: unknown, lineIndex) => {
      const linePath = `${path}.lines[${lineIndex}]`;
      errors.push(...validateLine(line, linePath));
      if (isRecord(line) && typeof line.id === 'number' && Number.isInteger(line.id)) {
        if (seenLineIds.has(line.id)) {
          errors.push({ path: `${linePath}.id`, message: 'Line id is repeated in this request' });
        } else {
          seenLineIds.add(line.id);
        }
      }
    });
  });

  return errors;
}

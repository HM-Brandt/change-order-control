import { z } from 'zod';
import type { CostFormValues } from '@/components/organisms';
import { costFormStructureSchema, type CostDraftValues } from './costSchema';

// Local drafts of unsaved costs, kept when the session ends (D11). localStorage, not
// sessionStorage: the return from the login may happen in another tab.

export const costDraftKey = (id: number) => `coc:cost-draft:${id}`;

export interface CostDraft {
  /** ISO 8601 (`new Date().toISOString()`). */
  savedAt: string;
  /** Drafts saved before group 17 have no adjustment fields. */
  values: CostDraftValues;
}

const costDraftSchema = z.object({ savedAt: z.string(), values: costFormStructureSchema });

/** Never throws: a storage failure only means the draft is not kept. */
export function saveCostDraft(id: number, values: CostFormValues): void {
  try {
    const draft: CostDraft = { savedAt: new Date().toISOString(), values };
    localStorage.setItem(costDraftKey(id), JSON.stringify(draft));
  } catch {
    // Storage full or unavailable.
  }
}

export function clearCostDraft(id: number): void {
  try {
    localStorage.removeItem(costDraftKey(id));
  } catch {
    // Storage unavailable: there is nothing to clear.
  }
}

/** The stored draft, or null. Invalid JSON or a shape that does not fit the form is removed. */
export function loadCostDraft(id: number): CostDraft | null {
  try {
    const raw = localStorage.getItem(costDraftKey(id));
    if (raw === null) return null;
    const parsed = costDraftSchema.safeParse(JSON.parse(raw));
    if (parsed.success) return parsed.data;
  } catch {
    // Invalid JSON or storage unavailable.
  }
  clearCostDraft(id);
  return null;
}

// @vitest-environment node
/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { lineTotal, sumTotals, toBig } from '@/lib/money';
import { changeOrder20 } from '@/mocks/fixtures/changeOrders';
import { changeOrder20Costs, saveChangeOrder20Costs } from '@/mocks/fixtures/costs';
import { createCostsStore } from '@/mocks/costsStore';
import { COST_CATEGORIES } from '@/types';

// Task 4.4: the README's costs contract must match the D7 fixtures typed against the 2.1 types.
const readme = readFileSync(fileURLToPath(new URL('../../README.md', import.meta.url)), 'utf8');

const SECTION_TITLE = '## Costs API (contract and mock)';

/** The README text from the costs heading up to the next level-2 heading. */
function costsSection(): string {
  const start = readme.indexOf(SECTION_TITLE);
  if (start === -1) throw new Error(`README.md has no "${SECTION_TITLE}" section`);
  const rest = readme.slice(start + SECTION_TITLE.length);
  const next = rest.search(/^## /m);
  return next === -1 ? rest : rest.slice(0, next);
}

function jsonBlocks(text: string): unknown[] {
  return [...text.matchAll(/```json\r?\n([\s\S]*?)```/g)].map((match) => JSON.parse(match[1]));
}

describe('README "Costs API" section (4.4, D7)', () => {
  const section = costsSection();
  const blocks = jsonBlocks(section);

  it('has exactly two JSON examples: the GET response and the PUT body', () => {
    expect(blocks).toHaveLength(2);
  });

  it('the GET example is exactly changeOrder20Costs', () => {
    expect(blocks[0]).toStrictEqual(changeOrder20Costs);
  });

  it('the PUT example is exactly saveChangeOrder20Costs', () => {
    expect(blocks[1]).toStrictEqual(saveChangeOrder20Costs);
  });

  it("the GET example's totals follow round(quantity × (hours ?? 1) × rate, 2)", () => {
    for (const task of changeOrder20Costs.tasks) {
      for (const line of task.lines) {
        expect(lineTotal(line).toFixed(2)).toBe(toBig(line.total)?.toFixed(2));
      }
      expect(sumTotals(task.lines.map((line) => line.total)).toFixed(2)).toBe(
        toBig(task.subtotal)?.toFixed(2),
      );
    }
    expect(sumTotals(changeOrder20Costs.tasks.map((task) => task.subtotal)).toFixed(2)).toBe(
      '2782.00',
    );
  });

  it('the PUT response totals the README states (2322.00 and 3082.00) are what the mock calculates', () => {
    const saved = createCostsStore().save(changeOrder20, saveChangeOrder20Costs);

    expect(toBig(saved.tasks[0].subtotal)?.toFixed(2)).toBe('2322.00');
    expect(toBig(saved.amount)?.toFixed(2)).toBe('3082.00');
    expect(section).toContain('`2322.00`');
    expect(section).toContain('`3082.00`');
  });

  it('17.2: the adjustment example (5 % "Taxes": 2782.00, 139.10 and 2921.10) is what the mock calculates', () => {
    const saved = createCostsStore().save(changeOrder20, {
      adjustmentPercent: 5,
      adjustmentLabel: 'Taxes',
      tasks: changeOrder20Costs.tasks.map((task) => ({
        taskId: task.taskId,
        lines: task.lines.map(({ id, category, description, quantity, hours, rate }) => ({
          id,
          category,
          description,
          quantity,
          hours,
          rate,
        })),
      })),
    });

    expect(toBig(saved.subtotal)?.toFixed(2)).toBe('2782.00');
    expect(toBig(saved.adjustmentAmount)?.toFixed(2)).toBe('139.10');
    expect(toBig(saved.amount)?.toFixed(2)).toBe('2921.10');
    expect(section).toContain('`"adjustmentPercent": 5`');
    expect(section).toContain('`"adjustmentLabel": "Taxes"`');
    expect(section).toContain('`"subtotal": 2782.00`');
    expect(section).toContain('`"adjustmentAmount": 139.10`');
    expect(section).toContain('`"amount": 2921.10`');
  });

  it('17.2: documents the adjustment rules (0 to 100, 2 decimals, 50 characters, label required above 0)', () => {
    expect(section).toContain('adjustmentAmount = round(subtotal × adjustmentPercent / 100, 2)');
    expect(section).toContain('amount = subtotal + adjustmentAmount');
    expect(section).toMatch(
      /`adjustmentPercent` is a\s+number from `0` to `100` with at most 2 decimals/,
    );
    expect(section).toMatch(/50 characters/);
  });

  it('lists the 7 cost categories of the types', () => {
    const categoriesLine = section
      .split('\n')
      .find((line) => line.includes('`category` is one of'));
    const listed = [...(categoriesLine ?? '').matchAll(/`([A-Z]+)`/g)].map((match) => match[1]);

    expect(listed).toEqual([...COST_CATEGORIES]);
  });

  it('documents the 409 and 400 errors and how to turn the mock on and off', () => {
    expect(section).toContain('Costs can only be saved on finalized change orders');
    expect(section).toContain('Validation failed');
    expect(section).toContain('VITE_MOCK_COSTS=true');
    expect(section).toContain('VITE_MOCK_COSTS=false');
  });
});

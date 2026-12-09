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

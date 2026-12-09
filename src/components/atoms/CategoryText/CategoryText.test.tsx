import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CategoryText } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';
import { COST_CATEGORIES, type CostCategory } from '@/types';

const expectedLabels: Record<CostCategory, string> = {
  FOREMAN: 'Foreman',
  LABOR: 'Labor',
  EQUIPMENT: 'Equipment',
  TOOL: 'Tool',
  DUMPSTER: 'Dumpster',
  MATERIAL: 'Material',
  OTHER: 'Other',
};

describe('CategoryText (5.1)', () => {
  it('shows FOREMAN as "Foreman"', () => {
    const { container } = renderWithTheme(<CategoryText category="FOREMAN" />);

    expect(container).toHaveTextContent(/^Foreman$/);
    expect(screen.queryByText('FOREMAN')).toBeNull();
  });

  it('covers every category of the types', () => {
    expect([...COST_CATEGORIES].sort()).toEqual(Object.keys(expectedLabels).sort());
  });

  it.each(COST_CATEGORIES.map((category) => [category, expectedLabels[category]] as const))(
    'shows %s as "%s"',
    (category, expected) => {
      const { container } = renderWithTheme(<CategoryText category={category} />);

      expect(container).toHaveTextContent(new RegExp(`^${expected}$`));
    },
  );
});

import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { SignatureItem } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

const variantOf = (container: HTMLElement) =>
  container.querySelector('[data-variant]')?.getAttribute('data-variant');

describe.each(['row', 'card'] as const)('SignatureItem (6.3), variant %s', (variant) => {
  it(`exposes data-variant="${variant}"`, () => {
    const { container } = renderWithTheme(
      <SignatureItem role="CONTRACTOR" name="Alex Morgan" variant={variant} />,
    );

    expect(variantOf(container)).toBe(variant);
  });

  it('CONTRACTOR shows "Contractor" and the name', () => {
    const { container } = renderWithTheme(
      <SignatureItem role="CONTRACTOR" name="Alex Morgan" variant={variant} />,
    );

    expect(screen.getByText('Contractor')).toBeInTheDocument();
    expect(screen.getByText('Alex Morgan')).toBeInTheDocument();
    expect(container.textContent).not.toContain('CONTRACTOR');
  });

  it('SUBCONTRACTOR shows "Subcontractor"', () => {
    renderWithTheme(<SignatureItem role="SUBCONTRACTOR" name="Jordan Lee" variant={variant} />);

    expect(screen.getByText('Subcontractor')).toBeInTheDocument();
  });

  it.each([
    ['asdfasdf', 'Asdfasdf'],
    ['site_superintendent', 'Site superintendent'],
    ['PROJECT_MANAGER', 'Project manager'],
  ])('an unknown role %s shows in sentence case (%s)', (role, label) => {
    renderWithTheme(<SignatureItem role={role} name="Alicia Grant" variant={variant} />);

    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('a role that matches an Object.prototype key is still an unknown role', () => {
    renderWithTheme(<SignatureItem role="constructor" name="Alicia Grant" variant={variant} />);

    expect(screen.getByText('Constructor')).toBeInTheDocument();
  });

  it('a null name shows "—", never "null" (real data: Change Order 9, role "asdfasdf")', () => {
    const { container } = renderWithTheme(
      <SignatureItem role="asdfasdf" name={null} variant={variant} />,
    );

    expect(screen.getByText('—')).toBeInTheDocument();
    expect(container.textContent).not.toContain('null');
  });

  it('an empty name shows "—"', () => {
    renderWithTheme(<SignatureItem role="SUBCONTRACTOR" name="" variant={variant} />);

    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

describe('SignatureItem (6.3), default variant', () => {
  it('is row', () => {
    const { container } = renderWithTheme(<SignatureItem role="CONTRACTOR" name="Alex Morgan" />);

    expect(variantOf(container)).toBe('row');
  });
});

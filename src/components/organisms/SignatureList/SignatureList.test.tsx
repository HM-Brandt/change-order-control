import { screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SignatureList } from '@/components/organisms';
import { fixtureChangeOrder } from '@/test/fixtures';
import { mockMatchMedia } from '@/test/mockMatchMedia';
import { renderWithTheme } from '@/test/renderWithTheme';

// Change Order 6: SUBCONTRACTOR Jordan Lee and CONTRACTOR Taylor Reed.
// Change Order 18: one SUBCONTRACTOR signature with signatureName null (real data).
const order6 = fixtureChangeOrder(6);
const order18 = fixtureChangeOrder(18);

let restoreMatchMedia: (() => void) | undefined;

afterEach(() => {
  restoreMatchMedia?.();
  restoreMatchMedia = undefined;
});

describe('SignatureList (7.3)', () => {
  it('lists each signature with its role and name (spec: "Reporte con firmas")', () => {
    renderWithTheme(<SignatureList signatures={order6.signatures} />);

    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(within(items[0]).getByText('Subcontractor')).toBeInTheDocument();
    expect(within(items[0]).getByText('Jordan Lee')).toBeInTheDocument();
    expect(within(items[1]).getByText('Contractor')).toBeInTheDocument();
    expect(within(items[1]).getByText('Taylor Reed')).toBeInTheDocument();
  });

  it('shows a null name as "—", never "null"', () => {
    const { container } = renderWithTheme(<SignatureList signatures={order18.signatures} />);

    const item = screen.getByRole('listitem');
    expect(within(item).getByText('Subcontractor')).toBeInTheDocument();
    expect(within(item).getByText('—')).toBeInTheDocument();
    expect(container.textContent).not.toMatch(/null/i);
  });

  it('shows an unknown role in sentence case', () => {
    renderWithTheme(
      <SignatureList
        signatures={[
          { id: 3, signatureRole: 'site_superintendent', signatureName: 'Alicia Grant' },
        ]}
      />,
    );

    expect(screen.getByText('Site superintendent')).toBeInTheDocument();
    expect(screen.getByText('Alicia Grant')).toBeInTheDocument();
  });

  it('empty shows "No signatures on this change order." and no list', () => {
    renderWithTheme(<SignatureList signatures={[]} />);

    expect(screen.getByRole('status')).toHaveTextContent('No signatures on this change order.');
    expect(screen.queryByRole('list')).toBeNull();
  });

  it('uses rows at 1280 px and cards at 375 px', () => {
    restoreMatchMedia = mockMatchMedia(1280);
    const wide = renderWithTheme(<SignatureList signatures={order6.signatures} />);
    const wideVariants = [...wide.container.querySelectorAll('[data-variant]')].map((node) =>
      node.getAttribute('data-variant'),
    );
    expect(wideVariants).toEqual(['row', 'row']);
    wide.unmount();
    restoreMatchMedia();

    restoreMatchMedia = mockMatchMedia(375);
    const narrow = renderWithTheme(<SignatureList signatures={order6.signatures} />);
    const narrowVariants = [...narrow.container.querySelectorAll('[data-variant]')].map((node) =>
      node.getAttribute('data-variant'),
    );
    expect(narrowVariants).toEqual(['card', 'card']);
  });

  it('has no editable inputs', () => {
    renderWithTheme(<SignatureList signatures={order6.signatures} />);

    expect(document.querySelectorAll('input, textarea, select')).toHaveLength(0);
  });
});

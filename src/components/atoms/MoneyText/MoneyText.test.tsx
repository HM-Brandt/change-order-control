import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MoneyText } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

/** The raw CSS text Emotion injected for the element's `css-*` class. */
function emotionRuleFor(element: HTMLElement): string {
  const className = [...element.classList].find((name) => name.startsWith('css-'));
  if (!className) throw new Error('The element has no Emotion class');
  const css = [...document.querySelectorAll('style')].map((style) => style.textContent).join('');
  const match = new RegExp(`\\.${className}\\{([^}]*)\\}`).exec(css);
  if (!match) throw new Error(`No rule for .${className}`);
  return match[1];
}

describe('MoneyText (5.1, D9)', () => {
  it.each([
    ['the number 2782 (Change Order 20 total)', 2782, '$2,782.00'],
    ['the decimal string "149.99"', '149.99', '$149.99'],
    ['the number 702 (1 × 6 × 117)', 702, '$702.00'],
    ['the decimal string "1020.00"', '1020.00', '$1,020.00'],
    ['0', 0, '$0.00'],
    ['null', null, '$0.00'],
  ])('shows %s as %s', (_label, value, expected) => {
    const { container } = renderWithTheme(<MoneyText value={value} />);

    expect(container).toHaveTextContent(new RegExp(`^${expected.replace(/[$.]/g, '\\$&')}$`));
    expect(screen.getByText(expected)).toBeInTheDocument();
  });

  it('does not wrap the amount', () => {
    renderWithTheme(<MoneyText value={2782} />);

    expect(screen.getByText('$2,782.00')).toHaveStyle({ whiteSpace: 'nowrap' });
  });

  // jsdom's CSSOM drops the longhands that follow Typography's `font: inherit`, so getComputedStyle
  // cannot see them; the rule Emotion generated for the element is checked instead.
  it('uses the display face at weight 600 when strong', () => {
    renderWithTheme(<MoneyText value={2782} strong />);

    const rule = emotionRuleFor(screen.getByText('$2,782.00'));
    expect(rule).toContain('font-weight:600');
    expect(rule).toContain('font-family:"Barlow Semi Condensed"');
  });

  it('is not bold and keeps the inherited face by default', () => {
    renderWithTheme(<MoneyText value={2782} />);

    const rule = emotionRuleFor(screen.getByText('$2,782.00'));
    expect(rule).not.toContain('font-weight:600');
    expect(rule).not.toContain('font-family');
  });
});

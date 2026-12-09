import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { MaskedText } from '@/components/atoms';
import { renderWithTheme } from '@/test/renderWithTheme';

/** Every attribute value under `root`, including its own. */
function attributeValues(root: Element): string[] {
  return [root, ...root.querySelectorAll('*')].flatMap((element) =>
    [...element.attributes].map((attribute) => attribute.value),
  );
}

// Emotion class names are content hashes (e.g. `css-1x20ab`) and can contain any digits by chance.
const withoutStyleHashes = (html: string) => html.replace(/\bcss-[a-z0-9]+/g, '');

describe('MaskedText (5.1)', () => {
  describe('hidden', () => {
    it('shows the mask and "Hidden" for screen readers', () => {
      const { container } = renderWithTheme(<MaskedText value={20} revealed={false} />);

      expect(screen.getByText('Hidden')).toBeInTheDocument();
      expect(screen.getByText('••••')).toHaveAttribute('aria-hidden', 'true');
      expect(container).toHaveTextContent(/^••••Hidden$/);
    });

    it('does not leave the value (Change Order 20) anywhere in the DOM', () => {
      const { container } = renderWithTheme(<MaskedText value={20} revealed={false} />);

      expect(container.textContent).not.toContain('20');
      expect(attributeValues(container).filter((value) => value.includes('20'))).toEqual([]);
      expect(withoutStyleHashes(container.innerHTML)).not.toContain('20');
    });

    it('does not leave a distinctive value anywhere in the markup', () => {
      const { container } = renderWithTheme(<MaskedText value="JOB-8675309" revealed={false} />);

      expect(container.innerHTML).not.toContain('8675309');
      expect(container.innerHTML).not.toContain('JOB-');
    });
  });

  describe('revealed', () => {
    it('shows a numeric value', () => {
      const { container } = renderWithTheme(<MaskedText value={20} revealed />);

      expect(container).toHaveTextContent(/^20$/);
      expect(screen.queryByText('Hidden')).toBeNull();
      expect(screen.queryByText('••••')).toBeNull();
    });

    it('shows a string value', () => {
      const { container } = renderWithTheme(<MaskedText value="JOB-8675309" revealed />);

      expect(container).toHaveTextContent(/^JOB-8675309$/);
    });
  });

  it('switches from hidden to revealed on rerender', () => {
    const { container, rerender } = renderWithTheme(<MaskedText value={20} revealed={false} />);
    expect(container.textContent).not.toContain('20');

    rerender(<MaskedText value={20} revealed />);
    expect(container).toHaveTextContent(/^20$/);
  });
});

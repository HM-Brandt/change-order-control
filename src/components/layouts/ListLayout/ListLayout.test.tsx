import { within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { ListLayout } from '@/components/layouts';
import { renderWithTheme } from '@/test/renderWithTheme';

describe('ListLayout (8.1)', () => {
  it('renders the toolbar and the content slots, in that order', () => {
    const { container } = renderWithTheme(
      <ListLayout
        toolbar={
          <>
            <h1>Change Orders</h1>
            <input aria-label="Search jobs" />
          </>
        }
        content={<ul aria-label="Jobs" />}
      />,
    );

    const toolbar = container.querySelector<HTMLElement>('[data-slot="toolbar"]');
    const content = container.querySelector<HTMLElement>('[data-slot="content"]');
    expect(toolbar).not.toBeNull();
    expect(content).not.toBeNull();

    expect(
      within(toolbar!).getByRole('heading', { level: 1, name: 'Change Orders' }),
    ).toBeInTheDocument();
    expect(within(toolbar!).getByRole('textbox', { name: 'Search jobs' })).toBeInTheDocument();
    expect(within(content!).getByRole('list', { name: 'Jobs' })).toBeInTheDocument();

    // The toolbar comes before the content in the document.
    expect(toolbar!.compareDocumentPosition(content!) & Node.DOCUMENT_POSITION_FOLLOWING).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(toolbar!.nextElementSibling).toBe(content);
  });
});

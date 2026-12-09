import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { DetailLayout } from '@/components/layouts';
import { renderWithTheme } from '@/test/renderWithTheme';

function slot(container: HTMLElement, name: string) {
  return container.querySelector<HTMLElement>(`[data-slot="${name}"]`);
}

const sections = (
  <>
    <section aria-label="Tasks">Tasks</section>
    <section aria-label="Signatures">Signatures</section>
  </>
);

describe('DetailLayout (8.1)', () => {
  it('renders back, header, sections (a fragment of two) and footer, in that order', () => {
    const { container } = renderWithTheme(
      <DetailLayout
        back={<a href="/">Back to jobs</a>}
        header={<h1>Change Order 20</h1>}
        sections={sections}
        footer={<button type="button">Save costs</button>}
      />,
    );

    const back = slot(container, 'back');
    const header = slot(container, 'header');
    const sectionsSlot = slot(container, 'sections');
    const footer = slot(container, 'footer');

    expect(within(back!).getByRole('link', { name: 'Back to jobs' })).toBeInTheDocument();
    expect(
      within(header!).getByRole('heading', { level: 1, name: 'Change Order 20' }),
    ).toBeInTheDocument();
    expect(within(sectionsSlot!).getByRole('region', { name: 'Tasks' })).toBeInTheDocument();
    expect(within(sectionsSlot!).getByRole('region', { name: 'Signatures' })).toBeInTheDocument();
    // The fragment's sections are direct children of the sections stack, so they get its spacing.
    expect(sectionsSlot!.children).toHaveLength(2);
    expect(within(footer!).getByRole('button', { name: 'Save costs' })).toBeInTheDocument();

    const root = back!.parentElement!;
    expect([...root.children]).toEqual([back, header, sectionsSlot, footer]);
  });

  it('the footer container is sticky to the bottom', () => {
    const { container } = renderWithTheme(
      <DetailLayout
        header={<h1>Change Order 20</h1>}
        sections={sections}
        footer={<button type="button">Save costs</button>}
      />,
    );

    expect(slot(container, 'footer')).toHaveStyle({ position: 'sticky', bottom: '0px' });
  });

  it('without footer reserves no space: no footer slot and sections is the last child', () => {
    const { container } = renderWithTheme(
      <DetailLayout
        back={<a href="/">Back to jobs</a>}
        header={<h1>Change Order 20</h1>}
        sections={sections}
      />,
    );

    expect(slot(container, 'footer')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Save costs' })).toBeNull();

    const sectionsSlot = slot(container, 'sections')!;
    const root = sectionsSlot.parentElement!;
    expect(root.lastElementChild).toBe(sectionsSlot);
    // No padding reserved on the root for a footer that is not there.
    expect(getComputedStyle(root).paddingBottom).toMatch(/^(0(px)?)?$/);
  });

  it('without back there is no back slot and the header is the first child', () => {
    const { container } = renderWithTheme(
      <DetailLayout header={<h1>Change Order 20</h1>} sections={sections} />,
    );

    expect(slot(container, 'back')).toBeNull();
    expect(screen.queryByRole('link', { name: 'Back to jobs' })).toBeNull();

    const header = slot(container, 'header')!;
    expect(header.parentElement!.firstElementChild).toBe(header);
  });
});

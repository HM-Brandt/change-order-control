import type { ReactElement } from 'react';
import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LabeledValue } from '@/components/molecules';
import { renderWithTheme } from '@/test/renderWithTheme';

/** LabeledValue renders a <dt>/<dd> pair, so the organism places it inside a <dl>. */
const inList = (ui: ReactElement) => renderWithTheme(<dl>{ui}</dl>);

describe('LabeledValue (6.1)', () => {
  it('renders the label as <dt> and the value as <dd>', () => {
    const { container } = inList(<LabeledValue label="Manager">Daniel Ortega</LabeledValue>);

    expect(container.querySelector('dt')).toHaveTextContent(/^Manager$/);
    expect(container.querySelector('dd')).toHaveTextContent(/^Daniel Ortega$/);
    // Accessible structure: a term and its definition.
    expect(screen.getByRole('term')).toHaveTextContent('Manager');
    expect(screen.getByRole('definition')).toHaveTextContent('Daniel Ortega');
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['an empty string', ''],
  ])('with %s as value shows "—", never "null"', (_name, value) => {
    const { container } = inList(<LabeledValue label="Comments">{value}</LabeledValue>);

    expect(screen.getByRole('definition')).toHaveTextContent(/^—$/);
    expect(container.textContent).not.toMatch(/null|undefined/);
  });

  it('without children shows "—"', () => {
    inList(<LabeledValue label="Comments" />);

    expect(screen.getByRole('definition')).toHaveTextContent(/^—$/);
  });

  it('keeps 0 as a value (it is not empty)', () => {
    inList(<LabeledValue label="Order #">{0}</LabeledValue>);

    expect(screen.getByRole('definition')).toHaveTextContent(/^0$/);
  });

  it('accepts a node as value', () => {
    inList(
      <LabeledValue label="Total">
        <strong>$2,782.00</strong>
      </LabeledValue>,
    );

    expect(screen.getByRole('definition')).toHaveTextContent('$2,782.00');
  });

  it('with direction="row" still renders the same pair', () => {
    inList(
      <LabeledValue label="Created by" direction="row">
        Daniel Ortega
      </LabeledValue>,
    );

    expect(screen.getByRole('term')).toHaveTextContent('Created by');
    expect(screen.getByRole('definition')).toHaveTextContent('Daniel Ortega');
  });
});

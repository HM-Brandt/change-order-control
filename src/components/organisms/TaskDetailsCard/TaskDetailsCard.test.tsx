import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { TaskDetailsCard } from '@/components/organisms';
import { changeOrder20, fixtureTask } from '@/test/fixtures';
import { renderWithTheme } from '@/test/renderWithTheme';
import type { ChangeOrderTask } from '@/types';

/** The `<dd>` paired with the `<dt>` `label` (LabeledValue), inside `scope`. */
function valueOf(label: string, scope: HTMLElement = document.body): HTMLElement {
  const term = within(scope).getByText(label, { selector: 'dt' });
  const value = term.nextElementSibling;
  if (!(value instanceof HTMLElement) || value.tagName !== 'DD') {
    throw new Error(`No <dd> after the <dt> "${label}"`);
  }
  return value;
}

/** Text of every body row of a table, cell by cell. */
function bodyRows(table: HTMLElement): string[][] {
  const [, ...rows] = within(table).getAllByRole('row');
  return rows.map((row) =>
    within(row)
      .getAllByRole('cell')
      .map((cell) => cell.textContent ?? ''),
  );
}

function expectNoEditableInputs() {
  expect(screen.queryAllByRole('textbox')).toEqual([]);
  expect(screen.queryAllByRole('combobox')).toEqual([]);
  expect(screen.queryAllByRole('spinbutton')).toEqual([]);
  expect(document.querySelectorAll('input, textarea, select')).toHaveLength(0);
}

// Spec change-order-detail, "Tarea con equipo" and "Secciones vacías", with the real Change Order 20:
// task 19 has equipmentComments 'fggh' and '' elsewhere; task 21 has null comments.
describe.each([19, 21])('TaskDetailsCard (7.3), task %i of Change Order 20', (taskId) => {
  const task = changeOrder20.tasks.find((item) => item.id === taskId)!;

  it('is an article named by its task name, with the description', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.getByRole('article', { name: 'ffffffffffffffff' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 3, name: 'ffffffffffffffff' })).toBeInTheDocument();
    expect(screen.getByText('jjjjjjjjjjjjjjjjjjjjj')).toBeInTheDocument();
  });

  it('shows Foreman 1, Labor 2, Other 0 and Total hours 35', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(valueOf('Foreman')).toHaveTextContent(/^1$/);
    expect(valueOf('Labor')).toHaveTextContent(/^2$/);
    expect(valueOf('Other')).toHaveTextContent(/^0$/);
    expect(valueOf('Total hours')).toHaveTextContent(/^35$/);
  });

  it('shows the Equipment table with Generator 1 and Backhoe 1', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    const table = screen.getByRole('table', { name: 'Equipment' });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headers).toEqual(['Equipment', 'Qty']);
    expect(bodyRows(table)).toEqual([
      ['Generator', '1'],
      ['Backhoe', '1'],
    ]);
  });

  it('never shows "null"', () => {
    const { container } = renderWithTheme(<TaskDetailsCard task={task} />);

    expect(container.textContent).not.toMatch(/null/i);
  });

  it('has no editable inputs (the manager data is read only)', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expectNoEditableInputs();
  });

  it('omits the Tools and Dumpsters tables', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.getAllByRole('table')).toHaveLength(1);
    expect(screen.queryByRole('table', { name: 'Tools' })).toBeNull();
    expect(screen.queryByRole('table', { name: 'Dumpsters' })).toBeNull();
    expect(screen.queryByText('Tools')).toBeNull();
    expect(screen.queryByText('Dumpsters')).toBeNull();
  });
});

describe('TaskDetailsCard (7.3), comments of Change Order 20', () => {
  it('task 19 shows its equipment comment "fggh" and no general Comments', () => {
    const task = fixtureTask(20, 19);
    const { container } = renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.getAllByText('Comments', { selector: 'dt' })).toHaveLength(1);
    expect(valueOf('Comments')).toHaveTextContent(/^fggh$/);
    // The only comment lives with the equipment table, not as the task's general Comments.
    const equipmentBox = screen.getByRole('table', { name: 'Equipment' }).parentElement!;
    expect(within(equipmentBox).getByText('fggh')).toBeInTheDocument();
    expect(container.querySelectorAll('dl')).toHaveLength(2);
  });

  it('task 21 (null comments) shows no Comments at all', () => {
    renderWithTheme(<TaskDetailsCard task={fixtureTask(20, 21)} />);

    expect(screen.queryByText('Comments')).toBeNull();
  });
});

describe('TaskDetailsCard (7.3), task 11 of Change Order 12 (complete)', () => {
  const task = fixtureTask(12, 11);

  it('shows the Dumpsters table with Metal / 35 / 2, Aluminum / 35 / 2 and Other / Gondola / 4', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    const table = screen.getByRole('table', { name: 'Dumpsters' });
    const headers = within(table)
      .getAllByRole('columnheader')
      .map((cell) => cell.textContent);
    expect(headers).toEqual(['Dumpsters', 'Size', 'Qty']);
    expect(bodyRows(table)).toEqual([
      ['Metal', '35', '2'],
      ['Aluminum', '35', '2'],
      ['Other', 'Gondola', '4'],
    ]);
  });

  it('shows the Equipment and Tools tables with their quantities', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(bodyRows(screen.getByRole('table', { name: 'Equipment' }))).toEqual([
      ['Dump Truck', '1'],
      ['Excavator', '3'],
    ]);
    expect(bodyRows(screen.getByRole('table', { name: 'Tools' }))).toEqual([
      ['Broom', '3'],
      ['Fan', '4'],
      ['Fan', '3'],
    ]);
  });

  it('shows the comment of each section next to its table, and the general comments', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    const sectionOf = (name: string) => screen.getByRole('table', { name }).parentElement!;
    expect(valueOf('Comments', sectionOf('Equipment'))).toHaveTextContent(/^asdfafds$/);
    expect(valueOf('Comments', sectionOf('Tools'))).toHaveTextContent(/^Xcxzzxczx$/);
    expect(valueOf('Comments', sectionOf('Dumpsters'))).toHaveTextContent(/^zxczz$/);
    // Three section comments plus the general one.
    expect(screen.getAllByText('Comments', { selector: 'dt' })).toHaveLength(4);
    expect(screen.getByText('sfs')).toBeInTheDocument();
  });

  it('shows the crew and hours', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(valueOf('Foreman')).toHaveTextContent(/^1$/);
    expect(valueOf('Labor')).toHaveTextContent(/^2$/);
    expect(valueOf('Other')).toHaveTextContent(/^3$/);
    expect(valueOf('Total hours')).toHaveTextContent(/^4$/);
  });

  it('has no editable inputs', () => {
    renderWithTheme(<TaskDetailsCard task={task} />);

    expectNoEditableInputs();
  });
});

describe('TaskDetailsCard (7.3), empty task (task 17 of Change Order 18)', () => {
  const task = fixtureTask(18, 17);

  it('shows only the name, the description and the crew in 0, without tables or Comments', () => {
    const { container } = renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.getByRole('heading', { level: 3, name: 'tete' })).toBeInTheDocument();
    expect(screen.getByText('sdsd')).toBeInTheDocument();
    expect(valueOf('Foreman')).toHaveTextContent(/^0$/);
    expect(valueOf('Labor')).toHaveTextContent(/^0$/);
    expect(valueOf('Other')).toHaveTextContent(/^0$/);
    expect(valueOf('Total hours')).toHaveTextContent(/^0$/);
    expect(screen.queryAllByRole('table')).toEqual([]);
    expect(screen.queryByText('Comments')).toBeNull();
    expect(screen.queryByText('Equipment')).toBeNull();
    expect(screen.queryByText('Tools')).toBeNull();
    expect(screen.queryByText('Dumpsters')).toBeNull();
    expect(container.textContent).not.toMatch(/null/i);
    expectNoEditableInputs();
  });
});

describe('TaskDetailsCard (7.3), omission rules', () => {
  const empty = fixtureTask(18, 17);

  it('a section with a comment but no items shows only the comment under the section name', () => {
    const task: ChangeOrderTask = { ...empty, toolComments: 'Bring the long ladder' };
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.queryAllByRole('table')).toEqual([]);
    expect(valueOf('Tools')).toHaveTextContent(/^Bring the long ladder$/);
    expect(screen.queryByText('Comments')).toBeNull();
  });

  it('comments with only spaces count as empty', () => {
    const task: ChangeOrderTask = {
      ...empty,
      comments: '   ',
      equipmentComments: ' ',
      toolComments: '\t',
      dumpsterComments: '  ',
    };
    renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.queryByText('Comments')).toBeNull();
    expect(screen.queryByText('Equipment')).toBeNull();
    expect(screen.queryByText('Tools')).toBeNull();
    expect(screen.queryByText('Dumpsters')).toBeNull();
  });

  it.each([
    ['empty', ''],
    ['null', null],
    ['blank', '   '],
  ])('omits an %s description', (_label, taskDescription) => {
    const task: ChangeOrderTask = { ...empty, taskDescription };
    const { container } = renderWithTheme(<TaskDetailsCard task={task} />);

    expect(screen.queryByText('sdsd')).toBeNull();
    expect(container.textContent).not.toMatch(/null/i);
  });
});
